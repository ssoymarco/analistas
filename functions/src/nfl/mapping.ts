/**
 * nfl/mapping.ts
 *
 * Pure mapping from provider payloads to the nfl_* documents
 * (shared/nfl/model.ts). No I/O: the jobs and the local script share it, and
 * the local script checks it against the prototype's saved responses.
 */

import {
  NFL_LEAGUE,
  encodeIndexGame,
  encodePlayerGame,
  encodeRound,
  encodeScoreSample,
  encodeTeamGame,
  clockSeconds,
  passerRating,
  type NflConference,
  type NflGameDoc,
  type NflGameStatus,
  type NflIndexTeam,
  type NflInjury,
  type NflOddsDoc,
  type NflPlayerDoc,
  type NflPlayerLine,
  type NflRosterPlayer,
  type NflScoringPlay,
  type NflSeasonIndexDoc,
  type NflStage,
  type NflStandingRow,
  type NflStandingsDoc,
  type NflStatGroup,
  type NflTeamGameStats,
} from '../shared/nfl/model';
import type {
  RawEvent,
  RawGame,
  RawInjury,
  RawOdds,
  RawPlayerSeason,
  RawPlayerStats,
  RawRosterPlayer,
  RawStanding,
  RawStatValue,
  RawTeamStats,
} from './apisports-types';
import { isNflTeam, nflTeamRef } from './teams';

// ── Small helpers ───────────────────────────────────────────────────────────

export function utcDate(tsSec: number): string {
  return new Date(tsSec * 1000).toISOString().slice(0, 10);
}

/** "8-15", "16/23", "3-24" → [8, 15]. */
export function frac(v: unknown): [number, number] {
  const p = String(v ?? '0-0').split(/[-/]/).map(x => Number(x) || 0);
  return [p[0] ?? 0, p[1] ?? 0];
}

/** "2,608" / "5.3" / 12 / null → number (0 when empty). */
export function num(v: unknown): number {
  if (v == null || v === '') return 0;
  const n = Number(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
}

/** "36:45" → 2205 seconds. */
function mmss(v: unknown): number {
  const m = /^(\d+):(\d{2})$/.exec(String(v ?? ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
}

export const FINAL_SHORT = new Set(['FT', 'AOT']);
export const isFinalShort = (s: string) => FINAL_SHORT.has(s);
const OFF_SHORT = new Set(['PST', 'CANC', 'SUSP', 'ABD', 'AWD', 'INTR']);

export function statusOf(short: string): NflGameStatus {
  if (short === 'NS' || short === 'TBD') return 'scheduled';
  if (isFinalShort(short)) return 'finished';
  if (OFF_SHORT.has(short)) return 'interrupted';
  return 'live';
}

/** Q1..Q4 → 1..4, OT → 5, HT → 2 (break, clock null); null when not in play. */
export function quarterOf(short: string): number | null {
  const m = /^Q([1-4])$/.exec(short);
  if (m) return Number(m[1]);
  if (short === 'OT') return 5;
  if (short === 'HT') return 2;
  return null;
}

const QUARTER_NAME: Record<string, number> = { First: 1, Second: 2, Third: 3, Fourth: 4, Overtime: 5, OT: 5 };

// ── Weeks ───────────────────────────────────────────────────────────────────

const POST_WEEKS: Record<string, [string, string]> = {
  'Wild Card': ['post_wc', 'Comodines'],
  'Divisional Round': ['post_div', 'Ronda divisional'],
  'Conference Championships': ['post_conf', 'Campeonatos de conferencia'],
  'Pro Bowl': ['post_pb', 'Pro Bowl'],
  'Super Bowl': ['post_sb', 'Super Bowl'],
};

export function stageOf(raw: string | null | undefined, dateIso?: string): NflStage {
  if (raw === 'Regular Season') return 'reg';
  if (raw === 'Post Season') return 'post';
  if (raw === 'Pre Season' || raw === 'Hall of Fame Weekend') return 'pre';
  // Old seasons come without a stage: August and the first days of September were pre-season.
  if (dateIso && (dateIso.slice(5, 7) === '08' || (dateIso.slice(5, 7) === '09' && dateIso.slice(8, 10) <= '04'))) return 'pre';
  if (dateIso && ['01', '02'].includes(dateIso.slice(5, 7))) return 'post';
  return 'reg';
}

/** Week key and Spanish label (the prototype's rlabel). */
export function roundOf(stage: NflStage, week: string | null): { key: string; stage: NflStage; label: string } {
  const w = week ?? '';
  if (w === 'Hall of Fame Weekend') return { key: 'pre_hof', stage: 'pre', label: 'Salón de la Fama' };
  const post = POST_WEEKS[w];
  if (post) return { key: post[0], stage: 'post', label: post[1] };
  const n = /\d+/.exec(w)?.[0] ?? '0';
  if (stage === 'reg') return { key: `reg_${n}`, stage, label: `Semana ${n}` };
  if (stage === 'post') return { key: `post_${n}`, stage, label: w };
  return { key: `pre_${n}`, stage: 'pre', label: `Pretemporada ${n}` };
}

/** Games with both teams known (post-season placeholders and the Pro Bowl sides are dropped). */
export function playableGames(raw: RawGame[]): RawGame[] {
  return raw.filter(g => g.league?.id === Number(NFL_LEAGUE.id) && isNflTeam(g.teams.home.id) && isNflTeam(g.teams.away.id));
}

// ── Games ───────────────────────────────────────────────────────────────────

export type VenueMap = Record<string, { venue: string; city: string | null }>;

/** Usual stadium of each team: the most used as home team in the regular season. */
export function usualVenues(raw: RawGame[]): VenueMap {
  const count = new Map<string, Map<string, { n: number; city: string | null }>>();
  for (const g of raw) {
    if (g.game.stage !== 'Regular Season' || !g.game.venue?.name) continue;
    const id = String(g.teams.home.id);
    const m = count.get(id) ?? new Map();
    const cur = m.get(g.game.venue.name) ?? { n: 0, city: g.game.venue.city ?? null };
    cur.n++;
    m.set(g.game.venue.name, cur);
    count.set(id, m);
  }
  const out: VenueMap = {};
  for (const [id, m] of count) {
    const best = [...m.entries()].sort((a, b) => b[1].n - a[1].n)[0];
    if (best) out[id] = { venue: best[0], city: best[1].city };
  }
  return out;
}

function quarters(s: RawGame['scores']['home']): number[] {
  const q = [s.quarter_1, s.quarter_2, s.quarter_3, s.quarter_4].map(v => v ?? 0);
  return s.overtime != null ? [...q, s.overtime] : q;
}

export function mapGame(g: RawGame, venues: VenueMap = {}): NflGameDoc {
  const short = g.game.status.short;
  const status = statusOf(short);
  const stage = stageOf(g.game.stage, g.game.date.date);
  const round = roundOf(stage, g.game.week);
  const played = g.scores.home.total != null && g.scores.away.total != null && status !== 'scheduled';
  const hs = played ? g.scores.home.total : null;
  const as = played ? g.scores.away.total : null;
  const home = nflTeamRef(g.teams.home);
  const usual = venues[home.id]?.venue;
  const venue = g.game.venue?.name ?? null;
  const quarter = status === 'live' ? quarterOf(short) : null;
  return {
    id: String(g.game.id),
    sport: 'nfl',
    leagueId: NFL_LEAGUE.id,
    season: String(g.league.season),
    stage,
    round: round.key,
    roundLabel: round.label,
    homeTeam: home,
    awayTeam: nflTeamRef(g.teams.away),
    homeScore: hs,
    awayScore: as,
    homeQuarters: played ? quarters(g.scores.home) : [],
    awayQuarters: played ? quarters(g.scores.away) : [],
    status,
    statusShort: short,
    quarter,
    clock: status === 'live' && short !== 'HT' ? (g.game.status.timer ?? null) : null,
    timestamp: g.game.date.timestamp,
    date: utcDate(g.game.date.timestamp),
    venue,
    city: g.game.venue?.city ?? null,
    neutralVenue: !!(usual && venue && venue !== usual),
    winner: status === 'finished' && hs != null && as != null ? (hs > as ? 'home' : as > hs ? 'away' : 'tie') : null,
  };
}

/** What makes a row worth rewriting (status, score, quarters, kick-off, venue). */
export function gameFingerprint(d: NflGameDoc): string {
  return [d.statusShort, d.timestamp, d.homeScore, d.awayScore, d.homeQuarters.join('-'), d.awayQuarters.join('-'),
    d.venue, d.round, d.neutralVenue ? 1 : 0, d.homeTeam.id, d.awayTeam.id].join('|');
}

// ── Season index ────────────────────────────────────────────────────────────

export function buildSeasonIndex(season: string, raw: RawGame[]): NflSeasonIndexDoc {
  const games = playableGames(raw).sort((a, b) => a.game.date.timestamp - b.game.date.timestamp);
  const venues = usualVenues(games);
  const rounds: Array<{ key: string; stage: NflStage; label: string }> = [];
  const roundIdx = new Map<string, number>();
  const teams: Record<string, NflIndexTeam> = {};
  const rows: string[] = [];
  const days = new Set<string>();
  let regPoints = 0;
  let regGames = 0;
  for (const g of games) {
    const d = mapGame(g, venues);
    if (!roundIdx.has(d.round)) {
      roundIdx.set(d.round, rounds.length);
      rounds.push({ key: d.round, stage: d.stage, label: d.roundLabel });
    }
    for (const t of [d.homeTeam, d.awayTeam]) {
      if (!teams[t.id]) teams[t.id] = { ...t, venue: venues[t.id]?.venue ?? null, city: venues[t.id]?.city ?? null };
    }
    days.add(d.date);
    const fin = d.status === 'finished';
    if (fin && d.stage === 'reg') {
      regPoints += (d.homeScore ?? 0) + (d.awayScore ?? 0);
      regGames++;
    }
    rows.push(encodeIndexGame([
      d.id, d.timestamp, roundIdx.get(d.round)!, d.homeTeam.id, d.awayTeam.id,
      d.homeScore ?? -1, d.awayScore ?? -1, d.statusShort, d.neutralVenue ? 1 : 0, d.homeQuarters, d.awayQuarters,
    ]));
  }
  const pendingPostseason = raw.filter(g => g.game.stage === 'Post Season' && !(isNflTeam(g.teams.home.id) && isNflTeam(g.teams.away.id))).length;
  return {
    leagueId: NFL_LEAGUE.id,
    season,
    rounds: rounds.map(encodeRound),
    games: rows,
    teams,
    days: [...days].sort(),
    avgPoints: regGames ? Math.round((regPoints / regGames) * 10) / 10 : 0,
    pendingPostseason,
  };
}

// ── Live readings ───────────────────────────────────────────────────────────

/** Score reading for the timeline; null when it repeats the last one. */
export function scoreSample(g: NflGameDoc, last: string | undefined, nowSec: number): string | null {
  if (g.homeScore == null || g.awayScore == null) return null;
  const q = g.quarter ?? (g.status === 'finished' ? (g.homeQuarters.length > 4 ? 5 : 4) : 0);
  const left = g.status === 'finished' ? 0 : (clockSeconds(g.clock) ?? -1);
  const s = encodeScoreSample([nowSec, q, left, g.homeScore, g.awayScore]);
  if (last) {
    const a = last.split(',').slice(1).join(',');
    if (a === s.split(',').slice(1).join(',')) return null;
  }
  return s;
}

export function statsSample(g: NflGameDoc, h: NflTeamGameStats, a: NflTeamGameStats, nowSec: number): string {
  const q = g.quarter ?? (g.status === 'finished' ? 4 : 0);
  const left = g.status === 'finished' ? 0 : (clockSeconds(g.clock) ?? -1);
  return [nowSec, q, left, h.yards, a.yards, h.firstDowns, a.firstDowns, h.plays, a.plays,
    h.redZoneAtt, a.redZoneAtt, h.sacks, a.sacks, h.turnovers, a.turnovers].join(',');
}

// ── Game detail ─────────────────────────────────────────────────────────────

export function mapEvents(raw: RawEvent[]): NflScoringPlay[] {
  return raw.map(e => ({
    quarter: QUARTER_NAME[e.quarter] ?? 0,
    clock: e.minute ?? '',
    teamId: String(e.team?.id ?? ''),
    playerId: e.player?.id ? String(e.player.id) : null,
    playerName: e.player?.name ?? null,
    type: e.type,
    text: (e.comment ?? '').replace(/&apos;/g, "'"),
    home: e.score?.home ?? 0,
    away: e.score?.away ?? 0,
  }));
}

export function mapTeamStats(t: RawTeamStats): NflTeamGameStats {
  const s = t.statistics;
  const [m3, a3] = frac(s.first_downs?.third_down_efficiency);
  const [m4, a4] = frac(s.first_downs?.fourth_down_efficiency);
  const [cmp, att] = frac(s.passing?.comp_att);
  const [sk, skY] = frac(s.passing?.sacks_yards_lost);
  const [rzm, rza] = frac(s.red_zone?.made_att);
  const [pen, penY] = frac(s.penalties?.total);
  return {
    firstDowns: num(s.first_downs?.total),
    firstDownsPassing: num(s.first_downs?.passing),
    firstDownsRushing: num(s.first_downs?.rushing),
    firstDownsPenalty: num(s.first_downs?.from_penalties),
    thirdDownMade: m3, thirdDownAtt: a3,
    fourthDownMade: m4, fourthDownAtt: a4,
    plays: num(s.plays?.total),
    yards: num(s.yards?.total),
    yardsPerPlay: num(s.yards?.yards_per_play),
    drives: num(s.yards?.total_drives),
    passYards: num(s.passing?.total),
    passCmp: cmp, passAtt: att,
    yardsPerPass: num(s.passing?.yards_per_pass),
    interceptionsThrown: num(s.passing?.interceptions_thrown),
    sacked: sk, sackedYards: skY,
    rushYards: num(s.rushings?.total),
    rushAtt: num(s.rushings?.attempts),
    yardsPerRush: num(s.rushings?.yards_per_rush),
    redZoneMade: rzm, redZoneAtt: rza,
    penalties: pen, penaltyYards: penY,
    turnovers: num(s.turnovers?.total),
    fumblesLost: num(s.turnovers?.lost_fumbles),
    possessionSec: mmss(s.posession?.total),
    interceptions: num(s.interceptions?.total),
    fumblesRecovered: num(s.fumbles_recovered?.total),
    sacks: num(s.sacks?.total),
    safeties: num(s.safeties?.total),
    defensiveTouchdowns: num(s.int_touchdowns?.total),
    pointsAgainst: num(s.points_against?.total),
  };
}

const GROUPS: Record<string, NflStatGroup> = {
  Passing: 'passing', Rushing: 'rushing', Receiving: 'receiving', Interceptions: 'interceptions',
  Defensive: 'defensive', Kick_returns: 'kickReturns', Punt_returns: 'puntReturns', Kicking: 'kicking',
  Punting: 'punting', Fumbles: 'fumbles',
};

/** Provider stat name → our key, per group. Fractions map to two keys. */
const STAT_KEYS: Record<NflStatGroup, Record<string, string | [string, string]>> = {
  passing: {
    'comp att': ['cmp', 'att'], yards: 'yds', average: 'avg', 'passing touch downs': 'td', interceptions: 'int',
    sacks: ['sk', 'skYds'], rating: 'rating', 'two pt': 'twoPt',
  },
  rushing: { 'total rushes': 'att', yards: 'yds', average: 'avg', 'rushing touch downs': 'td', 'longest rush': 'lng', 'two pt': 'twoPt' },
  receiving: {
    targets: 'tgt', 'total receptions': 'rec', yards: 'yds', average: 'avg', 'receiving touch downs': 'td',
    'longest reception': 'lng', 'two pt': 'twoPt',
  },
  interceptions: { 'total interceptions': 'int', yards: 'yds', 'intercepted touch downs': 'td' },
  defensive: {
    tackles: 'tk', 'unassisted tackles': 'solo', sacks: 'sk', tfl: 'tfl', 'passes defended': 'pd', 'qb hts': 'qbh',
    'interceptions for touch downs': 'td', 'blocked kicks': 'blk', ff: 'ff',
  },
  kickReturns: { total: 'ret', yards: 'yds', average: 'avg', lg: 'lng', td: 'td' },
  puntReturns: { total: 'ret', yards: 'yds', average: 'avg', lg: 'lng', td: 'td' },
  kicking: {
    'field goals': ['fgm', 'fga'], pct: 'pct', long: 'lng', 'extra point': ['xpm', 'xpa'], points: 'pts',
    'field goals from 1 19 yards': ['fg1m', 'fg1a'], 'field goals from 20 29 yards': ['fg20m', 'fg20a'],
    'field goals from 30 39 yards': ['fg30m', 'fg30a'], 'field goals from 40 49 yards': ['fg40m', 'fg40a'],
    'field goals from 50 yards': ['fg50m', 'fg50a'],
  },
  punting: { total: 'punts', yards: 'yds', average: 'avg', touchbacks: 'tb', in20: 'in20', lg: 'lng' },
  fumbles: { total: 'fum', lost: 'lost', rec: 'rec', 'rec td': 'recTd' },
};

function statMap(group: NflStatGroup, stats: RawStatValue[]): Record<string, number> {
  const keys = STAT_KEYS[group];
  const out: Record<string, number> = {};
  for (const st of stats) {
    const k = keys[st.name];
    if (!k || st.value == null) continue;
    if (Array.isArray(k)) {
      const [a, b] = frac(st.value);
      out[k[0]] = a;
      out[k[1]] = b;
    } else {
      out[k] = num(st.value);
    }
  }
  if (group === 'passing') {
    const r = passerRating(out.cmp ?? 0, out.att ?? 0, out.yds ?? 0, out.td ?? 0, out.int ?? 0);
    if (r != null) out.prt = r;
  }
  return out;
}

export function mapPlayerStats(raw: RawPlayerStats[]): NflPlayerLine[] {
  const out: NflPlayerLine[] = [];
  for (const t of raw) {
    for (const g of t.groups ?? []) {
      const group = GROUPS[g.name];
      if (!group) continue;
      for (const p of g.players ?? []) {
        out.push({ id: String(p.player.id), name: p.player.name, teamId: String(t.team.id), group, s: statMap(group, p.statistics ?? []) });
      }
    }
  }
  return out;
}

// ── Season lines (team and player) ──────────────────────────────────────────

/** Team line of one finished game for nfl_team_seasons. */
export function teamGameLine(g: NflGameDoc, teamId: string, mine: NflTeamGameStats, opp: NflTeamGameStats): string {
  const home = g.homeTeam.id === teamId;
  return encodeTeamGame({
    ts: g.timestamp, oppId: home ? g.awayTeam.id : g.homeTeam.id, isHome: home ? 1 : 0, stage: g.stage,
    pf: (home ? g.homeScore : g.awayScore) ?? 0, pa: (home ? g.awayScore : g.homeScore) ?? 0,
    yds: mine.yards, ydsA: opp.yards, pas: mine.passYards, pasA: opp.passYards, rus: mine.rushYards, rusA: opp.rushYards,
    to: mine.turnovers, tk: opp.turnovers, sk: mine.sacks, skA: opp.sacks,
    m3: mine.thirdDownMade, a3: mine.thirdDownAtt, mr: mine.redZoneMade, ar: mine.redZoneAtt,
  });
}

/** Player game lines of one game: playerId → { teamId, name, line } (the prototype's per-game counters). */
export function playerGameLines(g: NflGameDoc, players: NflPlayerLine[]): Map<string, { teamId: string; name: string; line: string }> {
  const acc = new Map<string, { teamId: string; name: string; v: Record<string, number | string> }>();
  for (const p of players) {
    const home = g.homeTeam.id === p.teamId;
    const cur = acc.get(p.id) ?? {
      teamId: p.teamId, name: p.name,
      v: { ts: g.timestamp, teamId: p.teamId, oppId: home ? g.awayTeam.id : g.homeTeam.id, isHome: home ? 1 : 0, stage: g.stage } as Record<string, number | string>,
    };
    const v = cur.v;
    const add = (k: string, x: number | undefined) => { v[k] = (Number(v[k]) || 0) + (x ?? 0); };
    const s = p.s;
    const bit = { passing: 1, rushing: 2, receiving: 4, defensive: 8, kicking: 16, punting: 32 }[p.group as string] ?? 0;
    v.u = (Number(v.u) || 0) | bit;
    switch (p.group) {
      case 'passing': add('pc', s.cmp); add('pa', s.att); add('py', s.yds); add('ptd', s.td); add('pin', s.int); break;
      case 'rushing': add('rn', s.att); add('ry', s.yds); add('rtd', s.td); break;
      case 'receiving': add('ct', s.tgt); add('cr', s.rec); add('cy', s.yds); add('ctd', s.td); break;
      case 'defensive': add('tk', s.tk); add('sk', s.sk); add('tfl', s.tfl); add('pd', s.pd); add('qh', s.qbh); add('ff', s.ff); break;
      case 'interceptions': add('it', s.int); break;
      case 'kicking': add('fgm', s.fgm); add('fga', s.fga); add('xpm', s.xpm); add('xpa', s.xpa); break;
      case 'punting': add('pn', s.punts); add('pyd', s.yds); break;
      default: break;
    }
    acc.set(p.id, cur);
  }
  const out = new Map<string, { teamId: string; name: string; line: string }>();
  for (const [id, a] of acc) out.set(id, { teamId: a.teamId, name: a.name, line: encodePlayerGame(a.v) });
  return out;
}

// ── Standings ───────────────────────────────────────────────────────────────

const pctOf = (r: { won: number; lost: number; ties: number }) => {
  const gp = r.won + r.lost + r.ties;
  return gp ? (r.won + r.ties / 2) / gp : 0;
};

function streakEs(s: string | null): string | null {
  const m = /^([WLT])(\d+)$/.exec(s ?? '');
  if (!m) return null;
  return `${{ W: 'G', L: 'P', T: 'E' }[m[1] as 'W' | 'L' | 'T']}${m[2]}`;
}

/**
 * Standings + seeds. Seeds as in the prototype: division leaders (place 1 in
 * their division) first, by win percentage then point difference; then the
 * rest the same way. (The NFL's full tie-breakers are not applied.)
 */
export function mapStandings(raw: RawStanding[], season: string): NflStandingsDoc {
  const rows: NflStandingRow[] = raw.filter(s => isNflTeam(s.team.id)).map(s => {
    const team = nflTeamRef(s.team);
    const conf: NflConference = /National/i.test(s.conference) || /^NFC/.test(s.division) ? 'NFC' : 'AFC';
    return {
      teamId: team.id,
      team,
      conference: conf,
      division: team.division ?? 'Este',
      divisionRank: s.position,
      won: s.won ?? 0,
      lost: s.lost ?? 0,
      ties: s.ties ?? 0,
      pct: Math.round(pctOf({ won: s.won ?? 0, lost: s.lost ?? 0, ties: s.ties ?? 0 }) * 1000) / 1000,
      pointsFor: s.points?.for ?? 0,
      pointsAgainst: s.points?.against ?? 0,
      home: s.records?.home ?? '0-0',
      road: s.records?.road ?? '0-0',
      conferenceRecord: s.records?.conference ?? '0-0',
      divisionRecord: s.records?.division ?? '0-0',
      streak: streakEs(s.streak),
      seed: 0,
    };
  });
  const byPct = (a: NflStandingRow, b: NflStandingRow) =>
    pctOf(b) - pctOf(a) || (b.pointsFor - b.pointsAgainst) - (a.pointsFor - a.pointsAgainst);
  const seeds = {} as Record<NflConference, string[]>;
  for (const conf of ['AFC', 'NFC'] as NflConference[]) {
    const cf = rows.filter(r => r.conference === conf);
    const order = [...cf.filter(r => r.divisionRank === 1).sort(byPct), ...cf.filter(r => r.divisionRank !== 1).sort(byPct)];
    order.forEach((r, i) => { r.seed = i + 1; });
    seeds[conf] = order.map(r => r.teamId);
  }
  return { leagueId: NFL_LEAGUE.id, season, rows, seeds };
}

// ── Rosters and injuries ────────────────────────────────────────────────────

function cm(h: string | null): number | null {
  const m = /(\d+)' ?(\d+)/.exec(h ?? '');
  return m ? Math.round((Number(m[1]) * 12 + Number(m[2])) * 2.54) : null;
}

function kg(w: string | null): number | null {
  const m = /(\d+)/.exec(w ?? '');
  return m ? Math.round(Number(m[1]) * 0.4536) : null;
}

export function mapRosterPlayer(p: RawRosterPlayer): NflRosterPlayer {
  return {
    id: String(p.id), name: p.name, position: p.position ?? null, group: p.group ?? null,
    number: p.number ?? null, age: p.age ?? null, experience: p.experience ?? null, photo: p.image ?? null,
  };
}

export function mapPlayerDoc(p: RawRosterPlayer, teamId: string | null): NflPlayerDoc {
  return {
    id: String(p.id), name: p.name, position: p.position ?? null, group: p.group ?? null,
    number: p.number ?? null, age: p.age ?? null, heightCm: cm(p.height), weightKg: kg(p.weight),
    college: p.college ?? null, experience: p.experience ?? null, teamId, photo: p.image ?? null,
  };
}

export function mapInjuries(raw: RawInjury[]): NflInjury[] {
  return raw.map(i => ({
    playerId: String(i.player.id),
    name: i.player.name,
    date: i.date,
    status: i.status,
    description: (i.description ?? '').replace(/&apos;/g, "'"),
  }));
}

/** Inactives of the report for a game day (descriptions "Inactive for Week 13", "Coach's Decision"). */
export function inactivesOf(report: NflInjury[], fromDate: string): NflInjury[] {
  return report.filter(i => i.date >= fromDate && (/Inactive/i.test(i.description) || /Inactive/i.test(i.status)));
}

// ── Season totals from the provider (players/statistics) ────────────────────

const SEASON_KEYS: Record<string, Record<string, string>> = {
  Passing: {
    completions: 'pc', 'passing attempts': 'pa', yards: 'py', 'passing touchdowns': 'ptd', interceptions: 'pin',
    'quaterback rating': 'rt', 'longest pass': 'lp', sacks: 'skd',
  },
  Rushing: {
    'rushing attempts': 'rn', yards: 'ry', 'rushing touchdowns': 'rtd', 'longest rush': 'lr', 'rushing first downs': 'r1',
    'over 20 yards': 'r20', 'fumbles lost': 'fl',
  },
  Receiving: {
    'receiving targets': 'ct', receptions: 'cr', 'receiving yards': 'cy', 'receiving touchdowns': 'ctd',
    'longest reception': 'lc', 'yards after catch': 'yac', 'receiving first downs': 'c1', 'over 20 yards': 'c20',
  },
  Kicking: {
    'field goals made': 'fgm', 'field goals attempts': 'fga', 'longest goal made': 'lk', 'extra points made': 'xpm',
    'extra points attempts': 'xpa',
  },
  Punting: { punts: 'pn', 'gross punting avg': 'pavg', 'net punting avg': 'net', 'inside 20 yards punt': 'in20', 'longest punt': 'lpu' },
  Defense: {
    'total tackles': 'tk', sacks: 'sk', interceptions: 'it', 'passes defended': 'pd', 'forced fumbles': 'ff',
    'fumbles recovered': 'fr',
  },
  Scoring: { 'total points': 'pts' },
};

const FGD = ['1 19 yards', '20 29 yards', '30 39 yards', '40 49 yards', '50 yards'];

/** One provider season row per (player, team). */
export function mapPlayerSeasonTotals(raw: RawPlayerSeason[]): Array<{
  playerId: string; name: string; teamId: string; provider: Record<string, number>; fgd?: string[];
}> {
  const out: Array<{ playerId: string; name: string; teamId: string; provider: Record<string, number>; fgd?: string[] }> = [];
  for (const x of raw) {
    for (const t of x.teams ?? []) {
      if (!isNflTeam(t.team.id)) continue;
      const provider: Record<string, number> = {};
      let fgd: string[] | undefined;
      for (const g of t.groups ?? []) {
        const keys = SEASON_KEYS[g.name];
        const byName = new Map(g.statistics.map(s => [s.name, s.value]));
        if (keys) {
          for (const [name, k] of Object.entries(keys)) {
            const v = byName.get(name);
            if (v != null && v !== '' && num(v) !== 0) provider[k] = num(v);
          }
        }
        if (g.name === 'Kicking') fgd = FGD.map(r => frac(byName.get(`field goals from ${r}`) ?? '0-0').join('-'));
      }
      out.push({ playerId: String(x.player.id), name: x.player.name, teamId: String(t.team.id), provider, ...(fgd ? { fgd } : {}) });
    }
  }
  return out;
}

// ── Market reading ──────────────────────────────────────────────────────────

/** The line where both sides pay almost the same. */
function balanced(values: Array<{ value: string; odd: string }>, rx: RegExp): number | null {
  const lines = new Map<number, Record<string, number>>();
  for (const v of values) {
    const m = rx.exec(v.value);
    if (!m) continue;
    const L = Number(m[2]);
    lines.set(L, { ...(lines.get(L) ?? {}), [m[1]]: Number(v.odd) });
  }
  let best: [number, number] | null = null;
  for (const [L, o] of lines) {
    const odds = Object.values(o);
    if (odds.length !== 2) continue;
    const d = Math.abs(odds[0] - odds[1]);
    // Same gap: the lower line (as the prototype's min over (gap, line)).
    if (!best || d < best[0] || (d === best[0] && L < best[1])) best = [d, L];
  }
  return best ? best[1] : null;
}

/** The prototype's reading: the bookmaker with most markets, never named. */
export function mapOdds(raw: RawOdds | undefined): Omit<NflOddsDoc, 'gameId' | 'history' | 'fetchedAt'> | null {
  if (!raw?.bookmakers?.length) return null;
  const bk = [...raw.bookmakers].sort((a, b) => b.bets.length - a.bets.length)[0];
  const bets = new Map<string, Array<{ value: string; odd: string }>>();
  for (const b of bk.bets) if (!bets.has(b.name)) bets.set(b.name, b.values);
  const ml = Object.fromEntries((bets.get('Home/Away') ?? []).map(v => [v.value, Number(v.odd)]));
  const ph = ml.Home && ml.Away ? Math.round((100 * (1 / ml.Home)) / (1 / ml.Home + 1 / ml.Away)) : null;
  const qbLines = new Map<string, Map<number, Record<string, number>>>();
  for (const v of bets.get('Player Passing Yards') ?? []) {
    const m = /^(.+) - (Over|Under) (\d+(?:\.\d+)?)$/.exec(v.value);
    if (!m) continue;
    const byLine = qbLines.get(m[1]) ?? new Map();
    byLine.set(Number(m[3]), { ...(byLine.get(Number(m[3])) ?? {}), [m[2]]: Number(v.odd) });
    qbLines.set(m[1], byLine);
  }
  const qb = [...qbLines.entries()].map(([name, byLine]) => {
    const line = [...byLine.entries()]
      .map(([L, x]) => [Math.abs((x.Over ?? 9) - (x.Under ?? 0)), L] as [number, number])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][1];
    return `${name}|${line}`;
  });
  const td = (key: string) => [...(bets.get(key) ?? [])]
    .sort((a, b) => Number(a.odd) - Number(b.odd))
    .slice(0, 3)
    .map(v => `${v.value}|${Math.min(95, Math.round(92 / Number(v.odd)))}`);
  return {
    ph,
    spread: balanced(bets.get('Asian Handicap') ?? [], /^(Home|Away) ([+-]?\d+(?:\.\d+)?)$/),
    total: balanced(bets.get('Over/Under') ?? [], /^(Over|Under) (\d+(?:\.\d+)?)$/),
    qb,
    tdHome: td('Home Anytime Goal Scorer'),
    tdAway: td('Away Anytime Goal Scorer'),
  };
}

// ── Head-to-head ────────────────────────────────────────────────────────────

/** Previous meetings without pre-season, oldest first (the prototype keeps the last 6 on screen). */
export function h2hGames(raw: RawGame[]): string[] {
  return raw
    .filter(g => g.scores.home.total != null && g.scores.away.total != null && isFinalShort(g.game.status.short))
    .filter(g => stageOf(g.game.stage, g.game.date.date) !== 'pre')
    .filter(g => isNflTeam(g.teams.home.id) && isNflTeam(g.teams.away.id))
    .sort((a, b) => a.game.date.timestamp - b.game.date.timestamp)
    .map(g => [utcDate(g.game.date.timestamp), g.teams.away.id, g.teams.home.id, g.scores.away.total, g.scores.home.total].join(','));
}
