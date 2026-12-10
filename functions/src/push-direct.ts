/**
 * push-direct.ts
 *
 * Avisos directos al teléfono, para todos los deportes.
 *
 * Every push of the app is addressed with an FCM topic condition («follows
 * either team with goals on, and has not silenced the match»). FCM delivers
 * those in waves: 30 to 100 seconds after the send (owner's measurement,
 * 9-dic-2026), while a push to a device token takes a couple of seconds. Here
 * the same conditions are answered by the server itself:
 *
 *   sync    The app calls `pushSync` with its token and the topics it would be
 *           subscribed to. On the direct lane the server stores them and the
 *           app leaves the real FCM topics; off the lane nothing changes.
 *   send    sendFcm (football/notify.ts, the one door of every sport's pushes)
 *           also calls deliverDirect(): the devices whose declared topics
 *           satisfy the condition get the push by token, same payload and
 *           collapse id as the topic copy.
 *   hold    A Modo Estadio session takes a device out of a game by subscribing
 *           its token to the game's mute topic; subscribeTokens / unsubscribeTokens
 *           do that on FCM and on the declared topics alike.
 *   clean   A token FCM reports as gone is forgotten, with all its topics.
 *
 * Storage (server only, no client rule opens it):
 *   push_devices/{key}            what one device declared (key: hash of its token)
 *   push_groups/{group}/p/{shard} the devices of one team, player or game, in
 *                                 packets by key (256 at most): a push reads the
 *                                 packets of the groups its condition names,
 *                                 not one document per device
 *   push_meta/config              { directAll: true } opens the lane to everyone;
 *                                 `direct: true` on a device opens it for that one
 */

import { createHash } from 'crypto';
import { HttpsError } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { admin, db } from './admin-init';
import { sendPushToTokens } from './deliver-delayed-push';
import { ESTADIO_COL } from './football/estadio';
import { FbTopics } from './shared/football/model';
import {
  isDirectTopic, PUSH_DIRECT_MAX_TOPICS, topicGroup, type PushSyncRequest, type PushSyncResponse,
} from './shared/push-direct';
import { spMuteTopic, type SpEstadioSport } from './shared/sport-estadio';
import { SP_ESTADIO_COL } from './sport-estadio';

const DEVICES = 'push_devices';
const GROUPS = 'push_groups';
const CONFIG = 'push_meta/config';
/** A device that declares nothing new is still written this often (it is alive). */
const TOUCH_EVERY_SEC = 24 * 3600;

export interface DirectDevice {
  token: string;
  /** Topics the device declared. */
  topics: string[];
  /** Topics the server holds for it (a Modo Estadio session's mute and hold). */
  held: string[];
  /** Its topics are in the packets: pushes reach it by token. */
  active: boolean;
  /** Set by hand (scripts/avisos-directos.sh): on the lane before it opens to everyone. */
  direct?: boolean;
  platform: 'ios' | 'android' | 'unknown';
  uid: string | null;
  /** Unix seconds. */
  updatedAt: number;
}

export function deviceKey(token: string): string {
  return createHash('sha256').update(token).digest('hex').slice(0, 24);
}

function validToken(token: string): boolean {
  return token.length >= 20 && token.length <= 4096 && !/[\s|]/.test(token);
}

// ── Packets ──────────────────────────────────────────────────────────────────

type Write =
  | { path: string; data: Record<string, unknown>; merge: boolean }
  | { path: string; remove: true };

/** group → the rests of its topics, sorted. */
function byGroup(topics: Iterable<string>): Map<string, string[]> {
  const out = new Map<string, Set<string>>();
  for (const t of topics) {
    const { group, rest } = topicGroup(t);
    const set = out.get(group);
    if (set) set.add(rest); else out.set(group, new Set([rest]));
  }
  return new Map([...out].map(([g, rests]) => [g, [...rests].sort()]));
}

const packetPath = (group: string, key: string) => `${GROUPS}/${group}/p/${key.slice(0, 2)}`;
/** One device in a packet: the rests of its topics of that group, then its token. */
const entry = (rests: string[], token: string) => `${rests.join(',')}|${token}`;

/** The packet writes that take a device from one set of topics to another. Pure. */
export function entryWrites(key: string, token: string, before: Iterable<string>, after: Iterable<string>): Write[] {
  const was = byGroup(before);
  const now = byGroup(after);
  const writes: Write[] = [];
  for (const group of new Set([...was.keys(), ...now.keys()])) {
    const rests = now.get(group);
    if (rests && was.get(group)?.join(',') === rests.join(',')) continue;
    writes.push({
      path: packetPath(group, key), merge: true,
      data: { d: { [key]: rests ? entry(rests, token) : admin.firestore.FieldValue.delete() } },
    });
  }
  return writes;
}

async function commit(writes: Write[]): Promise<void> {
  for (let i = 0; i < writes.length; i += 400) {
    const batch = db.batch();
    for (const w of writes.slice(i, i + 400)) {
      if ('remove' in w) batch.delete(db.doc(w.path));
      else batch.set(db.doc(w.path), w.data, { merge: w.merge });
    }
    await batch.commit();
  }
}

const declared = (d: Pick<DirectDevice, 'topics' | 'held'>) => [...(d.topics ?? []), ...(d.held ?? [])];

/** Everything that removes a device: its packet entries and its document. */
function removalWrites(key: string, d: DirectDevice): Write[] {
  return [...(d.active ? entryWrites(key, d.token, declared(d), []) : []), { path: `${DEVICES}/${key}`, remove: true }];
}

/** Devices of a group: key → token and the rests of its topics there. */
async function loadGroup(group: string): Promise<Map<string, { token: string; rests: string[] }>> {
  const out = new Map<string, { token: string; rests: string[] }>();
  const snap = await db.collection(`${GROUPS}/${group}/p`).get();
  snap.forEach(doc => {
    const d = (doc.data() as { d?: Record<string, string> }).d ?? {};
    for (const [key, value] of Object.entries(d)) {
      const cut = typeof value === 'string' ? value.lastIndexOf('|') : -1;
      if (cut < 0) continue;
      out.set(key, { token: value.slice(cut + 1), rests: value.slice(0, cut).split(',') });
    }
  });
  return out;
}

// ── Conditions ───────────────────────────────────────────────────────────────

export type Cond =
  | { op: 'topic'; name: string }
  | { op: 'not'; x: Cond }
  | { op: 'and' | 'or'; a: Cond; b: Cond };

/**
 * An FCM condition as a tree: `'t' in topics`, `!`, `&&`, `||` and brackets
 * (`&&` binds tighter). null when it is not one. Pure.
 */
export function parseCondition(src: string): Cond | null {
  const tokens: string[] = [];
  const re = /\s*(\|\||&&|!|\(|\)|'[^']+'\s+in\s+topics)/gy;
  let at = 0;
  for (let m = re.exec(src); m; m = re.exec(src)) { tokens.push(m[1]); at = re.lastIndex; }
  if (src.slice(at).trim() || !tokens.length) return null;
  let i = 0;
  const unary = (): Cond | null => {
    const t = tokens[i++];
    if (t === '!') { const x = unary(); return x && { op: 'not', x }; }
    if (t === '(') { const x = or(); return tokens[i++] === ')' ? x : null; }
    const m = t ? /^'([^']+)'/.exec(t) : null;
    return m ? { op: 'topic', name: m[1] } : null;
  };
  const chain = (next: () => Cond | null, sign: string, op: 'and' | 'or') => (): Cond | null => {
    let a = next();
    while (a && tokens[i] === sign) { i++; const b = next(); a = b && { op, a, b }; }
    return a;
  };
  const and = chain(unary, '&&', 'and');
  const or: () => Cond | null = chain(and, '||', 'or');
  const tree = or();
  return tree && i === tokens.length ? tree : null;
}

function topicsOf(c: Cond, out: string[] = []): string[] {
  if (c.op === 'topic') out.push(c.name);
  else if (c.op === 'not') topicsOf(c.x, out);
  else { topicsOf(c.a, out); topicsOf(c.b, out); }
  return out;
}

/** Does a device holding `has` satisfy the condition? Pure. */
export function satisfies(c: Cond, has: ReadonlySet<string>): boolean {
  if (c.op === 'topic') return has.has(c.name);
  if (c.op === 'not') return !satisfies(c.x, has);
  return c.op === 'and' ? satisfies(c.a, has) && satisfies(c.b, has) : satisfies(c.a, has) || satisfies(c.b, has);
}

// ── Send ─────────────────────────────────────────────────────────────────────

/**
 * Deliver a push, by token, to the devices on the direct lane whose declared
 * topics satisfy `condition`. Returns how many got it. Costs one small query
 * per group the condition names; a condition on the previous provider's topics
 * costs nothing.
 */
export async function deliverDirect(
  condition: string,
  copy: { title: string; body: string },
  data: Record<string, string>,
  dedupId: string,
  label: string,
): Promise<number> {
  const tree = parseCondition(condition);
  if (!tree) {
    logger.warn('Avisos directos: condition not understood', { condition });
    return 0;
  }
  const groups = [...new Set(topicsOf(tree).filter(isDirectTopic).map(t => topicGroup(t).group))];
  if (!groups.length) return 0;
  const loaded = await Promise.all(groups.map(loadGroup));
  const devices = new Map<string, { token: string; has: Set<string> }>();
  groups.forEach((group, i) => {
    for (const [key, e] of loaded[i]) {
      let d = devices.get(key);
      if (!d) devices.set(key, d = { token: e.token, has: new Set() });
      for (const rest of e.rests) d.has.add(rest ? `${group}_${rest}` : group);
    }
  });
  const tokens = [...devices.values()].filter(d => satisfies(tree, d.has)).map(d => d.token);
  if (!tokens.length) return 0;
  const res = await sendPushToTokens(tokens, copy, data, dedupId, `${label}-direct`.slice(0, 50));
  logger.info(`📬 ${data.type ?? 'push'} directo a ${res.ok} teléfono(s)`, { matchId: data.matchId, type: data.type });
  if (res.gone.length) {
    await forgetTokens(res.gone).catch(err => logger.warn('Avisos directos: could not forget gone devices', { err: String(err) }));
  }
  return res.ok;
}

/** Forget devices whose token FCM no longer knows (app removed). */
async function forgetTokens(tokens: string[]): Promise<void> {
  const keys = [...new Set(tokens)].map(deviceKey);
  const writes: Write[] = [];
  for (let i = 0; i < keys.length; i += 100) {
    const slice = keys.slice(i, i + 100);
    const snaps = await db.getAll(...slice.map(k => db.doc(`${DEVICES}/${k}`)));
    snaps.forEach((s, j) => { if (s.exists) writes.push(...removalWrites(slice[j], s.data() as DirectDevice)); });
  }
  await commit(writes);
  logger.info(`Avisos directos: ${keys.length} device(s) gone, forgotten`);
}

// ── Topics the server holds for a device ─────────────────────────────────────

async function setHeld(tokens: string[], topic: string, on: boolean): Promise<void> {
  if (!isDirectTopic(topic)) return;
  const unique = [...new Set(tokens)];
  const writes: Write[] = [];
  for (let i = 0; i < unique.length; i += 100) {
    const slice = unique.slice(i, i + 100);
    const snaps = await db.getAll(...slice.map(t => db.doc(`${DEVICES}/${deviceKey(t)}`)));
    snaps.forEach((s, j) => {
      if (!s.exists) return;
      const d = s.data() as DirectDevice;
      const has = (d.held ?? []).includes(topic);
      if (!d.active || has === on) return;
      const held = on ? [...(d.held ?? []), topic] : d.held.filter(t => t !== topic);
      const key = deviceKey(slice[j]);
      writes.push(...entryWrites(key, d.token, declared(d), [...d.topics, ...held]));
      writes.push({ path: `${DEVICES}/${key}`, data: { held }, merge: true });
    });
  }
  await commit(writes);
}

/**
 * Subscribe device tokens to a topic from the server — on FCM, and on the
 * declared topics of the devices on the direct lane. The result is FCM's.
 */
export async function subscribeTokens(tokens: string[], topic: string) {
  const res = await admin.messaging().subscribeToTopic(tokens, topic);
  if (res.failureCount === 0) await setHeld(tokens, topic, true);
  return res;
}

export async function unsubscribeTokens(tokens: string[], topic: string) {
  const res = await admin.messaging().unsubscribeFromTopic(tokens, topic);
  await setHeld(tokens, topic, false).catch(err => logger.warn('Avisos directos: could not release a held topic', { topic, err: String(err) }));
  return res;
}

/** Mute and hold topics of the sessions a token has right now (it joins the lane mid-game). */
async function sessionTopics(token: string, nowSec: number): Promise<string[]> {
  const [fb, sp] = await Promise.all([
    db.collection(ESTADIO_COL).where('token', '==', token).get(),
    db.collection(SP_ESTADIO_COL).where('token', '==', token).get(),
  ]);
  const out: string[] = [];
  fb.forEach(d => {
    const s = d.data() as { matchId?: string; endsAt?: number };
    if (s.matchId && (s.endsAt ?? 0) > nowSec) out.push(FbTopics.mute(s.matchId), FbTopics.hold(s.matchId));
  });
  sp.forEach(d => {
    const s = d.data() as { sport?: SpEstadioSport; gameId?: string; endsAt?: number };
    if (s.sport && s.gameId && (s.endsAt ?? 0) > nowSec) out.push(spMuteTopic(s.sport, s.gameId));
  });
  return [...new Set(out)];
}

// ── Callable ─────────────────────────────────────────────────────────────────

/** Body of the `pushSync` callable. The FCM token is the credential: it only affects its own device. */
export async function handlePushSync(raw: unknown, uid: string | null): Promise<PushSyncResponse> {
  const req = (raw ?? {}) as Partial<PushSyncRequest>;
  const token = String(req.fcmToken ?? '');
  if (!validToken(token)) throw new HttpsError('invalid-argument', 'fcmToken');
  const prevToken = typeof req.prevToken === 'string' && req.prevToken !== token && validToken(req.prevToken) ? req.prevToken : null;
  const topics = [...new Set((Array.isArray(req.topics) ? req.topics : []).map(String).filter(isDirectTopic))]
    .sort().slice(0, PUSH_DIRECT_MAX_TOPICS);

  const key = deviceKey(token);
  const refs = [db.doc(`${DEVICES}/${key}`), db.doc(CONFIG)];
  if (prevToken) refs.push(db.doc(`${DEVICES}/${deviceKey(prevToken)}`));
  const [snap, configSnap, prevSnap] = await db.getAll(...refs);
  const doc = snap.exists ? (snap.data() as DirectDevice) : null;
  const prev = prevSnap?.exists ? (prevSnap.data() as DirectDevice) : null;
  const direct = (configSnap.exists && configSnap.data()?.directAll === true) || doc?.direct === true || prev?.direct === true;
  const nowSec = Math.floor(Date.now() / 1000);

  // Joining the lane: a game it has a session on must stay out of its regular pushes.
  const held = direct && !doc?.active ? await sessionTopics(token, nowSec) : (doc?.held ?? []);
  const writes = entryWrites(key, token, doc?.active ? declared(doc) : [], direct ? [...topics, ...held] : []);
  // FCM gave the device a new token: the old registration goes, its place on the lane stays.
  if (prev && prevToken) writes.push(...removalWrites(deviceKey(prevToken), prev));

  const same = !!doc && !writes.length && doc.active === direct && doc.topics.join(',') === topics.join(',');
  if (!same || nowSec - doc.updatedAt >= TOUCH_EVERY_SEC) {
    writes.push({
      path: `${DEVICES}/${key}`, merge: true,
      data: {
        token, topics, held, active: direct, uid, updatedAt: nowSec,
        platform: req.platform === 'ios' || req.platform === 'android' ? req.platform : 'unknown',
        ...(prev?.direct ? { direct: true } : {}),
      },
    });
  }
  await commit(writes);
  return { ok: true, direct };
}
