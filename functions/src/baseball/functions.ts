/**
 * baseball/functions.ts — Cloud Functions of the baseball backend (MLB, LMB, LMP).
 * Exported from index.ts; nothing deploys until the owner runs scripts/subir-beisbol.sh.
 *
 *   bbPollLive        every 1 min    2 reads a minute (every 30 s) while games are on; nothing otherwise
 *   bbSync            every 15 min   whole-season calendar (1 call per active league), season index + series,
 *                                    computed standings, live gate
 *   bbSyncOdds        every 30 min   market reading of the games still to start in the next 16 h (1 call per league)
 *   bbDaily           daily 10:17    season windows (4 calls)
 *   bbOnDemand        callable       head-to-head, past season
 *   bbAdmin           callable       operator actions (gated by BACKFILL_TOKEN)
 *
 * Every function that talks to the provider binds APISPORTS_BASEBALL_KEY — its own account (not football's or
 * basketball's). Pushes stay off without BB_PUSH_ENABLED=true; Live Activities use the same flags as the other
 * sports (LA_SPORTS_ENABLED, LA_AUTOSTART_ENABLED).
 */

import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { laBaseball } from '../la/live';
import { BACKFILL_TOKEN } from '../diagnostics';
import { APISPORTS_BASEBALL_KEY, bbQuota } from './apisports';
import { dispatchBaseballEvents } from './notify';
import { sweepSportEstadio } from '../sport-estadio';
import { handleOnDemand } from './on-demand';
import { syncOdds } from './odds';
import { pollBaseballLive } from './poll-live';
import { syncStandings } from './standings';
import { firestoreStore, saveQuota } from './store';
import { refreshSeasons, syncCalendar } from './sync';
import { rebuildWinProb } from './winprob';

const REGION = 'us-central1';

export const bbPollLive = onSchedule(
  {
    schedule: 'every 1 minutes',
    timeoutSeconds: 120,
    memory: '512MiB',
    region: REGION,
    retryCount: 0,
    secrets: [APISPORTS_BASEBALL_KEY],
  },
  async () => {
    const store = firestoreStore();
    if (!(await store.acquireLease('poll', 75_000))) return;
    try {
      await pollBaseballLive(store, {
        onEvents: async evs => { await dispatchBaseballEvents(evs); },
        onPoll: (games, first) => laBaseball(games, { deep: first }),
      });
      // Modo Estadio of the three sports: unmute and delete the sessions whose game ended.
      await sweepSportEstadio();
    } finally {
      await store.releaseLease('poll');
    }
  },
);

export const bbSync = onSchedule(
  {
    schedule: 'every 15 minutes',
    timeoutSeconds: 300,
    memory: '1GiB', // the MLB season payload is ~2,500 games
    region: REGION,
    retryCount: 0,
    secrets: [APISPORTS_BASEBALL_KEY],
  },
  async () => {
    const store = firestoreStore();
    const r = await syncCalendar(store);
    await saveQuota(store, bbQuota);
    logger.info('bb sync', { calls: r.calls, leagues: r.leagues, rows: r.rowsWritten });
  },
);

export const bbSyncOdds = onSchedule(
  {
    schedule: 'every 30 minutes',
    timeoutSeconds: 180,
    memory: '512MiB',
    region: REGION,
    retryCount: 0,
    secrets: [APISPORTS_BASEBALL_KEY],
  },
  async () => {
    const store = firestoreStore();
    const r = await syncOdds(store);
    if (r.calls) await saveQuota(store, bbQuota);
    logger.info('bb odds', { calls: r.calls, games: r.games.length });
  },
);

export const bbDaily = onSchedule(
  {
    schedule: '17 10 * * *',
    timeZone: 'Etc/UTC',
    timeoutSeconds: 120,
    memory: '256MiB',
    region: REGION,
    retryCount: 1,
    secrets: [APISPORTS_BASEBALL_KEY],
  },
  async () => {
    const store = firestoreStore();
    await refreshSeasons(store);
    await saveQuota(store, bbQuota);
  },
);

export const bbOnDemand = onCall(
  {
    // Loading a whole season with its game rows (a league out of season) writes about 2,500 documents.
    timeoutSeconds: 120,
    memory: '512MiB',
    region: REGION,
    secrets: [APISPORTS_BASEBALL_KEY],
    invoker: 'public',
    concurrency: 40,
    maxInstances: 10,
  },
  async (req) => handleOnDemand(firestoreStore(), req.data),
);

/**
 * Operator actions. `{ adminToken, action }`:
 *   'seasons'   — refresh the season windows (4 calls)
 *   'sync'      — calendar now (or `leagues: ['22']`, even out of season)
 *   'standings' — recompute `keys` (["22_2026"]) or the dirty ones (no calls)
 *   'odds'      — odds now
 *   'winprob'   — win probability table of `lg` ('mlb' | 'lmb' | 'lmp') up to `season` (one call per season)
 */
export const bbAdmin = onCall(
  {
    timeoutSeconds: 540,
    memory: '1GiB',
    region: REGION,
    secrets: [APISPORTS_BASEBALL_KEY, BACKFILL_TOKEN],
    invoker: 'public',
  },
  async (req) => {
    const token = String(req.data?.adminToken ?? '');
    const expected = BACKFILL_TOKEN.value();
    if (!expected || token !== expected) throw new HttpsError('permission-denied', 'Requires matching adminToken.');
    const store = firestoreStore();
    const action = String(req.data?.action ?? '');
    const list = (v: unknown, re: RegExp) => Array.isArray(v) && v.length <= 10 && v.every(x => re.test(String(x)))
      ? v.map(String) : undefined;
    switch (action) {
      case 'seasons':
        return { ok: true, ...(await refreshSeasons(store)) };
      case 'sync': {
        const r = await syncCalendar(store, { only: list(req.data?.leagues, /^\d+$/) });
        await saveQuota(store, bbQuota);
        return { ok: true, calls: r.calls, leagues: r.leagues, rows: r.rowsWritten };
      }
      case 'standings':
        return { ok: true, ...(await syncStandings(store, { keys: list(req.data?.keys, /^\d+_\d{4}$/) })) };
      case 'odds':
        return { ok: true, ...(await syncOdds(store)) };
      case 'winprob': {
        const lg = String(req.data?.lg ?? '');
        const season = Number(req.data?.season ?? new Date().getUTCFullYear());
        if (!['mlb', 'lmb', 'lmp'].includes(lg) || !Number.isInteger(season)) throw new HttpsError('invalid-argument', 'lg / season');
        const r = await rebuildWinProb(store, lg as 'mlb' | 'lmb' | 'lmp', season);
        await saveQuota(store, bbQuota);
        return { ok: true, ...r };
      }
      default:
        throw new HttpsError('invalid-argument', "action must be 'seasons' | 'sync' | 'standings' | 'odds' | 'winprob'");
    }
  },
);
