/**
 * shared/baseball/model.ts
 *
 * Firestore document shapes written by the baseball backend (functions/src/baseball) and read by the app.
 * Same contract as basketball and NFL: the server normalizes API-Sports baseball into these shapes; the app
 * never sees provider payloads nor calls the provider. See docs/BEISBOL_SERVIDOR.md.
 *
 *   bb_games/{gameId}                     BbGameDoc          list rows + live score (home by day, game header)
 *   bb_game_details/{gameId}              BbGameDetailDoc    every live reading + half-inning summary
 *   bb_standings/{leagueId}_{season}      BbStandingsDoc     computed (provider's come in zeros; LMB has none)
 *   bb_season_index/{leagueId}_{season}   BbSeasonIndexDoc   every game of the season, compact + series
 *   bb_odds/{gameId}                      BbOddsDoc          market reading of game day (no bookmaker names)
 *   bb_h2h/{teamA}_{teamB}                BbH2HDoc           (on demand) previous meetings
 *   bb_winprob/{mlb|lmb|lmp}              BbWinProbDoc       (admin) win probability by inning and lead
 *   bb_meta/*                             server-only bookkeeping (not read by the app)
 *
 * Conventions:
 *   - ids are strings; timestamps are unix seconds; `updatedAt` is a Firestore Timestamp.
 *   - In every baseball league the VISITOR goes first / on the left (owner decision, like the prototype).
 *     The documents keep `home` / `away` explicit and never pre-order them.
 *   - Innings are arrays of runs with `null` = that side did not bat (the «×» of the home team in the 9th).
 *     Inside readings they are text codes ('.' = null, 0–9, then a = 10, b = 11…): Firestore has no nested arrays.
 *   - The provider's name is never shown; nothing in these docs names it.
 *
 * Dependency-free (shared with the app).
 */

export type BbLg = 'mlb' | 'lmb' | 'lmp' | 'mlbst';

/** Leagues the backend covers (provider ids). Spring training only feeds the calendar. */
export const BB_LEAGUES = {
  mlb: { id: '1', name: 'MLB', short: 'MLB', country: 'USA' },
  lmb: { id: '21', name: 'Liga Mexicana de Béisbol', short: 'LMB', country: 'México' },
  lmp: { id: '22', name: 'Liga Mexicana del Pacífico', short: 'LMP', country: 'México' },
  mlbst: { id: '71', name: 'MLB · Pretemporada', short: 'MLB', country: 'USA' },
} as const;

export const BB_LG_OF: Record<string, BbLg> = { '1': 'mlb', '21': 'lmb', '22': 'lmp', '71': 'mlbst' };

export const BB_COL = {
  games: 'bb_games',
  details: 'bb_game_details',
  standings: 'bb_standings',
  seasonIndex: 'bb_season_index',
  odds: 'bb_odds',
  h2h: 'bb_h2h',
  winprob: 'bb_winprob',
  meta: 'bb_meta',
} as const;

export const bbSeasonKey = (leagueId: string, season: string | number) => `${leagueId}_${season}`;

/** Winter league: its season crosses the year and is written «2026-27» (provider season 2026). */
export const BB_WINTER = new Set(['22']);
export function bbSeasonLabel(leagueId: string, season: string | number): string {
  const y = Number(season);
  return BB_WINTER.has(leagueId) && Number.isFinite(y) ? `${y}-${String(y + 1).slice(2)}` : String(season);
}

/** Second-league profile ids: provider id + BB_CLUB (Charros de Jalisco in the LMP = 100303). */
export const BB_CLUB = 100_000;
/** The club of a profile id: what following, topics and Live Activities use. */
export const bbClubOf = (teamId: string) => (Number(teamId) >= BB_CLUB ? String(Number(teamId) - BB_CLUB) : teamId);
/** The provider's id of a profile (for provider calls such as head-to-head). */
export const bbProviderId = bbClubOf;

export interface BbTeamRef {
  /** Profile id. A club that plays in two leagues has one profile per league: Charros de Jalisco is 303 in the LMB
   *  and 100303 in the LMP (provider id + BB_CLUB, like the prototype). */
  id: string;
  /** The club behind a second-league profile ('303' for 100303). Following, topics, Live Activities and Rival use
   *  `club ?? id`, so following Charros once covers both leagues. Absent when the profile is the club itself. */
  club?: string;
  /** Full name from our own table: «Naranjeros de Hermosillo», «New York Yankees». */
  name: string;
  /** Nickname: «Naranjeros», «Yankees». */
  shortName: string;
  /** «HMO», «NYY». */
  code: string;
  colorHex: string;
  logo: string;
  /** The provider's logo is a placeholder or missing: draw the initials with the color. */
  noLogo?: true;
}

export type BbStatus = 'scheduled' | 'live' | 'finished' | 'postponed' | 'canceled' | 'suspended';

/**
 * Kind of game. r regular season · pre spring training · asg All-Star.
 * MLB postseason: wc Serie de Comodines · ds Serie Divisional · cs Serie de Campeonato · ws Serie Mundial.
 * LMB postseason: p1 Primer Playoff · p2 Serie de Zona · p3 Serie de Campeonato · p4 Serie del Rey.
 * LMP playoffs: q1 Primera ronda · q2 Semifinal · q3 Serie Final (all best of 7).
 */
export type BbKind = 'r' | 'pre' | 'asg' | 'wc' | 'ds' | 'cs' | 'ws' | 'p1' | 'p2' | 'p3' | 'p4' | 'q1' | 'q2' | 'q3';

export const BB_KIND_LABEL: Record<BbKind, string> = {
  r: 'Temporada regular', pre: 'Pretemporada', asg: 'Juego de Estrellas',
  wc: 'Serie de Comodines', ds: 'Serie Divisional', cs: 'Serie de Campeonato', ws: 'Serie Mundial',
  p1: 'Primer Playoff', p2: 'Serie de Zona', p3: 'Serie de Campeonato', p4: 'Serie del Rey',
  q1: 'Primera ronda', q2: 'Semifinal', q3: 'Serie Final',
};

/** Games to win a postseason series (best of 3 / 5 / 7). */
export function bbSeriesBest(kind: BbKind): number {
  return kind === 'wc' ? 3 : kind === 'ds' ? 5 : 7;
}
export const bbIsPost = (k: BbKind) => k !== 'r' && k !== 'pre' && k !== 'asg';

/** bb_games/{gameId} */
export interface BbGameDoc {
  id: string;
  leagueId: string;
  lg: BbLg;
  season: string;
  /** «2026-27» for the LMP, «2026» otherwise. */
  seasonLabel: string;
  /** Unix seconds of the first pitch. */
  timestamp: number;
  status: BbStatus;
  /** Provider status (NS, IN1…IN9, FT, POST, CANC, INTR, ABD) after the server's rules
   *  (a tied «FT» stays live as IN10: extra innings). */
  statusShort: string;
  /** LMP: the provider marks «canceled» every game more than ~12 days away and activates it as the date nears.
   *  A canceled game with a future date is treated as scheduled (status 'scheduled', statusShort 'NS') and flagged. */
  tentative?: true;
  /** Inning in play (1–9; 10 = extra innings, all extra innings together like the prototype); null before / after. */
  inning: number | null;
  /** 0 top (visitor bats) · 1 bottom (home bats) · 2 extra innings; null when not live. */
  half: 0 | 1 | 2 | null;
  home: BbTeamRef;
  away: BbTeamRef;
  homeScore: number | null;
  awayScore: number | null;
  /** Runs per inning 1–9 (trailing innings not reached are cut; null inside = did not bat). */
  homeInnings: Array<number | null>;
  awayInnings: Array<number | null>;
  /** Runs of every extra inning together (null when the game had none). */
  homeExtra: number | null;
  awayExtra: number | null;
  homeHits: number | null;
  awayHits: number | null;
  homeErrors: number | null;
  awayErrors: number | null;
  winner: 'home' | 'away' | null;
  kind: BbKind;
  /** Series (regular season: same rival and same home field on consecutive days; postseason: the round). */
  series?: BbSeriesRef;
  /** Our own table: «Estadio Sonora · Hermosillo». */
  venue?: string;
  /** Unix seconds of the last live change (the app shows «actualizado hace…»). */
  liveAt?: number;
}

export interface BbSeriesRef {
  /** Series id inside the season index (stable while the calendar doesn't change). */
  id: string;
  kind: BbKind;
  /** 1-based game number in the series and its length (games scheduled). */
  n: number;
  of: number;
  /** Postseason: games to win (best of). */
  best?: number;
  /** Game ids of the series in order. */
  games: string[];
}

/**
 * bb_game_details/{gameId}
 *
 * `readings`: every accepted live reading (stale copies filtered out), in the prototype's row format, as text:
 *   "sec,st,awayCode,homeCode,aH,aE,hH,hE[,ax,hx]"
 *   st: 0 not started · 1–9 inning · 10 extra innings · 99 final. Codes per inning: '.' null, 0–9, a = 10…
 * `segs`: half-inning summary built from the readings (runs, hits, errors, start and end):
 *   "i,half,t0,t1,Ca,Ch,Ha,Hh,Ea,Eh"  i 1–9 or 'x' (extra innings, half 2); t1 empty while in play.
 *   Hits go to the batting side's half (a late hit of the side not batting belongs to its previous half);
 *   errors to the half of the side batting against them (the error is the fielding team's).
 * `partial`: the readings started with the game already in play.
 */
export interface BbGameDetailDoc {
  id: string;
  readings: string[];
  segs: string[];
  partial?: true;
}

export type BbReading = [number, number, string, string, number, number, number, number, ...number[]];

export function encodeReading(r: BbReading): string {
  return r.join(',');
}

export function parseReading(s: string): BbReading {
  const p = s.split(',');
  const n = (i: number) => Number(p[i] ?? 0);
  const base: BbReading = [n(0), n(1), p[2] ?? '', p[3] ?? '', n(4), n(5), n(6), n(7)];
  if (p.length > 8) base.push(n(8), n(9));
  return base;
}

/** '.' → null, '0'–'9', then 'a' = 10, 'b' = 11… */
export function decodeInnings(code: string): Array<number | null> {
  return [...code].map(ch => (ch === '.' ? null : ch <= '9' ? ch.charCodeAt(0) - 48 : ch.charCodeAt(0) - 87));
}

export function encodeInnings(cells: Array<number | null | undefined>): string {
  return cells.map(v => (v == null ? '.' : v < 10 ? String.fromCharCode(48 + v) : String.fromCharCode(87 + Math.min(v, 35)))).join('');
}

export interface BbSeg {
  i: number | 'x';
  half: 0 | 1 | 2;
  t0: number | null;
  t1: number | null;
  C: [number, number];
  H: [number, number];
  E: [number, number];
}

export function encodeSeg(s: BbSeg): string {
  return [s.i, s.half, s.t0 ?? '', s.t1 ?? '', s.C[0], s.C[1], s.H[0], s.H[1], s.E[0], s.E[1]].join(',');
}

export function parseSeg(raw: string): BbSeg {
  const p = raw.split(',');
  const num = (x: string) => (x === '' ? null : Number(x));
  return {
    i: p[0] === 'x' ? 'x' : Number(p[0]), half: Number(p[1]) as 0 | 1 | 2, t0: num(p[2]), t1: num(p[3]),
    C: [Number(p[4]), Number(p[5])], H: [Number(p[6]), Number(p[7])], E: [Number(p[8]), Number(p[9])],
  };
}

/** One team row of the computed standings (regular season only). */
export interface BbStandingRow {
  teamId: string;
  rank: number;
  won: number;
  lost: number;
  /** ".612" style, three decimals as a number (0.612). */
  pct: number;
  /** Games behind the group leader («JD»); 0 for the leader. */
  gb: number;
  runsFor: number;
  runsAgainst: number;
  homeWon: number;
  homeLost: number;
  awayWon: number;
  awayLost: number;
  /** «G3» / «P2». */
  streak: string;
  /** Last ten, oldest first: 'g' won · 'p' lost. */
  last10: string;
  /** Postseason seed if the season ended today (MLB: division champions first, then wild cards). */
  seed?: number;
  /** MLB: division champion if it ended today. */
  divLeader?: true;
  /** LMP. In a half table: the points its place gives (provisional while the half is played: the app shows
   *  them in italics, «si terminara hoy»). In the points table: points of each half (null = half not started) and the sum. */
  points1?: number | null;
  points2?: number | null;
  points?: number;
}

export interface BbStandingsGroup {
  /** «LA Este», «Zona Norte», «Puntos», «Primera vuelta», «Segunda vuelta». */
  name: string;
  kind: 'division' | 'league' | 'zone' | 'points' | 'half1' | 'half2';
  rows: BbStandingRow[];
  /** Rows above this line make the postseason if it ended today (0 = no line). */
  cut?: number;
  /** LMP halves: from / to (unix s, `to` exclusive), whether a game has been played, whether every game is done. */
  from?: number;
  to?: number | null;
  started?: boolean;
  over?: boolean;
}

/** One series of the playoffs bracket (projected or real). Seed 1 is the better one and opens at home. */
export interface BbBracketSeries {
  /** Seeds by the points table (projected: today's places). */
  seedA: number;
  teamA: string;
  seedB: number;
  teamB: string;
  /** Points of each in the points table (LMP). */
  pointsA?: number;
  pointsB?: number;
  /** Real series: wins and game ids; the winner once decided. */
  winsA?: number;
  winsB?: number;
  games?: string[];
  winner?: string;
}

export interface BbBracketRound {
  kind: BbKind;
  /** «Primera ronda», «Semifinal», «Serie Final». */
  label: string;
  /** Games to win the series: best of 7 → 4. */
  best: number;
  series: BbBracketSeries[];
}

/** LMP «Playoffs» tab: before January the matchups as they would be today (1-8, 2-7, 3-6, 4-5); then the real series. */
export interface BbPlayoffs {
  projected: boolean;
  rounds: BbBracketRound[];
  /** Champion once the Serie Final is decided. */
  champion?: string;
}

/** bb_standings/{leagueId}_{season} — computed from the games (the provider's standings come in zeros). */
export interface BbStandingsDoc {
  leagueId: string;
  season: string;
  seasonLabel: string;
  groups: BbStandingsGroup[];
  /** Regular-season games played by the league so far / scheduled. */
  played: number;
  scheduled: number;
  /** LMP: unix s when the second half starts (per-season cut date, LMP_HALF2); null if the season has no cut date yet. */
  half2From?: number | null;
  /** LMP: points per place of each half (10, 9, 8, 7, 6, 5.5, 5, 4.5, 4, 3.5). */
  pointsByPlace?: number[];
  /** LMP: «Playoffs» tab. */
  playoffs?: BbPlayoffs;
}

/**
 * Compact game row of the season index:
 *   "id,ts,awayId,homeId,statusShort,awayScore,homeScore,kind,seriesIdx,awayInn,homeInn,ax,hx,aH,aE,hH,hE"
 * Innings as codes; empty fields when unknown.
 */
export type BbIndexGame = string;

export interface BbIndexGameTuple {
  id: string;
  ts: number;
  away: string;
  home: string;
  st: string;
  as: number | null;
  hs: number | null;
  kind: BbKind;
  series: number;
  ai: string;
  hi: string;
  ax: number | null;
  hx: number | null;
  aH: number | null;
  aE: number | null;
  hH: number | null;
  hE: number | null;
}

const nOrNull = (s: string | undefined) => (s == null || s === '' ? null : Number(s));
const blank = (v: number | null | undefined) => (v == null ? '' : String(v));

export function encodeIndexGame(t: BbIndexGameTuple): BbIndexGame {
  return [t.id, t.ts, t.away, t.home, t.st, blank(t.as), blank(t.hs), t.kind, t.series, t.ai, t.hi,
    blank(t.ax), blank(t.hx), blank(t.aH), blank(t.aE), blank(t.hH), blank(t.hE)].join(',');
}

export function parseIndexGame(raw: BbIndexGame): BbIndexGameTuple {
  const p = raw.split(',');
  return {
    id: p[0], ts: Number(p[1]), away: p[2], home: p[3], st: p[4], as: nOrNull(p[5]), hs: nOrNull(p[6]),
    kind: (p[7] || 'r') as BbKind, series: Number(p[8] ?? -1), ai: p[9] ?? '', hi: p[10] ?? '',
    ax: nOrNull(p[11]), hx: nOrNull(p[12]), aH: nOrNull(p[13]), aE: nOrNull(p[14]), hH: nOrNull(p[15]), hE: nOrNull(p[16]),
  };
}

/** bb_season_index/{leagueId}_{season} */
export interface BbSeasonIndexDoc {
  leagueId: string;
  season: string;
  seasonLabel: string;
  games: BbIndexGame[];
  /** Series: "kind:best:gameId gameId …" (best 0 in the regular season). Index = BbIndexGameTuple.series. */
  series: string[];
  /** Teams of the season with our own names (search, team profile, table): "id,code,shortName,name,group,club"
   *  (club empty unless the profile is a club's second league: "100303,…,303"). */
  teams: string[];
}

/** bb_odds/{gameId} — one market reading per call on game day, until the first pitch (no bookmaker names). */
export interface BbOddsReading {
  at: number;
  /** Home win %, without the margin. */
  ph: number;
  /** Total runs line and its split by favourite. */
  tot?: number;
  th?: number;
  ta?: number;
  /** Run line ±1.5: favourite side and % that it covers. */
  rl?: ['h' | 'a', number];
  /** Home leads after 5 innings %, at least one run in the 1st inning %, extra innings %. */
  f5?: number;
  r1?: number;
  xi?: number;
  books: number;
}

export interface BbOddsDoc {
  gameId: string;
  first: BbOddsReading;
  latest: BbOddsReading;
  /** Up to 24 readings, oldest first. */
  history: BbOddsReading[];
}

/** bb_h2h/{lowId}_{highId} */
export interface BbH2HDoc {
  teams: [string, string];
  /** Wins of teams[0], teams[1] in the regular season + postseason of the provider's history. */
  wins: [number, number];
  since: number | null;
  /** Last meetings, newest first: "ts,awayId,homeId,awayScore,homeScore,leagueId". */
  last: string[];
  fetchedAt: number;
}

/** bb_winprob/{lg} — home win probability by inning, half and lead (−8…+8), from the provider's history. */
export interface BbWinProbDoc {
  lg: 'mlb' | 'lmb' | 'lmp';
  /** Games used and first season. */
  n: number;
  y0: number;
  /** "{inning}{half}" → 17 probabilities for leads −8…+8 (home's view). */
  t: Record<string, number[]>;
}

/**
 * FCM topics of the baseball notifications (docs/NOTIFICACIONES_REGLAS.md, E1–E8). The app's preference keys of
 * the prototype map one to one: rem → reminder, start, runs, flip, close, extra, end → final, rival.
 */
export const BbTopics = {
  /** E1 reminder. */
  teamReminder: (teamId: string) => `bb_team_${teamId}_reminder`,
  /** E2 «¡Play ball!». */
  teamStart: (teamId: string) => `bb_team_${teamId}_start`,
  /** E3 every run (off by default in the app). */
  teamRuns: (teamId: string) => `bb_team_${teamId}_runs`,
  /** E4 lead change. */
  teamFlip: (teamId: string) => `bb_team_${teamId}_flip`,
  /** E5 tight finish (8th inning on, tied or one run). */
  teamClose: (teamId: string) => `bb_team_${teamId}_close`,
  /** E6 extra innings. */
  teamExtra: (teamId: string) => `bb_team_${teamId}_extra`,
  /** E7 final. */
  teamFinal: (teamId: string) => `bb_team_${teamId}_final`,
  /** E8 rival (Modo Rival). */
  rival: (teamId: string) => `bb_rival_${teamId}`,
  /** «Silenciar este juego». */
  mute: (gameId: string) => `bb_mute_${gameId}`,
  /** Bell on a single game: start, flip, close, extra, final (not every run). */
  game: (gameId: string) => `bb_game_${gameId}`,
  /** «¿Cuánto antes?» of E1. */
  lead: (min: 5 | 15 | 30) => `bb_lead_${min}`,
} as const;

/** «7.ª» */
export const bbOrd = (i: number) => `${i}.ª`;

/** «Alta de la 7.ª», «Baja de la 7.ª», «Entradas extra». */
export function bbHalfText(inning: number | null, half: 0 | 1 | 2 | null): string {
  if (inning == null || half == null) return '';
  if (half === 2 || inning > 9) return 'Entradas extra';
  return `${half ? 'Baja' : 'Alta'} de la ${bbOrd(inning)}`;
}
