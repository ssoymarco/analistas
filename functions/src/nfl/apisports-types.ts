/**
 * nfl/apisports-types.ts
 *
 * Shapes of the API-Sports american-football v1 responses the backend reads,
 * as seen in real calls (season 2026, December 2026). Only the fields used are
 * typed.
 */

export interface NflEnvelope<T> {
  get: string;
  parameters: Record<string, string>;
  errors: unknown[] | Record<string, string>;
  results: number;
  response: T;
}

export interface RawTeamRef {
  /** 0 for post-season games whose teams are not known yet. */
  id: number;
  name: string | null;
  logo: string | null;
}

export interface RawQuarterScores {
  quarter_1: number | null;
  quarter_2: number | null;
  quarter_3: number | null;
  quarter_4: number | null;
  overtime: number | null;
  total: number | null;
}

/** /games (by league+season, date, id or h2h). */
export interface RawGame {
  game: {
    id: number;
    /** "Pre Season" | "Regular Season" | "Post Season" (empty / null in old seasons). */
    stage: string | null;
    /** "Week 13", "Hall of Fame Weekend", "Wild Card", "Divisional Round", "Conference Championships", "Pro Bowl", "Super Bowl". */
    week: string | null;
    date: { timezone: string; date: string; time: string; timestamp: number };
    venue: { name: string | null; city: string | null };
    /** timer: time LEFT in the quarter, "11:04" (null when not live). */
    status: { short: string; long: string; timer: string | null };
  };
  league: { id: number; name: string; season: string | number; logo: string | null };
  teams: { home: RawTeamRef; away: RawTeamRef };
  scores: { home: RawQuarterScores; away: RawQuarterScores };
}

/** /games/events?id= — scoring plays only. */
export interface RawEvent {
  /** "First" | "Second" | "Third" | "Fourth" | "Overtime". */
  quarter: string;
  /** Time LEFT in the quarter, "11:04". */
  minute: string;
  team: RawTeamRef;
  player: { id: number; name: string; image: string | null } | null;
  type: string;
  comment: string | null;
  score: { home: number; away: number };
}

/** /games/statistics/teams?id= */
export interface RawTeamStats {
  team: RawTeamRef;
  statistics: {
    first_downs: {
      total: number; passing: number; rushing: number; from_penalties: number;
      third_down_efficiency: string; fourth_down_efficiency: string;
    };
    plays: { total: number };
    yards: { total: number; yards_per_play: string | number; total_drives: string | number };
    passing: { total: number; comp_att: string; yards_per_pass: string | number; interceptions_thrown: number; sacks_yards_lost: string };
    rushings: { total: number; attempts: number; yards_per_rush: string | number };
    red_zone: { made_att: string };
    penalties: { total: string };
    turnovers: { total: number; lost_fumbles: number; interceptions: number };
    posession: { total: string };
    interceptions: { total: number };
    fumbles_recovered: { total: number };
    sacks: { total: number };
    safeties: { total: number };
    int_touchdowns: { total: number };
    points_against: { total: number };
  };
}

export interface RawStatValue {
  name: string;
  value: string | number | null;
}

/** /games/statistics/players?id= */
export interface RawPlayerStats {
  team: RawTeamRef;
  groups: Array<{
    /** Passing | Rushing | Receiving | Interceptions | Defensive | Kick_returns | Punt_returns | Kicking | Punting | Fumbles */
    name: string;
    players: Array<{ player: { id: number; name: string; image: string | null }; statistics: RawStatValue[] }>;
  }>;
}

/** /standings?league=1&season= */
export interface RawStanding {
  /** "American Football Conference" | "National Football Conference". */
  conference: string;
  /** "AFC East". */
  division: string;
  position: number;
  team: RawTeamRef;
  won: number;
  lost: number;
  ties: number;
  points: { for: number; against: number; difference: number };
  records: { home: string; road: string; conference: string; division: string };
  /** "W7" / "L2" / "T1". */
  streak: string | null;
}

/** /players?team=&season= and /players?id= */
export interface RawRosterPlayer {
  id: number;
  name: string;
  age: number | null;
  /** "6' 4\"". */
  height: string | null;
  /** "221 lbs". */
  weight: string | null;
  college: string | null;
  /** "Offense" | "Defense" | "Special Teams" | "Injured Reserve Or O" | "Practice Squad"… */
  group: string | null;
  position: string | null;
  number: number | null;
  experience: number | null;
  image: string | null;
}

/** /injuries?team= — the latest report only. */
export interface RawInjury {
  player: { id: number; name: string; image: string | null };
  team: RawTeamRef;
  date: string;
  status: string;
  description: string | null;
}

/** /players/statistics?team=&season= — season totals per player (values are strings, "2,608"). */
export interface RawPlayerSeason {
  player: { id: number; name: string; image: string | null };
  teams: Array<{
    team: RawTeamRef;
    groups: Array<{ name: string; statistics: RawStatValue[] }>;
  }>;
}

/** /odds?game= */
export interface RawOdds {
  game: { id: number };
  update: string;
  bookmakers: Array<{
    id: number;
    name: string;
    bets: Array<{ id: number; name: string; values: Array<{ value: string; odd: string }> }>;
  }>;
}
