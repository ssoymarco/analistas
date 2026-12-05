/**
 * shared/basketball/model.ts
 *
 * Firestore document shapes written by the basketball backend
 * (functions/src/basketball) and read by the app. Same contract as
 * shared/football/model.ts: the server normalizes API-Sports basketball into
 * these shapes, the app never sees provider payloads nor calls the provider.
 *
 * Collections (all public-read, server-write). See docs/NBA_SERVIDOR.md.
 *
 *   bk_games/{gameId}                        BkGameDoc          list rows + live score
 *   bk_game_details/{gameId}                 BkGameDetailDoc    quarters, box score, momentum readings
 *   bk_standings/{leagueId}_{season}         BkStandingsDoc     conferences + divisions
 *   bk_season_index/{leagueId}_{season}      BkSeasonIndexDoc   every game of the season, compact
 *   bk_player_seasons/{playerId}_{leagueId}_{season}  BkPlayerSeasonDoc  game log of one player
 *   bk_team_seasons/{teamId}_{leagueId}_{season}      BkTeamSeasonDoc    team box of every game
 *   bk_leaders/{leagueId}_{season}           BkLeadersDoc       per-game averages, top 25
 *   bk_odds/{gameId}                         BkOddsDoc          market reading + its history
 *   bk_teams/{teamId}                        BkTeamDoc          (on demand) team + roster
 *   bk_h2h/{teamA}_{teamB}                   BkH2HDoc           (on demand) previous meetings
 *   bk_meta/*                                server-only bookkeeping (not read by the app)
 *
 * Conventions shared with football:
 *   - ids are strings; timestamps are unix seconds; `updatedAt` is a Firestore Timestamp.
 *   - In NBA and NFL the AWAY team is listed first in the UI (owner decision). The
 *     documents keep `home`/`away` explicit and never pre-order them.
 *   - Dorsal (jersey number) and age are never stored: the provider has them stale
 *     (owner decision).
 *   - The provider's name is never shown; nothing in these docs names it.
 *
 * Dependency-free (shared with the app).
 */

export type BkSport = 'basketball';

/** Leagues the backend covers. Owner decision: only NBA (+ NBA Cup) and LNBP. */
export const BK_LEAGUES = {
  nba: { id: '12', name: 'NBA', country: 'USA' },
  nbaCup: { id: '422', name: 'NBA Cup', country: 'USA' },
  lnbp: { id: '63', name: 'LNBP', country: 'México' },
} as const;

export const BK_COL = {
  games: 'bk_games',
  details: 'bk_game_details',
  standings: 'bk_standings',
  seasonIndex: 'bk_season_index',
  playerSeasons: 'bk_player_seasons',
  teamSeasons: 'bk_team_seasons',
  leaders: 'bk_leaders',
  odds: 'bk_odds',
  teams: 'bk_teams',
  h2h: 'bk_h2h',
  meta: 'bk_meta',
} as const;

export interface BkTeamRef {
  id: string;
  /** Full name: "Detroit Pistons". */
  name: string;
  /** Short name for rows: "Pistons" (nickname; for LNBP the provider name minus city). */
  shortName: string;
  /** Three-letter code: "DET". */
  code: string;
  logo: string;
}

/** App-level status. `statusShort` keeps the provider code. */
export type BkGameStatus = 'scheduled' | 'live' | 'finished' | 'interrupted';

/**
 * Provider status codes:
 * NS not started · Q1..Q4 quarters · OT over time · BT break between quarters ·
 * HT half time · FT finished · AOT finished after over time · POST postponed ·
 * CANC cancelled · SUSP suspended · AWD awarded · ABD abandoned.
 */
export type BkStatusShort =
  | 'NS' | 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'OT' | 'BT' | 'HT'
  | 'FT' | 'AOT' | 'POST' | 'CANC' | 'SUSP' | 'AWD' | 'ABD';

/** Season phase, deduced (the provider leaves `stage` empty in the NBA). */
export type BkPhase = 'preseason' | 'regular' | 'cup' | 'playin' | 'playoffs';

export interface BkGameDoc {
  id: string;
  sport: BkSport;
  leagueId: string;
  /** "NBA", "NBA Cup", "LNBP". */
  league: string;
  leagueLogo: string;
  /** Provider season label: "2026-2027" (NBA, LNBP) or "2026" (NBA Cup). */
  season: string;
  phase: BkPhase;

  homeTeam: BkTeamRef;
  awayTeam: BkTeamRef;
  /** null until the game starts. */
  homeScore: number | null;
  awayScore: number | null;
  /** Points per quarter, then one entry per over time ([] before tip-off). */
  homeQuarters: number[];
  awayQuarters: number[];

  status: BkGameStatus;
  statusShort: BkStatusShort | string;
  /** 1-4 quarter, 5+ over time number; null when not in play. */
  period: number | null;
  /**
   * Minutes PLAYED in the current period (the provider counts up: timer 2 in
   * Q3 means early Q3). The app shows minutes left = periodMinutes − this.
   * No seconds (owner decision). null on breaks / not live.
   */
  clockMinute: number | null;
  /** Length of a period in minutes: 12 NBA, 10 FIBA (LNBP); over time is 5. */
  periodMinutes: number;

  /** Tip-off, unix seconds. The app groups by local day with this. */
  timestamp: number;
  /** Tip-off date in UTC, 'YYYY-MM-DD'. */
  date: string;
  venue: string | null;

  winner: 'home' | 'away' | null;
  /**
   * Set once the box score was stored (finished games): lets the app know the
   * Jugadores / Equipos tabs have data without reading the detail doc.
   */
  hasBox?: boolean;

  updatedAt?: unknown;
}

// ── Game detail ──────────────────────────────────────────────────────────────

/** Team box score. Field goals are split because the provider reports 2-pointers only. */
export interface BkTeamBox {
  /** Two-point field goals made / attempted (null when the provider sent none). */
  fg2m: number | null;
  fg2a: number | null;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  reb: number;
  /** Offensive / defensive split: null when missing (often). */
  oreb: number | null;
  dreb: number | null;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number | null;
}

/** One player's line. */
export interface BkPlayerLine {
  id: string;
  /** Display name "D. Robinson" (the provider sends "Robinson Duncan"). */
  name: string;
  /** Full name as best known: "Duncan Robinson". */
  fullName: string;
  team: 'home' | 'away';
  starter: boolean;
  /** Seconds played. */
  sec: number;
  pts: number;
  reb: number;
  ast: number;
  fg2m: number;
  fg2a: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
}

/**
 * One score reading kept by the live poller (base of «impulso» and the
 * minute-by-minute chart). Stored as text because Firestore does not allow
 * arrays inside arrays: "unixSeconds,period,elapsedMinute,home,away"
 * (elapsedMinute -1 on breaks). Parse with parseScoreSample().
 */
export type BkScoreSample = string;
export type BkScoreSampleTuple = [number, number, number, number, number];

export interface BkGameDetailDoc {
  gameId: string;
  leagueId: string;
  season: string;
  /** Team box scores; null until the provider publishes them. */
  homeBox: BkTeamBox | null;
  awayBox: BkTeamBox | null;
  /** Players of both teams, starters first, then by minutes. */
  players: BkPlayerLine[];
  /**
   * True when the starters came marked by the provider; false when they were
   * inferred as the five with most minutes (the provider skips the mark in ~20%
   * of games).
   */
  startersMarked: boolean;
  /** Score readings while live, oldest first (only readings where something changed). */
  timeline: BkScoreSample[];
  /** Unix ms of the last box score fetch. */
  boxFetchedAt: number | null;
  updatedAt?: unknown;
}

// ── Standings ────────────────────────────────────────────────────────────────

export interface BkStandingRow {
  teamId: string;
  team: BkTeamRef;
  position: number;
  played: number;
  won: number;
  lost: number;
  /** "0.783" style ratio as a number (0.783). */
  pct: number;
  /** Games behind the group leader. */
  gamesBehind: number;
  pointsFor: number;
  pointsAgainst: number;
  /** Computed from the season's games (the provider doesn't give them). */
  home: [number, number];
  away: [number, number];
  last10: [number, number];
  /** "G3" / "P2" (ganados / perdidos seguidos); null before the first game. */
  streak: string | null;
  /** Provider qualification note, e.g. "Promotion - NBA (Play Offs: 1/8-finals)". */
  description: string | null;
}

export interface BkStandingsGroup {
  /** "Western Conference", "Pacific Division", or the LNBP group name. */
  name: string;
  kind: 'conference' | 'division' | 'league';
  rows: BkStandingRow[];
}

export interface BkStandingsDoc {
  leagueId: string;
  season: string;
  /** Regular season only (pre-season tables are dropped). */
  groups: BkStandingsGroup[];
  updatedAt?: unknown;
}

// ── Season index (calendar of the whole season in one read) ─────────────────

/**
 * One compact game, as text (Firestore does not allow arrays inside arrays):
 * "id,timestamp,homeId,awayId,homeScore|-1,awayScore|-1,statusShort,phase".
 * The app uses it for the day strip counts, "next day with games", team
 * calendars, records and series without reading every bk_games doc.
 * Parse with parseIndexGame().
 */
export type BkIndexGame = string;
export type BkIndexGameTuple = [string, number, string, string, number, number, string, BkPhase];

export interface BkSeasonIndexDoc {
  leagueId: string;
  season: string;
  games: BkIndexGame[];
  /** Teams seen in the season, for names/logos of the compact rows. */
  teams: Record<string, BkTeamRef>;
  updatedAt?: unknown;
}

// ── Season aggregates (built when each game's box score is stored) ──────────

/**
 * One game of a player:
 * [timestamp, opponentId, isHome 1|0, starter 1|0, sec, pts, reb, ast,
 *  fg2m, fg2a, tpm, tpa, ftm, fta, win 1|0, phase].
 * Season averages count `regular` only (pre-season and playoffs apart).
 */
export type BkPlayerGame = [number, string, number, number, number, number, number, number,
  number, number, number, number, number, number, number, BkPhase];

export interface BkPlayerSeasonDoc {
  playerId: string;
  name: string;
  fullName: string;
  /** Team of the latest game played. */
  teamId: string;
  leagueId: string;
  season: string;
  /** "12_2026-2027": lets the server list a season's docs with one equality filter. */
  seasonKey: string;
  /** gameId → line. A map (not an array) so re-storing a game is idempotent. */
  games: Record<string, BkPlayerGame>;
  updatedAt?: unknown;
}

/** Box score of every game of a team (map keyed by gameId, idempotent). */
export interface BkTeamSeasonDoc {
  teamId: string;
  leagueId: string;
  season: string;
  seasonKey: string;
  games: Record<string, { ts: number; opp: string; home: boolean; pf: number; pa: number; box: BkTeamBox | null }>;
  updatedAt?: unknown;
}

export interface BkLeaderRow {
  playerId: string;
  name: string;
  teamId: string;
  games: number;
  /** Per-game average of the category, 1 decimal. */
  value: number;
}

export interface BkLeadersDoc {
  leagueId: string;
  season: string;
  /** Minimum games to rank (half of the games played by the team with most). */
  minGames: number;
  pts: BkLeaderRow[];
  reb: BkLeaderRow[];
  ast: BkLeaderRow[];
  tpm: BkLeaderRow[];
  updatedAt?: unknown;
}

// ── Odds (market reading; never names a bookmaker — owner decision) ─────────

export interface BkOddsReading {
  /** Unix seconds of the reading. */
  at: number;
  /** Home win probability, %, de-vigged median across bookmakers. */
  homeWinPct: number;
  /** Main handicap line for the home team (negative = home favourite), e.g. -3.5. */
  spread: number | null;
  /** Main total points line, e.g. 223.5. */
  total: number | null;
  /** How many bookmakers were averaged. */
  books: number;
}

export interface BkOddsDoc {
  gameId: string;
  latest: BkOddsReading;
  /** First reading kept (base of «movimiento del mercado»). */
  first: BkOddsReading;
  /** Up to 12 readings, oldest first. */
  history: BkOddsReading[];
  updatedAt?: unknown;
}

// ── On-demand caches ─────────────────────────────────────────────────────────

export interface BkRosterPlayer {
  id: string;
  name: string;
  /** "G" | "F" | "C" | null (missing for about a third of players). */
  position: 'G' | 'F' | 'C' | null;
  country: string | null;
}

export interface BkTeamDoc {
  id: string;
  team: BkTeamRef;
  leagueId: string;
  season: string;
  conference: string | null;
  division: string | null;
  roster: BkRosterPlayer[];
  /** Unix ms. */
  fetchedAt: number;
  updatedAt?: unknown;
}

export interface BkH2HDoc {
  /** "{lowerId}_{higherId}". */
  key: string;
  /**
   * Finished meetings, newest first (max 20), as text
   * "id,timestamp,homeId,awayId,homeScore,awayScore,season".
   */
  games: string[];
  fetchedAt: number;
  updatedAt?: unknown;
}

// ── Push topics (separate namespace from football's fb_*) ───────────────────

/**
 * FCM topics the 2.0 app subscribes to for basketball. Immediate only for now
 * (Modo Estadio delay buckets are pending — docs/NBA_SERVIDOR.md).
 */
export const BkTopics = {
  /** B1 reminder, B2 start. */
  teamStart: (teamId: string) => `bk_team_${teamId}_start`,
  teamReminder: (teamId: string) => `bk_team_${teamId}_reminder`,
  /** B3 close finish. */
  teamClose: (teamId: string) => `bk_team_${teamId}_close`,
  /** B4 final. */
  teamFinal: (teamId: string) => `bk_team_${teamId}_final`,
  /** B5 big night of a followed player. */
  playerNight: (playerId: string) => `bk_player_${playerId}_night`,
  /** B6/B7/B8 rival (Modo Rival). */
  rival: (teamId: string) => `bk_rival_${teamId}`,
  /** "Silenciar este partido": devices holding it are excluded from that game's sends. */
  mute: (gameId: string) => `bk_mute_${gameId}`,
  /** Followed single game (bell on the game): start, close, final. */
  game: (gameId: string) => `bk_game_${gameId}`,
  /** «¿Cuánto antes?» of the reminder (B1): the device holds the one it chose, only while reminders are on. */
  lead: (min: 5 | 15 | 30) => `bk_lead_${min}`,
} as const;

export function parseScoreSample(s: BkScoreSample): BkScoreSampleTuple {
  const p = s.split(',').map(Number);
  return [p[0], p[1], p[2], p[3], p[4]];
}

export function encodeScoreSample(t: BkScoreSampleTuple): BkScoreSample {
  return t.join(',');
}

export function parseIndexGame(s: BkIndexGame): BkIndexGameTuple {
  const p = s.split(',');
  return [p[0], Number(p[1]), p[2], p[3], Number(p[4]), Number(p[5]), p[6], p[7] as BkPhase];
}

export function encodeIndexGame(t: BkIndexGameTuple): BkIndexGame {
  return t.join(',');
}

/** Season key for doc ids: "12_2026-2027". */
export function bkSeasonKey(leagueId: string, season: string): string {
  return `${leagueId}_${season}`;
}
