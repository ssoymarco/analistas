/**
 * basketball/mapping.ts
 *
 * Pure translation of provider payloads into the bk_* documents
 * (shared/basketball/model.ts). No Firestore, no network: the poller, the sync
 * jobs and the local test script all go through these functions.
 */

import {
  encodeIndexGame,
  encodeScoreSample,
  parseIndexGame,
  type BkGameDetailDoc,
  type BkGameDoc,
  type BkGameStatus,
  type BkIndexGameTuple,
  type BkLeaderRow,
  type BkLeadersDoc,
  type BkOddsDoc,
  type BkOddsReading,
  type BkPhase,
  type BkPlayerGame,
  type BkPlayerLine,
  type BkPlayerSeasonDoc,
  type BkRosterPlayer,
  type BkScoreSample,
  type BkSeasonIndexDoc,
  type BkStandingRow,
  type BkStandingsDoc,
  type BkStandingsGroup,
  type BkTeamBox,
  type BkTeamRef,
} from '../shared/basketball/model';
import type {
  RawGame,
  RawOddsGame,
  RawPlayerStats,
  RawRosterPlayer,
  RawStandingRow,
  RawTeamStats,
} from './apisports-types';
import { BK_LEAGUE_CONFIG, teamRef, type BkLeagueConfig } from './leagues';

// ── Status ───────────────────────────────────────────────────────────────────

const LIVE = new Set(['Q1', 'Q2', 'Q3', 'Q4', 'OT', 'BT', 'HT']);
const FINISHED = new Set(['FT', 'AOT', 'AWD']);
const INTERRUPTED = new Set(['POST', 'CANC', 'SUSP', 'ABD']);

export function mapStatus(short: string): BkGameStatus {
  if (LIVE.has(short)) return 'live';
  if (FINISHED.has(short)) return 'finished';
  if (INTERRUPTED.has(short)) return 'interrupted';
  return 'scheduled';
}

export function isLiveShort(short: string): boolean {
  return LIVE.has(short);
}

export function isFinalShort(short: string): boolean {
  return FINISHED.has(short);
}

/** Points per period: the four quarters that have started, then over time (one entry). */
export function quartersOf(s: RawGame['scores']['home']): number[] {
  const out: number[] = [];
  for (const q of [s.quarter_1, s.quarter_2, s.quarter_3, s.quarter_4]) {
    if (q == null) break;
    out.push(q);
  }
  // The provider sums every over time in `over_time`; one entry for all of them.
  if (s.over_time != null && out.length === 4) out.push(s.over_time);
  return out;
}

/**
 * Quarters of both teams. During a break (BT / HT) the provider already lists
 * the quarters still to play as 0 (seen live: break after Q1 → [17,0,0,0]);
 * those trailing 0-0 quarters are dropped.
 */
export function quartersPair(g: RawGame): { home: number[]; away: number[] } {
  const home = quartersOf(g.scores.home);
  const away = quartersOf(g.scores.away);
  if (g.status.short === 'BT' || g.status.short === 'HT') {
    let n = Math.min(home.length, away.length);
    while (n > 1 && home[n - 1] === 0 && away[n - 1] === 0) n--;
    if (g.status.short === 'HT') n = Math.min(n, 2);
    return { home: home.slice(0, n), away: away.slice(0, n) };
  }
  return { home, away };
}

/** 1-4 quarter, 5 over time; on BT / HT the period that just ended. */
export function periodOf(g: RawGame): number | null {
  const short = g.status.short;
  const m = /^Q([1-4])$/.exec(short);
  if (m) return Number(m[1]);
  if (short === 'OT') return 5;
  if (short === 'HT') return 2;
  if (short === 'BT') {
    const n = quartersPair(g).home.length;
    return n > 0 ? Math.min(n, 5) : null;
  }
  return null;
}

/** Minutes played in the current period (the provider counts up). */
export function clockMinuteOf(g: RawGame): number | null {
  if (!/^(Q[1-4]|OT)$/.test(g.status.short)) return null;
  const t = g.status.timer == null ? NaN : parseInt(g.status.timer, 10);
  return Number.isFinite(t) ? t : null;
}

// ── Games ────────────────────────────────────────────────────────────────────

export function utcDate(tsSec: number): string {
  return new Date(tsSec * 1000).toISOString().slice(0, 10);
}

export function mapGame(g: RawGame, phase: BkPhase): BkGameDoc {
  const leagueId = String(g.league.id);
  const cfg: BkLeagueConfig | undefined = BK_LEAGUE_CONFIG[leagueId];
  const status = mapStatus(g.status.short);
  const hs = g.scores.home.total;
  const as = g.scores.away.total;
  const started = status === 'live' || status === 'finished';
  const winner = status === 'finished' && hs != null && as != null && hs !== as ? (hs > as ? 'home' : 'away') : null;
  return {
    id: String(g.id),
    sport: 'basketball',
    leagueId,
    league: cfg?.name ?? g.league.name,
    leagueLogo: g.league.logo ?? '',
    season: String(g.league.season),
    phase,
    homeTeam: teamRef(g.teams.home),
    awayTeam: teamRef(g.teams.away),
    homeScore: started ? hs ?? 0 : null,
    awayScore: started ? as ?? 0 : null,
    homeQuarters: started ? quartersPair(g).home : [],
    awayQuarters: started ? quartersPair(g).away : [],
    status,
    statusShort: g.status.short,
    period: status === 'live' ? periodOf(g) : null,
    clockMinute: status === 'live' ? clockMinuteOf(g) : null,
    periodMinutes: cfg?.periodMinutes ?? 10,
    timestamp: g.timestamp,
    date: utcDate(g.timestamp),
    venue: g.venue || null,
    winner,
  };
}

/** Fields that matter for "did this row change" (excludes updatedAt). */
export function gameFingerprint(d: BkGameDoc): string {
  return [
    d.statusShort, d.homeScore, d.awayScore, d.homeQuarters.join('.'), d.awayQuarters.join('.'),
    d.period, d.clockMinute, d.timestamp, d.venue, d.phase, d.homeTeam.id, d.awayTeam.id,
  ].join('|');
}

// ── Phases ───────────────────────────────────────────────────────────────────

const DAY = 86_400;

/**
 * Phase of every game of one league-season (the provider leaves `stage` empty
 * in the NBA, so it is deduced):
 *  - preseason: the NBA season opens with a pre-season block that ends before
 *    the first gap of 2+ empty days within the first 30 days (Oct 3–17 in 2026-27).
 *  - regular: each team's next `regularGames` (82) games.
 *  - postseason: games after a team's 82nd. Play-in when it falls within 6 days
 *    of the last regular-season game and the pair meets only once there;
 *    playoffs otherwise.
 *  - LNBP: the regular season length changes by season (28 in 2026-27) and the
 *    provider doesn't mark the playoffs, so `regularOverride` comes from
 *    inferRegularGames(); the `stage` text is used when it names a round.
 *  - NBA Cup league (422): 'cup'.
 */
export function computePhases(games: RawGame[], cfg: BkLeagueConfig, regularOverride?: number | null): Map<number, BkPhase> {
  // A length read from the final standings wins (2020-21 had 72 games); else the usual one.
  const regularGames = regularOverride ?? cfg.regularGames ?? null;
  const out = new Map<number, BkPhase>();
  const sorted = [...games].sort((a, b) => a.timestamp - b.timestamp || a.id - b.id);
  if (cfg.fixedPhase) {
    for (const g of sorted) out.set(g.id, cfg.fixedPhase);
    return out;
  }

  let preseasonEnd = -Infinity;
  if (cfg.hasPreseason && sorted.length) {
    const first = sorted[0].timestamp;
    const days = [...new Set(sorted.filter(g => g.timestamp < first + 30 * DAY)
      .map(g => Math.floor(g.timestamp / DAY)))].sort((a, b) => a - b);
    for (let i = 1; i < days.length; i++) {
      if (days[i] - days[i - 1] >= 3) {
        preseasonEnd = (days[i - 1] + 1) * DAY; // end of the last pre-season UTC day
        break;
      }
    }
  }

  const count = new Map<number, number>();
  const post: RawGame[] = [];
  let lastRegular = 0;
  for (const g of sorted) {
    if (g.timestamp < preseasonEnd) {
      out.set(g.id, 'preseason');
      continue;
    }
    const stage = (g.stage || '').toLowerCase();
    if (/play.?off|final|semi|cuartos|quarter/.test(stage)) {
      out.set(g.id, 'playoffs');
      continue;
    }
    const h = count.get(g.teams.home.id) ?? 0;
    const a = count.get(g.teams.away.id) ?? 0;
    if (regularGames != null && (h >= regularGames || a >= regularGames)) {
      post.push(g);
      continue;
    }
    count.set(g.teams.home.id, h + 1);
    count.set(g.teams.away.id, a + 1);
    out.set(g.id, 'regular');
    lastRegular = Math.max(lastRegular, g.timestamp);
  }

  const pairKey = (g: RawGame) => [g.teams.home.id, g.teams.away.id].sort((x, y) => x - y).join('-');
  const pairs = new Map<string, number>();
  for (const g of post) pairs.set(pairKey(g), (pairs.get(pairKey(g)) ?? 0) + 1);
  for (const g of post) {
    const playin = g.timestamp <= lastRegular + 6 * DAY && pairs.get(pairKey(g)) === 1;
    out.set(g.id, playin ? 'playin' : 'playoffs');
  }
  return out;
}

/**
 * Regular-season length from the stored standings (LNBP changes it every
 * season; the NBA had 72 games in 2020-21): once every team shows the same games played P and at
 * least half the teams already have more finished games than P, the regular
 * season is over and lasted P games. null while it is still going.
 */
export function inferRegularGames(standings: BkStandingsDoc | null, games: RawGame[]): number | null {
  const rows = standings?.groups.flatMap(g => g.rows) ?? [];
  if (!rows.length) return null;
  const played = new Set(rows.map(r => r.played));
  if (played.size !== 1) return null;
  const p = rows[0].played;
  const finals = new Map<number, number>();
  for (const g of games) {
    if (!isFinalShort(g.status.short)) continue;
    for (const t of [g.teams.home.id, g.teams.away.id]) finals.set(t, (finals.get(t) ?? 0) + 1);
  }
  const beyond = rows.filter(r => (finals.get(Number(r.teamId)) ?? 0) > p).length;
  return p > 0 && beyond >= rows.length / 2 ? p : null;
}

// ── Season index ─────────────────────────────────────────────────────────────

export function buildSeasonIndex(
  leagueId: string,
  season: string,
  games: RawGame[],
  phases: Map<number, BkPhase>,
): BkSeasonIndexDoc {
  const teams: Record<string, BkTeamRef> = {};
  const rows: BkIndexGameTuple[] = [];
  for (const g of [...games].sort((a, b) => a.timestamp - b.timestamp || a.id - b.id)) {
    const st = mapStatus(g.status.short);
    const started = st === 'live' || st === 'finished';
    const home = teamRef(g.teams.home);
    const away = teamRef(g.teams.away);
    teams[home.id] = home;
    teams[away.id] = away;
    rows.push([
      String(g.id), g.timestamp, home.id, away.id,
      started ? g.scores.home.total ?? 0 : -1, started ? g.scores.away.total ?? 0 : -1,
      g.status.short, phases.get(g.id) ?? 'regular',
    ]);
  }
  return { leagueId, season, games: rows.map(encodeIndexGame), teams };
}

// ── Box score ────────────────────────────────────────────────────────────────

export function mapTeamBox(s: RawTeamStats): BkTeamBox {
  const n = (v: number | null | undefined) => v ?? 0;
  return {
    fg2m: s.field_goals?.total ?? null,
    fg2a: s.field_goals?.attempts ?? null,
    tpm: n(s.threepoint_goals?.total),
    tpa: n(s.threepoint_goals?.attempts),
    ftm: n(s.freethrows_goals?.total),
    fta: n(s.freethrows_goals?.attempts),
    reb: n(s.rebounds?.total),
    oreb: s.rebounds?.offence ?? null,
    dreb: s.rebounds?.defense ?? null,
    ast: n(s.assists),
    stl: n(s.steals),
    blk: n(s.blocks),
    tov: n(s.turnovers),
    pf: s.personal_fouls ?? null,
  };
}

/** "27:20" → 1640 seconds; null / "" / "DNP" → 0. */
export function parseMinutes(m: string | null | undefined): number {
  if (!m) return 0;
  const parts = m.split(':').map(x => parseInt(x, 10));
  if (!Number.isFinite(parts[0])) return 0;
  return parts[0] * 60 + (Number.isFinite(parts[1]) ? parts[1] : 0);
}

const SUFFIX = /^(jr\.?|sr\.?|ii|iii|iv|v)$/i;

/**
 * The provider writes box-score names "Surname Firstname" ("Robinson Duncan",
 * "Strawther Julian Lee") and some roster names "B. Williams". Returns the
 * row label "D. Robinson" and the full name "Duncan Robinson".
 * Limitation: two-word surnames without a hyphen ("Da Silva X") come out wrong.
 */
export function normalizePlayerName(raw: string): { name: string; fullName: string } {
  const clean = (raw || '').trim().replace(/\s+/g, ' ');
  if (!clean) return { name: '', fullName: '' };
  if (/^\p{L}\.\s/u.test(clean)) return { name: clean, fullName: clean };
  const t = clean.split(' ');
  if (t.length === 1) return { name: clean, fullName: clean };
  let surnameLen = 1;
  if (t.length > 2 && SUFFIX.test(t[1])) surnameLen = 2;
  const surname = t.slice(0, surnameLen).join(' ');
  const first = t.slice(surnameLen);
  if (!first.length) return { name: clean, fullName: clean };
  return { name: `${first[0][0]}. ${surname}`, fullName: `${first.join(' ')} ${surname}` };
}

export function mapPlayers(rows: RawPlayerStats[], homeTeamId: string): { players: BkPlayerLine[]; startersMarked: boolean } {
  const startersMarked = rows.some(r => r.type === 'starters');
  const lines: BkPlayerLine[] = rows.map(r => {
    const nm = normalizePlayerName(r.player.name);
    return {
      id: String(r.player.id),
      name: nm.name,
      fullName: nm.fullName,
      team: String(r.team.id) === homeTeamId ? 'home' : 'away',
      starter: r.type === 'starters',
      sec: parseMinutes(r.minutes),
      pts: r.points ?? 0,
      reb: r.rebounds?.total ?? 0,
      ast: r.assists ?? 0,
      fg2m: r.field_goals?.total ?? 0,
      fg2a: r.field_goals?.attempts ?? 0,
      tpm: r.threepoint_goals?.total ?? 0,
      tpa: r.threepoint_goals?.attempts ?? 0,
      ftm: r.freethrows_goals?.total ?? 0,
      fta: r.freethrows_goals?.attempts ?? 0,
    };
  });
  if (!startersMarked) {
    // Inferred: the five with most minutes of each team.
    for (const side of ['home', 'away'] as const) {
      lines.filter(l => l.team === side).sort((a, b) => b.sec - a.sec).slice(0, 5).forEach(l => { l.starter = true; });
    }
  }
  const sideOrder = (l: BkPlayerLine) => (l.team === 'home' ? 0 : 1);
  lines.sort((a, b) => sideOrder(a) - sideOrder(b) || Number(b.starter) - Number(a.starter) || b.sec - a.sec);
  return { players: lines, startersMarked };
}

/** Detail doc from the box score calls (timeline kept from `prev`). */
export function buildDetail(
  game: BkGameDoc,
  teamStats: RawTeamStats[],
  playerStats: RawPlayerStats[],
  prev: BkGameDetailDoc | null,
  nowMs: number,
): BkGameDetailDoc {
  const home = teamStats.find(s => String(s.team.id) === game.homeTeam.id);
  const away = teamStats.find(s => String(s.team.id) === game.awayTeam.id);
  const { players, startersMarked } = mapPlayers(playerStats, game.homeTeam.id);
  return {
    gameId: game.id,
    leagueId: game.leagueId,
    season: game.season,
    homeBox: home ? mapTeamBox(home) : prev?.homeBox ?? null,
    awayBox: away ? mapTeamBox(away) : prev?.awayBox ?? null,
    players: players.length ? players : prev?.players ?? [],
    startersMarked: players.length ? startersMarked : prev?.startersMarked ?? false,
    timeline: prev?.timeline ?? [],
    boxFetchedAt: nowMs,
  };
}

/**
 * New score reading for the «impulso», or null when nothing changed since the
 * last one (same period, minute and score).
 */
export function scoreSample(game: BkGameDoc, last: BkScoreSample | undefined, nowSec: number): BkScoreSample | null {
  if (game.status !== 'live' && game.status !== 'finished') return null;
  const period = game.period ?? (game.status === 'finished' ? Math.max(game.homeQuarters.length, 4) : 0);
  const minute = game.clockMinute ?? -1;
  const h = game.homeScore ?? 0;
  const a = game.awayScore ?? 0;
  if (last) {
    const p = last.split(',').map(Number);
    if (p[1] === period && p[2] === minute && p[3] === h && p[4] === a) return null;
  }
  return encodeScoreSample([nowSec, period, minute, h, a]);
}

// ── Season aggregates ────────────────────────────────────────────────────────

/** Player-season lines contributed by one finished game. */
export function playerSeasonWrites(game: BkGameDoc, detail: BkGameDetailDoc): Array<{
  docId: string;
  data: Pick<BkPlayerSeasonDoc, 'playerId' | 'name' | 'fullName' | 'teamId' | 'leagueId' | 'season' | 'seasonKey'> & {
    games: Record<string, BkPlayerGame>;
  };
}> {
  const out = [];
  for (const p of detail.players) {
    if (p.sec <= 0 && p.pts === 0) continue; // did not play
    const isHome = p.team === 'home';
    const teamId = isHome ? game.homeTeam.id : game.awayTeam.id;
    const opp = isHome ? game.awayTeam.id : game.homeTeam.id;
    const win = game.winner === p.team ? 1 : 0;
    const line: BkPlayerGame = [
      game.timestamp, opp, isHome ? 1 : 0, p.starter ? 1 : 0, p.sec, p.pts, p.reb, p.ast,
      p.fg2m, p.fg2a, p.tpm, p.tpa, p.ftm, p.fta, win, game.phase,
    ];
    out.push({
      docId: `${p.id}_${game.leagueId}_${game.season}`,
      data: {
        playerId: p.id, name: p.name, fullName: p.fullName, teamId,
        leagueId: game.leagueId, season: game.season, seasonKey: `${game.leagueId}_${game.season}`,
        games: { [game.id]: line },
      },
    });
  }
  return out;
}

export function teamSeasonWrites(game: BkGameDoc, detail: BkGameDetailDoc): Array<{ docId: string; data: Record<string, unknown> }> {
  if (game.homeScore == null || game.awayScore == null) return [];
  const one = (side: 'home' | 'away') => {
    const team = side === 'home' ? game.homeTeam : game.awayTeam;
    const opp = side === 'home' ? game.awayTeam : game.homeTeam;
    const pf = side === 'home' ? game.homeScore! : game.awayScore!;
    const pa = side === 'home' ? game.awayScore! : game.homeScore!;
    return {
      docId: `${team.id}_${game.leagueId}_${game.season}`,
      data: {
        teamId: team.id, leagueId: game.leagueId, season: game.season, seasonKey: `${game.leagueId}_${game.season}`,
        games: { [game.id]: { ts: game.timestamp, opp: opp.id, home: side === 'home', pf, pa,
          box: side === 'home' ? detail.homeBox : detail.awayBox } },
      },
    };
  };
  return [one('home'), one('away')];
}

/** Leaders (per-game averages) from every player-season doc of a league-season. */
export function buildLeaders(
  leagueId: string,
  season: string,
  docs: BkPlayerSeasonDoc[],
  phaseOf: (gameId: string) => BkPhase | undefined,
  top = 25,
): BkLeadersDoc {
  type Acc = { id: string; name: string; teamId: string; gp: number; pts: number; reb: number; ast: number; tpm: number };
  const acc: Acc[] = [];
  let maxGp = 0;
  for (const d of docs) {
    const a: Acc = { id: d.playerId, name: d.name, teamId: d.teamId, gp: 0, pts: 0, reb: 0, ast: 0, tpm: 0 };
    for (const [gid, g] of Object.entries(d.games ?? {})) {
      const ph = g[15] ?? phaseOf(gid);
      if (ph && ph !== 'regular') continue; // leaders = regular season (NBA Cup group games count)
      a.gp++; a.pts += g[5]; a.reb += g[6]; a.ast += g[7]; a.tpm += g[10];
    }
    if (a.gp) acc.push(a);
    maxGp = Math.max(maxGp, a.gp);
  }
  const minGames = Math.max(1, Math.floor(maxGp / 2));
  const rank = (k: 'pts' | 'reb' | 'ast' | 'tpm'): BkLeaderRow[] =>
    acc.filter(a => a.gp >= minGames)
      .map(a => ({ playerId: a.id, name: a.name, teamId: a.teamId, games: a.gp, value: Math.round((a[k] / a.gp) * 10) / 10 }))
      .sort((x, y) => y.value - x.value || y.games - x.games)
      .slice(0, top);
  return { leagueId, season, minGames, pts: rank('pts'), reb: rank('reb'), ast: rank('ast'), tpm: rank('tpm') };
}

// ── Standings ────────────────────────────────────────────────────────────────

/**
 * Standings from the provider rows (regular season only), plus what it does not
 * give and the app shows: home / away record, last 10, streak, games behind.
 * Those come from the season index (finished regular-season games).
 */
export function buildStandings(
  leagueId: string,
  season: string,
  rawStages: RawStandingRow[][],
  index: BkSeasonIndexDoc | null,
): BkStandingsDoc {
  const flat = rawStages.flat();
  const stages = [...new Set(flat.map(r => r.stage))];
  // NBA: "NBA - Regular Season". LNBP: the first stage that isn't pre-season.
  const stage = stages.find(s => /regular/i.test(s)) ?? stages.find(s => !/pre-?season/i.test(s)) ?? stages[0];
  const rows = flat.filter(r => r.stage === stage);

  // Results per team from the index, oldest first.
  const results = new Map<string, Array<{ ts: number; win: boolean; home: boolean }>>();
  for (const raw of index?.games ?? []) {
    const [, ts, h, a, hs, as, short, phase] = parseIndexGame(raw);
    if (phase !== 'regular' || !isFinalShort(short) || hs < 0 || hs === as) continue;
    const push = (team: string, win: boolean, home: boolean) => {
      const arr = results.get(team) ?? [];
      arr.push({ ts, win, home });
      results.set(team, arr);
    };
    push(h, hs > as, true);
    push(a, as > hs, false);
  }
  for (const arr of results.values()) arr.sort((x, y) => x.ts - y.ts);

  const groups = new Map<string, BkStandingRow[]>();
  for (const r of rows) {
    const id = String(r.team.id);
    // Only as many games as the provider counts for the table: keeps playoff
    // games out even before the phases are known (LNBP).
    const res = (results.get(id) ?? []).slice(0, r.games.played);
    const rec = (f: (x: { win: boolean; home: boolean }) => boolean): [number, number] =>
      [res.filter(x => f(x) && x.win).length, res.filter(x => f(x) && !x.win).length];
    const last10 = res.slice(-10);
    let streak: string | null = null;
    if (res.length) {
      const lastWin = res[res.length - 1].win;
      let n = 0;
      for (let i = res.length - 1; i >= 0 && res[i].win === lastWin; i--) n++;
      streak = `${lastWin ? 'G' : 'P'}${n}`;
    }
    const pct = r.games.win.percentage != null ? Number(r.games.win.percentage)
      : r.games.played ? r.games.win.total / r.games.played : 0;
    const row: BkStandingRow = {
      teamId: id,
      team: teamRef(r.team),
      position: r.position,
      played: r.games.played,
      won: r.games.win.total,
      lost: r.games.lose.total,
      pct: Math.round(pct * 1000) / 1000,
      gamesBehind: 0,
      pointsFor: r.points.for,
      pointsAgainst: r.points.against,
      home: rec(x => x.home),
      away: rec(x => !x.home),
      last10: [last10.filter(x => x.win).length, last10.filter(x => !x.win).length],
      streak,
      description: r.description || null,
    };
    // LNBP comes as a single table without a name.
    const groupName = r.group?.name || BK_LEAGUE_CONFIG[leagueId]?.name || 'Tabla';
    const list = groups.get(groupName) ?? [];
    list.push(row);
    groups.set(groupName, list);
  }

  const out: BkStandingsGroup[] = [];
  for (const [name, list] of groups) {
    list.sort((a, b) => a.position - b.position);
    const lead = list[0];
    for (const row of list) {
      row.gamesBehind = lead ? ((lead.won - row.won) + (row.lost - lead.lost)) / 2 : 0;
    }
    const kind = /conference/i.test(name) ? 'conference' : /division/i.test(name) ? 'division' : 'league';
    out.push({ name, kind, rows: list });
  }
  const kindOrder = { conference: 0, division: 1, league: 2 } as const;
  out.sort((a, b) => kindOrder[a.kind] - kindOrder[b.kind] || a.name.localeCompare(b.name));
  return { leagueId, season, groups: out };
}

// ── Odds → market reading ───────────────────────────────────────────────────

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Fair probability of the first outcome of a two-way price (margin removed). */
function fair(o1: number, o2: number): number | null {
  if (!(o1 > 1) || !(o2 > 1)) return null;
  const a = 1 / o1;
  const b = 1 / o2;
  return a / (a + b);
}

/**
 * Line whose two sides are closest to 50/50, as the median across bookmakers.
 * `pairs(values)` maps a bookmaker's values to line → [oddA, oddB].
 */
function mainLine(
  books: RawOddsGame['bookmakers'],
  betName: string,
  parse: (value: string) => { side: 'a' | 'b'; line: number } | null,
): number | null {
  const lines: number[] = [];
  for (const b of books) {
    const bet = b.bets.find(x => x.name === betName);
    if (!bet) continue;
    const byLine = new Map<number, { a?: number; b?: number }>();
    for (const v of bet.values) {
      const p = parse(v.value);
      const odd = Number(v.odd);
      if (!p || !Number.isFinite(odd)) continue;
      const e = byLine.get(p.line) ?? {};
      e[p.side] = odd;
      byLine.set(p.line, e);
    }
    let best: { line: number; d: number } | null = null;
    for (const [line, e] of byLine) {
      if (e.a == null || e.b == null) continue;
      const f = fair(e.a, e.b);
      if (f == null) continue;
      const d = Math.abs(f - 0.5);
      if (!best || d < best.d) best = { line, d };
    }
    if (best) lines.push(best.line);
  }
  const m = median(lines);
  return m == null ? null : Math.round(m * 2) / 2;
}

/**
 * Market reading of one game (never names a bookmaker — owner decision):
 * home win probability (median of the margin-free Home/Away prices), main
 * spread for the home team and main total.
 */
export function oddsReading(o: RawOddsGame, atSec: number): BkOddsReading | null {
  const probs: number[] = [];
  for (const b of o.bookmakers) {
    const bet = b.bets.find(x => x.name === 'Home/Away');
    if (!bet) continue;
    const h = Number(bet.values.find(v => v.value === 'Home')?.odd);
    const a = Number(bet.values.find(v => v.value === 'Away')?.odd);
    const f = fair(h, a);
    if (f != null) probs.push(f);
  }
  const p = median(probs);
  if (p == null) return null;
  // "Home -3" / "Away -3": both sides quoted on the home line.
  const spread = mainLine(o.bookmakers, 'Asian Handicap', v => {
    const m = /^(Home|Away)\s*([+-]?\d+(?:\.\d+)?)$/.exec(v.trim());
    return m ? { side: m[1] === 'Home' ? 'a' : 'b', line: Number(m[2]) } : null;
  });
  const total = mainLine(o.bookmakers, 'Over/Under', v => {
    const m = /^(Over|Under)\s*(\d+(?:\.\d+)?)$/.exec(v.trim());
    return m ? { side: m[1] === 'Over' ? 'a' : 'b', line: Number(m[2]) } : null;
  });
  return { at: atSec, homeWinPct: Math.round(p * 1000) / 10, spread, total, books: probs.length };
}

/** Adds a reading to the game's odds doc (keeps the first and the last 12). */
export function mergeOdds(gameId: string, prev: BkOddsDoc | null, r: BkOddsReading): BkOddsDoc {
  const last = prev?.latest;
  const same = last && last.homeWinPct === r.homeWinPct && last.spread === r.spread && last.total === r.total;
  const history = same ? prev!.history : [...(prev?.history ?? []), r].slice(-12);
  return { gameId, latest: same ? last! : r, first: prev?.first ?? r, history };
}

// ── Roster / H2H ─────────────────────────────────────────────────────────────

export function mapRoster(rows: RawRosterPlayer[]): BkRosterPlayer[] {
  return rows.map((r): BkRosterPlayer => {
    const nm = normalizePlayerName(r.name);
    const pos = (r.position || '').trim().charAt(0).toUpperCase();
    return {
      id: String(r.id),
      name: nm.fullName || nm.name,
      position: pos === 'G' || pos === 'F' || pos === 'C' ? pos : null,
      country: r.country || null,
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/** Finished meetings between two teams, newest first, max 20. */
export function h2hGames(games: RawGame[]): string[] {
  return games
    .filter(g => isFinalShort(g.status.short) && g.scores.home.total != null && g.scores.away.total != null)
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 20)
    .map(g => [g.id, g.timestamp, g.teams.home.id, g.teams.away.id, g.scores.home.total, g.scores.away.total,
      String(g.league.season)].join(','));
}
