/**
 * football/teams.ts
 *
 * Team, player and coach pages. All of it is on-demand data: the first open
 * of a team/player makes the `fbOnDemand` function fetch and cache it in
 * Firestore; every later open (by anyone) is a single document read.
 */

import type {
  FbCoachDoc, FbMatchDetailDoc, FbPlayerCareerDoc, FbPlayerDoc, FbPlayerExtrasDoc, FbTeamDetailsDoc, FbTeamDoc, FbTeamFixturesDoc,
  FbTeamStatsDoc,
} from '../../../functions/src/shared/football/model';
import type { Match } from '../../data/types';
import { matchFromLite, overlayMatches } from './mappers';
import { getTeamsFixturesBetween } from './matches';
import { callOnDemand, loadCached, readDoc } from './onDemand';
import { statusFromShort } from './base';
import { playerLineFromDetail, seasonWindow, type PlayerMatchLine } from './playerProfile';

interface StaleOption<T> { onStale?: (doc: T) => void }

/** Team profile: identity, stadium, coach, squad, competitions and its main league/season. */
export function getTeam(teamId: number | string, opts: StaleOption<FbTeamDoc> = {}): Promise<FbTeamDoc> {
  return loadCached<FbTeamDoc>(`fb_teams/${teamId}`, { kind: 'team', id: teamId }, opts);
}

const HOUR = 3600;

/**
 * Every fixture of a team in a season (all competitions), chronological, with
 * today's scores overlaid from the live collection.
 *
 * `season` is the provider's season label, and competitions label the same
 * months differently (a Liga MX club plays "2026" at home and the "2027"
 * CONCACAF Champions Cup in the same spring) — pass every label the team is
 * playing under to get its whole calendar.
 */
export async function getTeamFixtures(teamId: number | string, season: number | number[]): Promise<Match[]> {
  const seasons = [...new Set(Array.isArray(season) ? season : [season])].filter(Boolean);
  const docs = await Promise.all(seasons.map((year, i) =>
    loadCached<FbTeamFixturesDoc>(`fb_team_fixtures/${teamId}_${year}`, { kind: 'teamFixtures', id: teamId, season: year })
      // The first label is the team's own league: without it there is no calendar.
      .catch(err => { if (i === 0) throw err; return null; })));
  const byId = new Map<string, Match>();
  for (const d of docs) for (const f of d?.fixtures ?? []) byId.set(String(f.id), matchFromLite(f, {}));
  const base = [...byId.values()].sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
  const nowSec = Math.floor(Date.now() / 1000);
  const fresh = await getTeamsFixturesBetween([String(teamId)], nowSec - 36 * HOUR, nowSec + 36 * HOUR).catch(() => []);
  return overlayMatches(base, fresh);
}

/** How many season labels a team's current calendar may span. */
const MAX_CALENDAR_SEASONS = 3;

/**
 * The season labels that make up a team's current calendar: its main league's
 * first, then those of the other competitions it is playing (newest first).
 */
export function currentSeasonLabels(team: Pick<FbTeamDoc, 'season' | 'leagues'>): number[] {
  const others = [...new Set((team.leagues ?? []).map(l => l.season))]
    .filter(y => y && y !== team.season)
    .sort((a, b) => b - a);
  return [...(team.season ? [team.season] : []), ...others].slice(0, MAX_CALENDAR_SEASONS);
}

/** Season statistics of a team in one competition (null when the provider has none). */
export async function getTeamStats(teamId: number | string, leagueId: number | string, season: number): Promise<FbTeamStatsDoc | null> {
  try {
    return await loadCached<FbTeamStatsDoc>(
      `fb_team_stats/${teamId}_${leagueId}_${season}`,
      { kind: 'teamStats', id: teamId, leagueId, season },
    );
  } catch {
    return null;
  }
}

/** Player profile with per-competition statistics of the running and previous season. */
export function getPlayer(playerId: number | string, opts: StaleOption<FbPlayerDoc> = {}): Promise<FbPlayerDoc> {
  return loadCached<FbPlayerDoc>(`fb_players/${playerId}`, { kind: 'player', id: playerId }, opts);
}

/** Coach profile and career. */
/** Honours, transfers and injuries of a player (refreshed monthly by the backend). */
export function getPlayerExtras(playerId: number | string): Promise<FbPlayerExtrasDoc> {
  return loadCached<FbPlayerExtrasDoc>(`fb_player_extras/${playerId}`, { kind: 'playerExtras', id: playerId });
}

/** Rounds the Carrera tab may ask for (10 seasons each: a 30-season career). */
const MAX_CAREER_ROUNDS = 3;

/**
 * Closed seasons of a player's career (`playerCareer`), kept for good by the
 * backend. `onProgress` gets each round's doc so the table fills as it loads.
 */
export async function getPlayerCareer(
  playerId: number | string, onProgress?: (doc: FbPlayerCareerDoc) => void,
): Promise<FbPlayerCareerDoc> {
  let doc = await loadCached<FbPlayerCareerDoc>(`fb_player_career/${playerId}`, { kind: 'playerCareer', id: playerId });
  for (let round = 1; doc.pending > 0 && round < MAX_CAREER_ROUNDS; round++) {
    onProgress?.(doc);
    doc = await callOnDemand<FbPlayerCareerDoc>({ kind: 'playerCareer', id: playerId });
  }
  return doc;
}

/** Rounds a long season may take (each fetches up to 60 matches). */
const MAX_DETAIL_ROUNDS = 3;

/**
 * Make the backend store the final detail of every finished match of a team's
 * season (`teamDetails`). One read when it is already done; a call otherwise,
 * repeated while the backend reports matches still pending.
 */
export async function fillTeamSeasonDetails(teamId: string, season: number): Promise<void> {
  let doc = await loadCached<FbTeamDetailsDoc>(`fb_team_details/${teamId}_${season}`, { kind: 'teamDetails', id: teamId, season });
  for (let round = 1; doc.pending > 0 && round < MAX_DETAIL_ROUNDS; round++) {
    doc = await callOnDemand<FbTeamDetailsDoc>({ kind: 'teamDetails', id: teamId, season });
  }
}

// ── A player's stored matches ────────────────────────────────────────────────

export interface PlayerMatch {
  match: Match;
  line: PlayerMatchLine;
}

/** Final match details never change: one read per match per session. */
const finalDetails = new Map<string, FbMatchDetailDoc | null>();

async function finalDetail(matchId: string): Promise<FbMatchDetailDoc | null> {
  if (finalDetails.has(matchId)) return finalDetails.get(matchId) ?? null;
  const d = await readDoc<FbMatchDetailDoc>(`fb_match_details/${matchId}`).catch(() => null);
  // A detail saved mid-match would give partial minutes: only a final one counts.
  const final = d && (!d.statusShort || statusFromShort(d.statusShort) === 'finished') ? d : null;
  if (final) finalDetails.set(matchId, final);
  return final;
}

/**
 * The matches of a season where the player took part, newest first — only
 * from what is already stored (`fb_matches` + `fb_match_details`), so it never
 * spends provider calls. `teamIds` are the teams he played for that season.
 */
export async function getPlayerSeasonMatches(
  playerId: number | string,
  teamIds: string[],
  season: number,
): Promise<PlayerMatch[]> {
  if (!teamIds.length) return [];
  const { from, to } = seasonWindow(season, Math.floor(Date.now() / 1000));
  const finished = (await getTeamsFixturesBetween(teamIds, from, to))
    .filter(m => m.status === 'finished' && (m.season == null || m.season === season));
  const rows = await Promise.all(finished.map(async match => ({ match, line: playerLineFromDetail(await finalDetail(match.id), playerId) })));
  return rows
    .filter((r): r is PlayerMatch => r.line != null)
    .sort((a, b) => (b.match.timestamp ?? 0) - (a.match.timestamp ?? 0));
}

export function getCoach(coachId: number | string): Promise<FbCoachDoc> {
  return loadCached<FbCoachDoc>(`fb_coaches/${coachId}`, { kind: 'coach', id: coachId });
}

// ── Coach profile (shape rendered by the lineup tab's coach sheet) ───────────

export interface CoachCareerTeam {
  id: number;
  name: string;
  logo: string;
  start?: string;   // ISO date "2021-07-01"
  end?: string;     // ISO date, undefined if currently active
  active?: boolean;
}

export interface CoachCareerStats {
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  teamGoals: number;
  /** Percentage (0–100), rounded to integer */
  winRate: number;
}

export interface CoachSeasonStats {
  seasonId: number;
  teamId: number;
  teamName: string;
  teamLogo: string;
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  teamGoals: number;
  goalsPerMatch: number;
}

export interface CoachProfile {
  id: number;
  name: string;
  photo?: string;
  dateOfBirth?: string;
  nationality?: string;
  height?: number;
  weight?: number;
  /** Every stint (clubs / national teams), newest first — repeated clubs appear once per stint. */
  teams: CoachCareerTeam[];
  /** Win/draw/loss record. The data source has no coach statistics: always zeros (the sheet hides the block). */
  stats: CoachCareerStats;
  seasonHistory: CoachSeasonStats[];
}

/** Coach profile for the coach sheet, or null when it can't be loaded. */
export async function getCoachProfile(coachId: number): Promise<CoachProfile | null> {
  let coach: FbCoachDoc;
  try {
    coach = await getCoach(coachId);
  } catch {
    return null;
  }
  // Every stint on its own, newest first: Mohamed's two spells at Monterrey
  // (2015–2018, 2019–2020) are two rows (owner, 1-dic-2026 — merging hid
  // the older one). Only the current job is "active".
  const teams: CoachCareerTeam[] = [];
  let activeGiven = false;
  for (const job of coach.career) {
    const active = !activeGiven && job.end === null && coach.team?.id === job.team.id;
    if (active) activeGiven = true;
    teams.push({
      id: Number(job.team.id) || 0,
      name: job.team.name,
      logo: job.team.logo,
      start: job.start ?? undefined,
      end: job.end ?? undefined,
      active,
    });
  }
  const first = coach.firstName.split(' ')[0];
  const last = coach.lastName.split(' ')[0];
  return {
    id: coachId,
    name: first && last ? `${first} ${last}` : coach.name,
    photo: coach.photo ?? undefined,
    dateOfBirth: coach.birthDate ?? undefined,
    nationality: coach.nationality ?? undefined,
    teams,
    stats: { matchesPlayed: 0, wins: 0, draws: 0, losses: 0, teamGoals: 0, winRate: 0 },
    seasonHistory: [],
  };
}
