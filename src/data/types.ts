// ── Core Types ────────────────────────────────────────────────────────────────
// The app's own domain types. Provider data (API-Sports, via the Firestore
// `fb_*` collections) is mapped to these in src/services/football/mappers.ts —
// components never see provider payloads.

export interface Team {
  id: string;
  name: string;
  shortName: string;
  logo: string; // emoji or image URL
}

export type MatchStatus = 'live' | 'finished' | 'scheduled' | 'interrupted';

export interface Match {
  id: string;
  homeTeam: Team;
  awayTeam: Team;
  homeScore: number;
  awayScore: number;
  status: MatchStatus;
  time: string;           // display time: "20:00", "45'", "FT"
  minute?: number;        // live minute
  league: string;         // display name
  leagueLogo?: string;    // URL from SM image_path, or undefined if not available
  leagueId: string;
  date: string;           // ISO "YYYY-MM-DD"
  isFavorite?: boolean;
  startingAtUtc?: string; // kickoff as "YYYY-MM-DD HH:MM:SS" in UTC — used for countdown
  /** Kickoff, unix seconds. */
  timestamp?: number;
  /** Season key (league id × 10000 + season year, see fbSeasonKey) — standings, bracket, calendar. */
  seasonId?: number;
  /** Season year as the provider labels it (2026 = 2026 or 2026/27). */
  season?: number;
  /** Provider status code: NS, 1H, HT, 2H, ET, BT, P, FT, AET, PEN, PST, CANC, ABD, SUSP, INT… */
  statusShort?: string;
  /** Round as the provider labels it: "Regular Season - 17", "Quarter-finals", "Group A - 2". */
  roundLabel?: string;
  leagueCountry?: string;
  /** League popularity 0-100 (server-side default ordering). */
  popularity?: number;
  homeScoreHT?: number;   // half-time score (home)
  awayScoreHT?: number;   // half-time score (away)
  /** Penalty shootout final score. Set ONLY when the fixture ended in a
   *  shootout (state_id 8 / FT_PEN). Drives the "(4-2 pen)" suffix on
   *  match cards and the bracket, plus the "Argentina ganó en penales"
   *  caption on the match detail hero. Absent on every other fixture
   *  (including normal FT, AET-only, scheduled, etc.). */
  homePenScore?: number;
  awayPenScore?: number;
  /** Solo en la vuelta de una eliminatoria a dos partidos: los goles de la ida de este local y este
   *  visitante. El global es esto más el marcador. Lo escribe el servidor (football/first-leg.ts). */
  firstLeg?: { home: number; away: number };
  /** Última jugada clave en una línea ("⚽ 36' Berterame (Monterrey)") — la escribe el servidor. */
  lastEvent?: string;
  /** Jugadas clave de cada lado en una línea ("⚽ H. Martín 52', 78'") — las escribe el servidor. */
  homeEvents?: string;
  awayEvents?: string;
  homeYellowCards?: number;
  awayYellowCards?: number;
  /** [posesión local %, tiros a puerta local, visitante, córners local, visitante] — solo ligas principales. */
  liveStats?: number[];
  homeRedCards?: number;  // number of players sent off (red/second-yellow)
  awayRedCards?: number;
  stateLabel?: string;    // "1T" | "HT" | "2T" | "ET" | "ETB" | "PEN" | "SUSP" | "INT" — live state. "R90": fin de los 90' de una eliminatoria empatada, el «Final» en espera
  /** Dead-state code read by utils/deadState.ts: 10 postponed · 12 cancelled ·
   *  15 abandoned · 16 delayed. Undefined for matches that were (or will be) played. */
  stateId?: number;
  /** Server anchor for client-side live-clock extrapolation (only while ticking).
   *  Lets the UI advance the minute/seconds smoothly between 10-s poll updates
   *  instead of showing a frozen "41'" until the next server tick. */
  liveClock?: {
    /** Unix seconds at which the current period started ticking on the server. */
    periodStartedAt: number;
    /** Minute offset at period start (0 for 1H, 45 for 2H, 90 for ET1, etc.). */
    periodMinuteOffset: number;
  };
  /** Stadium info — used for the venue label on match cards.
   *  For World Cup 2026 fixtures, the FIFA-clean override is applied at render
   *  time (see config/worldCupVenues.ts). */
  venueId?: number;
  venueName?: string;
  venueCity?: string;
  /** Stage info (cup phase: Group A, Round of 32, Quarter-finals, etc.).
   *  Critical for bracket rendering — without it the bracket builder can't
   *  distinguish group-stage matches from knockout matches. Populated by
   *  the Firestore mapper when the match doc has stage data. */
  stageId?: number | null;
  roundId?: number | null;
  groupId?: number | null;
  /** Raw SM stage / round / group objects, preserved verbatim for the bracket
   *  builder. May be undefined for matches written before the stage/round
   *  enrichment was added to syncFixtures (older docs upgrade on next sync). */
  stage?: unknown | null;
  round?: unknown | null;
  group?: unknown | null;
  /** FIFA tournament match number from SM `details`, e.g. "Match 73". */
  details?: string | null;
  homePlaceholder?: boolean;
  awayPlaceholder?: boolean;
}

export interface LeagueStanding {
  position: number;
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  /** Table index for competitions with several tables (groups, conferences).
   *  Null for simple single-table leagues. Used for dividers in UI. */
  groupId?: number | null;
  /** Display name of that table ("Grupo A", "Conferencia Este"). */
  groupName?: string;
  /** A qué clasifica ese lugar, tal como lo da la competencia ("Promotion - Champions League",
   *  "Relegation"…). De ahí sale el color de zona de la tabla (v2). */
  description?: string | null;
}

/** One group within a cup group stage (e.g. "Grupo A" in Copa Libertadores) */
export interface CupGroup {
  id: number;
  /** Display name — from SportMonks or auto-generated ("Grupo A", "Grupo B"…) */
  name: string;
  standings: LeagueStanding[];
}

/** Result of getCupGroupStandings() */
export interface CupGroupsResult {
  /** True when the season has a group-stage phase with ≥1 group */
  hasGroups: boolean;
  groups: CupGroup[];
}

export interface League {
  id: string;
  name: string;
  country: string;
  logo: string; // emoji or image URL
}

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  content?: string;   // full article body (paragraphs separated by \n\n)
  image: string;
  source: string;
  time: string;
  category: string;
  sections?: Array<'para-ti' | 'siguiendo' | 'ultimas'>;
  timeAgo?: number; // minutes ago
  /** Publicación, ISO en UTC (`date_gmt` de WordPress + «Z»). Noticias v2: «hace 2 h» y la firma. */
  date?: string;
  /** Dirección de la nota en el sitio (compartir y «Ver en somosanalistas.com»). */
  link?: string;
  /** Etiquetas de WordPress. */
  tags?: string[];
  /** Primer párrafo en negritas de la nota: la entradilla (va como resumen y sale del cuerpo). */
  lead?: string;
  /** El cuerpo en bloques (párrafo, subtítulo, cita, imagen, video) para la nota v2. */
  blocks?: NewsBlock[];
}

/** Un bloque del cuerpo de una nota (Noticias v2). */
export type NewsBlock =
  | { k: 'p' | 'h' | 'q'; text: string }
  | { k: 'img'; src: string; caption?: string; ratio?: number; /** A dónde lleva al tocarla (un banner dentro de la nota). */ link?: string }
  | { k: 'vid'; host: string; url?: string };

// ── Player & Team Detail ──────────────────────────────────────────────────────

export interface PlayerDetail {
  id: string;
  name: string;
  shortName: string;
  nationality: string;
  nationalityFlag: string;
  position: string;
  positionShort: string;
  age: number;
  height: string;
  weight: string;
  foot: string;
  teamId: string;
  teamName: string;
  teamLogo: string;
  leagueName: string;
  number: number;
  emoji: string;
  stats: {
    appearances: number;
    goals: number;
    assists: number;
    minutesPlayed: number;
    yellowCards: number;
    redCards: number;
    rating: number;
  };
  seasonStats: {
    season: string;
    team: string;
    appearances: number;
    goals: number;
    assists: number;
  }[];
}

export interface TeamDetailData {
  id: string;
  name: string;
  shortName: string;
  logo: string;
  founded: number;
  country: string;
  countryFlag: string;
  stadium: string;
  stadiumCapacity: number;
  leagueId: string;
  leagueName: string;
  coach: string;
  standing?: LeagueStanding;
  recentMatches: Match[];
  topPlayers: PlayerDetail[];
}

// ── Match Detail ──────────────────────────────────────────────────────────────

export interface MatchVenue {
  id?: number;          // venue_id from fixture — used to fetch extended detail
  name: string;
  city: string;
  capacity: number;
  attendance?: number;
  surface: string;
  image?: string;
}

export interface MatchReferee {
  id?: number;          // referee_id — used to link to extended stats/profile
  name: string;
  nationality: string;  // English country name from SM — localize via nationalityCode
  nationalityCode?: string; // ISO2 (e.g. "HN") — feeds translateCountry + flag emoji
  flag: string;         // flag emoji derived from the ISO2 code (else '👔')
  imageUrl?: string;    // referee photo from SM fixture include
}

export interface MatchWeather {
  temp: number;
  description: string;
  icon: string;
  wind: number;
  humidity: number;
}

export type MatchEventType =
  | 'goal'
  | 'own-goal'
  | 'penalty-goal'
  | 'penalty-miss'
  // Penalty-shootout kicks (post-ET tiebreaker). Distinct from the in-play
  // 'penalty-goal' / 'penalty-miss' so the timeline can separate them into
  // their own "Tanda de penales" section instead of mixing them with goals
  // scored during the 90/120-minute match. SportMonks distinguishes them via
  // dedicated event type_ids (22 / 23) — see SM_EVENT_TYPES.
  | 'shootout-goal'
  | 'shootout-miss'
  | 'yellow'
  | 'second-yellow'
  | 'red'
  | 'sub'
  | 'var'
  // Match delay timeline events. SportMonks introduced these May 26, 2026
  // for hydration breaks, injuries, weather stoppages, etc. The Mundial 2026
  // is the first major tournament covered.
  | 'delay-start'
  | 'delay-end';

export interface MatchEvent {
  id: string;
  minute: number;
  addedTime?: number;
  type: MatchEventType;
  team: 'home' | 'away';
  player: string;
  relatedPlayer?: string;
  description?: string;
  xG?: number;
  /**
   * Only set on delay-start events when the delay is caused by an injury.
   * When true, `player` carries the injured player's name (SM may also
   * supply player_id at the API level; we only keep the name client-side).
   */
  injured?: boolean;
  /**
   * Only set on 'shootout-goal' / 'shootout-miss' events — the sequential
   * kick number (1, 2, 3, …) used to order the penalty shootout timeline.
   * Comes from SportMonks' `sort_order` field; falls back to event id order
   * when missing.
   */
  shootoutOrder?: number;
  /**
   * Running shootout tally at the moment of this kick — SportMonks supplies
   * it as e.g. "4-2" on the `result` field. Kept verbatim for direct
   * rendering ("4-2 después de Messi") without having to compute it from
   * cumulative event filtering.
   */
  shootoutResult?: string;
}

export interface MatchStatCategory {
  category: string;
  stats: {
    label: string;
    home: number;
    away: number;
    unit?: string;
    /** percentage = show %, decimal = show 2 decimals (xG), number = integer */
    type?: 'percentage' | 'decimal' | 'number';
  }[];
}

export interface PlayerRating {
  /** Id del jugador (para abrir su perfil desde la hoja «En este partido»). */
  playerId?: string;
  name: string;
  number: number;
  position: string;
  rating: number;
  goals?: number;
  assists?: number;
  shots?: number;
  keyPasses?: number;
  tackles?: number;
  saves?: number;
  touches: number;
  passAccuracy: number;
  duelsWon?: number;
  isMOTM?: boolean;
  /** Minutos que jugó en el partido. */
  minutes?: number;
}

export interface OddsMarket {
  name: string;
  options: {
    label: string;
    value: number;
    trend?: 'up' | 'down' | 'stable';
  }[];
}

export interface H2HResult {
  date: string;
  homeScore: number;
  awayScore: number;
  competition: string;
  venue: string;
  /** Id de aquel partido (para no listar el partido que se está viendo). */
  matchId?: string;
  /** El local de hoy jugó aquel partido de visitante: el historial (v2) pinta primero al que fue local. */
  reversed?: boolean;
}

export interface MissingPlayer {
  name: string;
  reason: 'injury' | 'suspension' | 'international' | 'other';
  detail: string;
}

export interface LineupPlayer {
  id: string;
  name: string;
  shortName: string;
  number: number;
  position: string;
  positionShort: string;
  x: number; // 0–100 percentage on pitch width
  y: number; // 0–100 percentage on pitch height (0 = own goal, 50 = midfield)
  formationRow?: number;  // SM row number (1=GK, 2=def, etc.)
  formationCol?: number;  // column index within row
  formationRowSize?: number; // total players in this row
  rating?: number;
  isCaptain?: boolean;
  isSubstituted?: boolean;
  substituteMinute?: number;
  yellowCard?: boolean;
  redCard?: boolean;
  goals?: number;
  assists?: number;
  nationality?: string;
  nationalityFlag?: string;
  imageUrl?: string;
  /** Titular que salió: apellido de quien entró por él. */
  replacedByName?: string;
  /** Suplente que entró: minuto y apellido de quien salió. */
  subInMinute?: number;
  replacedName?: string;
}

export interface MatchLineup {
  formation: string;
  starters: LineupPlayer[];
  bench: LineupPlayer[];
  coach: string;
  coachNationality: string;       // SportMonks gives English name — use coachNationalityCode for localization
  coachNationalityCode?: string;  // ISO2 country code (e.g. "ES", "GB") — feeds the i18n country lookup
  coachNationalityFlag?: string;  // URL to country flag (from coaches.nationality include)
  coachDateOfBirth?: string;      // ISO date "1973-08-29" — used to compute age
  coachImageUrl?: string;         // photo from coaches include
  coachId?: number;               // SM coach id — used to fetch extended coach profile
  isExpected?: boolean;           // true when sourced from expectedlineups add-on (AI prediction)
  /** Alineación probable: fecha (segundos) del partido de donde sale (la última del equipo). */
  probableFrom?: number;
}

export interface TVStation {
  name: string;
  country?: string;
  logo?: string;
}

export interface MatchCommentary {
  minute: number | null;
  extraMinute: number | null;
  comment: string;
  important: boolean;
}

/**
 * A localized, ready-to-display intelligence fact about the match
 * (form streak, H2H stat, scoring trend, etc.).
 */
export interface MatchFact {
  id: number;
  /** Already translated to Spanish — render as-is */
  text: string;
  /** "home" | "away" | "both" — which team the fact is about */
  participant: 'home' | 'away' | 'both';
  /** "h2h" = head-to-head; "overall" = recent form */
  basis: 'h2h' | 'overall';
  /** "statistics" or "streaks" — used for icon selection */
  category: 'statistics' | 'streaks';
  /** Importance score 0-100 — higher = more prominent (used for sorting) */
  importance: number;
}

export interface MatchPrediction {
  type: string;     // "Fulltime Result", "BTTS", "Over/Under 2.5"
  homeWin?: number; // probability 0-100
  draw?: number;
  awayWin?: number;
  yes?: number;
  no?: number;
}

export interface TeamFormEntry {
  matchId: string;
  opponent: string;
  opponentLogo: string;
  isHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
  result: 'W' | 'D' | 'L';
  date: string;
  league: string;
}

export interface RefereeStats {
  yellowCardsPerMatch: number;
  redCardsPerMatch: number;
  foulsPerMatch: number;
  penaltiesPerMatch: number;
  totalMatches: number;
}

export interface PressureIndex {
  home: number; // 0-100 dominance %
  away: number;
  homeAttacks: number;
  awayAttacks: number;
  homeDangerousAttacks: number;
  awayDangerousAttacks: number;
  /**
   * Snapshots of the match taken by the server during play (one per stats
   * refresh, every 2-4 min for live matches). Drives the momentum curve;
   * absent or short when the match was never followed live.
   */
  series?: PressureSample[];
}

export interface PressureSample {
  minute: number;
  /** Cumulative dominance share 0-100 at this minute. */
  home: number;
  away: number;
  /** Cumulative attacking counts [home, away] (sog, sib, sh, ck, xg, pa). */
  c?: Partial<Record<'sog' | 'sib' | 'sh' | 'ck' | 'xg' | 'pa', [number, number]>>;
}

export interface MatchDetail {
  matchId: string;
  venue: MatchVenue;
  referee: MatchReferee;
  assistantReferees?: string[];
  fourthOfficial?: string;
  refereeStats?: RefereeStats;
  weather?: MatchWeather;
  events: MatchEvent[];
  statistics: MatchStatCategory[];
  homeLineup: MatchLineup;
  awayLineup: MatchLineup;
  homePlayerRatings: PlayerRating[];
  awayPlayerRatings: PlayerRating[];
  odds: OddsMarket[];
  h2h: {
    homeTeam: string;
    awayTeam: string;
    results: H2HResult[];
  };
  missingPlayers: {
    home: MissingPlayer[];
    away: MissingPlayer[];
  };
  tvStations?: TVStation[];
  commentaries?: MatchCommentary[];
  resultInfo?: string;
  predictions?: MatchPrediction[];
  matchFacts?: MatchFact[];
  homeForm?: TeamFormEntry[];
  awayForm?: TeamFormEntry[];
  pressureIndex?: PressureIndex;
  /**
   * Aggregate score across all legs of a two-legged knockout tie (e.g. Champions
   * League QF, Liga MX Liguilla). Present ONLY when the current fixture is the
   * 2nd leg (or later) of a multi-leg tie — during the 1st leg there is nothing
   * to aggregate yet. Scored from the current match's home-team perspective.
   */
  aggregateScore?: { home: number; away: number };
  /** The first leg of that tie, as goals of this match's home and away teams (known before kickoff too). */
  firstLeg?: { home: number; away: number };
}
