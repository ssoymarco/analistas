/**
 * sport-estadio.ts
 *
 * Modo Estadio for one game of basketball, NFL or baseball, built like
 * football's (football/estadio.ts) but simpler, because these sports have no
 * per-device options beyond their FCM topics:
 *
 *   start  The app calls `spEstadio` with its token, the delay and the topics it
 *          holds for that sport. The token joins the game's mute topic (every
 *          regular push of the game already excludes it) and a session is stored
 *          in `sp_estadio`.
 *   event  dispatchSportEstadio() runs after each batch of regular pushes: each
 *          session of the game gets, by token, every event its topics would have
 *          brought, `delayMin` minutes later through `deliverDelayedPush`.
 *          Reminders and inactives (before the game) go at once.
 *   stop   The session is deleted and the token leaves the mute topic.
 *   end    At the final the session gets a short expiry; sweepSportEstadio()
 *          (called by the three live pollers) unmutes the device and deletes it.
 *
 * A player's big night (basketball `night`) ignores the mute topic, so it is not
 * repeated here. Sessions are server-only: no client rule opens `sp_estadio`.
 */

import { createHash } from 'crypto';
import { HttpsError } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { admin, db } from './admin-init';
import type { DelayedPushPayload } from './deliver-delayed-push';
import {
  SP_ESTADIO_DELAYS, SP_ESTADIO_MAX_TOPICS, SP_ESTADIO_SPORTS, SP_GAME_SPAN_SEC, spMuteTopic,
  type SpEstadioRequest, type SpEstadioResponse, type SpEstadioSport,
} from './shared/sport-estadio';

export const SP_ESTADIO_COL = 'sp_estadio';

const END_GRACE_SEC = 120;
const TOKENS_PER_TASK = 400;
/** Kinds that happen before the game: nothing to spoil, they go at once. */
const PRE_GAME = new Set(['reminder', 'inactives']);
/** Kinds that already skip the mute topic (they reach the device by topic). */
const IGNORE_MUTE = new Set(['night']);

export interface SpEstadioSession {
  sport: SpEstadioSport;
  gameId: string;
  token: string;
  delayMin: number;
  topics: string[];
  platform: string;
  uid: string | null;
  startedAt: number;
  endsAt: number;
  updatedAt: number;
}

/** What the three sports' events have in common (BkEvent, NflEvent, BbEvent). */
export interface SpEvent {
  kind: string;
  gameId: string;
  title: string;
  body: string;
  topics: string[];
  require?: string;
  exclude?: string[];
  dedupId: string;
  data: Record<string, string>;
}

export function spSessionId(sport: SpEstadioSport, gameId: string, token: string): string {
  return `${sport}_${gameId}_${createHash('sha256').update(token).digest('hex').slice(0, 24)}`;
}

/** Would a device holding `topics` get this event by its regular condition? */
export function spWants(e: SpEvent, topics: ReadonlySet<string>, sport: SpEstadioSport): boolean {
  if (IGNORE_MUTE.has(e.kind)) return false;
  if (topics.has(spMuteTopic(sport, e.gameId))) return false; // the user muted the game with its bell
  if (!e.topics.some(t => topics.has(t))) return false;
  if (e.require && !topics.has(e.require)) return false;
  if (e.exclude?.some(t => topics.has(t))) return false;
  return true;
}

type Queue = { enqueue: (p: DelayedPushPayload, o: { scheduleDelaySeconds: number; id: string }) => Promise<void> };

function taskId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 499);
}

/** After the regular pushes of a batch: the delayed copies for the game's sessions. */
export async function dispatchSportEstadio(sport: SpEstadioSport, events: SpEvent[], queue?: Queue): Promise<number> {
  const games = [...new Set(events.map(e => e.gameId))];
  if (!games.length) return 0;
  let sent = 0;
  try {
    const nowSec = Math.floor(Date.now() / 1000);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const q: Queue = queue ?? (require('firebase-admin/functions') as typeof import('firebase-admin/functions'))
      .getFunctions().taskQueue<DelayedPushPayload>('deliverDelayedPush');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { sendPushToTokens } = require('./deliver-delayed-push') as typeof import('./deliver-delayed-push');
    for (const gameId of games) {
      const snap = await db.collection(SP_ESTADIO_COL)
        .where('sport', '==', sport).where('gameId', '==', gameId).limit(2000).get();
      if (snap.empty) continue;
      const sessions = snap.docs.map(d => d.data() as SpEstadioSession).filter(s => s.endsAt > nowSec);
      const gameEvents = events.filter(e => e.gameId === gameId);
      for (const e of gameEvents) {
        // Same event, same delay → one task with every token.
        const byDelay = new Map<number, string[]>();
        for (const s of sessions) {
          if (!spWants(e, new Set(s.topics), sport)) continue;
          const d = PRE_GAME.has(e.kind) ? 0 : s.delayMin;
          const list = byDelay.get(d);
          if (list) list.push(s.token); else byDelay.set(d, [s.token]);
        }
        for (const [delayMin, tokens] of byDelay) {
          for (let i = 0; i < tokens.length; i += TOKENS_PER_TASK) {
            const chunk = tokens.slice(i, i + TOKENS_PER_TASK);
            if (delayMin === 0) {
              await sendPushToTokens(chunk, { title: e.title, body: e.body }, e.data, e.dedupId, `${sport}-${e.kind}`);
            } else {
              await q.enqueue(
                { tokens: chunk, title: e.title, body: e.body, data: e.data, dedupId: e.dedupId,
                  changeType: `${sport}-${e.kind}`, matchId: gameId, homeScore: 0, awayScore: 0 },
                { scheduleDelaySeconds: delayMin * 60, id: taskId(`spest_${e.dedupId}_d${delayMin}_${i / TOKENS_PER_TASK}`) },
              ).catch(err => {
                if (!/already[\s_-]?exists/i.test(String(err))) throw err;
              });
            }
            sent += chunk.length;
          }
        }
      }
      // At the final: close the sessions once their last push is out.
      if (gameEvents.some(e => e.kind === 'final')) {
        const batch = db.batch();
        for (const d of snap.docs) {
          const s = d.data() as SpEstadioSession;
          batch.update(d.ref, { endsAt: Math.min(s.endsAt, nowSec + s.delayMin * 60 + END_GRACE_SEC) });
        }
        await batch.commit();
      }
    }
  } catch (err) {
    logger.error('Modo Estadio (sports): dispatch failed', { sport, err: String(err) });
  }
  return sent;
}

/** Unmute and delete the sessions that ended. Cheap: one query, usually empty. */
export async function sweepSportEstadio(nowSec = Math.floor(Date.now() / 1000)): Promise<number> {
  try {
    const snap = await db.collection(SP_ESTADIO_COL).where('endsAt', '<=', nowSec).limit(300).get();
    if (snap.empty) return 0;
    const byTopic = new Map<string, string[]>();
    snap.forEach(d => {
      const s = d.data() as SpEstadioSession;
      if (!s.token || !s.gameId) return;
      const t = spMuteTopic(s.sport, s.gameId);
      const list = byTopic.get(t);
      if (list) list.push(s.token); else byTopic.set(t, [s.token]);
    });
    for (const [topic, tokens] of byTopic) {
      for (let i = 0; i < tokens.length; i += 1000) {
        await admin.messaging().unsubscribeFromTopic(tokens.slice(i, i + 1000), topic)
          .catch(err => logger.warn('Modo Estadio (sports): unmute failed', { topic, err: String(err) }));
      }
    }
    const batch = db.batch();
    snap.forEach(d => batch.delete(d.ref));
    await batch.commit();
    return snap.size;
  } catch (err) {
    logger.warn('Modo Estadio (sports): sweep failed', { err: String(err) });
    return 0;
  }
}

/** Body of the `spEstadio` callable. The FCM token is the credential: it only affects its own device. */
export async function handleSportEstadio(raw: unknown, uid: string | null): Promise<SpEstadioResponse> {
  const req = (raw ?? {}) as Partial<SpEstadioRequest>;
  const sport = req.sport as SpEstadioSport;
  const gameId = String(req.gameId ?? '');
  const token = String(req.fcmToken ?? '');
  if (!(SP_ESTADIO_SPORTS as readonly string[]).includes(String(sport))) throw new HttpsError('invalid-argument', 'sport');
  if (!/^\d{1,12}$/.test(gameId)) throw new HttpsError('invalid-argument', 'gameId');
  if (token.length < 20 || token.length > 4096 || /\s/.test(token)) throw new HttpsError('invalid-argument', 'fcmToken');
  if (req.action !== 'start' && req.action !== 'stop') throw new HttpsError('invalid-argument', 'action');

  const ref = db.doc(`${SP_ESTADIO_COL}/${spSessionId(sport, gameId, token)}`);
  const mute = spMuteTopic(sport, gameId);

  if (req.action === 'stop') {
    const prev = await ref.get();
    await ref.delete();
    // A device the user muted with the game's bell keeps its mute.
    const muted = prev.exists && (prev.data() as SpEstadioSession).topics?.includes(mute);
    if (!muted) {
      const res = await admin.messaging().unsubscribeFromTopic([token], mute);
      if (res.failureCount > 0) throw new HttpsError('unavailable', 'unmute-failed');
    }
    return { ok: true, active: false, delayMin: 0 };
  }

  const delayMin = Number(req.delayMin);
  if (!(SP_ESTADIO_DELAYS as readonly number[]).includes(delayMin)) throw new HttpsError('invalid-argument', 'delayMin');
  const nowSec = Math.floor(Date.now() / 1000);
  const kickoff = Number(req.kickoff);
  if (!Number.isFinite(kickoff) || kickoff < nowSec - SP_GAME_SPAN_SEC[sport] || kickoff > nowSec + 30 * 86400) {
    throw new HttpsError('failed-precondition', 'match-finished');
  }
  const topics = [...new Set((Array.isArray(req.topics) ? req.topics : [])
    .map(String).filter(t => t.startsWith(`${sport}_`) && /^[a-zA-Z0-9_-]{1,100}$/.test(t)))]
    .slice(0, SP_ESTADIO_MAX_TOPICS);

  const prev = await ref.get();
  const session: SpEstadioSession = {
    sport, gameId, token, delayMin, topics,
    platform: req.platform === 'ios' || req.platform === 'android' ? req.platform : 'unknown',
    uid,
    startedAt: prev.exists ? (prev.data() as SpEstadioSession).startedAt : nowSec,
    endsAt: Math.max(kickoff, nowSec) + SP_GAME_SPAN_SEC[sport],
    updatedAt: nowSec,
  };
  // Mute first, session second: between the two the device can only miss a push, never get a spoiler.
  const res = await admin.messaging().subscribeToTopic([token], mute);
  if (res.failureCount > 0) throw new HttpsError('failed-precondition', 'token-rejected');
  try {
    await ref.set(session);
  } catch (err) {
    await admin.messaging().unsubscribeFromTopic([token], mute).catch(() => {});
    throw err;
  }
  return { ok: true, active: true, delayMin, endsAt: session.endsAt };
}
