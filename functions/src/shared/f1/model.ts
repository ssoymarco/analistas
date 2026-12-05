/**
 * shared/f1/model.ts
 *
 * Firestore document shapes written by the Formula 1 backend (functions/src/f1)
 * and read by the app. Same contract as football, basketball and the NFL: the
 * server normalizes API-Sports formula-1 into these shapes; the app never sees
 * provider payloads nor calls the provider.
 *
 * Collections (all public-read, server-write). See docs/F1_SERVIDOR.md.
 *
 *   f1_season/current          F1CurrentDoc     which season the app opens (the finished one until the next is near)
 *   f1_season/{season}         F1SeasonDoc      the whole season in ONE read: calendar with every session, drivers,
 *                                               teams, compact results of every race / sprint / qualifying, the
 *                                               championship now, points per Grand Prix (matrix + evolution) and
 *                                               season stats. Enough for the Motor home, Favoritos, Siguiendo, the
 *                                               championship, the driver and team profiles and the polls.
 *   f1_gp/{gpId}               F1GpDoc          one Grand Prix weekend: circuit, last year, winners at this circuit,
 *                                               and every session with its full tables (results, grid, fastest
 *                                               laps, pit stops). Live rows while a session runs.
 *   f1_flow/{gpId}             F1FlowDoc        position of every driver lap by lap («Flujo de la carrera»), built
 *                                               from the live readings of the race (only from switch-on onwards).
 *   f1_history/index           F1HistoryIndexDoc  previous seasons and their champions (season picker)
 *   f1_history/{season}        F1HistorySeasonDoc one finished season: standings, every race with its result
 *   f1_meta/*                  server-only bookkeeping (not read by the app)
 *
 * Conventions shared with the other sports:
 *   - ids are strings; instants are ISO-8601 UTC (`d`) or unix seconds (`end`, `at`); `updatedAt` is a Firestore
 *     Timestamp.
 *   - The provider's name is never shown. Texts the user reads are in Spanish here only where the prototype
 *     keeps them as data (Grand Prix names, flags, cities); places and countries the provider sends in English
 *     (team base, birthplace, circuit names) stay raw and the app translates them with its i18n.
 *   - Firestore forbids arrays inside arrays: the compact rows of the season document are text and are read with
 *     the parse helpers at the end of this file.
 *   - A Grand Prix is identified by the id of its Race session (`gpId`), which never changes. Its round (`r`)
 *     is deduced from the calendar (cancelled weekends have none).
 *
 * Dependency-free (shared with the app).
 */

export type F1Sport = 'f1';

// ── Sessions ──────────────────────────────────────────────────────────────────

/** fp1-3 practice, sq sprint qualifying (3 parts merged), spr sprint, q qualifying (3 parts merged), race. */
export type F1SessionKind = 'fp1' | 'fp2' | 'fp3' | 'sq' | 'spr' | 'q' | 'race';

/** sched: not started · live: running (seen by the poller) · done: finished · canc: cancelled. */
export type F1SessionState = 'sched' | 'live' | 'done' | 'canc';

/** Notification group of a session kind (the settings sheet: practices, qualifying, sprint, race). */
export type F1SessionGroup = 'fp' | 'q' | 'spr' | 'race';
export const F1_GROUP: Record<F1SessionKind, F1SessionGroup> = {
  fp1: 'fp', fp2: 'fp', fp3: 'fp', q: 'q', sq: 'q', spr: 'spr', race: 'race',
};

/** Spanish session names (prototype `SN` / `SNS`). */
export const F1_SESSION_NAME: Record<F1SessionKind, string> = {
  fp1: 'Práctica 1', fp2: 'Práctica 2', fp3: 'Práctica 3', sq: 'Clasificación sprint', spr: 'Sprint', q: 'Clasificación', race: 'Carrera',
};
export const F1_SESSION_SHORT: Record<F1SessionKind, string> = {
  fp1: 'Práctica 1', fp2: 'Práctica 2', fp3: 'Práctica 3', sq: 'Clasif. sprint', spr: 'Sprint', q: 'Clasificación', race: 'Carrera',
};

/** Expected length in minutes when the real one is unknown (prototype `MIN`). */
export const F1_SESSION_MINUTES: Record<F1SessionKind, number> = {
  fp1: 60, fp2: 60, fp3: 60, sq: 45, spr: 35, q: 62, race: 105,
};

/** Points of the 2026 rules (no fastest-lap point since 2025). */
export const F1_POINTS: Partial<Record<F1SessionKind, number[]>> = {
  race: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1],
  spr: [8, 7, 6, 5, 4, 3, 2, 1],
};

/** A session inside the calendar of the season document. */
export interface F1SessionRef {
  k: F1SessionKind;
  /** Provider session id. Qualifying / sprint qualifying: the id of its first part. */
  id: string;
  /** Start, ISO UTC. */
  d: string;
  st: F1SessionState;
  /** Estimated end (unix s): from the winner's time when known, else the expected length (prototype `dur`). */
  end: number;
  /** Qualifying / sprint qualifying: the three parts (Q1-Q3 / SQ1-SQ3) with their own ids and starts. */
  parts?: Array<{ id: string; d: string }>;
  /** Race / sprint: scheduled laps. */
  laps?: number;
  /** While live: laps completed by the leader (race / sprint), when the provider says it. */
  lap?: number;
}

// ── Season document ───────────────────────────────────────────────────────────

export interface F1Circuit {
  laps: number | null;
  /** km per lap. */
  len: number | null;
  /** km of the race. */
  dist: number | null;
  /** Lap record (text as the provider gives it; `driver` is a name, it may be a retired driver). */
  rec: { time: string; driver: string; year: string } | null;
  first: number | null;
  cap: number | null;
}

/** One Grand Prix weekend in the calendar. */
export interface F1GpRow {
  /** Id of its Race session (stable). */
  id: string;
  /** Provider competition id (the same Grand Prix every year; Baréin appears twice in 2026). */
  comp: string;
  /** Round, counted without cancelled weekends; null when cancelled. */
  r: number | null;
  /** Cancelled weekend (every session cancelled). */
  x?: true;
  /** Short Spanish name («Qatar», «Abu Dabi»), long name («Gran Premio de Qatar»), flag emoji and city. */
  n: string;
  full: string;
  fl: string;
  city: string;
  /** Circuit id and its name as the provider gives it (the app translates, e.g. «Circuit De Espana» → «Madring»). */
  cid: string;
  circ: string;
  /** Weekend with a sprint. */
  sprint: boolean;
  /** Sessions in chronological order. */
  s: F1SessionRef[];
  /** Filled as the weekend runs: race winner (driver, team), podium (3 driver ids), pole (driver, time), fastest lap. */
  win?: { d: string; t: string | null };
  pod?: string[];
  pole?: { d: string; time: string | null };
  fast?: { d: string; time: string | null };
}

/** Driver as the app shows it (own correction tables applied: name, short name, abbreviation, country, car number). */
export interface F1Driver {
  /** Full name («Kimi Antonelli»), short name («Antonelli»), abbreviation («ANT»). */
  n: string;
  s: string;
  a: string;
  /** ISO-3166 alpha-2 country code («IT»), when known. */
  cc: string | null;
  /** Car number of this season (own table: the provider keeps last year's). */
  num: number | null;
  /** Photo URL (150×150, transparent), or null when there is no real photo. */
  img: string | null;
  /** Team of the latest result this season. */
  t: string | null;
  /** Career sheet («Trayectoria»), when the provider has it. */
  pf?: F1DriverCareer;
}

export interface F1DriverCareer {
  /** YYYY-MM-DD and place («Bologna, Italy» — raw English, the app translates). */
  born: string | null;
  place: string | null;
  gp: number;
  wc: number;
  pod: number;
  /** Career points as a number. */
  pts: number;
  /** Best race finish and how many times. */
  best: { p: number | null; n: number | null };
  /** Best grid position. */
  grid: number | null;
  /** Team by season, newest first. */
  teams: Array<{ y: number; t: string; n: string }>;
}

export interface F1Team {
  /** Short name («Mercedes») and colour of this season (own table), full name, logo URL. */
  n: string;
  c: string;
  full: string;
  logo: string | null;
  base: string | null;
  first: number | null;
  wc: number;
  best: { p: number | null; n: number | null };
  poles: number;
  fl: number;
  pres: string | null;
  dir: string | null;
  tec: string | null;
  chassis: string | null;
  engine: string | null;
}

/** Compact results of one Grand Prix, for everything computed over the season (table at any moment, stats, form). */
export interface F1GpResults {
  /** Race rows "driver,team,pos,out,grid,laps" (out: '' | 'DNF' | 'DNS' | 'DSQ'; grid 0 = pit lane / unknown). */
  race?: string[];
  /** Sprint rows, same format. */
  spr?: string[];
  /** Qualifying order "driver,team,pos". */
  q?: string[];
  /** Fastest lap of the race (driver id). */
  fl?: string;
}

export interface F1StandingDriver {
  id: string;
  /** Team of the latest result. */
  t: string | null;
  pts: number;
  wins: number;
  pos: number;
}

export interface F1StandingTeam {
  id: string;
  pts: number;
  wins: number;
  pos: number;
}

/** The championship computed with the results (it matches the provider's own table point by point). */
export interface F1Table {
  d: F1StandingDriver[];
  t: F1StandingTeam[];
  /** Points still to give to a driver (sum of the winner's points of the races / sprints left) and to a team (1st + 2nd). */
  left: number;
  leftT: number;
  /** Races (Grands Prix) left. */
  races: number;
  /** Grands Prix with points already given (at least one race or sprint result). */
  done: number;
  /** True when the title is decided (the leader is out of reach). */
  decided: boolean;
  decidedT: boolean;
}

export interface F1DriverStats {
  wins: number;
  pods: number;
  poles: number;
  fl: number;
  dnf: number;
  races: number;
  /** Best finish (99 = none), sum / count of grid and finishing positions (averages). */
  best: number;
  gs: number;
  gn: number;
  fs: number;
  fn: number;
}

export interface F1TeamStats {
  wins: number;
  pods: number;
  poles: number;
  fl: number;
  /** 1-2 finishes. */
  one2: number;
}

export interface F1SeasonDoc {
  season: string;
  /** Rounds that run (cancelled weekends excluded). */
  rounds: number;
  /** Every weekend of the season in order, cancelled ones included (they carry `x`). */
  gps: F1GpRow[];
  drivers: Record<string, F1Driver>;
  teams: Record<string, F1Team>;
  /** Compact results per Grand Prix (key: gpId). */
  res: Record<string, F1GpResults>;
  /** Championship now. */
  table: F1Table;
  /**
   * Points won at each Grand Prix (sprint + race), in round order, only Grands Prix with results:
   * `gps[i]` is a gpId and `d[driverId][i]` / `t[teamId][i]` the points there (0 when they took part without scoring).
   * The matrix «Por carrera» and the evolution chart come straight from here; the table before / after a Grand
   * Prix is the sum up to it.
   */
  evo: { gps: string[]; d: Record<string, number[]>; t: Record<string, number[]> };
  /** Season stats computed with the results (prototype `season()`). */
  stats: { d: Record<string, F1DriverStats>; t: Record<string, F1TeamStats> };
  /** The provider's own championship order (tie-break of equal points, and a check of the computed table). */
  official: { d: string[]; t: string[] };
}

export interface F1CurrentDoc {
  /** Season the app opens. The finished one stays until 30 days before the next season's first session. */
  season: string;
  /** Previous season with a season document, if any. */
  prev: string | null;
}

// ── Grand Prix document ───────────────────────────────────────────────────────

/** A row of a race, sprint or practice table. */
export interface F1ResultRow {
  d: string;
  t: string | null;
  /** Classified position (the provider's order; non-finishers keep theirs at the bottom). */
  p: number;
  /** Time text as the provider gives it («1:23:58.209», «+31.476», «+1 lap», «DNF», practice best lap). */
  tm: string | null;
  /** Race / sprint: seconds behind the winner (computed when the provider gives a total time). */
  gs?: number;
  /** Race / sprint: laps behind the winner. */
  gl?: number;
  /** Practice: gap text to the best lap («+0.507»). */
  gap?: string | null;
  /** Laps completed. */
  l: number | null;
  /** Race / sprint: starting position (0 = pit lane / unknown) and pit stops. */
  g?: number;
  pit?: number | null;
  /** Did not finish / start, disqualified. */
  o?: 'DNF' | 'DNS' | 'DSQ';
  /** Points won (race / sprint). */
  pts?: number;
}

/** A row of a merged qualifying (Q1-Q3) or sprint qualifying (SQ1-SQ3). */
export interface F1QualiRow {
  d: string;
  t: string | null;
  p: number;
  q1: string | null;
  q2: string | null;
  q3: string | null;
}

export interface F1GridRow { d: string; t: string | null; p: number; tm: string | null }
export interface F1FastRow { d: string; p: number; lap: number | null; tm: string | null; sp: number | null }
/** One pit stop: `n` is the stop number of that driver, `tm` the time in the pit lane (s), `tot` the driver's total. */
export interface F1PitRow { d: string; n: number; lap: number; tm: string | null; tot: string | null }

export interface F1SessionDoc {
  k: F1SessionKind;
  id: string;
  d: string;
  st: F1SessionState;
  end: number;
  parts?: Array<{ id: string; d: string }>;
  laps?: number;
  /** Laps of the leader while live. */
  lap?: number;
  /** Race distance (km) and fastest lap of the race / sprint. */
  dist?: number | null;
  fl?: { d: string; time: string | null } | null;
  /** Race / sprint / practice rows. */
  R?: F1ResultRow[];
  /** Qualifying / sprint qualifying rows. */
  Q?: F1QualiRow[];
  grid?: F1GridRow[];
  fast?: F1FastRow[];
  pits?: F1PitRow[];
  /** Unix s of the last reading. */
  at?: number;
}

export interface F1GpDoc extends Omit<F1GpRow, 's'> {
  season: string;
  C: F1Circuit;
  /** Same Grand Prix last year: podium and pole (driver, time). */
  prev?: { y: number; pod: string[]; pole: { d: string; time: string | null } | null };
  /**
   * Winners at this circuit since 2012, newest first: "year,winner,2nd,3rd,pole" (driver ids; pole may be empty).
   * Names of drivers that are not in this season come in `hd`.
   */
  H?: string[];
  hd?: Record<string, { n: string; s: string }>;
  /** Sessions in order, with their tables. */
  s: F1SessionDoc[];
}

// ── Flow of the race ──────────────────────────────────────────────────────────

export interface F1FlowDoc {
  season: string;
  gpId: string;
  /** Scheduled laps. */
  laps: number;
  /** Position at the end of every lap (index = lap − 1); 0 = not running (retired, or the lap was not seen). */
  P: Record<string, number[]>;
  /** Laps after which each driver pitted. */
  pits?: Record<string, number[]>;
  /** 'live': built from the readings of the live race. */
  src: 'live';
  /** Readings used. */
  n: number;
}

// ── History ───────────────────────────────────────────────────────────────────

export interface F1HistoryIndexRow {
  y: string;
  /** Champion driver (id, name), colour of his team that year, champion team name. */
  cd: string;
  cdn: string;
  cdc: string;
  ct: string;
}

export interface F1HistoryIndexDoc {
  /** Newest first, previous seasons only. */
  seasons: F1HistoryIndexRow[];
}

export interface F1HistoryRaceRow {
  d: string;
  t: string;
  /** 0 = not classified (they go last, by laps completed). */
  p: number;
  /**
   * Text of the result, already in Spanish as the prototype shows it: the winner's total time, «+12.345»,
   * «+1 vuelta» / «+2 vueltas», or for the not classified the reason («Motor», «Accidente», «Abandonó»…).
   */
  tm: string;
  l: number;
  /** Starting position (0 = pit lane / unknown). */
  g: number;
}

export interface F1HistoryRace {
  id: string;
  /** Provider competition id (same Grand Prix every year). */
  comp: string;
  /** Unix s. */
  ts: number;
  n: string;
  full: string;
  fl: string;
  city: string;
  cid: string;
  circ: string;
  laps: number;
  fast: { d: string; time: string | null } | null;
  /** Who started first (the grid already has the penalties) and the pole time. */
  pole: { d: string; time: string | null } | null;
  R: F1HistoryRaceRow[];
}

export interface F1HistorySeasonDoc {
  y: string;
  /** Teams with the name and colour of that era; `logo` true only when the team had today's name. */
  T: Record<string, { n: string; c: string; logo: boolean }>;
  /** Drivers: name, short name, abbreviation, whether a current photo exists. */
  D: Record<string, { n: string; s: string; a: string; img: boolean }>;
  /** Drivers' and constructors' championships as they ended (wins and podiums counted with the races). */
  RD: Array<{ d: string; t: string; pts: number; w: number; pod: number }>;
  RT: Array<{ t: string; pts: number; w: number; pod: number }>;
  G: F1HistoryRace[];
}

// ── Notifications (topics) ────────────────────────────────────────────────────

/**
 * FCM topics of Motor (docs/NOTIFICACIONES_REGLAS.md, M1–M7). The app subscribes:
 *   - following the whole championship: `all(group)` for each session group switched on (by default q, spr, race);
 *   - a single Grand Prix (its bell) or a single session: `session(id)` for each chosen session;
 *   - a driver / team: `driver(id)` / `team(id)`, plus `fan` while it follows at least one;
 *   - the toggles of the Motor settings: `on('rem' | 'res' | 'live' | 'rival')` and the reminder lead `lead(5|15|30)`;
 *   - Modo Rival: `rivalDriver(id)` / `rivalTeam(id)`;
 *   - a session switched off in a Grand Prix's bell while following the championship or a driver / team:
 *     `off(id)` until the weekend ends, and no push of that session reaches the device.
 * The server builds conditions from them (at most five topics each), so a device that follows the championship
 * AND a driver gets the general push only once.
 */
export const F1Topics = {
  all: (g: F1SessionGroup) => `f1_all_${g}`,
  session: (sessionId: string) => `f1_ses_${sessionId}`,
  driver: (id: string) => `f1_drv_${id}`,
  team: (id: string) => `f1_team_${id}`,
  fan: 'f1_fan',
  on: (k: 'rem' | 'res' | 'live' | 'rival') => `f1_on_${k}`,
  lead: (min: 5 | 15 | 30) => `f1_lead_${min}`,
  /** Session switched off in the Grand Prix's bell: excludes the device from every push of that session. */
  off: (sessionId: string) => `f1_off_${sessionId}`,
  rivalDriver: (id: string) => `f1_rival_d${id}`,
  rivalTeam: (id: string) => `f1_rival_t${id}`,
} as const;

export const F1_COL = {
  season: 'f1_season',
  gp: 'f1_gp',
  flow: 'f1_flow',
  history: 'f1_history',
  meta: 'f1_meta',
} as const;

// ── Parse / encode helpers ──────────────────────────────────────────────────

export interface F1RaceLine {
  d: string;
  t: string | null;
  p: number;
  o: '' | 'DNF' | 'DNS' | 'DSQ';
  g: number;
  l: number;
}

export function encodeRaceLine(r: F1RaceLine): string {
  return [r.d, r.t ?? '', r.p, r.o, r.g, r.l].join(',');
}

export function parseRaceLine(s: string): F1RaceLine {
  const [d, t, p, o, g, l] = s.split(',');
  return { d, t: t || null, p: Number(p) || 0, o: (o || '') as F1RaceLine['o'], g: Number(g) || 0, l: Number(l) || 0 };
}

export interface F1QualiLine { d: string; t: string | null; p: number }

export function encodeQualiLine(r: F1QualiLine): string {
  return [r.d, r.t ?? '', r.p].join(',');
}

export function parseQualiLine(s: string): F1QualiLine {
  const [d, t, p] = s.split(',');
  return { d, t: t || null, p: Number(p) || 0 };
}

/** "year,winner,2nd,3rd,pole" of F1GpDoc.H. */
export function parseHistoryLine(s: string): { y: number; w: string; p2: string; p3: string; pole: string | null } {
  const [y, w, p2, p3, pole] = s.split(',');
  return { y: Number(y), w, p2, p3, pole: pole || null };
}

/** Points of a race / sprint line (0 when not finished). */
export function pointsOf(kind: 'race' | 'spr', r: Pick<F1RaceLine, 'p' | 'o'>): number {
  if (r.o) return 0;
  return F1_POINTS[kind]?.[r.p - 1] ?? 0;
}
