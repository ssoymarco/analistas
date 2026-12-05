/**
 * basketball/scripts/dry-run.ts
 *
 * Local test of the basketball backend against the REAL provider, writing the
 * mapped documents as JSON files — never to Firestore.
 *
 *   cd functions
 *   npx tsc --outDir /tmp/bkbuild
 *   APISPORTS_BASKETBALL_KEY=... BK_OUT=/some/dir NODE_USE_ENV_PROXY=1 \
 *     node /tmp/bkbuild/basketball/scripts/dry-run.js
 *
 * Steps (BK_STEPS=comma list, default all but `live`):
 *   sync       seasons (3 calls) + NBA and LNBP whole-season calendars (2 calls)
 *              + box scores of the NBA finals of the last 3 days (2 calls per 20 games)
 *   standings  standings of the seasons just built (1 call each)
 *   resync     second calendar pass (LNBP playoffs need the standings) — 1 call per league
 *   backfill   box scores of the season so far (BK_BACKFILL_12 / BK_BACKFILL_63 = max games; 2 calls per 20)
 *   leaders    leaders from the stored box scores (no calls)
 *   odds       odds snapshot of upcoming NBA games (1 call)
 *   ondemand   team 140 + roster (1), head-to-head 142-155 (1), past LNBP season 2025-2026 (2)
 *   selftest   notification detection on synthetic readings (no calls)
 *   live       one poller tick (paced polls, up to 12) on BK_LIVE_LEAGUE / BK_LIVE_SEASON
 *              (default EuroLeague 120 / 2026, which plays in the European afternoon)
 *              + one box-score call pair on its games in play (BK_LIVE_STATS=1)
 *
 * Every provider call is logged to <BK_OUT>/calls.log; the documents end up in
 * <BK_OUT>/docs/<collection>/<id>.json and a summary in <BK_OUT>/summary.json.
 */

import * as fs from 'fs';
import * as path from 'path';
import { BK_COL, type BkGameDoc } from '../../shared/basketball/model';
import { bkQuota, setBkCallHook } from '../apisports';
import type { RawOddsGame } from '../apisports-types';
import { fetchBoxes } from '../boxes';
import { bigNightEvents, detectGameEvents, type BkEvent, type LiveState } from '../detect';
import { buildDetail, mergeOdds, oddsReading } from '../mapping';
import { conditionFor } from '../notify';
import { handleOnDemand } from '../on-demand';
import { syncOdds } from '../odds';
import { pollBasketballLive } from '../poll-live';
import { rebuildLeaders, syncStandings } from '../standings';
import { meta } from '../store';
import { backfillBoxes, syncCalendar } from '../sync';
import { JsonStore } from './json-store';

const OUT = process.env.BK_OUT;
if (!OUT) {
  console.error('Set BK_OUT to the output directory.');
  process.exit(1);
}
const STEPS = (process.env.BK_STEPS ?? 'sync,standings,leaders,odds,ondemand,selftest').split(',');
const store = new JsonStore(path.join(OUT, 'docs'));
const calls: string[] = [];
const summary: Record<string, unknown> = {};

setBkCallHook((p, params, body) => {
  const results = (body as { results?: number })?.results;
  calls.push(`${new Date().toISOString()} ${p}?${new URLSearchParams(params)} results=${results} remaining=${bkQuota.remainingDay}`);
});

function save(name: string, data: unknown): void {
  fs.mkdirSync(OUT!, { recursive: true });
  fs.writeFileSync(path.join(OUT!, name), JSON.stringify(data, null, 1));
}

async function step(name: string, fn: () => Promise<unknown>): Promise<void> {
  if (!STEPS.includes(name)) return;
  const before = calls.length;
  const t0 = Date.now();
  try {
    const r = await fn();
    summary[name] = { ok: true, calls: calls.length - before, ms: Date.now() - t0, result: r };
  } catch (err) {
    summary[name] = { ok: false, calls: calls.length - before, error: String(err) };
  }
  console.log(name, JSON.stringify(summary[name]).slice(0, 400));
}

/** Synthetic readings through the detector: start, close finish, final, rival, big night. */
function selftest(): Record<string, unknown> {
  const base: BkGameDoc = {
    id: '999', sport: 'basketball', leagueId: '12', league: 'NBA', leagueLogo: '', season: '2026-2027', phase: 'regular',
    homeTeam: { id: '145', name: 'Los Angeles Lakers', shortName: 'Lakers', code: 'LAL', logo: '' },
    awayTeam: { id: '133', name: 'Boston Celtics', shortName: 'Celtics', code: 'BOS', logo: '' },
    homeScore: null, awayScore: null, homeQuarters: [], awayQuarters: [], status: 'scheduled', statusShort: 'NS',
    period: null, clockMinute: null, periodMinutes: 12, timestamp: 1_796_500_000, date: '2026-12-05', venue: null, winner: null,
  };
  const seq: Array<Partial<BkGameDoc>> = [
    {},
    { status: 'live', statusShort: 'Q1', period: 1, clockMinute: 0, homeScore: 0, awayScore: 0 },
    { status: 'live', statusShort: 'Q4', period: 4, clockMinute: 6, homeScore: 95, awayScore: 88 }, // 6 left, +7: no
    { status: 'live', statusShort: 'Q4', period: 4, clockMinute: 8, homeScore: 98, awayScore: 96 }, // 4 left, +2: close
    { status: 'live', statusShort: 'Q4', period: 4, clockMinute: 11, homeScore: 100, awayScore: 99 }, // already sent
    { status: 'finished', statusShort: 'FT', homeScore: 110, awayScore: 104, winner: 'home' },
  ];
  const events: BkEvent[] = [];
  let prev: LiveState | undefined;
  let state: LiveState | undefined;
  for (const patch of seq) {
    const g = { ...base, ...patch } as BkGameDoc;
    state = { ...(state ?? {}), ts: g.timestamp, lg: g.leagueId, st: g.statusShort, h: g.homeScore, a: g.awayScore, p: g.period, m: g.clockMinute };
    events.push(...detectGameEvents(prev, g, state));
    prev = { ...state };
  }
  const fin = { ...base, ...seq[seq.length - 1] } as BkGameDoc;
  events.push(...bigNightEvents(fin, [
    { id: '1', name: 'L. Dončić', fullName: 'Luka Dončić', team: 'home', starter: true, sec: 2200, pts: 41, reb: 9, ast: 8,
      fg2m: 9, fg2a: 15, tpm: 5, tpa: 11, ftm: 8, fta: 9 },
    { id: '2', name: 'A. Reaves', fullName: 'Austin Reaves', team: 'home', starter: true, sec: 2100, pts: 12, reb: 10, ast: 11,
      fg2m: 3, fg2a: 7, tpm: 1, tpa: 4, ftm: 3, fta: 3 },
    { id: '3', name: 'J. Tatum', fullName: 'Jayson Tatum', team: 'away', starter: true, sec: 2300, pts: 28, reb: 7, ast: 5,
      fg2m: 7, fg2a: 14, tpm: 3, tpa: 9, ftm: 5, fta: 6 },
  ]));
  const blowout = { ...fin, homeScore: 128, awayScore: 101 } as BkGameDoc;
  const prevLive: LiveState = { ts: 0, lg: '12', st: 'Q4', h: 120, a: 95, p: 4, m: 11 };
  const st2: LiveState = { ...prevLive };
  events.push(...detectGameEvents(prevLive, blowout, st2).filter(e => e.kind !== 'final'));
  return { events: events.map(e => ({ kind: e.kind, title: e.title, body: e.body, condition: conditionFor(e), dedupId: e.dedupId })) };
}

async function main(): Promise<void> {
  await step('sync', async () => {
    const r = await syncCalendar(store, {
      only: (process.env.BK_SYNC_LEAGUES ?? '12,422,63').split(','), repair: process.env.BK_SKIP_REPAIR !== '1',
    });
    return { calls: r.calls, leagues: r.leagues, rows: r.rowsWritten, repaired: r.finalsRepaired.length };
  });
  await step('standings', async () => syncStandings(store));
  // Second calendar pass: LNBP phases need the standings built by the first.
  await step('resync', async () => {
    const r = await syncCalendar(store, { only: (process.env.BK_SYNC_LEAGUES ?? '12,422,63').split(','), repair: false });
    return { calls: r.calls, rows: r.rowsWritten };
  });
  await step('backfill', async () => {
    const seasons = (await store.get(meta('seasons')))?.leagues as Record<string, { season: string }> | undefined;
    const out: Record<string, unknown> = {};
    for (const id of ['12', '63']) {
      const limit = Number(process.env[`BK_BACKFILL_${id}`] ?? 0);
      if (seasons?.[id] && limit > 0) out[id] = await backfillBoxes(store, id, seasons[id].season, limit);
    }
    return out;
  });
  await step('leaders', async () => {
    const seasons = (await store.get(meta('seasons')))?.leagues as Record<string, { season: string }> | undefined;
    const out: Record<string, number> = {};
    for (const id of ['12', '63']) if (seasons?.[id]) out[id] = await rebuildLeaders(store, id, seasons[id].season);
    return out;
  });
  await step('odds', async () => {
    const r = await syncOdds(store);
    // The snapshot only keeps games not started; also read one finished game offline to show the reading.
    const cached = process.env.BK_ODDS_SAMPLE;
    let sample = null;
    if (cached && fs.existsSync(cached)) {
      const raw = (JSON.parse(fs.readFileSync(cached, 'utf8')).response as RawOddsGame[]);
      sample = raw.slice(0, 3).map(o => ({ game: o.game.id, reading: mergeOdds(String(o.game.id), null, oddsReading(o, Math.floor(Date.now() / 1000))!) }));
    }
    return { calls: r.calls, upcoming: r.games.length, sampleFromCache: sample };
  });
  await step('ondemand', async () => ({
    team: await handleOnDemand(store, { kind: 'team', teamId: '140' }),
    teamAgain: await handleOnDemand(store, { kind: 'team', teamId: '140' }),
    h2h: await handleOnDemand(store, { kind: 'h2h', teamA: '155', teamB: '142' }),
    pastSeason: await handleOnDemand(store, { kind: 'season', leagueId: '63', season: '2025-2026' }),
    invalid: await handleOnDemand(store, { kind: 'team', teamId: 'x' }),
  }));
  await step('selftest', async () => selftest());
  await step('live', async () => {
    const league = process.env.BK_LIVE_LEAGUE ?? '120';
    const season = process.env.BK_LIVE_SEASON ?? '2026';
    const games: string[] = String(process.env.BK_LIVE_GAMES ?? '').split(',').filter(Boolean);
    // A gate as bkSync would write it, for the given games.
    const gateTs = Number(process.env.BK_LIVE_TS ?? Math.floor(Date.now() / 1000) - 3600);
    await store.set([{ path: meta('liveGate'), data: { entries: games.map((id: string) => `${gateTs},${league},${season},${id},Q1`) }, replace: true }]);
    const evs: BkEvent[] = [];
    const r = await pollBasketballLive(store, { onEvents: e => { evs.push(...e); } });
    let stats = null;
    if (process.env.BK_LIVE_STATS === '1') {
      const live = [...new Set(r.rows.filter(g => g.status === 'live').map(g => g.id))];
      if (live.length) {
        const b = await fetchBoxes(live);
        const g = r.rows.find(x => x.id === live[0])!;
        const d = buildDetail(g, b.team.filter(t => String(t.game.id) === g.id), b.players.filter(p => String(p.game.id) === g.id), null, Date.now());
        stats = { teamRows: b.team.length, playerRows: b.players.length, sampleGame: g.id, homeBox: d.homeBox, players: d.players.slice(0, 4) };
      }
    }
    const ids = [...new Set(r.rows.map(g => g.id))];
    const details = ids.map(id => ({ id, timeline: store.docs.get(`${BK_COL.details}/${id}`)?.timeline }));
    return { polls: r.polls, calls: r.calls, changed: r.changedRows, samples: r.samples, finals: r.finals,
      events: evs.map(e => e.title), rows: ids.map(id => r.rows.filter(g => g.id === id).pop()!).map(g => `${g.awayTeam.shortName} @ ${g.homeTeam.shortName} ${g.statusShort} P${g.period} min${g.clockMinute} ${g.awayScore}-${g.homeScore}`),
      details, stats };
  });

  const files = store.dump();
  fs.writeFileSync(path.join(OUT!, 'calls.log'), calls.join('\n') + '\n', { flag: 'a' });
  save(`summary-${Date.now()}.json`, { steps: summary, providerCalls: calls.length, firestoreWritesSimulated: store.writes, docs: files, quota: bkQuota });
  console.log(`provider calls: ${calls.length} · docs: ${files} · remaining today: ${bkQuota.remainingDay}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
