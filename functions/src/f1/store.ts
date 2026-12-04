/**
 * f1/store.ts
 *
 * Where the F1 jobs read and write. The jobs only talk to the `F1Store`
 * interface, so the same code runs:
 *   - in Cloud Functions, against Firestore (firestoreStore(), lazy-loaded so
 *     importing this file never initializes Firebase Admin);
 *   - in the local test script, against JSON files (scripts/json-store.ts).
 *
 * Every write is `set(..., { merge: true })` unless `replace` (maps that must
 * lose old keys), like the other sports.
 *
 * f1_meta documents (server-only):
 *   f1_meta/quota          last quota reading { limitDay, remainingDay, observedAt, day }
 *   f1_meta/state          { season, calendarAt, profilesAt, standingsAt, historyDone: string[] }
 *   f1_meta/gate           { entries: string[] } "sessionId|gpId|kind|startSec|endSec|partIds|partStarts|laps"
 *                          of the sessions from 6 h ago to 48 h ahead (written by f1Sync, read every minute)
 *   f1_meta/fetched_{season}  { [sessionId]: "n,atSec" } how many times the results of a finished session were
 *                          read and when (first read + repairs at +3 h and +24 h)
 *   f1_meta/live           { [sessionId]: F1LiveState } what the poller saw last
 *   f1_meta/sent           { ids: string[] } dedup ids of the pushes already produced (last 400)
 *   f1_meta/official_{season} { d: string[], t: string[] } the provider's championship order
 *   f1_meta/profiles       { drivers: {[id]: raw-mapped career}, teams: {[id]: …}, circuits: {[id]: …} }
 *   f1_meta/lease_{name}   { until, at } single-runner leases
 */

import { createHash } from 'crypto';
import { F1_COL } from '../shared/f1/model';

export type DocData = Record<string, unknown>;

export interface F1Write {
  path: string;
  data: DocData;
  /** Replace the whole document instead of merging (maps that must lose old keys). */
  replace?: boolean;
}

export interface F1Store {
  get(path: string): Promise<DocData | null>;
  getAll(paths: string[]): Promise<Array<DocData | null>>;
  /** Every doc of a collection whose `field` equals `value`. */
  query(collection: string, field: string, value: string): Promise<DocData[]>;
  /** merge:true writes (or full replace when `replace`), in batches. */
  set(writes: F1Write[]): Promise<void>;
  /** Append strings to an array field without reading (Firestore arrayUnion). */
  appendToArray(path: string, field: string, values: string[]): Promise<void>;
  acquireLease(name: string, ttlMs: number): Promise<boolean>;
  releaseLease(name: string): Promise<void>;
  /** "now" for the job (Firestore: Date.now(); tests can freeze it). */
  now(): number;
}

export const meta = (name: string) => `${F1_COL.meta}/${name}`;

export function shortHash(s: string): string {
  return createHash('md5').update(s).digest('base64url').slice(0, 10);
}

/** Firestore implementation (functions only). */
export function firestoreStore(): F1Store {
  // Lazy: the local script never loads Firebase Admin.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { admin, db } = require('../admin-init') as typeof import('../admin-init');
  const stamp = () => admin.firestore.FieldValue.serverTimestamp();
  return {
    async get(path) {
      const s = await db.doc(path).get();
      return s.exists ? (s.data() as DocData) : null;
    },
    async getAll(paths) {
      if (!paths.length) return [];
      const out: Array<DocData | null> = [];
      for (let i = 0; i < paths.length; i += 300) {
        const snaps = await db.getAll(...paths.slice(i, i + 300).map(p => db.doc(p)));
        for (const s of snaps) out.push(s.exists ? (s.data() as DocData) : null);
      }
      return out;
    },
    async query(collection, field, value) {
      const q = await db.collection(collection).where(field, '==', value).get();
      return q.docs.map(d => d.data() as DocData);
    },
    async set(writes) {
      for (let i = 0; i < writes.length; i += 450) {
        const batch = db.batch();
        for (const w of writes.slice(i, i + 450)) {
          const data = w.path.startsWith(`${F1_COL.meta}/`) ? w.data : { ...w.data, updatedAt: stamp() };
          if (w.replace) batch.set(db.doc(w.path), data);
          else batch.set(db.doc(w.path), data, { merge: true });
        }
        await batch.commit();
      }
    },
    async appendToArray(path, field, values) {
      if (!values.length) return;
      await db.doc(path).set({ [field]: admin.firestore.FieldValue.arrayUnion(...values), updatedAt: stamp() }, { merge: true });
    },
    async acquireLease(name, ttlMs) {
      const ref = db.doc(meta(`lease_${name}`));
      const nowMs = Date.now();
      return db.runTransaction(async tx => {
        const cur = await tx.get(ref);
        const until = (cur.data()?.until as number | undefined) ?? 0;
        if (until > nowMs) return false;
        tx.set(ref, { until: nowMs + ttlMs, at: nowMs });
        return true;
      });
    },
    async releaseLease(name) {
      await db.doc(meta(`lease_${name}`)).set({ until: 0, at: Date.now() });
    },
    now: () => Date.now(),
  };
}

// ── Quota (its own quota, apart from the other sports) ──────────────────────────────────

export interface F1QuotaDoc {
  limitDay: number;
  remainingDay: number;
  observedAt: number;
  /** UTC day of the reading; the provider resets at 00:00 UTC. */
  day: string;
}

export async function saveQuota(store: F1Store, q: { limitDay: number; remainingDay: number; observedAt: number }): Promise<void> {
  if (!q.observedAt || !Number.isFinite(q.remainingDay)) return;
  const doc: F1QuotaDoc = { ...q, day: new Date(q.observedAt).toISOString().slice(0, 10) };
  await store.set([{ path: meta('quota'), data: doc as unknown as DocData }]);
}

/** Remaining calls today as last seen (Infinity when unknown or from another day). */
export async function remainingToday(store: F1Store, liveReading: number): Promise<number> {
  if (Number.isFinite(liveReading)) return liveReading;
  const q = (await store.get(meta('quota'))) as unknown as F1QuotaDoc | null;
  if (!q) return Number.POSITIVE_INFINITY;
  const today = new Date(store.now()).toISOString().slice(0, 10);
  return q.day === today ? q.remainingDay : Number.POSITIVE_INFINITY;
}
