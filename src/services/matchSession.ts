/**
 * matchSession.ts — the notification settings of ONE match, known by the
 * server (H2 and H3, docs/NOTIFICACIONES_REGLAS.md).
 *
 * «Notificaciones de este partido» used to live only on the phone: with the
 * app closed the regular topics decided, so a goal the user turned off for
 * this match still arrived, and a match followed with its bell (neither team
 * followed) sent nothing. Now a match with its own settings gets a session on
 * the server with no delay — the same one Modo Estadio uses
 * (functions/src/football/estadio.ts, MATCH_SESSION_DELAY): the device leaves
 * the match's topics and the server sends it, at once, what those settings
 * ask for.
 *
 * Rules:
 *  - a session exists while the match is followed by its bell («Seguir solo
 *    este partido») or has at least one setting of its own, and isn't silenced;
 *  - Modo Estadio on the match replaces it (same session, with a delay); turning
 *    the mode off brings it back with no delay (estadio.ts › stopEstadio);
 *  - silencing the match ends it and leaves the device muted;
 *  - it ends by itself on the server when the match does.
 *
 * Plain module (no React), like estadio.ts. The context calls
 * scheduleMatchSessionSync() whenever a match's settings or its mute change.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { MATCH_SESSION_DELAY } from '../../functions/src/shared/football/estadio';
import {
  EstadioError, estadioCall, estadioPlatform, estadioToken, readEstadioSessions, wantsForMatch,
  type EstadioMatchRef,
} from './estadio';

const KEY = 'analistas_match_sessions_v1';
/** If the server never said when it ends: kickoff is unknown here, so a day. */
const FALLBACK_TTL_SEC = 24 * 3600;

interface MatchSessionLocal {
  /** Unix seconds after which the server has dropped the session for sure. */
  endsAt: number;
  homeTeamId?: string | null;
  awayTeamId?: string | null;
}
type MatchSessions = Record<string, MatchSessionLocal>;

const nowSec = () => Math.floor(Date.now() / 1000);

async function readAll(): Promise<MatchSessions> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const all = (raw ? JSON.parse(raw) : {}) as MatchSessions;
    const live: MatchSessions = {};
    for (const [id, s] of Object.entries(all)) if (s && s.endsAt > nowSec()) live[id] = s;
    return live;
  } catch {
    return {};
  }
}

async function writeAll(next: MatchSessions): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function isMuted(matchId: string): Promise<boolean> {
  const { MUTED_KEY } = await import('../contexts/NotificationPrefsContext');
  const muted = await readJson<unknown>(MUTED_KEY, []);
  return Array.isArray(muted) && muted.map(String).includes(matchId);
}

/** Followed by its bell alone («Seguir solo este partido»): FavoritesContext keeps the list. */
async function isFollowedAlone(matchId: string): Promise<boolean> {
  const { FAVORITES_KEYS } = await import('./football/legacyMigration');
  const ids = await readJson<unknown>(FAVORITES_KEYS.matches, []);
  return Array.isArray(ids) && ids.map(String).includes(matchId);
}

async function hasOwnSettings(matchId: string): Promise<boolean> {
  if (await isFollowedAlone(matchId)) return true;
  const { OVERRIDES_KEY } = await import('../contexts/NotificationPrefsContext');
  const overrides = await readJson<Record<string, Record<string, boolean>>>(OVERRIDES_KEY, {});
  const mine = overrides?.[matchId];
  return !!mine && Object.keys(mine).length > 0;
}

/** The match is followed by its bell (or has settings of its own) and isn't silenced: the server must know. */
export async function needsMatchSession(matchId: string): Promise<boolean> {
  return (await hasOwnSettings(matchId)) && !(await isMuted(matchId));
}

/** Start (or update) the no-delay session. Throws on failure. */
async function startMatchSession(ref: EstadioMatchRef, all: MatchSessions, fcmToken: string): Promise<boolean> {
  const wants = await wantsForMatch(ref);
  const res = await estadioCall({
    action: 'start', matchId: ref.id, fcmToken, delayMin: MATCH_SESSION_DELAY, platform: estadioPlatform(), ...wants,
  });
  if (!res.active) return false;
  all[ref.id] = { endsAt: res.endsAt ?? nowSec() + FALLBACK_TTL_SEC, homeTeamId: ref.homeTeamId ?? null, awayTeamId: ref.awayTeamId ?? null };
  await writeAll(all);
  return true;
}

/** Modo Estadio ended and the server kept the session with no delay: remember it here. */
export async function keepAsMatchSession(match: EstadioMatchRef, endsAt?: number): Promise<void> {
  const all = await readAll();
  all[match.id] = {
    endsAt: endsAt && endsAt > nowSec() ? endsAt : nowSec() + FALLBACK_TTL_SEC,
    homeTeamId: match.homeTeamId ?? null,
    awayTeamId: match.awayTeamId ?? null,
  };
  await writeAll(all);
}

/** Modo Estadio took over the session (or the match ended): stop tracking it here. */
export async function forgetMatchSession(matchId: string): Promise<void> {
  const all = await readAll();
  if (!(matchId in all)) return;
  delete all[matchId];
  await writeAll(all);
}

/**
 * Bring the server in line with this match's settings: start (or update) the
 * no-delay session, or end it. Never throws; a failure is retried at the
 * next change.
 */
export async function syncMatchSession(match: EstadioMatchRef): Promise<void> {
  try {
    // Modo Estadio already carries the settings (refreshEstadioWants).
    if (match.id in (await readEstadioSessions())) {
      await forgetMatchSession(match.id);
      return;
    }
    const all = await readAll();
    const need = await needsMatchSession(match.id);
    if (!need && !(match.id in all)) return;
    const fcmToken = await estadioToken();
    const known = all[match.id];
    const ref: EstadioMatchRef = {
      id: match.id,
      homeTeamId: match.homeTeamId ?? known?.homeTeamId ?? null,
      awayTeamId: match.awayTeamId ?? known?.awayTeamId ?? null,
    };
    if (need) {
      await startMatchSession(ref, all, fcmToken);
      return;
    }
    // No settings left, or the match was silenced (then it stays muted).
    await estadioCall({ action: 'stop', matchId: match.id, fcmToken, keepMuted: await isMuted(match.id) });
    delete all[match.id];
    await writeAll(all);
  } catch (err) {
    // The match is over: nothing to keep.
    if (err instanceof EstadioError && err.code === 'match-finished') await forgetMatchSession(match.id);
  }
}

/**
 * The match screen opened: if this match should have a session and the phone
 * has none on record (the start failed: no signal, no permission yet), try again.
 */
export async function ensureMatchSession(match: EstadioMatchRef): Promise<void> {
  try {
    if (match.id in (await readAll()) || match.id in (await readEstadioSessions())) return;
    if (await needsMatchSession(match.id)) await syncMatchSession(match);
  } catch {
    // Next time the screen opens.
  }
}

const timers = new Map<string, ReturnType<typeof setTimeout>>();

/** syncMatchSession() a moment later: a burst of toggles becomes one call (and storage is written by then). */
export function scheduleMatchSessionSync(match: EstadioMatchRef, delayMs = 700): void {
  const prev = timers.get(match.id);
  if (prev) clearTimeout(prev);
  timers.set(match.id, setTimeout(() => {
    timers.delete(match.id);
    syncMatchSession(match).catch(() => {});
  }, delayMs));
}

/** The device followed a team, marked a rival, flipped a toggle: tell every match session. */
export async function refreshMatchSessionsNow(): Promise<void> {
  const all = await readAll();
  const ids = Object.keys(all);
  if (!ids.length) return;
  const fcmToken = await estadioToken().catch(() => null);
  if (!fcmToken) return;
  for (const matchId of ids) {
    const s = all[matchId];
    const wants = await wantsForMatch({ id: matchId, homeTeamId: s.homeTeamId, awayTeamId: s.awayTeamId });
    const res = await estadioCall({ action: 'refresh', matchId, fcmToken, ...wants }).catch(() => null);
    if (res && !res.active) await forgetMatchSession(matchId);
  }
}

/**
 * The user silenced the match: end its session, the device stays muted. Called
 * right away (also from a notification button, with the app in the
 * background), so it doesn't wait for the stored mute list.
 */
export async function stopMatchSessionBecauseMuted(matchId: string): Promise<void> {
  const all = await readAll();
  if (!(matchId in all)) return;
  try {
    const fcmToken = await estadioToken();
    await estadioCall({ action: 'stop', matchId, fcmToken, keepMuted: true });
  } catch {
    // Offline: the server session lapses by itself at the end of the match.
  }
  delete all[matchId];
  await writeAll(all);
}

/**
 * The user un-silenced a match that has settings of its own: the device keeps
 * its mute topic and the session takes over (no gap where the regular pushes
 * would ignore those settings). Resolves false when there's no session to
 * start, or it failed: then the caller unmutes as usual.
 */
export async function resumeMatchSessionAfterUnmute(match: EstadioMatchRef): Promise<boolean> {
  try {
    if (!(await hasOwnSettings(match.id))) return false;
    if (match.id in (await readEstadioSessions())) return false;
    return await startMatchSession(match, await readAll(), await estadioToken());
  } catch {
    return false;
  }
}
