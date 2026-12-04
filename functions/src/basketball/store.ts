/**
 * basketball/store.ts
 *
 * Where the basketball jobs read and write. The jobs only talk to the `BkStore`
 * interface, so the same code runs:
 *   - in Cloud Functions, against Firestore (firestoreStore(), lazy-loaded so
 *     importing this file never initializes Firebase Admin);
 *   - in the local test script, against JSON files (scripts/json-store.ts).
 *
 * Every write is `set(..., { merge: true })`, like football: maps are merged
 * key by key (the per-game maps of player / team seasons rely on that), arrays
 * are replaced.
 *
 * bk_meta documents (server-only):
 *   bk_meta/quota            last quota reading { limitDay, remainingDay, observedAt, day, calls }
 *   bk_meta/liveSnapshot     { games: { [gameId]: LiveState } } — what the poller saw last
 *   bk_meta/liveGate         { entries: string[] } "ts,leagueId,season,gameId,statusShort" of games
 *                            from 6 h ago to 24 h ahead (written by bkSync, read every minute)
 *   bk_meta/seasons          { [leagueId]: { season, start, end, stats } } current season per league
 *   bk_meta/standingsDirty   { keys: string[] } "leagueId_season" needing a standings refresh
 *   bk_meta/fp_{league}_{season}  { [gameId]: fingerprint } of the last stored bk_games row
 *   bk_meta/lease_{name}     { until, at } single-runner leases
 */

import { createHash } from 'crypto';
import { BK_COL } from '../shared/basketball/model';

export type DocData = Record<string, unknown>;

export interface BkWrite {
  path: string;
  data: DocData;
  /** Replace the whole document instead of merging (maps that must lose old keys). */
  replace?: boolean;
}

export interface BkStore {
  get(path: string): Promise<DocData | null>;
  getAll(paths: string[]): Promise<Array<DocData | null>>;
  /** Every doc of a collection whose `field` equals `value`. */
  query(collection: string, field: string, value: string): Promise<DocData[]>;
  /** merge:true writes (or full replace when `replace`), in batches. */
  set(writes: BkWrite[]): Promise<void>;
  /** Append strings to an array field without reading (Firestore arrayUnion). */
  appendToArray(path: string, field: string, values: string[]): Promise<void>;
  acquireLease(name: string, ttlMs: number): Promise<boolean>;
  releaseLease(name: string): Promise<void>;
  /** "now" for the job (Firestore: Date.now(); tests can freeze it). */
  now(): number;
}

export const meta = (name: string) => `${BK_COL.meta}/${name}`;

export function shortHash(s: string): string {
  return createHash('md5').update(s).digest('base64url').slice(0, 10);
}

/** Firestore implementation (functions only). */
export function firestoreStore(): BkStore {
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
          const data = w.path.startsWith(`${BK_COL.meta}/`) ? w.data : { ...w.data, updatedAt: stamp() };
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

// ── Quota (separate account from football) ──────────────────────────────────

export interface BkQuotaDoc {
  limitDay: number;
  remainingDay: number;
  observedAt: number;
  /** UTC day of the reading; the provider resets at 00:00 UTC. */
  day: string;
}

export async function saveQuota(store: BkStore, q: { limitDay: number; remainingDay: number; observedAt: number }): Promise<void> {
  if (!q.observedAt || !Number.isFinite(q.remainingDay)) return;
  const doc: BkQuotaDoc = { ...q, day: new Date(q.observedAt).toISOString().slice(0, 10) };
  await store.set([{ path: meta('quota'), data: doc as unknown as DocData }]);
}

/** Remaining calls today as last seen (Infinity when unknown or from another day). */
export async function remainingToday(store: BkStore, liveReading: number): Promise<number> {
  if (Number.isFinite(liveReading)) return liveReading;
  const q = (await store.get(meta('quota'))) as unknown as BkQuotaDoc | null;
  if (!q) return Number.POSITIVE_INFINITY;
  const today = new Date(store.now()).toISOString().slice(0, 10);
  return q.day === today ? q.remainingDay : Number.POSITIVE_INFINITY;
}

export async function markStandingsDirty(store: BkStore, keys: string[]): Promise<void> {
  if (!keys.length) return;
  const cur = ((await store.get(meta('standingsDirty')))?.keys as string[] | undefined) ?? [];
  const next = [...new Set([...cur, ...keys])];
  if (next.length !== cur.length) await store.set([{ path: meta('standingsDirty'), data: { keys: next } }]);
}
