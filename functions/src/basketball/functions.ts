/**
 * basketball/functions.ts
 *
 * Cloud Functions of the basketball backend (NBA, NBA Cup final, LNBP).
 * NOT exported from index.ts yet: nothing here deploys until the owner adds
 * the line documented in docs/NBA_SERVIDOR.md («Cómo encenderlo»).
 *
 *   bkPollLive        every 1 min    up to 12 polls a minute (paced by the day's budget) while games are in play;
 *                                    box scores every 30 s
 *   bkSync            every 10 min   whole-season calendar (1 call per league), season index, live gate, box repair
 *   bkSyncStandings   every 10 min   standings of the league-seasons where a game just ended
 *   bkSyncOdds        4 times a day  market reading of upcoming NBA games (1 call)
 *   bkDaily           daily 09:23    season windows (3 calls) + leaders (no calls)
 *   bkOnDemand        callable       team + roster, head-to-head, missing box score, past season
 *   bkAdmin           callable       operator actions (gated by BACKFILL_TOKEN)
 *
 * Every function that talks to the provider binds APISPORTS_BASKETBALL_KEY —
 * a separate account from football's APISPORTS_KEY.
 */

import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { laBasketball } from '../la/live';
import { BACKFILL_TOKEN } from '../diagnostics';
import { APISPORTS_BASKETBALL_KEY, bkQuota } from './apisports';
import { dispatchBasketballEvents } from './notify';
import { sweepSportEstadio } from '../sport-estadio';
import { handleOnDemand } from './on-demand';
import { syncOdds } from './odds';
import { pollBasketballLive } from './poll-live';
import { rebuildLeaders, syncStandings } from './standings';
import { firestoreStore, saveQuota } from './store';
import { backfillBoxes, isActive, refreshSeasons, syncCalendar } from './sync';

const REGION = 'us-central1';

export const bkPollLive = onSchedule(
  {
    schedule: 'every 1 minutes',
    timeoutSeconds: 120,
    memory: '512MiB',
    region: REGION,
    retryCount: 0, // the next minute's run supersedes a failed one
    secrets: [APISPORTS_BASKETBALL_KEY],
  },
  async () => {
    const store = firestoreStore();
    // A slow run must not overlap the next minute's.
    if (!(await store.acquireLease('poll', 75_000))) return;
    try {
      await pollBasketballLive(store, {
        onEvents: async evs => { await dispatchBasketballEvents(evs); },
        onPoll: (games, first) => laBasketball(games, { deep: first }),
      });
      // Modo Estadio of the three sports: unmute and delete the sessions whose game ended.
      await sweepSportEstadio();
    } finally {
      await store.releaseLease('poll');
    }
  },
);

export const bkSync = onSchedule(
  {
    schedule: 'every 10 minutes', // a moved tip-off or a wrong status reaches the live gate within 10 min
    timeoutSeconds: 300,
    memory: '1GiB', // the NBA season payload is ~1.2 MB of JSON
    region: REGION,
    retryCount: 0,
    secrets: [APISPORTS_BASKETBALL_KEY],
  },
  async () => {
    const store = firestoreStore();
    const r = await syncCalendar(store);
    await saveQuota(store, bkQuota);
    logger.info('bk sync', { calls: r.calls, leagues: r.leagues, rows: r.rowsWritten, repaired: r.finalsRepaired.length });
  },
);

export const bkSyncStandings = onSchedule(
  {
    schedule: 'every 10 minutes',
    timeoutSeconds: 120,
    memory: '256MiB',
    region: REGION,
    retryCount: 0,
    secrets: [APISPORTS_BASKETBALL_KEY],
  },
  async () => {
    const store = firestoreStore();
    const r = await syncStandings(store);
    if (r.calls) await saveQuota(store, bkQuota);
  },
);

export const bkSyncOdds = onSchedule(
  {
    // 12:07, 17:07, 21:07 and 23:07 UTC: the readings cluster before NBA tip-offs (~00:00 UTC).
    schedule: '7 12,17,21,23 * * *',
    timeZone: 'Etc/UTC',
    timeoutSeconds: 180,
    memory: '1GiB', // the odds payload of a league is ~3 MB of JSON
    region: REGION,
    retryCount: 0,
    secrets: [APISPORTS_BASKETBALL_KEY],
  },
  async () => {
    const store = firestoreStore();
    const r = await syncOdds(store);
    await saveQuota(store, bkQuota);
    logger.info('bk odds', { calls: r.calls, games: r.games.length });
  },
);

export const bkDaily = onSchedule(
  {
    // After the last NBA game of the night (~07:00 UTC).
    schedule: '23 9 * * *',
    timeZone: 'Etc/UTC',
    timeoutSeconds: 300,
    memory: '512MiB',
    region: REGION,
    retryCount: 1,
    secrets: [APISPORTS_BASKETBALL_KEY],
  },
  async () => {
    const store = firestoreStore();
    const { seasons } = await refreshSeasons(store);
    for (const [leagueId, info] of Object.entries(seasons)) {
      if (isActive(info, store.now())) await rebuildLeaders(store, leagueId, info.season);
    }
    await saveQuota(store, bkQuota);
  },
);

/**
 * Data a screen needs the first time it opens (team + roster, head-to-head,
 * a box score that didn't arrive, a past season). Cached in Firestore with a
 * TTL; see on-demand.ts. Public, like fbOnDemand.
 */
export const bkOnDemand = onCall(
  {
    timeoutSeconds: 60,
    memory: '512MiB',
    region: REGION,
    secrets: [APISPORTS_BASKETBALL_KEY],
    invoker: 'public',
    concurrency: 40,
    maxInstances: 10,
  },
  async (req) => handleOnDemand(firestoreStore(), req.data),
);

/**
 * Operator actions. `{ adminToken, action }`:
 *   'seasons'   — refresh the season windows
 *   'sync'      — calendar of the active leagues now (or `leagues: ['63']` even out of season)
 *   'standings' — standings of `keys` (["12_2026-2027"]) or of the dirty ones
 *   'odds'      — odds snapshot now
 *   'boxes'     — box scores of every finished game of the active seasons without one
 *                 (~40 calls for the NBA at mid-December), then the leaders
 *   'leaders'   — rebuild leaders of the active seasons
 * Used right after the first deploy to fill Firestore without waiting for the schedules.
 */
export const bkAdmin = onCall(
  {
    timeoutSeconds: 540,
    memory: '1GiB',
    region: REGION,
    secrets: [APISPORTS_BASKETBALL_KEY, BACKFILL_TOKEN],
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
        return { ok: true, calls: r.calls, leagues: r.leagues, rows: r.rowsWritten, repaired: r.finalsRepaired };
      }
      case 'standings':
        return { ok: true, ...(await syncStandings(store, { keys: list(req.data?.keys, /^\d+_\d{4}(-\d{4})?$/) })) };
      case 'odds': {
        const r = await syncOdds(store);
        return { ok: true, calls: r.calls, games: r.games };
      }
      case 'boxes': {
        // Box scores of the season played before switch-on (then rebuild the leaders).
        const { seasons } = await refreshSeasons(store);
        const out: Record<string, unknown> = {};
        for (const id of ['12', '63']) {
          const info = seasons[id];
          if (!info || !isActive(info, store.now())) continue;
          out[id] = await backfillBoxes(store, id, info.season);
          await rebuildLeaders(store, id, info.season);
        }
        await saveQuota(store, bkQuota);
        return { ok: true, ...out };
      }
      case 'leaders': {
        const { seasons } = await refreshSeasons(store);
        const out: Record<string, number> = {};
        for (const [id, info] of Object.entries(seasons)) out[id] = await rebuildLeaders(store, id, info.season);
        return { ok: true, players: out };
      }
      default:
        throw new HttpsError('invalid-argument', "action must be 'seasons' | 'sync' | 'standings' | 'odds' | 'boxes' | 'leaders'");
    }
  },
);
