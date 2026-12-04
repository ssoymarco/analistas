/**
 * basketball/apisports-types.ts
 *
 * Shapes of the API-Sports basketball v1 responses the backend reads, as seen
 * in real calls (December 2026). Only the fields used are typed.
 */

export interface BkEnvelope<T> {
  get: string;
  parameters: Record<string, string>;
  errors: unknown[] | Record<string, string>;
  results: number;
  response: T;
}

export interface RawTeamRef {
  id: number;
  name: string;
  logo: string | null;
}

export interface RawQuarterScores {
  quarter_1: number | null;
  quarter_2: number | null;
  quarter_3: number | null;
  quarter_4: number | null;
  over_time: number | null;
  total: number | null;
}

export interface RawGame {
  id: number;
  /** ISO with offset, UTC by default: "2026-12-04T00:30:00+00:00". */
  date: string;
  time: string;
  timestamp: number;
  timezone: string;
  /** Empty in the NBA (null); LNBP sometimes carries a phase name. */
  stage: string | null;
  week: string | null;
  venue: string | null;
  status: {
    long: string;
    short: string;
    /** Minute PLAYED in the current quarter, as a string ("2" early in the quarter). */
    timer: string | null;
  };
  league: { id: number; name: string; type: string; season: string | number; logo: string | null };
  country: { id: number; name: string; code: string | null; flag: string | null };
  teams: { home: RawTeamRef; away: RawTeamRef };
  scores: { home: RawQuarterScores; away: RawQuarterScores };
}

interface RawMadeAttempted {
  total: number | null;
  attempts: number | null;
  percentage: number | null;
}

/** /games/statistics/teams — `field_goals` counts TWO-POINTERS only. */
export interface RawTeamStats {
  game: { id: number };
  team: { id: number };
  field_goals: RawMadeAttempted;
  threepoint_goals: RawMadeAttempted;
  freethrows_goals: RawMadeAttempted;
  rebounds: { total: number | null; offence: number | null; defense: number | null };
  assists: number | null;
  steals: number | null;
  blocks: number | null;
  turnovers: number | null;
  personal_fouls: number | null;
}

/** /games/statistics/players — name comes "Surname Firstname". */
export interface RawPlayerStats {
  game: { id: number };
  team: { id: number };
  player: { id: number; name: string };
  /** "starters" | "bench" (sometimes missing for every player of a game). */
  type: string | null;
  /** "27:20" or null when the player did not play. */
  minutes: string | null;
  field_goals: RawMadeAttempted;
  threepoint_goals: RawMadeAttempted;
  freethrows_goals: RawMadeAttempted;
  rebounds: { total: number | null };
  assists: number | null;
  points: number | null;
}

export interface RawStandingRow {
  position: number;
  /** "NBA - Regular Season" | "NBA - Pre-season" | LNBP phase name. */
  stage: string;
  group: { name: string; points: number | null };
  team: RawTeamRef;
  league: { id: number; season: string | number };
  games: {
    played: number;
    win: { total: number; percentage: string | null };
    lose: { total: number; percentage: string | null };
  };
  points: { for: number; against: number };
  form: string | null;
  description: string | null;
}

export interface RawLeagueSeason {
  season: string | number;
  start: string;
  end: string;
  coverage: {
    games: { statistics: { teams: boolean; players: boolean } };
    standings: boolean;
    players: boolean;
    odds: boolean;
  };
}

export interface RawLeague {
  id: number;
  name: string;
  type: string;
  logo: string | null;
  seasons: RawLeagueSeason[];
}

export interface RawRosterPlayer {
  id: number;
  name: string;
  number: string | null;
  country: string | null;
  position: string | null;
  age: number | null;
}

export interface RawOddsValue {
  value: string;
  odd: string;
}

export interface RawOddsGame {
  game: { id: number; timestamp?: number; date?: string };
  league: { id: number; season: string | number };
  bookmakers: Array<{
    id: number;
    name: string;
    bets: Array<{ id: number; name: string; values: RawOddsValue[] }>;
  }>;
}
