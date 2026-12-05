/**
 * nfl/functions.ts
 *
 * Cloud Functions of the NFL backend. NOT exported from index.ts yet: nothing
 * here deploys until the owner adds the line documented in
 * docs/NFL_SERVIDOR.md («Cómo encenderlo»).
 *
 *   nflPollLive      every 1 min    up to 12 score polls a minute (paced by the day's budget) while games are in
 *                                   play; plays when the score moves; team stats every minute, player stats
 *                                   every 2 min (2 and 4 when the budget is short); final detail;
 *                                   N1 reminders and pre-game injury reads (inactives)
 *   nflSync          every 10 min   whole-season calendar (1 call), season index, live gate, detail repair,
 *                                   standings of the dirty seasons, aggregates of the dirty seasons (no calls)
 *   nflSyncOdds      2 times a day  market reading of the games of the next 7 days (1 call per game)
 *   nflDaily         daily 10:17    injury reports of the 32 teams + standings; on Tuesdays also rosters
 *                                   and provider season totals (32 + 32 calls); aggregates rebuilt
 *   nflOnDemand      callable       team + roster + injuries, head-to-head, missing detail, player bio, past season
 *   nflAdmin         callable       operator actions (gated by BACKFILL_TOKEN)
 *
 * Every function that talks to the provider binds APISPORTS_NFL_KEY — the NFL
 * subscription, apart from football's APISPORTS_KEY and basketball's
 * APISPORTS_BASKETBALL_KEY.
 */

import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { laNfl } from '../la/live';
import { NFL_COL } from '../shared/nfl/model';
import { BACKFILL_TOKEN } from '../diagnostics';
import { rebuildSeason } from './aggregates';
import { APISPORTS_NFL_KEY, nflQuota } from './apisports';
import { dispatchNflEvents } from './notify';
import { sweepSportEstadio } from '../sport-estadio';
import { handleOnDemand } from './on-demand';
import { syncOdds } from './odds';
import { pollNflLive } from './poll-live';
import { clearDirty, firestoreStore, readDirty, saveQuota, type NflStore } from './store';
import {
  backfillDetails,
  currentRoundKey,
  isActive,
  loadWindow,
  syncCalendar,
  syncInjuries,
  syncPlayerSeasonTotals,
  syncRosters,
  syncStandings,
} from './sync';
import { NFL_TEAM_IDS } from './teams';

const REGION = 'us-central1';

async function rebuildDirty(store: NflStore): Promise<string[]> {
  const seasons = await readDirty(store, 'aggDirty');
  for (const s of seasons) await rebuildSeason(store, s);
  await clearDirty(store, 'aggDirty', seasons);
  return seasons;
}

export const nflPollLive = onSchedule(
  {
    schedule: 'every 1 minutes',
    timeoutSeconds: 120,
    memory: '512MiB',
    region: REGION,
    retryCount: 0, // the next minute's run supersedes a failed one
    secrets: [APISPORTS_NFL_KEY],
  },
  async () => {
    const store = firestoreStore();
    // A slow run must not overlap the next minute's.
    if (!(await store.acquireLease('poll', 75_000))) return;
    try {
      await pollNflLive(store, {
        onEvents: async evs => { await dispatchNflEvents(evs); },
        onPoll: (games, first) => laNfl(games, { deep: first }),
      });
      // Modo Estadio of the three sports: unmute and delete the sessions whose game ended.
      await sweepSportEstadio();
    } finally {
      await store.releaseLease('poll');
    }
  },
);

export const nflSync = onSchedule(
  {
    schedule: 'every 10 minutes', // a moved kick-off or a wrong status reaches the live gate within 10 min
    timeoutSeconds: 300,
    memory: '1GiB', // the season payload (~330 games) plus the aggregates rebuild
    region: REGION,
    retryCount: 0,
    secrets: [APISPORTS_NFL_KEY],
  },
  async () => {
    const store = firestoreStore();
    const r = await syncCalendar(store);
    const st = await syncStandings(store);
    const agg = await rebuildDirty(store);
    await saveQuota(store, nflQuota);
    logger.info('nfl sync', {
      calls: r.calls + st.calls, skipped: r.skipped, rows: r.rowsWritten, repaired: r.finalsRepaired.length,
      standings: st.seasons, aggregates: agg,
    });
  },
);

export const nflSyncOdds = onSchedule(
  {
    // 13:07 and 21:07 UTC: before the day's reading moves and before the evening games.
    schedule: '7 13,21 * * *',
    timeZone: 'Etc/UTC',
    timeoutSeconds: 180,
    memory: '512MiB',
    region: REGION,
    retryCount: 0,
    secrets: [APISPORTS_NFL_KEY],
  },
  async () => {
    const store = firestoreStore();
    const win = await loadWindow(store);
    if (!isActive(win, store.now())) return;
    const r = await syncOdds(store);
    await saveQuota(store, nflQuota);
    logger.info('nfl odds', { calls: r.calls, games: r.games.length });
  },
);

export const nflDaily = onSchedule(
  {
    // After the last game of a US night (~04:30 UTC) and before the next day's reports.
    schedule: '17 10 * * *',
    timeZone: 'Etc/UTC',
    timeoutSeconds: 540,
    memory: '1GiB',
    region: REGION,
    retryCount: 1,
    secrets: [APISPORTS_NFL_KEY],
  },
  async () => {
    const store = firestoreStore();
    const win = await loadWindow(store);
    if (!isActive(win, store.now())) return;
    const index = await store.get(`${NFL_COL.seasonIndex}/${win.season}`);
    const round = currentRoundKey(index as never, Math.floor(store.now() / 1000));
    let calls = (await syncInjuries(store, NFL_TEAM_IDS, round)).calls;
    calls += (await syncStandings(store, { seasons: [win.season] })).calls;
    if (new Date(store.now()).getUTCDay() === 2) {
      // Tuesday: the week's games are over (Monday night) and the rosters move.
      calls += (await syncRosters(store, win.season)).calls;
      calls += (await syncPlayerSeasonTotals(store, win.season)).calls;
    }
    await rebuildSeason(store, win.season);
    await saveQuota(store, nflQuota);
    logger.info('nfl daily', { calls, round });
  },
);

/**
 * Data a screen needs the first time it opens (see on-demand.ts). Public,
 * like fbOnDemand and bkOnDemand.
 */
export const nflOnDemand = onCall(
  {
    timeoutSeconds: 60,
    memory: '512MiB',
    region: REGION,
    secrets: [APISPORTS_NFL_KEY],
    invoker: 'public',
    concurrency: 40,
    maxInstances: 10,
  },
  async (req) => handleOnDemand(firestoreStore(), req.data),
);

/**
 * Operator actions. `{ adminToken, action }`:
 *   'sync'       — calendar of the current season now (even out of season)
 *   'standings'  — standings of the current season
 *   'details'    — final detail of every finished regular / post-season game without one
 *                  (`limit`, default 300; ~570 calls for 2026 at early December), then aggregates
 *   'rosters'    — rosters of the 32 teams (32 calls)
 *   'injuries'   — injury reports of the 32 teams (32 calls)
 *   'totals'     — provider season totals of the current season (32 calls)
 *   'history'    — provider season totals of the three previous seasons (96 calls, once a season)
 *   'odds'       — odds of the next 7 days now
 *   'aggregates' — team ranks, player totals, leaders and depth charts (no calls)
 * Used right after the first deploy to fill Firestore without waiting for the schedules.
 */
export const nflAdmin = onCall(
  {
    timeoutSeconds: 540,
    memory: '1GiB',
    region: REGION,
    secrets: [APISPORTS_NFL_KEY, BACKFILL_TOKEN],
    invoker: 'public',
  },
  async (req) => {
    const token = String(req.data?.adminToken ?? '');
    const expected = BACKFILL_TOKEN.value();
    if (!expected || token !== expected) throw new HttpsError('permission-denied', 'Requires matching adminToken.');
    const store = firestoreStore();
    const action = String(req.data?.action ?? '');
    const { season } = await loadWindow(store);
    const done = async <T>(r: T) => { await saveQuota(store, nflQuota); return { ok: true, ...r }; };
    switch (action) {
      case 'sync': {
        const r = await syncCalendar(store, { force: true });
        return done({ calls: r.calls, rows: r.rowsWritten, repaired: r.finalsRepaired });
      }
      case 'standings':
        return done(await syncStandings(store, { seasons: [season] }));
      case 'details': {
        const limit = Math.min(400, Math.max(1, Number(req.data?.limit) || 300));
        const r = await backfillDetails(store, season, { limit });
        await rebuildSeason(store, season);
        return done(r);
      }
      case 'rosters':
        return done(await syncRosters(store, season));
      case 'injuries': {
        const index = await store.get(`${NFL_COL.seasonIndex}/${season}`);
        const r = await syncInjuries(store, NFL_TEAM_IDS, currentRoundKey(index as never, Math.floor(store.now() / 1000)));
        return done({ calls: r.calls });
      }
      case 'totals':
        return done(await syncPlayerSeasonTotals(store, season));
      case 'history': {
        let calls = 0;
        for (const y of [1, 2, 3].map(k => String(Number(season) - k))) calls += (await syncPlayerSeasonTotals(store, y)).calls;
        return done({ calls });
      }
      case 'odds':
        return done(await syncOdds(store));
      case 'aggregates':
        return done(await rebuildSeason(store, season));
      default:
        throw new HttpsError('invalid-argument',
          "action must be 'sync' | 'standings' | 'details' | 'rosters' | 'injuries' | 'totals' | 'history' | 'odds' | 'aggregates'");
    }
  },
);
