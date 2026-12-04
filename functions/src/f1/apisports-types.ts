/**
 * f1/apisports-types.ts
 *
 * Raw shapes of API-Sports formula-1 v1, as seen on 4-dic-2026 (2026 season,
 * Pro plan) and in the responses the prototype saved (docs/prototipos/f1/).
 * Only the fields the backend reads.
 */

export interface F1Envelope<T> {
  get: string;
  parameters: Record<string, string>;
  errors: unknown[] | Record<string, string>;
  results: number;
  response: T;
}

export interface RawRef { id: number | null; name?: string | null }
export interface RawDriverRef { id: number | null; name: string | null; abbr: string | null; number: number | null; image: string | null }
export interface RawTeamRef { id: number | null; name: string | null; logo: string | null }

/** `races?season=` / `races?id=`: every session of the season (the provider calls each one a «race»). */
export interface RawRace {
  id: number;
  competition: { id: number; name: string; location: { country: string; city: string } };
  circuit: { id: number; name: string; image: string | null };
  season: number;
  /** '1st Practice' … '3rd Practice', '1st Qualifying' … '3rd Qualifying', '1st Sprint Shootout' …, 'Sprint', 'Race'. */
  type: string;
  laps: { current: number | null; total: number | null };
  fastest_lap: { driver: { id: number | null }; time: string | null };
  distance: string | null;
  timezone: string;
  date: string;
  weather: unknown;
  /** 'Scheduled' | 'Completed' | 'Cancelled' | 'Postponed' | live values not measured yet. */
  status: string;
}

/** `rankings/races?race=`: the classification of a session. */
export interface RawRanking {
  race: { id: number };
  driver: RawDriverRef;
  team: RawTeamRef | null;
  position: number | null;
  /** Race: winner's total time, '+31.476', '+1 lap', 'DNF' / 'DNS' / 'DSQ'. Practice / qualifying: best lap. */
  time: string | null;
  laps: number | null;
  grid: string | null;
  pits: number | null;
  /** Practice: '+0.507'. */
  gap: string | null;
}

/** `rankings/startinggrid?race=`. */
export interface RawGrid {
  race: { id: number };
  driver: RawDriverRef;
  team: RawTeamRef | null;
  position: number;
  time: string | null;
}

/** `rankings/fastestlaps?race=`. */
export interface RawFastLap {
  race: { id: number };
  driver: RawDriverRef;
  team: RawTeamRef | null;
  position: number;
  lap: number | null;
  time: string | null;
  avg_speed: string | null;
}

/** `pitstops?race=`. */
export interface RawPit {
  race: { id: number };
  driver: RawDriverRef;
  team: RawTeamRef | null;
  stops: number;
  lap: number;
  time: string | null;
  total_time: string | null;
}

/** `drivers?id=`. */
export interface RawDriver {
  id: number;
  name: string;
  abbr: string | null;
  image: string | null;
  nationality: string | null;
  country: { name: string | null; code: string | null } | null;
  birthdate: string | null;
  birthplace: string | null;
  number: number | null;
  grands_prix_entered: number | null;
  world_championships: number | null;
  podiums: number | null;
  highest_race_finish: { position: number | null; number: number | null } | null;
  highest_grid_position: number | null;
  career_points: string | number | null;
  teams: Array<{ season: number; team: RawTeamRef | null }>;
}

/** `teams`. */
export interface RawTeam {
  id: number;
  name: string;
  logo: string | null;
  base: string | null;
  first_team_entry: number | null;
  world_championships: number | null;
  highest_race_finish: { position: number | null; number: number | null } | null;
  pole_positions: number | null;
  fastest_laps: number | null;
  president: string | null;
  director: string | null;
  technical_manager: string | null;
  chassis: string | null;
  engine: string | null;
}

/** `circuits`. */
export interface RawCircuit {
  id: number;
  name: string;
  competition: { id: number } | null;
  first_grand_prix: number | null;
  laps: number | null;
  length: string | null;
  race_distance: string | null;
  lap_record: { time: string | null; driver: string | null; year: string | null } | null;
  capacity: number | null;
}

/** `rankings/drivers?season=`. */
export interface RawDriverStanding {
  position: number;
  driver: RawDriverRef;
  team: RawTeamRef | null;
  points: number | string | null;
  wins: number | null;
  season: number;
}

/** `rankings/teams?season=`. */
export interface RawTeamStanding {
  position: number;
  team: RawTeamRef;
  points: number | string | null;
  season: number;
}
