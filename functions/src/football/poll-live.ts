/**
 * football/poll-live.ts
 *
 * The live engine. Scheduled every minute; inside one invocation it polls
 * `/fixtures?live=all` (one call for every live match) several times. At
 * least as often as it always did:
 *
 *   top league live (popularity ≥ 75: Liga MX, Premier, LaLiga, MLS, UCL…) → every 15 s
 *   priority league live (≥ 20)                                         → every 30 s
 *   only minor leagues live                                             → every 60 s
 *   nothing live or about to start                                      → no API call
 *
 * and faster when the day's calls allow it (owner decision of 5-dic-2026: use
 * the account to the limit): up to every 5 s (top), 10 s (priority) and 15 s
 * (minor). `pacedPolls` spends what is left of the day over the match time
 * still to come, after keeping what the app's on-demand requests, the
 * fixtures sync and the enrichment need (FB_PACE). A data point reaches the
 * phone at most one poll after the provider publishes it.
 *
 * Modo Estadio keeps its timing: polling faster finds an event earlier, so its
 * delayed copies wait that much longer (`estadioExtraSec`) and arrive, on
 * average, when they did with the old cadence.
 *
 * Per poll:
 *   1. live feed (1 call) + re-fetch of matches that just left the feed
 *      (finished/abandoned — 1 call per 20). A match that left the feed while
 *      still "in play" by id is re-checked every 15 s for 4 minutes (it is
 *      nearly always over and its final is about to show), then once a
 *      minute, and from 15 minutes on (storm suspension) every 5 min for up
 *      to 3 h, so its final whistle still gets a push.
 *   2. diff vs snapshot → changes → push notifications, sent at once
 *   3. write changed rows to fb_matches; Live Activities updates
 * Once per invocation (first poll):
 *   4. pre-match reminders (Firestore query, no API call)
 *   5. detail enrichment (events/lineups/stats/ratings) for priority matches
 *      via /fixtures?ids= (≤20 per call), "lineups confirmed" pushes (team +
 *      followed players), and post-final settle passes (+2/5/10/20 min) that
 *      pick up late events (stoppage-time scorer, post-whistle red card).
 */

import { cleanDetail } from './photo-filler';
import * as logger from 'firebase-functions/logger';
import { db } from '../admin-init';
import type { FbMatchDetailDoc, FbMatchDoc, FbPressure } from '../shared/football/model';
import { afGet, quotaState } from './apisports';
import { isGhostLive } from './late-finals';
import type { AfFixtureFull } from './apisports-types';
import {
  detectChanges, detectReminders, emptyEntry, isKnockoutRound, REMINDER_WINDOW_SEC, type FbChange, type Snapshot, type UpcomingMatch,
} from './live-detect';
import { sweepEstadioSessions } from './estadio';
import { checkFeedStalls } from './feed-stall';
import { findTie } from './first-leg';
import { openFootballActivityIds, sendLiveActivityUpdates } from './live-activities';
import { laFootballAuto } from '../la/fb';
import {
  compactLiveStats, isFinishedShort, isLiveShort, mapFixtureToDetail, mapFixtureToMatch,
} from './mapping';
import { dispatchFootballChanges, dispatchPlayerLineups } from './notify';
import { FB_PACE, GONE_FAST_SEC, goneRecheckDue, pacedPolls, WATCH_QUIET_SEC, watchedDue } from './pace';
import {
  acquireLease, COL, commitSets, detailWrite, loadGateEntries, loadLiveSnapshot, loadQuota,
  markStandingsDirty, matchWrite, releaseLease, rowHash, saveLiveSnapshot, saveQuota,
  type StoredSnapshot,
} from './store';

const TOP_POPULARITY = 75;
const PRIORITY_POPULARITY = 20;
const DETAIL_EVERY_SEC_TOP = 120;
const DETAIL_EVERY_SEC_PRIORITY = 240;
const LINEUP_CHECK_EVERY_SEC = 300;
const LINEUP_WINDOW_SEC = 75 * 60;
const MAX_DETAIL_BATCHES = 3;
/** Post-final settle passes, seconds after the final whistle. */
const SETTLE_AFTER_SEC = [120, 300, 600, 1200];
/** First-leg lookups per minute (two small Firestore queries each). */
const FIRST_LEG_PER_MINUTE = 10;
/** Matches that left the feed mid-game are forgotten after this long (their re-checks: goneRecheckDue). */
const GONE_MAX_SEC = 3 * 3600;

const HALTED = new Set(['SUSP', 'INT']);


function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

function isInPlayEntry(st: string): boolean {
  return isLiveShort(st) || HALTED.has(st);
}

function todayUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function settleDue(e: { ft?: number; se?: number; pp?: number }, nowSec: number): boolean {
  if (!e.ft || (e.pp ?? 0) < PRIORITY_POPULARITY) return false;
  const done = e.se ?? 0;
  return done < SETTLE_AFTER_SEC.length && nowSec - e.ft >= SETTLE_AFTER_SEC[done];
}

/** Polls to run this minute (0 = skip). Pure — exported for tests. */
export function decideCadence(opts: {
  nowSec: number;
  gate: Array<[number, number, number]>;
  snapshot: Snapshot;
  remainingDay: number;
  minuteOfDay: number;
  /** pacedPolls() of this minute (0: the base cadence). */
  pace?: number;
}): { polls: number; base: number; maxPop: number; enrich: boolean } {
  const { nowSec, gate, snapshot, remainingDay, minuteOfDay } = opts;
  let maxPop = -1;
  for (const [ts, pop] of gate) {
    if (nowSec >= ts - 20 * 60 && nowSec <= ts + 150 * 60) maxPop = Math.max(maxPop, pop);
  }
  let pendingSettle = false;
  for (const e of Object.values(snapshot)) {
    // A match that has just left the feed is most likely over: it keeps its cadence while its
    // «Final» is looked for. After that it is re-checked on its own clock and no longer keeps
    // the fast cadence alive.
    if (isInPlayEntry(e.st) && (!e.g || nowSec - e.g < GONE_FAST_SEC)) maxPop = Math.max(maxPop, e.pp ?? 0);
    if (settleDue(e, nowSec) || (e.g && goneRecheckDue(e, nowSec, true))) pendingSettle = true;
    // A knockout «Final» on hold (H18) is decided by a re-check once a minute.
    if (e.fh) pendingSettle = true;
  }
  if (maxPop < 0 && !pendingSettle) return { polls: 0, base: 0, maxPop, enrich: false };

  const base = maxPop >= TOP_POPULARITY ? 4 : maxPop >= PRIORITY_POPULARITY ? 2 : 1;
  const cap = maxPop >= TOP_POPULARITY ? FB_PACE.maxTop : maxPop >= PRIORITY_POPULARITY ? FB_PACE.maxPriority : FB_PACE.maxMinor;
  let polls = Math.max(base, Math.min(cap, opts.pace ?? 0));
  let enrich = maxPop >= PRIORITY_POPULARITY || pendingSettle;
  // Quota guard — degrade instead of running dry mid-match.
  if (remainingDay < 20) return { polls: 0, base, maxPop, enrich: false };
  if (remainingDay < 100) { polls = minuteOfDay % 2 === 0 ? 1 : 0; enrich = false; }
  else if (remainingDay < 300) { polls = 1; enrich = false; }
  else if (remainingDay < 800) { polls = Math.min(polls, 2); }
  return { polls, base, maxPop, enrich };
}

async function fetchByIds(ids: string[]): Promise<AfFixtureFull[]> {
  const out: AfFixtureFull[] = [];
  for (let i = 0; i < ids.length; i += 20) {
    const chunk = ids.slice(i, i + 20);
    const res = await afGet<AfFixtureFull[]>('/fixtures', { ids: chunk.join('-') });
    out.push(...res);
  }
  return out;
}

/** Scheduled fb_matches rows kicking off within the window (no API call). */
async function loadUpcomingDocs(nowSec: number, windowSec: number): Promise<FbMatchDoc[]> {
  const snap = await db.collection(COL.matches)
    .where('timestamp', '>', nowSec)
    .where('timestamp', '<=', nowSec + windowSec)
    .get();
  return snap.docs
    .map(d => d.data() as FbMatchDoc)
    .filter(d => d.status === 'scheduled' && d.statusShort !== 'PST' && d.statusShort !== 'CANC');
}

function toUpcoming(d: FbMatchDoc): UpcomingMatch {
  return {
    id: String(d.id), timestamp: d.timestamp, homeTeam: d.homeTeam, awayTeam: d.awayTeam,
    league: d.league, leagueId: String(d.leagueId), leagueCountry: d.leagueCountry,
    popularity: d.popularity ?? 0,
  };
}

async function loadPrevPressure(ids: string[]): Promise<Map<string, FbPressure | null>> {
  const m = new Map<string, FbPressure | null>();
  if (!ids.length) return m;
  const snaps = await db.getAll(...ids.map(id => db.doc(`${COL.details}/${id}`)));
  snaps.forEach((s, i) => m.set(ids[i], (s.exists ? (s.data() as FbMatchDetailDoc).pressure : null) ?? null));
  return m;
}

/** Map rows (keeping the clock anchor stable); queue writes for changed ones. */
function mapRows(fixtures: AfFixtureFull[], store: StoredSnapshot, nowSec: number) {
  const writes: Array<{ path: string; data: Record<string, unknown> }> = [];
  const docs: FbMatchDoc[] = [];
  for (const f of fixtures) {
    const id = String(f.fixture.id);
    const entry = store.matches[id];
    const prevClock = entry?.lc ? { periodStartedAt: entry.lc[0], periodMinuteOffset: entry.lc[1] } : null;
    const doc = mapFixtureToMatch(f, { nowSec, prevClock });
    // Stats come from the enrichment pass (every 2-4 min); the row keeps the
    // last ones in between so the Live Activity state doesn't flicker.
    if (entry?.ls) doc.liveStats = entry.ls;
    // The first leg found when the match showed up (first-leg.ts): the Live Activity reads it from here.
    if (entry?.fl) doc.firstLeg = { home: entry.fl[0], away: entry.fl[1] };
    // «Final» on hold (H18): the row says since when, and says so again (null) once it is over —
    // rows are merged, an absent field would leave the old value.
    if (entry?.fh) doc.finalHoldAt = entry.fh;
    else if (entry?.f.r90) doc.finalHoldAt = null;
    docs.push(doc);
    if (entry) {
      if (doc.liveClock) entry.lc = [doc.liveClock.periodStartedAt, doc.liveClock.periodMinuteOffset];
      else delete entry.lc;
    }
    const hash = rowHash(doc);
    if (store.fp[id] === hash) continue;
    store.fp[id] = hash;
    writes.push(matchWrite(doc));
  }
  return { writes, docs };
}

function prune(store: StoredSnapshot, nowSec: number): void {
  for (const [id, e] of Object.entries(store.matches)) {
    const age = nowSec - e.ts;
    const stale =
      (isFinishedShort(e.st) && age > 4 * 3600 && !settleDue(e, nowSec)) ||
      (e.g !== undefined && nowSec - e.g > GONE_MAX_SEC) ||
      (!isInPlayEntry(e.st) && !isFinishedShort(e.st) && age > 6 * 3600) ||
      age > 24 * 3600;
    if (stale) {
      delete store.matches[id];
      delete store.fp[id];
      delete store.enrichedAt[id];
    }
  }
  for (const id of Object.keys(store.fp)) if (!store.matches[id]) delete store.fp[id];
  for (const id of Object.keys(store.enrichedAt)) if (!store.matches[id]) delete store.enrichedAt[id];
}

export async function pollFootballLive(): Promise<void> {
  if (!(await acquireLease('poll', 75_000))) {
    logger.warn('fbPollLive: previous invocation still running — skipping');
    return;
  }
  const startedMs = Date.now();
  const callsBefore = quotaState.callsThisInstance;
  try {
    const [gate, quota, store] = await Promise.all([loadGateEntries(), loadQuota(), loadLiveSnapshot()]);
    const nowSec0 = Math.floor(startedMs / 1000);
    const sameDay = quota && todayUtc(quota.at) === todayUtc(startedMs);
    const remaining = sameDay ? quota!.remainingDay : Number.POSITIVE_INFINITY;
    const minuteOfDay = Math.floor((startedMs % 86_400_000) / 60_000);
    const pace = pacedPolls({ nowSec: nowSec0, gate, remainingDay: remaining });
    const cadence = decideCadence({ nowSec: nowSec0, gate, snapshot: store.matches, remainingDay: remaining, minuteOfDay, pace });
    if (cadence.polls === 0) {
      logger.debug('fbPollLive: idle', { maxPop: cadence.maxPop, remaining });
      // Live Activities still need their orphan catch-up + TTL sweep.
      await sendLiveActivityUpdates([], { deepPass: true });
      await sweepEstadioSessions();
      return;
    }

    const intervalMs = Math.floor(60_000 / cadence.polls);
    // Modo Estadio: an event found sooner than the old cadence would have found it (half a poll gap earlier, on
    // average) waits that much longer, so the delayed copies keep their timing.
    const estadioExtraSec = cadence.base > 0 && cadence.polls > cadence.base
      ? Math.round((60 / cadence.base - 60 / cadence.polls) / 2) : 0;
    let totalChanges = 0;
    for (let i = 0; i < cadence.polls; i++) {
      // A slow minute must not run into the next one (its lease would skip a whole minute).
      if (i > 0 && Date.now() - startedMs > 52_000) break;
      const pollStart = Date.now();
      const nowSec = Math.floor(pollStart / 1000);
      try {
        totalChanges += await runPoll(store, nowSec, {
          enrich: i === 0 && cadence.enrich, firstOfMinute: i === 0, estadioExtraSec,
          // Same quota guard as the enrichment: nothing extra when the day runs short.
          watch: i === 0 && remaining >= 300,
        });
      } catch (err) {
        logger.error(`fbPollLive: poll ${i + 1}/${cadence.polls} failed`, { err: String(err) });
      }
      if (i < cadence.polls - 1) {
        const wait = intervalMs - (Date.now() - pollStart);
        if (wait > 0) await sleep(wait);
      }
    }
    logger.info('fbPollLive: done', {
      polls: cadence.polls, base: cadence.base, pace, estadioExtraSec, maxPop: cadence.maxPop, changes: totalChanges,
      apiCalls: quotaState.callsThisInstance - callsBefore,
      remainingDay: quotaState.remainingDay, ms: Date.now() - startedMs,
    });
  } finally {
    if (quotaState.observedAt > 0 && Number.isFinite(quotaState.remainingDay)) {
      await saveQuota({ limitDay: quotaState.limitDay, remainingDay: quotaState.remainingDay, at: quotaState.observedAt })
        .catch(() => {});
    }
    await releaseLease('poll').catch(() => {});
  }
}

/** One poll. Returns the number of changes dispatched. */
async function runPoll(
  store: StoredSnapshot,
  nowSec: number,
  opts: { enrich: boolean; firstOfMinute: boolean; estadioExtraSec?: number; watch?: boolean },
): Promise<number> {
  // 1. Live feed + matches missing from it.
  // An old fixture the feed lists as in play for a few minutes (provider glitch) is not a live match.
  const feed = (await afGet<AfFixtureFull[]>('/fixtures', { live: 'all' }))
    .filter(f => !isGhostLive(f.fixture.timestamp, nowSec));
  const inFeed = new Set(feed.map(f => String(f.fixture.id)));
  const missing = Object.entries(store.matches).filter(([id, e]) => !inFeed.has(id) && (isInPlayEntry(e.st) || !!e.fh));
  // Just left the feed → re-fetch now, and again every few seconds while the
  // provider still has it in play by id (goneRecheckDue: most of them are over
  // and their «Final» is about to show). A knockout match level at full time
  // (its «Final» on hold, H18): once a minute, to see whether it goes to extra
  // time — one call for up to 20 of them.
  const refetchIds = missing
    .filter(([, e]) => (e.fh && !isInPlayEntry(e.st)) ? opts.firstOfMinute : goneRecheckDue(e, nowSec, opts.firstOfMinute))
    .map(([id]) => id);
  const refetched = refetchIds.length ? await fetchByIds(refetchIds) : [];
  const fixtures = [...feed, ...refetched];

  // 2. Diff. Keep entries not in this batch (upcoming, gone, recently finished).
  const { changes, next } = detectChanges(fixtures, store.matches, nowSec);
  for (const f of refetched) {
    const e = next[String(f.fixture.id)];
    if (e && isInPlayEntry(e.st)) {
      // Still "in play" but not in the live feed — remember since when.
      const prevE = store.matches[String(f.fixture.id)];
      e.g = prevE?.g ?? nowSec;
      e.gc = nowSec;
    }
  }
  store.matches = { ...store.matches, ...next };

  // What just happened in a match (goal, red card, whistle) goes out now, ahead
  // of the Firestore reads, the detail calls to the provider and the row writes
  // below: on the first poll of the minute those took seconds (owner, 5-dic-2026:
  // another app announced a goal first). The latches are persisted BEFORE
  // sending so a crash mid-dispatch can't re-send. Reminders and lineups, found
  // further down, go out at the end as before.
  const estadioExtraSec = opts.estadioExtraSec ?? 0;
  const sentEarly = changes.length;
  let early: Promise<void> | null = null;
  if (sentEarly) {
    await saveLiveSnapshot(store);
    early = dispatchFootballChanges(changes.slice(), { estadioExtraSec })
      .catch(err => logger.error('fbPollLive: dispatch failed', { err: String(err) }));
  }

  // 4. Reminders + upcoming docs for Live Activities (once per minute).
  let upcomingDocs: FbMatchDoc[] = [];
  /** Knockout matches about to start whose first leg has not been looked up yet. */
  let upcomingLegs: FbMatchDoc[] = [];
  if (opts.firstOfMinute) {
    try {
      // Reminders go up to 30 minutes ahead (H1); Live Activities keep their 16.
      const ahead = await loadUpcomingDocs(nowSec, REMINDER_WINDOW_SEC);
      changes.push(...detectReminders(ahead.map(toUpcoming), store.matches, nowSec));
      upcomingDocs = ahead.filter(d => d.timestamp <= nowSec + 16 * 60);
      upcomingLegs = ahead.filter(d => d.firstLeg === undefined && isKnockoutRound(d.round));
    } catch (err) {
      logger.warn('fbPollLive: upcoming query failed', { err: String(err) });
    }
  }

  // 3. Rows.
  const { writes, docs } = mapRows(fixtures, store, nowSec);

  // Final details for priority matches that just finished come for free in the
  // re-fetch (/fixtures?ids= includes events, lineups, stats, players).
  const detailSources: AfFixtureFull[] = refetched.filter(f =>
    isFinishedShort(f.fixture.status.short) && (store.matches[String(f.fixture.id)]?.pp ?? 0) >= PRIORITY_POPULARITY);

  // 5. Enrichment (first poll of the minute only).
  const lineupPushes: Array<{ f: AfFixtureFull; row: FbMatchDoc }> = [];
  if (opts.enrich) {
    const extra = await enrichment(store, nowSec, changes, lineupPushes);
    detailSources.push(...extra.details);
    for (const f of extra.details) {
      const entry = store.matches[String(f.fixture.id)];
      const stats = compactLiveStats(f);
      if (entry && stats) entry.ls = stats;   // written with the row on the next poll
    }
    const settled = mapRows(extra.settled, store, nowSec);
    writes.push(...settled.writes);
  }
  // Matches below the priority bar that someone has on a Live Activity: the
  // card's strip (possession, shots on target, corners) needs the live
  // statistics, which only the priority matches were getting. One call for up
  // to 20 of them every 4 minutes; only the row's compact stats are kept.
  if (opts.watch) {
    try {
      const due = watchedDue({
        watched: await openFootballActivityIds(), matches: store.matches, enrichedAt: store.enrichedAt,
        nowSec, everySec: DETAIL_EVERY_SEC_PRIORITY, priority: PRIORITY_POPULARITY, isLive: isLiveShort,
      });
      if (due.length) {
        for (const id of due) store.enrichedAt[id] = nowSec;
        for (const f of await fetchByIds(due)) {
          const id = String(f.fixture.id);
          const entry = store.matches[id];
          const stats = compactLiveStats(f);
          if (entry && stats) entry.ls = stats;   // written with the row on the next poll
          // No statistics (yet, or ever: many small leagues have none) → ask again much later.
          else store.enrichedAt[id] = nowSec + WATCH_QUIET_SEC - DETAIL_EVERY_SEC_PRIORITY;
        }
      }
    } catch (err) {
      logger.warn('fbPollLive: watched matches stats failed', { err: String(err) });
    }
  }
  if (detailSources.length) {
    const unique = new Map(detailSources.map(f => [String(f.fixture.id), f]));
    const prevPressure = await loadPrevPressure([...unique.keys()]);
    for (const [id, f] of unique) {
      writes.push(detailWrite(await cleanDetail(mapFixtureToDetail(f, prevPressure.get(id) ?? null))));
      store.enrichedAt[id] = nowSec;
    }
  }

  // The first leg of the knockout matches that just showed up, and of the ones about to start
  // (their Live Activity and the app's header show the aggregate before kick-off). Once per match:
  // the row keeps `firstLeg` (null = looked up, there is none) and the snapshot `fl`. At most
  // FIRST_LEG_PER_MINUTE lookups a minute, the rest wait for the next one. See first-leg.ts.
  if (opts.firstOfMinute) {
    const live = docs.filter(d => !!store.matches[String(d.id)] && store.matches[String(d.id)].fl === undefined && isKnockoutRound(d.round));
    const pending = [...live, ...upcomingLegs.filter(d => !live.some(x => String(x.id) === String(d.id)))]
      .sort((x, y) => (y.popularity ?? 0) - (x.popularity ?? 0))
      .slice(0, FIRST_LEG_PER_MINUTE);
    await Promise.all(pending.map(async d => {
      try {
        const tie = await findTie(d);
        const leg = tie.firstLeg;
        const firstLeg = leg ? { home: leg[0], away: leg[1] } : null;
        const entry = store.matches[String(d.id)];
        if (entry) {
          entry.fl = leg ?? 0;
          if (tie.isFirstLeg) entry.lg = 1;
        }
        d.firstLeg = firstLeg;   // the same object goes to the Live Activities below
        writes.push({ path: `${COL.matches}/${d.id}`, data: { firstLeg } });
      } catch (err) {
        logger.warn('fbPollLive: first leg lookup failed', { id: d.id, err: String(err) });
      }
    }));
  }

  if (writes.length) await commitSets(writes);

  prune(store, nowSec);
  // Persist latches BEFORE sending (reminders, lineups) so a crash mid-dispatch can't re-send.
  await saveLiveSnapshot(store);
  if (early) await early;
  await dispatchFootballChanges(changes.slice(sentEarly), { estadioExtraSec });
  for (const { f, row } of lineupPushes) {
    const starters = (f.lineups ?? []).flatMap(l => (l.startXI ?? []).map(s => ({
      playerId: s.player.id, name: s.player.name, teamId: String(l.team.id),
    })));
    await dispatchPlayerLineups(
      { matchId: row.id, homeTeam: row.homeTeam, awayTeam: row.awayTeam, league: row.league },
      starters,
    );
  }

  // Live Activities: every poll for the matches of this cycle; the deep pass
  // (orphan catch-up + TTL sweep) once per minute.
  await sendLiveActivityUpdates([...docs, ...upcomingDocs], { deepPass: opts.firstOfMinute });
  // Las que arrancan solas (equipos en Siguiendo; apagado salvo LA_AUTOSTART_ENABLED), una vez por minuto.
  if (opts.firstOfMinute) await laFootballAuto([...docs, ...upcomingDocs]);
  // Modo Estadio sessions whose match ended (or that ran out of time) → unmute + delete.
  if (opts.firstOfMinute) await sweepEstadioSessions(nowSec);
  // Important matches the provider isn't following (NS long after kickoff) → alert in the logs.
  if (opts.firstOfMinute) {
    await checkFeedStalls(nowSec).catch(err => logger.warn('checkFeedStalls failed', { err: String(err) }));
  }

  const endedLeagues = [...new Set(changes
    .filter(c => c.type === 'matchEnd' && c.popularity >= PRIORITY_POPULARITY)
    .map(c => c.leagueId))];
  await markStandingsDirty(endedLeagues).catch(err => logger.warn('markStandingsDirty failed', { err: String(err) }));

  return changes.length;
}

/**
 * Detail refresh for priority live matches, lineup checks for upcoming ones
 * and post-final settle passes. Returns fixtures whose detail doc should be
 * written, and the settled fixtures whose rows may have changed.
 */
async function enrichment(
  store: StoredSnapshot,
  nowSec: number,
  changes: FbChange[],
  lineupPushes: Array<{ f: AfFixtureFull; row: FbMatchDoc }>,
): Promise<{ details: AfFixtureFull[]; settled: AfFixtureFull[] }> {
  const due: Array<{ id: string; pop: number }> = [];
  const settling = new Set<string>();
  for (const [id, e] of Object.entries(store.matches)) {
    const pop = e.pp ?? 0;
    if (pop < PRIORITY_POPULARITY) continue;
    const last = store.enrichedAt[id] ?? 0;
    if (isLiveShort(e.st) && !e.g) {
      const every = pop >= 50 ? DETAIL_EVERY_SEC_TOP : DETAIL_EVERY_SEC_PRIORITY;
      if (nowSec - last >= every) due.push({ id, pop });
    } else if (settleDue(e, nowSec)) {
      due.push({ id, pop });
      settling.add(id);
    }
  }
  // Upcoming priority matches → lineups (needs snapshot entries: create them).
  try {
    const upcoming = await loadUpcomingDocs(nowSec, LINEUP_WINDOW_SEC);
    for (const m of upcoming) {
      const pop = m.popularity ?? 0;
      if (pop < PRIORITY_POPULARITY) continue;
      const e = store.matches[m.id] ?? (store.matches[m.id] = emptyEntry(m.timestamp, pop));
      if (e.f.lin) continue;
      if (nowSec - (store.enrichedAt[m.id] ?? 0) >= LINEUP_CHECK_EVERY_SEC) due.push({ id: m.id, pop });
    }
  } catch (err) {
    logger.warn('fbPollLive: lineup window query failed', { err: String(err) });
  }
  if (!due.length) return { details: [], settled: [] };

  due.sort((a, b) => b.pop - a.pop);
  const ids = [...new Set(due.map(d => d.id))].slice(0, MAX_DETAIL_BATCHES * 20);
  const full = await fetchByIds(ids);

  for (const f of full) {
    const id = String(f.fixture.id);
    const e = store.matches[id];
    if (!e) continue;
    if (settling.has(id)) e.se = (e.se ?? 0) + 1;
    if (e.f.lin) continue;
    const lineupsReady = (f.lineups?.length ?? 0) >= 2 && f.lineups!.every(l => (l.startXI?.length ?? 0) >= 11);
    if (lineupsReady) {
      e.f.lin = true;
      // Only announce lineups BEFORE kickoff. A match we first see already in
      // play (deploy, poller restart) just gets the latch silently.
      const short = f.fixture.status.short;
      if (short === 'NS' || short === 'TBD') {
        const row = mapFixtureToMatch(f, { nowSec });
        changes.push({
          type: 'lineups', matchId: id, homeTeam: row.homeTeam, awayTeam: row.awayTeam,
          homeScore: row.homeScore, awayScore: row.awayScore, league: row.league,
          leagueId: row.leagueId, leagueCountry: row.leagueCountry, popularity: row.popularity,
        });
        lineupPushes.push({ f, row });
      }
    }
    if (!isLiveShort(f.fixture.status.short) && !lineupsReady && !settling.has(id)) {
      // Nothing worth storing yet for an upcoming match without lineups.
      store.enrichedAt[id] = nowSec;
    }
  }
  return {
    // Persist detail docs that carry something: live, settling, or lineups out.
    details: full.filter(f => isLiveShort(f.fixture.status.short) || settling.has(String(f.fixture.id)) ||
      (f.lineups?.length ?? 0) > 0),
    settled: full.filter(f => settling.has(String(f.fixture.id))),
  };
}
