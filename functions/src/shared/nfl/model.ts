/**
 * shared/nfl/model.ts
 *
 * Firestore document shapes written by the NFL backend (functions/src/nfl) and
 * read by the app. Same contract as football and basketball: the server
 * normalizes API-Sports american-football into these shapes; the app never
 * sees provider payloads nor calls the provider.
 *
 * Collections (all public-read, server-write). See docs/NFL_SERVIDOR.md.
 *
 *   nfl_games/{gameId}                      NflGameDoc          list rows + live score
 *   nfl_game_details/{gameId}               NflGameDetailDoc    scoring plays, team + player stats, live readings
 *   nfl_season_index/{season}               NflSeasonIndexDoc   weeks + every game of the season, compact
 *   nfl_standings/{season}                  NflStandingsDoc     32 rows + conference seeds
 *   nfl_team_seasons/{teamId}_{season}      NflTeamSeasonDoc    team line of every game
 *   nfl_team_stats/{season}                 NflTeamStatsDoc     per-team season totals + rank among the 32
 *   nfl_player_seasons/{playerId}_{season}  NflPlayerSeasonDoc  game log, totals, ranks, provider season totals
 *   nfl_players/{playerId}                  NflPlayerDoc        bio (from the rosters)
 *   nfl_leaders/{season}                    NflLeadersDoc       eight categories, top 25
 *   nfl_teams/{teamId}                      NflTeamDoc          roster + depth chart (computed)
 *   nfl_injuries/{teamId}                   NflInjuriesDoc      latest injury report + one snapshot per week
 *   nfl_odds/{gameId}                       NflOddsDoc          market reading of an upcoming game
 *   nfl_h2h/{teamLo}_{teamHi}               NflH2HDoc           (on demand) previous meetings since 2010
 *   nfl_meta/*                              server-only bookkeeping (not read by the app)
 *
 * Conventions shared with football and basketball:
 *   - ids are strings; timestamps are unix seconds; `updatedAt` is a Firestore Timestamp.
 *   - In the NFL the AWAY team goes first in the UI (owner decision). The
 *     documents keep `home`/`away` explicit and never pre-order them.
 *   - The provider's name is never shown, and no bookmaker is ever named.
 *   - Firestore forbids arrays inside arrays: tuples are stored as text and read
 *     with the parse helpers at the end of this file.
 *
 * Dependency-free (shared with the app).
 */

export type NflSport = 'nfl';

export const NFL_LEAGUE = { id: '1', name: 'NFL', country: 'USA' } as const;

export const NFL_COL = {
  games: 'nfl_games',
  details: 'nfl_game_details',
  seasonIndex: 'nfl_season_index',
  standings: 'nfl_standings',
  teamSeasons: 'nfl_team_seasons',
  teamStats: 'nfl_team_stats',
  playerSeasons: 'nfl_player_seasons',
  players: 'nfl_players',
  leaders: 'nfl_leaders',
  teams: 'nfl_teams',
  injuries: 'nfl_injuries',
  odds: 'nfl_odds',
  h2h: 'nfl_h2h',
  meta: 'nfl_meta',
} as const;

export type NflConference = 'AFC' | 'NFC';
/** Division inside the conference, in Spanish as the prototype shows it. */
export type NflDivision = 'Este' | 'Norte' | 'Sur' | 'Oeste';

export interface NflTeamRef {
  id: string;
  /** "Kansas City Chiefs". */
  name: string;
  /** Nickname for rows and pushes: "Chiefs". */
  shortName: string;
  /** "KC". */
  code: string;
  conference: NflConference | null;
  division: NflDivision | null;
  logo: string;
}

/** Season stage (the prototype's `st`). Hall of Fame game is a pre-season week. */
export type NflStage = 'pre' | 'reg' | 'post';

/** App-level status. `statusShort` keeps the provider code. */
export type NflGameStatus = 'scheduled' | 'live' | 'finished' | 'interrupted';

/**
 * Provider status codes: NS not started · Q1..Q4 quarters · OT over time ·
 * HT half time · FT finished · AOT finished after over time · PST postponed ·
 * CANC cancelled · SUSP suspended. (Only NS / FT / AOT seen so far; the live
 * ones are confirmed with the first live measurement.)
 */
export type NflStatusShort = 'NS' | 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'OT' | 'HT' | 'FT' | 'AOT' | 'PST' | 'CANC' | 'SUSP';

export interface NflGameDoc {
  id: string;
  sport: NflSport;
  leagueId: string;
  /** "2026". */
  season: string;
  stage: NflStage;
  /** Week key, stable: "pre_hof", "pre_1".."pre_3", "reg_1".."reg_18", "post_wc", "post_div", "post_conf", "post_pb", "post_sb". */
  round: string;
  /** Spanish label of the week: "Semana 13", "Pretemporada 2", "Salón de la Fama", "Comodines". */
  roundLabel: string;

  homeTeam: NflTeamRef;
  awayTeam: NflTeamRef;
  /** null until kick-off. */
  homeScore: number | null;
  awayScore: number | null;
  /** Points per quarter, then over time when played ([] before kick-off). */
  homeQuarters: number[];
  awayQuarters: number[];

  status: NflGameStatus;
  statusShort: NflStatusShort | string;
  /** 1-4 quarter, 5 over time; null when not in play. */
  quarter: number | null;
  /** Time LEFT in the quarter as the provider gives it ("11:04"); null on breaks / not live. */
  clock: string | null;

  /** Kick-off, unix seconds. The app groups by local day with this. */
  timestamp: number;
  /** Kick-off date in UTC, 'YYYY-MM-DD'. */
  date: string;
  venue: string | null;
  city: string | null;
  /** The venue is not the home team's usual one (London, Rio, Melbourne…): the app shows it. */
  neutralVenue: boolean;

  /** 'tie' exists in the regular season. */
  winner: 'home' | 'away' | 'tie' | null;
  /** Set once the final detail (plays + team + player stats) was stored. */
  hasDetail?: boolean;
  updatedAt?: unknown;
}

// ── Game detail ──────────────────────────────────────────────────────────────

export interface NflScoringPlay {
  /** 1-4, 5 = over time. */
  quarter: number;
  /** Time LEFT in the quarter, "9:55". */
  clock: string;
  teamId: string;
  /** null for "Team Safety" and the like. */
  playerId: string | null;
  playerName: string | null;
  /** 'TD' | 'FG' | 'Safety' (as given). */
  type: string;
  /** Provider description in English ("Kyren Williams 7 Yd Rush (Brandon McManus Kick)"); the app translates it. */
  text: string;
  /** Score after the play. */
  home: number;
  away: number;
}

/** Team statistics of one game, numbers only ("8-15" style values are split). */
export interface NflTeamGameStats {
  firstDowns: number;
  firstDownsPassing: number;
  firstDownsRushing: number;
  firstDownsPenalty: number;
  thirdDownMade: number;
  thirdDownAtt: number;
  fourthDownMade: number;
  fourthDownAtt: number;
  plays: number;
  yards: number;
  yardsPerPlay: number;
  drives: number;
  passYards: number;
  passCmp: number;
  passAtt: number;
  yardsPerPass: number;
  interceptionsThrown: number;
  /** Times sacked and the yards lost. */
  sacked: number;
  sackedYards: number;
  rushYards: number;
  rushAtt: number;
  yardsPerRush: number;
  redZoneMade: number;
  redZoneAtt: number;
  penalties: number;
  penaltyYards: number;
  /** Turnovers LOST (fumbles lost + interceptions thrown). */
  turnovers: number;
  fumblesLost: number;
  possessionSec: number;
  /** Made by this defense. */
  interceptions: number;
  fumblesRecovered: number;
  sacks: number;
  safeties: number;
  defensiveTouchdowns: number;
  pointsAgainst: number;
}

export type NflStatGroup =
  | 'passing' | 'rushing' | 'receiving' | 'interceptions' | 'defensive'
  | 'kickReturns' | 'puntReturns' | 'kicking' | 'punting' | 'fumbles';

/**
 * One player in one statistics group of a game. Keys of `s` per group
 * (fractions like "16/23" are split):
 *   passing       cmp att yds avg td int sk skYds rating(provider index) prt(passer rating, public formula) twoPt
 *   rushing       att yds avg td lng twoPt
 *   receiving     tgt rec yds avg td lng twoPt
 *   interceptions int yds td
 *   defensive     tk solo sk tfl pd qbh td blk ff
 *   kickReturns   ret yds avg lng td        puntReturns  ret yds avg lng td
 *   kicking       fgm fga pct lng xpm xpa pts fg1m fg1a fg20m fg20a fg30m fg30a fg40m fg40a fg50m fg50a
 *   punting       punts yds avg tb in20 lng
 *   fumbles       fum lost rec recTd
 */
export interface NflPlayerLine {
  id: string;
  name: string;
  teamId: string;
  group: NflStatGroup;
  s: Record<string, number>;
}

/**
 * Score reading kept by the live poller (base of the minute-by-minute chart):
 * "unixSec,quarter,clockLeftSec,home,away" (clockLeftSec -1 on breaks).
 */
export type NflScoreSample = string;
export type NflScoreSampleTuple = [number, number, number, number, number];

/**
 * Team-statistics reading while live (base of the «índice de presión por
 * tramo», pending the live measurement):
 * "unixSec,quarter,clockLeftSec,hYds,aYds,hFirst,aFirst,hPlays,aPlays,hRzAtt,aRzAtt,hSacks,aSacks,hTurnovers,aTurnovers"
 * (sacks made by that defense; turnovers lost by that team).
 */
export type NflStatsSample = string;

export interface NflGameDetailDoc {
  gameId: string;
  season: string;
  /** Scoring plays, in order. */
  plays: NflScoringPlay[];
  homeStats: NflTeamGameStats | null;
  awayStats: NflTeamGameStats | null;
  /** Players of both teams, one entry per player and group. */
  players: NflPlayerLine[];
  timeline: NflScoreSample[];
  statsTimeline: NflStatsSample[];
  /** Unix ms of the last fetch of each part. */
  playsFetchedAt: number | null;
  statsFetchedAt: number | null;
  playersFetchedAt: number | null;
  updatedAt?: unknown;
}

// ── Season index (calendar of the whole season in one read) ─────────────────

/** "key|stage|label", in calendar order: "reg_13|reg|Semana 13". Parse with parseRound(). */
export type NflRound = string;

/**
 * One compact game, as text:
 * "id,timestamp,roundIdx,homeId,awayId,homeScore|-1,awayScore|-1,statusShort,neutral 1|0,homeQuarters,awayQuarters"
 * where quarters are dash-joined ("0-17-3-10", over time as a 5th value; "" before kick-off).
 * roundIdx points into `rounds`. Parse with parseIndexGame().
 */
export type NflIndexGame = string;
export type NflIndexGameTuple = [string, number, number, string, string, number, number, string, number, number[], number[]];

export interface NflIndexTeam extends NflTeamRef {
  /** Usual home stadium (most used in the regular season) and its city. */
  venue: string | null;
  city: string | null;
}

export interface NflSeasonIndexDoc {
  leagueId: string;
  season: string;
  rounds: NflRound[];
  games: NflIndexGame[];
  teams: Record<string, NflIndexTeam>;
  /** UTC dates with games ('YYYY-MM-DD'); local days come from the timestamps. */
  days: string[];
  /** Average total points of the finished regular-season games (the prototype's AVG). */
  avgPoints: number;
  /** Post-season games the provider lists without teams yet (they are not in `games`). */
  pendingPostseason: number;
  updatedAt?: unknown;
}

// ── Standings ────────────────────────────────────────────────────────────────

export interface NflStandingRow {
  teamId: string;
  team: NflTeamRef;
  conference: NflConference;
  division: NflDivision;
  /** Place inside the division (provider). */
  divisionRank: number;
  won: number;
  lost: number;
  ties: number;
  /** (won + ties/2) / played. */
  pct: number;
  pointsFor: number;
  pointsAgainst: number;
  /** "5-1" (ties as a third number when any). */
  home: string;
  road: string;
  conferenceRecord: string;
  divisionRecord: string;
  /** "G7" / "P2" / "E1" (ganados / perdidos / empates seguidos); null before the first game. */
  streak: string | null;
  /** 1-4 division winners, 5-7 wild cards, 8-16 out, as if the season ended today. */
  seed: number;
}

export interface NflStandingsDoc {
  leagueId: string;
  season: string;
  rows: NflStandingRow[];
  /** Team ids of each conference in seed order (1st = seed 1). */
  seeds: Record<NflConference, string[]>;
  updatedAt?: unknown;
}

// ── Season aggregates ───────────────────────────────────────────────────────

/**
 * One game of a team, as text:
 * "timestamp,oppId,isHome 1|0,stage,pf,pa,yds,ydsA,pas,pasA,rus,rusA,to,tk,sk,skA,m3,a3,mr,ar"
 * (to = turnovers lost, tk = takeaways, sk = sacks made, skA = sacks allowed,
 *  m3/a3 = third downs made/attempted, mr/ar = red zone made/attempted).
 */
export type NflTeamGame = string;

export interface NflTeamSeasonDoc {
  teamId: string;
  season: string;
  /** gameId → NflTeamGame. */
  games: Record<string, NflTeamGame>;
  updatedAt?: unknown;
}

/** Regular-season totals of a team (keys as the prototype's TS) and its place among the 32. */
export interface NflTeamSeasonTotals {
  gp: number;
  pf: number; pa: number;
  yds: number; ydsA: number;
  pas: number; pasA: number;
  rus: number; rusA: number;
  to: number; tk: number;
  sk: number; skA: number;
  m3: number; a3: number;
  mr: number; ar: number;
  /** 1 = best. pf/yds/pas/rus per game high is best; pa/ydsA/pasA/rusA low is best; tom = tk − to; p3 / rz = rates. */
  rk: Record<'pf' | 'pa' | 'yds' | 'ydsA' | 'pas' | 'pasA' | 'rus' | 'rusA' | 'tom' | 'sk' | 'skA' | 'p3' | 'rz', number>;
}

export interface NflTeamStatsDoc {
  season: string;
  teams: Record<string, NflTeamSeasonTotals>;
  updatedAt?: unknown;
}

/** Fields of a player's game line, in order (after the gameId key). */
export const NFL_PLAYER_GAME_FIELDS = [
  'ts', 'teamId', 'oppId', 'isHome', 'stage',
  'pc', 'pa', 'py', 'ptd', 'pin',
  'rn', 'ry', 'rtd',
  'ct', 'cr', 'cy', 'ctd',
  'tk', 'sk', 'tfl', 'pd', 'qh', 'ff', 'it',
  'fgm', 'fga', 'xpm', 'xpa',
  'pn', 'pyd',
  'u',
] as const;

/**
 * One game of a player, as text in NFL_PLAYER_GAME_FIELDS order (stage as
 * 'pre' / 'reg' / 'post'). `u` marks the groups the player had a line in:
 * 1 passing, 2 rushing, 4 receiving, 8 defensive, 16 kicking, 32 punting
 * (the depth chart counts the games with any of them).
 */
export type NflPlayerGame = string;

/**
 * Season totals of a player (regular season only, keys as the prototype's `ss`):
 * gp, pc pa py ptd pin (passing), rn ry rtd (rushing), ct cr cy ctd (receiving),
 * tk sk tfl pd qh ff it (defense), fgm fga xpm xpa (kicking), pn pyd (punting).
 */
export type NflPlayerTotals = Record<string, number>;

export interface NflPlayerSeasonDoc {
  playerId: string;
  season: string;
  name: string;
  /** Team of the last game (or of the roster). */
  teamId: string;
  position: string | null;
  /** gameId → NflPlayerGame. */
  games: Record<string, NflPlayerGame>;
  totals: NflPlayerTotals;
  /** Place in the NFL for each total (1 = most; only players with a value). */
  ranks: Record<string, number>;
  /**
   * Season totals as the provider gives them, per team (a traded player has one
   * entry per team). Keys as the prototype's `sx` plus the trajectory ones:
   * lp skd rt lr r1 r20 fl lc yac c1 c20 lk net in20 lpu ff fr pts, and
   * pc pa py ptd pin rn ry rtd ct cr cy ctd fgm fga xpm xpa pn pavg tk sk it pd.
   * Past seasons (trajectory) carry only this map. Read weekly (current season)
   * and once for the three previous seasons.
   */
  providerByTeam?: Record<string, Record<string, number>>;
  /** Field goals by distance per team: "m-a;m-a;m-a;m-a;m-a" for 1-19, 20-29, 30-39, 40-49, 50+. Parse with parseFgd(). */
  fgdByTeam?: Record<string, string>;
  updatedAt?: unknown;
}

export interface NflPlayerDoc {
  id: string;
  name: string;
  position: string | null;
  /** "Offense" | "Defense" | "Special Teams" | "Injured Reserve Or O" | "Practice Squad" … as given. */
  group: string | null;
  number: number | null;
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  college: string | null;
  experience: number | null;
  teamId: string | null;
  /** Provider photo URL; about half are the same «no image» picture (pending detection: initials). */
  photo: string | null;
  updatedAt?: unknown;
}

export interface NflLeadersDoc {
  season: string;
  /** Category → top 25 "playerId,teamId,value". Categories: py ptd ry cy td tk sk it. */
  categories: Record<string, string[]>;
  updatedAt?: unknown;
}

/** Depth-chart groups of the prototype. */
export type NflDepthGroup = 'QB' | 'RB' | 'WR' | 'TE' | 'DL' | 'LB' | 'CB' | 'S' | 'K' | 'P';

export interface NflRosterPlayer {
  id: string;
  name: string;
  position: string | null;
  group: string | null;
  number: number | null;
  age: number | null;
  experience: number | null;
  photo: string | null;
}

export interface NflTeamDoc {
  team: NflIndexTeam;
  season: string;
  roster: NflRosterPlayer[];
  /**
   * Computed depth chart (the provider has none): each group ordered by real use
   * in the team's last five regular-season games (passes thrown; carries and
   * targets; targets; tackles + 2×sacks + passes defended; kicks; punts), current
   * roster only. Player ids, starter first.
   */
  depth: Partial<Record<NflDepthGroup, string[]>>;
  rosterFetchedAt: number | null;
  updatedAt?: unknown;
}

export interface NflInjury {
  playerId: string;
  name: string;
  /** 'YYYY-MM-DD'. */
  date: string;
  /** League designation as given: "Questionable", "Out", "Doubtful", "I.L.", "PUP", "NFI", "Suspended", "Inactive"… */
  status: string;
  /** English, as given ("Ankle - Questionable for Week 13 vs. Philadelphia"). */
  description: string;
}

export interface NflInjuriesDoc {
  teamId: string;
  /** Latest report. */
  report: NflInjury[];
  /**
   * The provider keeps only the latest report: the last report seen during each
   * week is kept here (round key → report), so the inactives of a played game
   * survive the next week's report.
   */
  byRound: Record<string, NflInjury[]>;
  fetchedAt: number;
  updatedAt?: unknown;
}

// ── Market reading (never names a bookmaker) ────────────────────────────────

export interface NflOddsDoc {
  gameId: string;
  /** Home win probability, % (vig removed). */
  ph: number | null;
  /** Home handicap at the balanced line: +2.5 = the visitor is favoured by 2.5. */
  spread: number | null;
  /** Total points at the balanced line. */
  total: number | null;
  /** Quarterback passing yards at the balanced line: "Patrick Mahomes|236.5". */
  qb: string[];
  /** Top three anytime touchdown scorers of each side: "Blake Corum|48" (probability %). */
  tdHome: string[];
  tdAway: string[];
  /** Earlier readings "unixSec,ph,spread,total" (the market's movement), oldest first, last 20. */
  history: string[];
  fetchedAt: number;
  updatedAt?: unknown;
}

export interface NflH2HDoc {
  teams: [string, string];
  /**
   * Previous meetings since 2010 without pre-season, oldest first:
   * "YYYY-MM-DD,awayId,homeId,awayScore,homeScore".
   */
  games: string[];
  fetchedAt: number;
  updatedAt?: unknown;
}

// ── Push topics (separate namespace from fb_* and bk_*) ─────────────────────

/** FCM topics the 2.0 app subscribes to for the NFL (rules N1–N9, docs/NOTIFICACIONES_REGLAS.md). */
export const NflTopics = {
  /** N1 reminder. */
  teamReminder: (teamId: string) => `nfl_team_${teamId}_reminder`,
  /** N2 inactives confirmed. */
  teamInactives: (teamId: string) => `nfl_team_${teamId}_inactives`,
  /** N3 kick-off. */
  teamStart: (teamId: string) => `nfl_team_${teamId}_start`,
  /** N4 scoring plays. */
  teamScoring: (teamId: string) => `nfl_team_${teamId}_scoring`,
  /** N5 close finish. */
  teamClose: (teamId: string) => `nfl_team_${teamId}_close`,
  /** N6 final. */
  teamFinal: (teamId: string) => `nfl_team_${teamId}_final`,
  /** N7 followed player scores / N8 big game. */
  player: (playerId: string) => `nfl_player_${playerId}`,
  /** N9 rival loses / blowout / eliminated (Modo Rival). */
  rival: (teamId: string) => `nfl_rival_${teamId}`,
  /** "Silenciar este partido". */
  mute: (gameId: string) => `nfl_mute_${gameId}`,
  /** Followed single game (bell): reminder, kick-off, scoring plays, close finish, final. */
  game: (gameId: string) => `nfl_game_${gameId}`,
  /** «¿Cuánto antes?» of the reminder (N1): the device holds the one it chose, only while reminders are on. */
  lead: (min: 5 | 15 | 30) => `nfl_lead_${min}`,
} as const;

// ── Parse / encode helpers ──────────────────────────────────────────────────

export function parseScoreSample(s: NflScoreSample): NflScoreSampleTuple {
  const p = s.split(',').map(Number);
  return [p[0], p[1], p[2], p[3], p[4]];
}

export function encodeScoreSample(t: NflScoreSampleTuple): NflScoreSample {
  return t.join(',');
}

export function parseStatsSample(s: NflStatsSample): number[] {
  return s.split(',').map(Number);
}

export function parseRound(s: NflRound): { key: string; stage: NflStage; label: string } {
  const [key, stage, label] = s.split('|');
  return { key, stage: stage as NflStage, label };
}

export function encodeRound(r: { key: string; stage: NflStage; label: string }): NflRound {
  return `${r.key}|${r.stage}|${r.label}`;
}

const dashNums = (s: string | undefined): number[] => (s ? s.split('-').map(Number) : []);

export function parseIndexGame(s: NflIndexGame): NflIndexGameTuple {
  const p = s.split(',');
  return [p[0], Number(p[1]), Number(p[2]), p[3], p[4], Number(p[5]), Number(p[6]), p[7], Number(p[8]), dashNums(p[9]), dashNums(p[10])];
}

export function encodeIndexGame(t: NflIndexGameTuple): NflIndexGame {
  return [...t.slice(0, 9), t[9].join('-'), t[10].join('-')].join(',');
}

/** Player game line → map of NFL_PLAYER_GAME_FIELDS (teamId / oppId / stage stay strings). */
export function parsePlayerGame(s: NflPlayerGame): Record<string, number | string> {
  const p = s.split(',');
  const out: Record<string, number | string> = {};
  NFL_PLAYER_GAME_FIELDS.forEach((k, i) => {
    out[k] = k === 'teamId' || k === 'oppId' || k === 'stage' ? (p[i] ?? '') : Number(p[i] ?? 0);
  });
  return out;
}

export function encodePlayerGame(v: Record<string, number | string>): NflPlayerGame {
  return NFL_PLAYER_GAME_FIELDS.map(k => {
    const x = v[k] ?? 0;
    return typeof x === 'number' ? String(Math.round(x * 10) / 10) : x;
  }).join(',');
}

export const NFL_TEAM_GAME_FIELDS = [
  'ts', 'oppId', 'isHome', 'stage', 'pf', 'pa', 'yds', 'ydsA', 'pas', 'pasA', 'rus', 'rusA',
  'to', 'tk', 'sk', 'skA', 'm3', 'a3', 'mr', 'ar',
] as const;

export function parseTeamGame(s: NflTeamGame): Record<string, number | string> {
  const p = s.split(',');
  const out: Record<string, number | string> = {};
  NFL_TEAM_GAME_FIELDS.forEach((k, i) => {
    out[k] = k === 'oppId' || k === 'stage' ? (p[i] ?? '') : Number(p[i] ?? 0);
  });
  return out;
}

export function encodeTeamGame(v: Record<string, number | string>): NflTeamGame {
  return NFL_TEAM_GAME_FIELDS.map(k => String(v[k] ?? 0)).join(',');
}

/** "m-a;m-a;…" of nfl_player_seasons.fgdByTeam → [[made, att], …] for 1-19, 20-29, 30-39, 40-49, 50+. */
export function parseFgd(s: string): Array<[number, number]> {
  return s.split(';').map(x => {
    const [m, a] = x.split('-').map(Number);
    return [m || 0, a || 0] as [number, number];
  });
}

/** "playerId,teamId,value" of nfl_leaders. */
export function parseLeader(s: string): { playerId: string; teamId: string; value: number } {
  const [playerId, teamId, value] = s.split(',');
  return { playerId, teamId, value: Number(value) };
}

/** "Patrick Mahomes|236.5" of nfl_odds (qb, tdHome, tdAway). */
export function parseNamedValue(s: string): { name: string; value: number } {
  const i = s.lastIndexOf('|');
  return { name: s.slice(0, i), value: Number(s.slice(i + 1)) };
}

/** "YYYY-MM-DD,awayId,homeId,awayScore,homeScore" of nfl_h2h. */
export function parseH2HGame(s: string): { date: string; awayId: string; homeId: string; awayScore: number; homeScore: number } {
  const [date, awayId, homeId, a, h] = s.split(',');
  return { date, awayId, homeId, awayScore: Number(a), homeScore: Number(h) };
}

/** Passer rating, public NFL formula (the provider's `rating` is another index). */
export function passerRating(cmp: number, att: number, yds: number, td: number, int: number): number | null {
  if (!att) return null;
  const cl = (v: number) => Math.max(0, Math.min(2.375, v));
  const a = cl((cmp / att - 0.3) * 5);
  const b = cl((yds / att - 3) * 0.25);
  const c = cl((td / att) * 20);
  const d = cl(2.375 - (int / att) * 25);
  return Math.round(((a + b + c + d) / 6) * 1000) / 10;
}

/** Seconds left in the quarter from "11:04"; null when unknown. */
export function clockSeconds(clock: string | null | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(clock ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
