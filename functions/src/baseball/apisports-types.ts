/**
 * baseball/apisports-types.ts — the parts of the API-Sports baseball v1 payloads the backend reads.
 * The provider only has: leagues, teams, teams/statistics, standings, games, games/h2h and odds.
 */

export interface BbEnvelope<T> {
  get: string;
  parameters: Record<string, string>;
  errors: unknown[] | Record<string, string>;
  results: number;
  response: T;
}

export interface RawInnings {
  [inning: string]: number | null;
}

export interface RawSide {
  hits: number | null;
  errors: number | null;
  innings: RawInnings;
  total: number | null;
}

export interface RawGame {
  id: number;
  date: string;
  time: string;
  timestamp: number;
  timezone: string;
  /** Postseason round label («Quarter-finals», «Semi-finals», «Final»); null in the regular season. */
  week: string | null;
  status: { long: string; short: string };
  league: { id: number; name: string; type: string; logo: string; season: number };
  teams: { home: { id: number; name: string; logo: string }; away: { id: number; name: string; logo: string } };
  scores: { home: RawSide; away: RawSide };
}

export interface RawLeagueSeason {
  season: number;
  current: boolean;
  start: string;
  end: string;
}

export interface RawLeague {
  id: number;
  name: string;
  type: string;
  logo: string;
  seasons: RawLeagueSeason[];
}

export interface RawOddsValue { value: string; odd: string }
export interface RawOddsBet { id: number; name: string; values: RawOddsValue[] }
export interface RawOddsGame {
  game: { id: number; timestamp?: number; status?: { short?: string } };
  bookmakers: Array<{ id: number; name: string; bets: RawOddsBet[] }>;
}
