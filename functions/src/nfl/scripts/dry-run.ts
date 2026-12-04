/**
 * nfl/scripts/dry-run.ts
 *
 * Local test of the NFL backend, writing the mapped documents as JSON files —
 * never to Firestore. Two modes:
 *
 *   offline  (NFL_MODE=offline NFL_RAW=<dir>): the provider is replaced by the
 *            responses the prototype saved (docs/prototipos/f1/nfl_api.tar.gz,
 *            unpacked), with the clock frozen at 2-dic-2026 12:00 UTC. Runs the
 *            whole pipeline (calendar, standings, every final's detail, rosters,
 *            injuries, season totals, aggregates, odds, on-demand, one poller
 *            pass on a game ending) and compares the result with the
 *            prototype's own data (docs/prototipos/f1/proto/nfl.json, NFL_PROTO).
 *            0 provider calls.
 *   live     (default): the REAL provider, a small budget (~65 calls): calendar,
 *            standings, the last played week's details, two rosters / reports /
 *            season totals, the next odds, one head-to-head and a poller pass
 *            (no calls when nothing is in play).
 *
 *   cd functions
 *   npx tsc --outDir /tmp/nflbuild
 *   NODE_PATH=$PWD/node_modules NFL_OUT=/some/dir APISPORTS_NFL_KEY=... NODE_USE_ENV_PROXY=1 \
 *     node /tmp/nflbuild/nfl/scripts/dry-run.js
 *
 * Every provider call is logged to <NFL_OUT>/calls.log; the documents end up in
 * <NFL_OUT>/docs/<collection>/<id>.json and a summary in <NFL_OUT>/summary.json.
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  NFL_COL,
  parseIndexGame,
  parseRound,
  type NflGameDoc,
  type NflPlayerSeasonDoc,
  type NflSeasonIndexDoc,
  type NflStandingsDoc,
  type NflTeamDoc,
  type NflTeamStatsDoc,
} from '../../shared/nfl/model';
import { rebuildSeason } from '../aggregates';
import { nflQuota, setNflCallHook } from '../apisports';
import { bigGameEvents, detectGameEvents, playEvents, rivalEvents, type LiveState, type NflEvent } from '../detect';
import { conditionFor } from '../notify';
import { handleOnDemand } from '../on-demand';
import { syncOdds } from '../odds';
import { pollNflLive } from '../poll-live';
import { meta } from '../store';
import {
  backfillDetails,
  currentRoundKey,
  syncCalendar,
  syncInjuries,
  syncPlayerSeasonTotals,
  syncRosters,
  syncStandings,
} from '../sync';
import { NFL_TEAM_IDS } from '../teams';
import { JsonStore } from './json-store';

const OUT = process.env.NFL_OUT;
if (!OUT) {
  console.error('Set NFL_OUT to the output directory.');
  process.exit(1);
}
const MODE = process.env.NFL_MODE ?? 'live';
const store = new JsonStore(path.join(OUT, 'docs'));
const calls: string[] = [];
const summary: Record<string, unknown> = { mode: MODE };
const events: NflEvent[] = [];

if (MODE !== 'offline') setNflCallHook((p, params, body) => {
  const results = (body as { results?: number })?.results;
  calls.push(`${new Date().toISOString()} ${p}?${new URLSearchParams(params)} results=${results} remaining=${nflQuota.remainingDay}`);
});

// ── Offline provider: the prototype's saved responses ───────────────────────

function installOfflineProvider(dir: string): void {
  const load = (f: string): { response: unknown[] } | null => {
    try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return null; }
  };
  const season2026 = load('games_2026.json');
  process.env.APISPORTS_NFL_KEY ??= 'offline';
  globalThis.fetch = (async (input: string | URL) => {
    const u = new URL(String(input));
    const q = Object.fromEntries(u.searchParams);
    let file: string | null = null;
    let body: { response: unknown[] } | null = null;
    switch (u.pathname) {
      case '/games':
        if (q.season) file = `games_${q.season}.json`;
        else if (q.id) file = `game_${q.id}.json`;
        else if (q.h2h) {
          const [a, b] = q.h2h.split('-');
          body = load(`h2h_${a}-${b}.json`) ?? load(`h2h_${b}-${a}.json`);
        } else if (q.date) {
          body = { response: (season2026?.response ?? []).filter(g => (g as { game: { date: { date: string } } }).game.date.date === q.date) };
        }
        break;
      case '/games/events': file = `events_${q.id}.json`; break;
      case '/games/statistics/teams': file = `tstats_${q.id}.json`; break;
      case '/games/statistics/players': file = `pstats_${q.id}.json`; break;
      case '/standings': file = `standings_${q.season}.json`; break;
      case '/players': file = q.id ? `player_${q.id}.json` : `players_${q.team}_${q.season}.json`; break;
      case '/injuries': file = `injuries_${q.team}.json`; break;
      case '/players/statistics': file = `pseason_${q.team}_${q.season}.json`; break;
      case '/odds': file = `odds_${q.game}.json`; break;
      default: break;
    }
    if (file) body = load(file);
    const env = { get: u.pathname, parameters: q, errors: [], results: body?.response?.length ?? 0, response: body?.response ?? [] };
    calls.push(`offline ${u.pathname}?${u.searchParams} ${file ?? ''} results=${env.results}`);
    return new Response(JSON.stringify(env), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

// ── Steps ───────────────────────────────────────────────────────────────────

async function season(): Promise<string> {
  return String(((await store.get(meta('season'))) as { season?: string } | null)?.season ?? '2026');
}

async function index(): Promise<NflSeasonIndexDoc> {
  return (await store.get(`${NFL_COL.seasonIndex}/${await season()}`)) as unknown as NflSeasonIndexDoc;
}

/** Last round with every game final. */
async function lastPlayedRound(): Promise<string> {
  const idx = await index();
  const rounds = idx.rounds.map(parseRound);
  const games = idx.games.map(parseIndexGame);
  let last = rounds[0].key;
  rounds.forEach((r, i) => {
    const gs = games.filter(g => g[2] === i);
    if (gs.length && gs.every(g => g[7] === 'FT' || g[7] === 'AOT')) last = r.key;
  });
  return last;
}

async function stepCalendar(): Promise<void> {
  const r = await syncCalendar(store, { force: true });
  const idx = await index();
  summary.calendar = {
    calls: r.calls, games: r.games.length, rowsWritten: r.rowsWritten, repaired: r.finalsRepaired,
    rounds: idx.rounds.length, days: idx.days.length, avgPoints: idx.avgPoints, pendingPostseason: idx.pendingPostseason,
    neutral: r.games.filter(g => g.neutralVenue).map(g => `${g.id} ${g.venue}`),
    statuses: r.games.reduce((a, g) => ({ ...a, [g.statusShort]: (a[g.statusShort] ?? 0) + 1 }), {} as Record<string, number>),
    gate: ((await store.get(meta('liveGate')))?.entries as string[] | undefined)?.length ?? 0,
  };
}

async function stepStandings(): Promise<void> {
  const r = await syncStandings(store, { seasons: [await season()] });
  const st = (await store.get(`${NFL_COL.standings}/${await season()}`)) as unknown as NflStandingsDoc;
  summary.standings = { ...r, rows: st?.rows?.length, seedsAFC: st?.seeds?.AFC?.slice(0, 7), seedsNFC: st?.seeds?.NFC?.slice(0, 7) };
}

async function stepDetails(rounds?: string[]): Promise<void> {
  const r = await backfillDetails(store, await season(), { limit: rounds ? 20 : 400, rounds });
  summary.details = { ...r, rounds: rounds ?? 'all' };
}

async function stepTeams(teams: string[]): Promise<void> {
  const s = await season();
  const ro = await syncRosters(store, s, teams);
  const inj = await syncInjuries(store, teams, currentRoundKey(await index(), Math.floor(store.now() / 1000)));
  const tot = await syncPlayerSeasonTotals(store, s, teams);
  summary.teams = { teams: teams.length, rosterCalls: ro.calls, injuryCalls: inj.calls, totals: tot };
}

async function stepHistory(): Promise<void> {
  const s = Number(await season());
  let n = 0;
  for (const y of [s - 1, s - 2, s - 3]) n += (await syncPlayerSeasonTotals(store, String(y))).players;
  summary.history = { playerSeasons: n };
}

async function stepAggregates(): Promise<void> {
  summary.aggregates = await rebuildSeason(store, await season());
}

async function stepOdds(limit?: number): Promise<void> {
  const r = await syncOdds(store, { limit });
  summary.odds = r;
}

async function stepOnDemand(pair: [string, string], gameId: string, playerId: string): Promise<void> {
  summary.onDemand = {
    h2h: await handleOnDemand(store, { kind: 'h2h', teamA: pair[0], teamB: pair[1] }),
    team: await handleOnDemand(store, { kind: 'team', teamId: pair[0] }),
    game: await handleOnDemand(store, { kind: 'game', gameId }),
    player: await handleOnDemand(store, { kind: 'player', playerId }),
    invalid: await handleOnDemand(store, { kind: 'team', teamId: '999' }),
  };
}

/** Detection on synthetic readings of a stored final (no calls). */
async function stepSelftest(gameId: string): Promise<void> {
  const row = (await store.get(`${NFL_COL.games}/${gameId}`)) as unknown as NflGameDoc;
  const det = await store.get(`${NFL_COL.details}/${gameId}`);
  const out: NflEvent[] = [];
  const st: LiveState = { ts: row.timestamp, st: 'NS', h: null, a: null, q: null, c: null };
  const live = (q: number, h: number, a: number): NflGameDoc => ({ ...row, status: 'live', statusShort: q === 5 ? 'OT' : `Q${q}`, quarter: q, clock: '7:30', homeScore: h, awayScore: a, winner: null });
  out.push(...detectGameEvents({ ...st }, live(1, 0, 0), st));
  out.push(...detectGameEvents({ ...st, st: 'Q3' }, live(4, 20, 14), st));
  out.push(...playEvents(row, (det?.plays as never) ?? [], Math.max(0, ((det?.plays as unknown[]) ?? []).length - 2)));
  out.push(...detectGameEvents({ ...st, st: 'Q4' }, row, st));
  out.push(...bigGameEvents(row, (det?.players as never) ?? []));
  out.push(...rivalEvents({ ...row, stage: 'post', round: 'post_wc' }));
  out.push(...rivalEvents({ ...row, homeScore: 38, awayScore: 10, winner: 'home' }));
  summary.selftest = out.map(e => ({ kind: e.kind, title: e.title, body: e.body, condition: conditionFor(e), dedupId: e.dedupId }));
}

/** One poller pass. Offline: a stored game replayed from its 4th quarter to its final. */
async function stepPoll(replay?: NflGameDoc): Promise<void> {
  if (replay) {
    const plays = ((await store.get(`${NFL_COL.details}/${replay.id}`))?.plays as unknown[] | undefined) ?? [];
    const s = await season();
    await store.set([
      { path: meta('liveGate'), data: { entries: [[replay.timestamp, s, replay.id, 'Q4', replay.homeTeam.id, replay.awayTeam.id].join(',')] }, replace: true },
      { path: meta('liveSnapshot'), data: { games: { [replay.id]: { ts: replay.timestamp, st: 'Q4', h: (replay.homeScore ?? 0), a: Math.max(0, (replay.awayScore ?? 0) - 3), q: 4, c: '0:41', np: Math.max(0, plays.length - 1) } } }, replace: true },
      { path: `${NFL_COL.games}/${replay.id}`, data: { hasDetail: false } },
    ]);
    store.setNow((replay.timestamp + 3 * 3600) * 1000);
  } else {
    store.setNow(null);
  }
  const r = await pollNflLive(store, { polls: replay ? 1 : 4, sleep: async ms => { await new Promise(res => setTimeout(res, Math.min(ms, 15_000))); }, onEvents: e => { events.push(...e); } });
  summary.poll = {
    replayed: replay?.id ?? null, polls: r.polls, calls: r.calls, changedRows: r.changedRows, samples: r.samples, finals: r.finals,
    events: r.events.map(e => ({ kind: e.kind, title: e.title, body: e.body, condition: conditionFor(e) })),
  };
}

// ── Offline comparison with the prototype's data ────────────────────────────

async function compareWithPrototype(protoFile: string): Promise<void> {
  const P = JSON.parse(fs.readFileSync(protoFile, 'utf8'));
  const s = await season();
  const idx = await index();
  const diffs: string[] = [];
  const ok: string[] = [];
  const check = (label: string, same: boolean, detail = '') => (same ? ok : diffs).push(same ? label : `${label}: ${detail}`);

  // Weeks and games.
  const rounds = idx.rounds.map(parseRound);
  check('semanas (R)', JSON.stringify(rounds.map(r => [r.label, r.stage])) === JSON.stringify(P.R.map((r: { lab: string; st: string }) => [r.lab, r.st])),
    `${rounds.length} vs ${P.R.length}`);
  const games = idx.games.map(parseIndexGame);
  check('partidos (G)', games.length === P.G.length, `${games.length} vs ${P.G.length}`);
  const byId = new Map(games.map(g => [Number(g[0]), g]));
  let gameDiff = 0;
  for (const g of P.G) {
    const m = byId.get(g.id);
    if (!m || m[2] !== g.r || Number(m[3]) !== g.h || Number(m[4]) !== g.a || m[7] !== g.st || (m[8] === 1) !== !!g.nv
      || JSON.stringify(m[9].length ? m[9] : null) !== JSON.stringify(g.hq) || JSON.stringify(m[10].length ? m[10] : null) !== JSON.stringify(g.aq)) gameDiff++;
  }
  check('cada partido: semana, equipos, estado, sede neutral, cuartos', gameDiff === 0, `${gameDiff} distintos`);
  check('promedio de puntos (AVG)', idx.avgPoints === P.AVG, `${idx.avgPoints} vs ${P.AVG}`);
  let venueDiff = 0;
  for (const [t, v] of Object.entries(P.T as Record<string, { venue?: string; city?: string }>)) {
    if (idx.teams[t]?.venue !== v.venue || idx.teams[t]?.city !== v.city) venueDiff++;
  }
  check('estadio y ciudad de cada equipo', venueDiff === 0, `${venueDiff} distintos`);

  // Standings.
  const st = (await store.get(`${NFL_COL.standings}/${s}`)) as unknown as NflStandingsDoc;
  let stDiff = 0;
  for (const r of st.rows) {
    const p = P.ST[r.teamId];
    if (!p || p.w !== r.won || p.l !== r.lost || p.t !== r.ties || p.pf !== r.pointsFor || p.pa !== r.pointsAgainst || p.pos !== r.divisionRank
      || p.home !== r.home || p.road !== r.road || p.conf !== r.conferenceRecord || p.div !== r.divisionRecord) stDiff++;
  }
  check('tabla (ST)', stDiff === 0 && st.rows.length === 32, `${stDiff} distintos`);

  // Team totals and ranks.
  const ts = (await store.get(`${NFL_COL.teamStats}/${s}`)) as unknown as NflTeamStatsDoc;
  let tsDiff = 0;
  const tsNotes: string[] = [];
  for (const [t, p] of Object.entries(P.TS as Record<string, Record<string, unknown>>)) {
    const m = ts.teams[t] as unknown as Record<string, unknown>;
    for (const k of Object.keys(p)) {
      if (k === 'rk') continue;
      if (m?.[k] !== p[k]) { tsDiff++; if (tsNotes.length < 5) tsNotes.push(`${t}.${k} ${m?.[k]} vs ${p[k]}`); }
    }
    for (const [k, v] of Object.entries(p.rk as Record<string, number>)) {
      // Ties: we give the shared place; the prototype an arbitrary order among them.
      const mineRk = (m?.rk as Record<string, number>)?.[k];
      const sharers = Object.values(ts.teams).filter(o => o.rk[k as keyof typeof o.rk] === mineRk).length;
      if (sharers > 1 && v >= mineRk && v < mineRk + sharers) continue;
      if (mineRk !== v) { tsDiff++; if (tsNotes.length < 5) tsNotes.push(`${t}.rk.${k} ${(m?.rk as Record<string, number>)?.[k]} vs ${v}`); }
    }
  }
  check('totales y lugares de equipo (TS)', tsDiff === 0, `${tsDiff} distintos; ${tsNotes.join('; ')}`);

  // Depth charts.
  let dcDiff = 0;
  const dcNotes: string[] = [];
  for (const t of NFL_TEAM_IDS) {
    const td = (await store.get(`${NFL_COL.teams}/${t}`)) as unknown as NflTeamDoc | null;
    for (const [g, ids] of Object.entries(P.DC[t] ?? {})) {
      const mine = (td?.depth as Record<string, string[]> | undefined)?.[g] ?? [];
      if (JSON.stringify(mine.map(Number)) !== JSON.stringify(ids)) { dcDiff++; if (dcNotes.length < 4) dcNotes.push(`${t}.${g} ${mine.join('/')} vs ${(ids as number[]).join('/')}`); }
    }
  }
  check('organigrama (DC)', dcDiff === 0, `${dcDiff} grupos distintos; ${dcNotes.join('; ')}`);

  // Player season totals (the prototype keeps ss for every player with stats).
  let ssDiff = 0;
  let ssN = 0;
  const ssNotes: string[] = [];
  for (const [pid, p] of Object.entries(P.P as Record<string, { ss?: Record<string, number> }>)) {
    if (!p.ss) continue;
    ssN++;
    const d = (await store.get(`${NFL_COL.playerSeasons}/${pid}_${s}`)) as unknown as NflPlayerSeasonDoc | null;
    for (const [k, v] of Object.entries(p.ss)) {
      if (d?.totals?.[k] !== v) { ssDiff++; if (ssNotes.length < 5) ssNotes.push(`${pid}.${k} ${d?.totals?.[k]} vs ${v}`); }
    }
  }
  check(`totales de temporada de ${ssN} jugadores (ss)`, ssDiff === 0, `${ssDiff} cifras distintas; ${ssNotes.join('; ')}`);

  // Extra season figures (sx) and trajectory (hist) of the players the prototype kept.
  let sxDiff = 0;
  let sxN = 0;
  const sxNotes: string[] = [];
  for (const [pid, p] of Object.entries(P.P as Record<string, { sx?: Record<string, unknown>; t?: number }>)) {
    if (!p.sx) continue;
    sxN++;
    const d = (await store.get(`${NFL_COL.playerSeasons}/${pid}_${s}`)) as unknown as NflPlayerSeasonDoc | null;
    const byTeam = d?.providerByTeam ?? {};
    // A traded player has one row per team; the prototype kept one of them.
    const rows = Object.values(byTeam);
    if (rows.length > 1) { sxN--; continue; }
    const prov = rows[0] ?? {};
    for (const [k, v] of Object.entries(p.sx)) {
      if (k === 'fgd') continue;
      if (prov[k] !== v) { sxDiff++; if (sxNotes.length < 5) sxNotes.push(`${pid}.${k} ${prov[k]} vs ${v}`); }
    }
  }
  check(`cifras extra de temporada de ${sxN} jugadores (sx)`, sxDiff === 0, `${sxDiff} distintas; ${sxNotes.join('; ')}`);

  // Odds and head-to-head.
  let oDiff = 0;
  const oNotes: string[] = [];
  for (const [gid, o] of Object.entries(P.O as Record<string, { ph?: number; sp?: number; tot?: number; qb?: Array<[string, number]>; tdh?: Array<[string, number]> }>)) {
    const d = await store.get(`${NFL_COL.odds}/${gid}`) as Record<string, unknown> | null;
    const qb = ((d?.qb as string[] | undefined) ?? []).map(x => x.split('|'));
    const same = d && d.ph === o.ph && d.spread === o.sp && d.total === o.tot
      && JSON.stringify(qb.map(([n, l]) => [n, Number(l)])) === JSON.stringify(o.qb)
      && JSON.stringify(((d.tdHome as string[]) ?? []).map(x => { const [n, v] = x.split('|'); return [n, Number(v)]; })) === JSON.stringify(o.tdh);
    if (!same) { oDiff++; if (oNotes.length < 3) oNotes.push(`${gid}`); }
  }
  check(`momios de ${Object.keys(P.O).length} partidos (O)`, oDiff === 0, `${oDiff} distintos ${oNotes.join(',')}`);

  summary.prototype = { ok, diffs };
}

// ── Main ────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const t0 = Date.now();
  if (MODE === 'offline') {
    const raw = process.env.NFL_RAW;
    if (!raw) throw new Error('Set NFL_RAW to the unpacked api_nfl/ directory.');
    installOfflineProvider(raw);
    store.setNow(Date.parse('2026-12-02T12:00:00Z'));
    await stepCalendar();
    await stepStandings();
    await stepDetails();
    await stepTeams(NFL_TEAM_IDS);
    await stepHistory();
    await stepAggregates();
    await stepOdds();
    const idx = await index();
    const last = idx.games.map(parseIndexGame).filter(g => g[7] === 'FT').pop()!;
    // Player 9940 has a saved bio (player_9940.json) and may be missing from the rosters.
    await stepOnDemand(['15', '31'], last[0], '9940');
    await stepSelftest(last[0]);
    const replay = (await store.get(`${NFL_COL.games}/${last[0]}`)) as unknown as NflGameDoc;
    await stepPoll(replay);
    if (process.env.NFL_PROTO) await compareWithPrototype(process.env.NFL_PROTO);
  } else {
    await stepCalendar();
    await stepStandings();
    const round = await lastPlayedRound();
    await stepDetails([round]);
    const idx = await index();
    const rIdx = idx.rounds.map(r => parseRound(r).key).indexOf(round);
    const g = idx.games.map(parseIndexGame).filter(x => x[2] === rIdx).pop()!;
    await stepTeams([g[3], g[4]]);
    await stepAggregates();
    await stepOdds(3);
    await stepOnDemand([g[3], g[4]], g[0], String(((await store.get(`${NFL_COL.teams}/${g[3]}`)) as unknown as NflTeamDoc | null)?.depth?.QB?.[0] ?? ''));
    await stepSelftest(g[0]);
    await stepPoll();
    summary.lastPlayedRound = round;
    // A mapped row of the round, as the app reads it.
    summary.sampleRow = await store.get(`${NFL_COL.games}/${g[0]}`);
  }
  summary.calls = MODE === 'offline' ? 0 : calls.length;
  summary.offlineCalls = calls.filter(c => c.startsWith('offline')).length;
  summary.quota = { remainingDay: nflQuota.remainingDay, limitDay: nflQuota.limitDay };
  summary.documents = store.dump();
  summary.writes = store.writes;
  summary.events = events.length;
  summary.seconds = Math.round((Date.now() - t0) / 1000);
  fs.mkdirSync(OUT!, { recursive: true });
  fs.writeFileSync(path.join(OUT!, 'calls.log'), calls.join('\n') + '\n');
  fs.writeFileSync(path.join(OUT!, 'summary.json'), JSON.stringify(summary, null, 1));
  console.log(JSON.stringify(summary, null, 1).slice(0, 6000));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
