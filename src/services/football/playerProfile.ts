/**
 * Player page view model — pure functions over `fb_players/{id}` and the
 * stored `fb_match_details` (no Firestore, no i18n: runs in Node tests).
 *
 * Rules (decided with the owner on the CR7 mock-up, 1-dic-2026):
 * - A season groups every competition API-Sports files under the same season
 *   number. Its label is "2026/27" when any of those competitions spans two
 *   years (a World Cup in June sits in the same group as the league that
 *   starts in August — each competition keeps its own name in the list).
 * - Club friendlies don't count (pre-season tours inflate goals); national-team
 *   friendlies do (they are official caps). Rows without a competition id are
 *   already dropped by the server (`mapPlayerStat`).
 * - The season rating is the competitions' ratings weighted by minutes.
 */
import {
  fbLeagueLogo, fbTeamLogo,
  type FbCareerRow, type FbEvent, type FbMatchDetailDoc, type FbPlayerCareerDoc, type FbPlayerCareerEntry,
  type FbPlayerDoc, type FbPlayerRating, type FbPlayerSeasonStat, type FbTransfer, type FbTrophy,
} from '../../../functions/src/shared/football/model';

/** Club friendlies, pre-season tours included (the old International Champions Cup). */
const FRIENDLIES_RE = /friendl|amistoso|international champions cup/i;

export interface PlayerTotals {
  apps: number;
  starts: number;
  minutes: number;
  /** Minutes-weighted rating; null when no competition has one. */
  rating: number | null;
  goals: number;
  assists: number;
  shots: number;
  shotsOn: number;
  passes: number;
  keyPasses: number;
  dribbles: number;
  dribblesWon: number;
  duels: number;
  duelsWon: number;
  foulsDrawn: number;
  foulsCommitted: number;
  tackles: number;
  interceptions: number;
  blocks: number;
  yellow: number;
  red: number;
  penScored: number;
  penMissed: number;
  saves: number;
  conceded: number;
}

export interface PlayerCompRow extends PlayerTotals {
  season: number;
  leagueId: string;
  /** Provider name — the screen turns it into the display name. */
  league: string;
  leagueLogo: string;
  teamId: string;
  team: string;
  teamLogo: string;
  national: boolean;
}

export interface PlayerSeasonGroup {
  season: number;
  label: string;
  comps: PlayerCompRow[];
  total: PlayerTotals;
  club: PlayerTotals | null;
  national: PlayerTotals | null;
}

/** One season of one team, for the season-by-season table. */
export interface PlayerTeamSeason {
  season: number;
  label: string;
  teamId: string;
  team: string;
  teamLogo: string;
  national: boolean;
  total: PlayerTotals;
  comps: PlayerCompRow[];
}

/** Consecutive seasons at one club (or the national team). */
export interface PlayerStint {
  teamId: string;
  team: string;
  teamLogo: string;
  national: boolean;
  from: number;
  to: number;
  /** Still there (the stint reaches the player's newest season). */
  current: boolean;
}

/** The player's line in one stored match. */
export interface PlayerMatchLine {
  side: 'home' | 'away';
  minutes: number;
  rating: number | null;
  goals: number;
  assists: number;
  yellow: number;
  red: number;
  started: boolean;
}

/**
 * Label of a season number for one competition ("2026/27" or "2026"), or null
 * when the competition is unknown (old rows without an id, a league outside
 * the catalog). Catalog-aware in the app.
 */
export type SeasonLabeler = (leagueId: string, season: number) => string | null;

const splitLabel = (s: number) => `${s}/${String(s + 1).slice(2)}`;

// ── national team detection ─────────────────────────────────────────────────

/** A team that represents the player's country (senior or youth side). */
export function isNationalRow(doc: Pick<FbPlayerDoc, 'nationalTeam' | 'nationality'>, teamId: string, teamName: string): boolean {
  if (doc.nationalTeam && String(doc.nationalTeam.id) === String(teamId)) return true;
  const nat = (doc.nationality ?? '').trim().toLowerCase();
  if (!nat) return false;
  const t = teamName.trim().toLowerCase();
  return t === nat || t.startsWith(nat + ' u') || t.startsWith(nat + ' olympic');
}

// ── totals ──────────────────────────────────────────────────────────────────

const EMPTY: PlayerTotals = {
  apps: 0, starts: 0, minutes: 0, rating: null, goals: 0, assists: 0, shots: 0, shotsOn: 0, passes: 0,
  keyPasses: 0, dribbles: 0, dribblesWon: 0, duels: 0, duelsWon: 0, foulsDrawn: 0, foulsCommitted: 0,
  tackles: 0, interceptions: 0, blocks: 0, yellow: 0, red: 0, penScored: 0, penMissed: 0, saves: 0, conceded: 0,
};
const SUM_KEYS = (Object.keys(EMPTY) as (keyof PlayerTotals)[]).filter(k => k !== 'rating');

function rowTotals(r: FbPlayerSeasonStat): PlayerTotals {
  return {
    apps: r.appearances, starts: r.lineups, minutes: r.minutes, rating: r.rating, goals: r.goals,
    assists: r.assists, shots: r.shots, shotsOn: r.shotsOn, passes: r.passes, keyPasses: r.keyPasses,
    dribbles: r.dribbles, dribblesWon: r.dribblesWon, duels: r.duels, duelsWon: r.duelsWon,
    foulsDrawn: r.foulsDrawn, foulsCommitted: r.foulsCommitted, tackles: r.tackles,
    interceptions: r.interceptions, blocks: r.blocks, yellow: r.yellow, red: r.red + r.yellowRed,
    penScored: r.penScored, penMissed: r.penMissed, saves: r.saves, conceded: r.conceded,
  };
}

/** Sum of several rows; the rating is weighted by minutes. */
export function sumTotals(rows: PlayerTotals[]): PlayerTotals {
  const t: PlayerTotals = { ...EMPTY };
  for (const r of rows) for (const k of SUM_KEYS) (t[k] as number) += (r[k] as number) || 0;
  const rated = rows.filter(r => r.rating && r.minutes > 0);
  const mins = rated.reduce((a, r) => a + r.minutes, 0);
  t.rating = mins ? Math.round((rated.reduce((a, r) => a + (r.rating as number) * r.minutes, 0) / mins) * 100) / 100 : null;
  return t;
}

/** Value per 90 minutes (0 without minutes). */
export function per90(value: number, minutes: number): number {
  return minutes > 0 ? (value / minutes) * 90 : 0;
}

/** Rows that count: one per competition and team, no club friendlies. */
export function officialRows(doc: FbPlayerDoc): PlayerCompRow[] {
  const seen = new Set<string>();
  const out: PlayerCompRow[] = [];
  for (const r of doc.stats ?? []) {
    if (r.appearances <= 0) continue;
    const national = isNationalRow(doc, r.teamId, r.team);
    if (!national && FRIENDLIES_RE.test(r.league)) continue;
    const key = `${r.season}|${r.leagueId}|${r.teamId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      ...rowTotals(r), season: r.season, leagueId: r.leagueId, league: r.league, leagueLogo: r.leagueLogo,
      teamId: r.teamId, team: r.team, teamLogo: r.teamLogo, national,
    });
  }
  return out;
}

/** Split / calendar from the rows' competitions; null when none of them is known. */
function seasonShape(rows: PlayerCompRow[], season: number, labeler: SeasonLabeler): boolean | null {
  const labels = rows.map(r => labeler(r.leagueId, season)).filter((l): l is string => l != null);
  if (!labels.length) return null;
  return labels.some(l => l.includes('/'));
}

/** Clubs play split seasons almost everywhere; national teams play calendar years. */
const defaultShape = (rows: PlayerCompRow[]) => rows.some(r => !r.national);

function seasonLabelOf(rows: PlayerCompRow[], season: number, labeler: SeasonLabeler): string {
  return (seasonShape(rows, season, labeler) ?? defaultShape(rows)) ? splitLabel(season) : String(season);
}

const byApps = (a: PlayerCompRow, b: PlayerCompRow) =>
  Number(a.national) - Number(b.national) || b.apps - a.apps || b.minutes - a.minutes;

/** Every loaded season, newest first, with its competitions and totals. */
export function buildSeasonGroups(doc: FbPlayerDoc, labeler: SeasonLabeler): PlayerSeasonGroup[] {
  const rows = officialRows(doc);
  const seasons = [...new Set(rows.map(r => r.season))].sort((a, b) => b - a);
  return seasons.map(season => {
    const comps = rows.filter(r => r.season === season).sort(byApps);
    const club = comps.filter(c => !c.national);
    const nat = comps.filter(c => c.national);
    return {
      season,
      label: seasonLabelOf(comps, season, labeler),
      comps,
      total: sumTotals(comps),
      club: club.length ? sumTotals(club) : null,
      national: nat.length ? sumTotals(nat) : null,
    };
  });
}

/** Season-by-season rows (one per season and team), newest first, clubs before the national team. */
/**
 * Closed seasons from `fb_player_career` as competition rows, with the same
 * rules as `officialRows` (no club friendlies). Seasons `fb_players` already
 * has (`skip`) are left to it: it is refreshed daily.
 */
export function careerRows(
  doc: Pick<FbPlayerDoc, 'nationalTeam' | 'nationality'>, career: FbPlayerCareerDoc | null, skip: ReadonlySet<number>,
): PlayerCompRow[] {
  const out: PlayerCompRow[] = [];
  for (const [key, list] of Object.entries(career?.seasons ?? {})) {
    const season = Number(key);
    if (!Number.isFinite(season) || skip.has(season)) continue;
    for (const r of list as FbCareerRow[]) {
      if (r.apps <= 0) continue;
      const national = isNationalRow(doc, r.teamId, r.team);
      if (!national && FRIENDLIES_RE.test(r.league)) continue;
      out.push({
        ...EMPTY, apps: r.apps, starts: r.starts, minutes: r.minutes, rating: r.rating, goals: r.goals,
        assists: r.assists, yellow: r.yellow, red: r.red,
        season, leagueId: r.leagueId, league: r.league,
        leagueLogo: r.leagueId.startsWith('x-') ? '' : fbLeagueLogo(r.leagueId),
        teamId: r.teamId, team: r.team, teamLogo: fbTeamLogo(r.teamId), national,
      });
    }
  }
  return out;
}

/**
 * Season-by-season rows (one per season and team), newest first, clubs before
 * the national team: the two seasons of `fb_players` plus the closed ones of
 * `fb_player_career`. Old seasons whose competitions the catalog doesn't know
 * (no ids) take the shape of the same team's known seasons (Manchester United
 * 2003-2008 → "2003/04" because its 2021 Premier League is split-year).
 */
export function buildTeamSeasons(doc: FbPlayerDoc, labeler: SeasonLabeler, career: FbPlayerCareerDoc | null = null): PlayerTeamSeason[] {
  const current = officialRows(doc);
  const rows = [...current, ...careerRows(doc, career, new Set(current.map(r => r.season)))];
  const map = new Map<string, PlayerCompRow[]>();
  for (const r of rows) {
    const k = `${r.season}|${r.teamId}`;
    map.set(k, [...(map.get(k) ?? []), r]);
  }
  const groups = [...map.values()];
  const teamShape = new Map<string, boolean>();
  for (const comps of groups) {
    const shape = seasonShape(comps, comps[0].season, labeler);
    if (shape != null && !teamShape.has(comps[0].teamId)) teamShape.set(comps[0].teamId, shape);
  }
  return groups.map(comps => {
    const f = comps[0];
    // National teams are counted by calendar year (a Nations League spanning two doesn't change that).
    const split = !f.national && (seasonShape(comps, f.season, labeler) ?? teamShape.get(f.teamId) ?? defaultShape(comps));
    return {
      season: f.season, label: split ? splitLabel(f.season) : String(f.season), teamId: f.teamId, team: f.team,
      teamLogo: f.teamLogo, national: f.national, total: sumTotals(comps), comps: comps.sort(byApps),
    };
  }).sort((a, b) => b.season - a.season || Number(a.national) - Number(b.national) || b.total.apps - a.total.apps);
}

/** Matches and goals of a stint, from the season-by-season rows (only the seasons loaded). */
export function stintTotals(stint: Pick<PlayerStint, 'teamId' | 'from' | 'to'>, seasons: PlayerTeamSeason[]): { apps: number; goals: number; seasons: number } {
  const rows = seasons.filter(s => s.teamId === stint.teamId && s.season >= stint.from && s.season <= stint.to);
  return { apps: rows.reduce((a, r) => a + r.total.apps, 0), goals: rows.reduce((a, r) => a + r.total.goals, 0), seasons: rows.length };
}

/**
 * Club history from `/players/teams` (complete, unlike `/transfers`): one stint
 * per run of consecutive seasons, newest first. National teams come last.
 */
export function buildStints(doc: FbPlayerDoc): PlayerStint[] {
  const newest = Math.max(0, ...(doc.career ?? []).flatMap(c => c.seasons));
  const out: PlayerStint[] = [];
  for (const c of (doc.career ?? []) as FbPlayerCareerEntry[]) {
    const seasons = [...new Set(c.seasons)].sort((a, b) => a - b);
    if (!seasons.length) continue;
    const national = isNationalRow(doc, c.teamId, c.team);
    if (national) {
      // One row for the national team: first call-up to the newest season.
      out.push({ teamId: c.teamId, team: c.team, teamLogo: c.teamLogo, national, from: seasons[0], to: seasons[seasons.length - 1], current: seasons[seasons.length - 1] === newest });
      continue;
    }
    let from = seasons[0];
    for (let i = 1; i <= seasons.length; i++) {
      if (i < seasons.length && seasons[i] === seasons[i - 1] + 1) continue;
      const to = seasons[i - 1];
      out.push({ teamId: c.teamId, team: c.team, teamLogo: c.teamLogo, national, from, to, current: to === newest });
      if (i < seasons.length) from = seasons[i];
    }
  }
  return out.sort((a, b) => Number(a.national) - Number(b.national) || b.to - a.to || b.from - a.from);
}

// ── stored matches ──────────────────────────────────────────────────────────

const isCard = (e: FbEvent, type: FbEvent['type']) => e.type === type && e.playerId != null;

/**
 * The player's line in a stored match detail, or null when he didn't play.
 * Minutes, rating, goals and assists come from the provider's player block;
 * cards from the events (the block keeps only the headline numbers).
 */
export function playerLineFromDetail(detail: Pick<FbMatchDetailDoc, 'playerRatings' | 'events' | 'lineups'> | null, playerId: string | number): PlayerMatchLine | null {
  if (!detail) return null;
  const id = String(playerId);
  let side: 'home' | 'away' | null = null;
  let row: FbPlayerRating | undefined;
  for (const s of ['home', 'away'] as const) {
    row = (detail.playerRatings?.[s] ?? []).find(r => String(r.playerId) === id);
    if (row) { side = s; break; }
  }
  const events = detail.events ?? [];
  const mine = events.filter(e => String(e.playerId) === id);
  const cards = {
    yellow: mine.filter(e => isCard(e, 'yellow')).length,
    red: mine.filter(e => isCard(e, 'red') || isCard(e, 'second-yellow')).length,
  };
  if (row && side && row.minutes > 0) {
    const starters = detail.lineups?.[side]?.starters ?? [];
    return {
      side,
      minutes: row.minutes,
      rating: row.rating > 0 ? Math.round(row.rating * 10) / 10 : null,
      goals: row.goals ?? 0,
      assists: row.assists ?? 0,
      ...cards,
      started: starters.length ? starters.some(p => String(p.id) === id) : row.minutes >= 80,
    };
  }
  return lineFromLineupAndEvents(detail, id, events, cards);
}

const GOAL_TYPES = new Set<FbEvent['type']>(['goal', 'penalty-goal']);

/**
 * Without a provider block (the server keeps only rated players, and a short
 * cameo often has no rating) the line is rebuilt from the lineup and events:
 * a starter plays until he is replaced, a substitute from the minute he came
 * on (in our events a substitution's `playerId` is the player coming ON and
 * `relatedPlayerId` the one going off). Minutes are approximate (no added time).
 */
function lineFromLineupAndEvents(
  detail: Pick<FbMatchDetailDoc, 'lineups'>, id: string, events: FbEvent[], cards: { yellow: number; red: number },
): PlayerMatchLine | null {
  for (const side of ['home', 'away'] as const) {
    const lineup = detail.lineups?.[side];
    if (!lineup) continue;
    const starter = lineup.starters.some(p => String(p.id) === id);
    const onBench = lineup.bench.some(p => String(p.id) === id);
    if (!starter && !onBench) continue;
    const cameOn = events.find(e => e.type === 'sub' && String(e.playerId) === id);
    const wentOff = events.find(e => e.type === 'sub' && String(e.relatedPlayerId) === id);
    if (!starter && !cameOn) return null; // an unused substitute
    const from = starter ? 0 : (cameOn as FbEvent).minute;
    const to = wentOff ? wentOff.minute : 90;
    return {
      side,
      minutes: Math.max(1, to - from),
      rating: null,
      goals: events.filter(e => GOAL_TYPES.has(e.type) && String(e.playerId) === id).length,
      assists: events.filter(e => GOAL_TYPES.has(e.type) && String(e.relatedPlayerId) === id).length,
      ...cards,
      started: starter,
    };
  }
  return null;
}

/**
 * Kickoff window that holds every match of a season number, calendar or split
 * year. It opens the July before: the provider files some cup rounds under the
 * next season (Al-Nassr's King's Cup tie of 29-oct-2024 is "2025"). Matches are
 * then kept by their own season number, so the wide window mixes nothing.
 */
export function seasonWindow(season: number, nowSec: number): { from: number; to: number } {
  const from = Date.UTC(season - 1, 6, 1) / 1000;
  const to = Math.min(nowSec, Date.UTC(season + 1, 7, 1) / 1000);
  return { from, to };
}

// ── Totals checked against the stored matches ───────────────────────────────

/** What a stored match says about one competition (see `reconcileSeason`). */
export interface MatchTally {
  leagueId: string;
  league: string;
  leagueLogo: string;
  teamId: string;
  team: string;
  teamLogo: string;
  national: boolean;
  minutes: number;
  started: boolean;
  goals: number;
  assists: number;
  yellow: number;
  red: number;
}

/**
 * The provider's season block (`/players`) lags behind its own match data —
 * Cristiano 2025/26: 33 PJ/26 G in the block, 37/31 counting his matches
 * (Super Cup and AFC Champions League Two incomplete). A stored match is proof
 * he played (and scored), so each competition keeps the larger of the two
 * counts; a competition only the matches know is added. Shots, passes, duels…
 * stay from the block (matches don't carry them). Pure.
 */
export function reconcileSeason(group: PlayerSeasonGroup, tallies: MatchTally[]): PlayerSeasonGroup {
  if (!tallies.length) return group;
  const byComp = new Map<string, MatchTally[]>();
  for (const t of tallies) byComp.set(`${t.leagueId}|${t.teamId}`, [...(byComp.get(`${t.leagueId}|${t.teamId}`) ?? []), t]);
  const comps = group.comps.map(row => {
    const ts = byComp.get(`${row.leagueId}|${row.teamId}`);
    byComp.delete(`${row.leagueId}|${row.teamId}`);
    if (!ts) return row;
    const sum = (f: (t: MatchTally) => number) => ts.reduce((a, t) => a + f(t), 0);
    if (ts.length <= row.apps && sum(t => t.goals) <= row.goals && sum(t => t.assists) <= row.assists) return row;
    return {
      ...row,
      apps: Math.max(row.apps, ts.length),
      starts: Math.max(row.starts, ts.filter(t => t.started).length),
      minutes: Math.max(row.minutes, sum(t => t.minutes)),
      goals: Math.max(row.goals, sum(t => t.goals)),
      assists: Math.max(row.assists, sum(t => t.assists)),
      yellow: Math.max(row.yellow, sum(t => t.yellow)),
      red: Math.max(row.red, sum(t => t.red)),
    };
  });
  // Competitions the season block doesn't list at all.
  for (const ts of byComp.values()) {
    const f = ts[0];
    const sum = (g: (t: MatchTally) => number) => ts.reduce((a, t) => a + g(t), 0);
    comps.push({
      ...EMPTY, season: group.season, leagueId: f.leagueId, league: f.league, leagueLogo: f.leagueLogo,
      teamId: f.teamId, team: f.team, teamLogo: f.teamLogo, national: f.national,
      apps: ts.length, starts: ts.filter(t => t.started).length, minutes: sum(t => t.minutes),
      goals: sum(t => t.goals), assists: sum(t => t.assists), yellow: sum(t => t.yellow), red: sum(t => t.red),
    });
  }
  return regroup(group, comps.sort(byApps));
}

function regroup(group: PlayerSeasonGroup, comps: PlayerCompRow[]): PlayerSeasonGroup {
  const club = comps.filter(c => !c.national);
  const nat = comps.filter(c => c.national);
  return {
    ...group,
    comps,
    total: sumTotals(comps),
    club: club.length ? sumTotals(club) : null,
    national: nat.length ? sumTotals(nat) : null,
  };
}

// ── Honours ─────────────────────────────────────────────────────────────────

export interface TrophyGroup {
  /** Display name (Spanish curated names, like the rest of the app's competitions). */
  name: string;
  /** Provider country / region ("Spain", "Europe", "World"). */
  country: string;
  won: string[];
  runnerUp: string[];
}

export interface Honours {
  wins: number;
  runnerUps: number;
  groups: TrophyGroup[];
}

const TROPHY_NAMES: Record<string, string> = {
  'uefa champions league': 'Champions League',
  'uefa europa league': 'Europa League',
  'uefa europa conference league': 'Conference League',
  'uefa super cup': 'Supercopa de Europa',
  'uefa nations league': 'Liga de Naciones UEFA',
  'uefa european championship': 'Eurocopa',
  'world cup': 'Mundial',
  'fifa world cup': 'Mundial',
  'fifa club world cup': 'Mundial de Clubes',
  'copa america': 'Copa América',
  'concacaf gold cup': 'Copa Oro',
  'concacaf champions league': 'Concachampions',
  'concacaf champions cup': 'Concachampions',
  'concacaf nations league': 'Liga de Naciones CONCACAF',
  'copa libertadores': 'Copa Libertadores',
  'copa sudamericana': 'Copa Sudamericana',
  'la liga': 'LaLiga',
  'league cup': 'Carabao Cup',
  'arab club champions cup': 'Copa de Campeones Árabe',
  'saudi league': 'Saudi Pro League',
};

const SUPER_CUP_BY_COUNTRY: Record<string, string> = {
  Spain: 'Supercopa de España', Italy: 'Supercopa de Italia', Portugal: 'Supercopa de Portugal',
  Germany: 'Supercopa de Alemania', France: 'Supercopa de Francia', 'Saudi Arabia': 'Supercopa saudí',
  Mexico: 'Campeón de Campeones', Netherlands: 'Supercopa de Países Bajos', Turkey: 'Supercopa de Turquía',
};

/** Competition name for a title row. */
export function trophyName(t: Pick<FbTrophy, 'competition' | 'country' | 'season'>): string {
  const key = t.competition.toLowerCase();
  if (key === 'super cup') return SUPER_CUP_BY_COUNTRY[t.country] ?? `Supercopa (${t.country})`;
  // Until 2023 the provider files the Club World Cup as "Intercontinental Cup".
  if (key === 'fifa intercontinental cup') return Number(t.season.slice(0, 4)) < 2024 ? 'Mundial de Clubes' : 'Copa Intercontinental';
  return TROPHY_NAMES[key] ?? t.competition;
}

/** Titles grouped by competition, most won first. Pure. */
export function groupHonours(trophies: FbTrophy[]): Honours {
  const map = new Map<string, TrophyGroup>();
  for (const t of trophies) {
    const name = trophyName(t);
    const key = `${name}|${t.country}`;
    const g = map.get(key) ?? { name, country: t.country, won: [], runnerUp: [] };
    (t.place === 'winner' ? g.won : g.runnerUp).push(t.season);
    map.set(key, g);
  }
  const groups = [...map.values()].sort((a, b) =>
    b.won.length - a.won.length || b.runnerUp.length - a.runnerUp.length || a.name.localeCompare(b.name));
  return {
    wins: trophies.filter(t => t.place === 'winner').length,
    runnerUps: trophies.filter(t => t.place === 'runnerUp').length,
    groups,
  };
}

// ── Transfers ───────────────────────────────────────────────────────────────

/** The move that started a stint (arrival within a year of its first season), if the provider has it. */
export function stintTransfer(stint: Pick<PlayerStint, 'teamId' | 'from'>, transfers: FbTransfer[]): FbTransfer | null {
  return transfers.find(t => t.toId === stint.teamId && Math.abs(Number(t.date.slice(0, 4)) - stint.from) <= 1) ?? null;
}

/** "€ 100M" stays; loans and free moves get a word; anything else is hidden. */
export function transferKind(type: string | null): 'fee' | 'loan' | 'free' | null {
  if (!type) return null;
  if (/loan/i.test(type)) return 'loan';
  if (/free/i.test(type)) return 'free';
  return /\d/.test(type) ? 'fee' : null;
}
