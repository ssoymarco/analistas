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
import type {
  FbEvent, FbMatchDetailDoc, FbPlayerCareerEntry, FbPlayerDoc, FbPlayerRating, FbPlayerSeasonStat,
} from '../../../functions/src/shared/football/model';

const FRIENDLIES_RE = /friendl|amistoso/i;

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

/** "2026" → label for a season number given one competition id (catalog-aware in the app). */
export type SeasonLabeler = (leagueId: string, season: number) => string;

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

function seasonLabelOf(rows: PlayerCompRow[], season: number, labeler: SeasonLabeler): string {
  return rows.some(r => labeler(r.leagueId, season).includes('/')) ? splitLabel(season) : String(season);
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
export function buildTeamSeasons(doc: FbPlayerDoc, labeler: SeasonLabeler): PlayerTeamSeason[] {
  const rows = officialRows(doc);
  const map = new Map<string, PlayerCompRow[]>();
  for (const r of rows) {
    const k = `${r.season}|${r.teamId}`;
    map.set(k, [...(map.get(k) ?? []), r]);
  }
  return [...map.values()].map(comps => {
    const f = comps[0];
    return {
      season: f.season, label: seasonLabelOf(comps, f.season, labeler), teamId: f.teamId, team: f.team,
      teamLogo: f.teamLogo, national: f.national, total: sumTotals(comps), comps: comps.sort(byApps),
    };
  }).sort((a, b) => b.season - a.season || Number(a.national) - Number(b.national) || b.total.apps - a.total.apps);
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
