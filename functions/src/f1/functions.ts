/**
 * f1/functions.ts
 *
 * Cloud Functions of the Formula 1 (Motor) backend. NOT exported from index.ts yet: nothing here deploys until the
 * owner adds the line documented in docs/F1_SERVIDOR.md («Cómo encenderlo»).
 *
 *   f1PollLive   every 1 min    reminders; live classification of the session that runs (4–6 readings a minute),
 *                               flow of the race, retirements; at the end the final tables and the result pushes.
 *                               No session in the next 31 min → no call.
 *   f1Sync       every 30 min   season calendar (1 call: every run during a Grand Prix weekend, every 6 h otherwise),
 *                               results of the finished sessions + repairs, season document, gate. Out of season only
 *                               the next season's calendar, once a day.
 *   f1Daily      daily 07:23    in season: provider standings (2 calls); Mondays the profiles (teams, circuits,
 *                               drivers: ~25 calls); new drivers' profiles; the history of a season that just ended.
 *   f1Admin      callable       operator actions (gated by BACKFILL_TOKEN)
 *
 * No f1OnDemand: the app reads only Firestore (every screen of the prototype comes from the season document, the
 * Grand Prix documents, the flow and the history).
 *
 * Every function that talks to the provider binds APISPORTS_F1_KEY — the Formula 1 subscription, apart from
 * football's APISPORTS_KEY, basketball's and the NFL's.
 */

import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { laF1 } from '../la/live';
import { F1_COL, type F1SeasonDoc } from '../shared/f1/model';
import { BACKFILL_TOKEN } from '../diagnostics';
import { APISPORTS_F1_KEY, f1Quota } from './apisports';
import { dispatchF1Events } from './notify';
import { pollF1Live } from './poll-live';
import { firestoreStore, meta, saveQuota } from './store';
import {
  inSeason,
  loadState,
  rebuildSeason,
  refreshGpHistory,
  syncHistory,
  syncProfiles,
  syncSeason,
  syncStandings,
} from './sync';

const REGION = 'us-central1';

export const f1PollLive = onSchedule(
  {
    schedule: 'every 1 minutes',
    timeoutSeconds: 120,
    memory: '512MiB',
    region: REGION,
    retryCount: 0, // the next minute's run supersedes a failed one
    secrets: [APISPORTS_F1_KEY],
  },
  async () => {
    const store = firestoreStore();
    if (!(await store.acquireLease('poll', 100_000))) return;
    try {
      const r = await pollF1Live(store, {
        onEvents: async evs => { await dispatchF1Events(evs); },
        onSession: (g, s, status, names, first) => laF1(g, s, status, names, { deep: first }),
      });
      if (r.calls || r.events) logger.info('f1 poll', r);
    } finally {
      await store.releaseLease('poll');
    }
  },
);

export const f1Sync = onSchedule(
  {
    schedule: 'every 30 minutes',
    timeoutSeconds: 300,
    memory: '512MiB',
    region: REGION,
    retryCount: 0,
    secrets: [APISPORTS_F1_KEY],
  },
  async () => {
    const store = firestoreStore();
    if (!(await store.acquireLease('sync', 280_000))) return;
    try {
      const r = await syncSeason(store);
      await saveQuota(store, f1Quota);
      if (r.calls) logger.info('f1 sync', r);
    } finally {
      await store.releaseLease('sync');
    }
  },
);

export const f1Daily = onSchedule(
  {
    schedule: '23 7 * * *',
    timeZone: 'Etc/UTC',
    timeoutSeconds: 540,
    memory: '512MiB',
    region: REGION,
    retryCount: 1,
    secrets: [APISPORTS_F1_KEY],
  },
  async () => {
    const store = firestoreStore();
    const st = await loadState(store);
    const nowSec = Math.floor(store.now() / 1000);
    let calls = 0;
    if (st.historyPending) calls += (await syncHistory(store, { years: [st.historyPending] })).calls;
    if (inSeason(st, nowSec)) {
      calls += (await syncStandings(store, st.season)).calls;
      if (new Date(store.now()).getUTCDay() === 1 || !st.profilesAt) calls += (await syncProfiles(store, st.season)).calls;
      else {
        // A driver who runs for the first time gets his «Trayectoria» the next morning.
        const doc = (await store.get(`${F1_COL.season}/${st.season}`)) as F1SeasonDoc | null;
        const missing = Object.entries(doc?.drivers ?? {}).filter(([, d]) => d.t && !d.pf).map(([id]) => id).slice(0, 10);
        if (missing.length) calls += (await syncProfiles(store, st.season, { only: missing })).calls;
      }
      await rebuildSeason(store, st.season);
    }
    await saveQuota(store, f1Quota);
    if (calls) logger.info('f1 daily', { calls });
  },
);

/**
 * Operator actions. `{ adminToken, action }`:
 *   'sync'      — calendar and every finished session not read yet (`limit` calls, default 400; ~250 for all of 2026)
 *   'standings' — the provider's championship order (2 calls)
 *   'profiles'  — teams, circuits and the season's drivers (~25 calls)
 *   'history'   — previous seasons not stored yet (~45 calls each; `limit`, default 700; ~640 for 2012-2025), then
 *                 «last year» and «winners at this circuit» of the current Grand Prix documents
 *   'rebuild'   — season document and the history of the Grand Prix documents again (no calls)
 * Used right after the first deploy to fill Firestore without waiting for the schedules.
 */
export const f1Admin = onCall(
  {
    timeoutSeconds: 540,
    memory: '1GiB',
    region: REGION,
    secrets: [APISPORTS_F1_KEY, BACKFILL_TOKEN],
    invoker: 'public',
  },
  async (req) => {
    const token = String(req.data?.adminToken ?? '');
    const expected = BACKFILL_TOKEN.value();
    if (!expected || token !== expected) throw new HttpsError('permission-denied', 'Requires matching adminToken.');
    const store = firestoreStore();
    const action = String(req.data?.action ?? '');
    const { season } = await loadState(store);
    const limit = Number(req.data?.limit) || undefined;
    const done = async <T extends object>(r: T) => { await saveQuota(store, f1Quota); return { ok: true, ...r }; };
    switch (action) {
      case 'sync': {
        const r = await syncSeason(store, { force: true, limit: Math.min(600, limit ?? 400) });
        return done({ calls: r.calls, season: r.season, read: r.sessionsRead.length, gps: r.gpsWritten.length });
      }
      case 'standings': {
        const r = await syncStandings(store, season);
        await rebuildSeason(store, season);
        return done(r);
      }
      case 'profiles': {
        const r = await syncProfiles(store, season);
        await rebuildSeason(store, season);
        return done(r);
      }
      case 'history':
        return done(await syncHistory(store, { limit: Math.min(900, limit ?? 700) }));
      case 'rebuild': {
        await rebuildSeason(store, season);
        const gps = await refreshGpHistory(store, season);
        await store.set([{ path: meta('rebuilt'), data: { at: Math.floor(store.now() / 1000) } }]);
        return done({ calls: 0, gps });
      }
      default:
        throw new HttpsError('invalid-argument', "action must be 'sync' | 'standings' | 'profiles' | 'history' | 'rebuild'");
    }
  },
);
