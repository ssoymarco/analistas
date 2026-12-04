/**
 * services/nfl/types.ts
 *
 * Tipos de la NFL que lee la app v2 desde Firestore (colecciones nfl_*).
 * La fuente única es functions/src/shared/nfl/model.ts (el servidor los
 * escribe con esa misma forma); aquí solo se re-exportan y se añaden ayudas
 * puras para leer los campos guardados como texto (Firestore no acepta listas
 * dentro de listas).
 *
 * Ver docs/NFL_SERVIDOR.md.
 */

export {
  NFL_COL,
  NFL_LEAGUE,
  NFL_PLAYER_GAME_FIELDS,
  NFL_TEAM_GAME_FIELDS,
  NflTopics,
  clockSeconds,
  parseFgd,
  parseH2HGame,
  parseIndexGame,
  parseLeader,
  parseNamedValue,
  parsePlayerGame,
  parseRound,
  parseScoreSample,
  parseStatsSample,
  parseTeamGame,
  passerRating,
} from '../../../functions/src/shared/nfl/model';

export type {
  NflSport,
  NflConference,
  NflDivision,
  NflTeamRef,
  NflStage,
  NflGameStatus,
  NflStatusShort,
  NflGameDoc,
  NflScoringPlay,
  NflTeamGameStats,
  NflStatGroup,
  NflPlayerLine,
  NflScoreSample,
  NflScoreSampleTuple,
  NflStatsSample,
  NflGameDetailDoc,
  NflRound,
  NflIndexGame,
  NflIndexGameTuple,
  NflIndexTeam,
  NflSeasonIndexDoc,
  NflStandingRow,
  NflStandingsDoc,
  NflTeamGame,
  NflTeamSeasonDoc,
  NflTeamSeasonTotals,
  NflTeamStatsDoc,
  NflPlayerGame,
  NflPlayerTotals,
  NflPlayerSeasonDoc,
  NflPlayerDoc,
  NflLeadersDoc,
  NflDepthGroup,
  NflRosterPlayer,
  NflTeamDoc,
  NflInjury,
  NflInjuriesDoc,
  NflOddsDoc,
  NflH2HDoc,
} from '../../../functions/src/shared/nfl/model';

import {
  parseIndexGame,
  parsePlayerGame,
  parseRound,
  parseScoreSample,
  parseStatsSample,
  parseTeamGame,
  type NflIndexGame,
  type NflPlayerGame,
  type NflRound,
  type NflScoreSample,
  type NflStage,
  type NflStatsSample,
  type NflTeamGame,
} from '../../../functions/src/shared/nfl/model';

/** Lectura de una semana de nfl_season_index.rounds. */
export interface NflRoundRow {
  key: string;
  stage: NflStage;
  /** "Semana 13", "Pretemporada 2", "Salón de la Fama", "Comodines"… */
  label: string;
}

export function readRound(raw: NflRound): NflRoundRow {
  return parseRound(raw);
}

/** Lectura de una tupla de nfl_season_index.games (la `G` del prototipo). */
export interface NflIndexGameRow {
  id: string;
  timestamp: number;
  /** Posición en `rounds`. */
  round: number;
  homeId: string;
  awayId: string;
  homeScore: number | null;
  awayScore: number | null;
  statusShort: string;
  /** Sede distinta a la habitual del local. */
  neutralVenue: boolean;
  /** Puntos por cuarto (y tiempo extra); null antes de jugarse. */
  homeQuarters: number[] | null;
  awayQuarters: number[] | null;
}

export function readIndexGame(raw: NflIndexGame): NflIndexGameRow {
  const g = parseIndexGame(raw);
  return {
    id: g[0],
    timestamp: g[1],
    round: g[2],
    homeId: g[3],
    awayId: g[4],
    homeScore: g[5] < 0 ? null : g[5],
    awayScore: g[6] < 0 ? null : g[6],
    statusShort: g[7],
    neutralVenue: g[8] === 1,
    homeQuarters: g[9].length ? g[9] : null,
    awayQuarters: g[10].length ? g[10] : null,
  };
}

/** Lectura del marcador minuto a minuto (nfl_game_details.timeline). */
export interface NflScoreSampleRow {
  at: number;
  /** 1-4, 5 tiempo extra; 0 antes de empezar. */
  quarter: number;
  /** Segundos que quedaban en el cuarto; null en descansos. */
  clockLeft: number | null;
  home: number;
  away: number;
}

export function readScoreSample(raw: NflScoreSample): NflScoreSampleRow {
  const s = parseScoreSample(raw);
  return { at: s[0], quarter: s[1], clockLeft: s[2] < 0 ? null : s[2], home: s[3], away: s[4] };
}

/** Lectura de las estadísticas de equipo en vivo (nfl_game_details.statsTimeline): base del índice de presión por tramo. */
export interface NflStatsSampleRow {
  at: number;
  quarter: number;
  clockLeft: number | null;
  home: { yards: number; firstDowns: number; plays: number; redZoneAtt: number; sacks: number; turnovers: number };
  away: { yards: number; firstDowns: number; plays: number; redZoneAtt: number; sacks: number; turnovers: number };
}

export function readStatsSample(raw: NflStatsSample): NflStatsSampleRow {
  const s = parseStatsSample(raw);
  return {
    at: s[0], quarter: s[1], clockLeft: s[2] < 0 ? null : s[2],
    home: { yards: s[3], firstDowns: s[5], plays: s[7], redZoneAtt: s[9], sacks: s[11], turnovers: s[13] },
    away: { yards: s[4], firstDowns: s[6], plays: s[8], redZoneAtt: s[10], sacks: s[12], turnovers: s[14] },
  };
}

/** Lectura de un partido del registro de un jugador (nfl_player_seasons.games): el `log` del prototipo. */
export interface NflPlayerGameRow {
  gameId: string;
  timestamp: number;
  teamId: string;
  opponentId: string;
  isHome: boolean;
  stage: NflStage;
  /** pc pa py ptd pin rn ry rtd ct cr cy ctd tk sk tfl pd qh ff it fgm fga xpm xpa pn pyd. */
  stats: Record<string, number>;
}

export function readPlayerGame(gameId: string, raw: NflPlayerGame): NflPlayerGameRow {
  const v = parsePlayerGame(raw);
  const stats: Record<string, number> = {};
  for (const [k, x] of Object.entries(v)) {
    if (['ts', 'teamId', 'oppId', 'isHome', 'stage', 'u'].includes(k)) continue;
    stats[k] = Number(x) || 0;
  }
  return {
    gameId, timestamp: Number(v.ts), teamId: String(v.teamId), opponentId: String(v.oppId),
    isHome: Number(v.isHome) === 1, stage: String(v.stage) as NflStage, stats,
  };
}

/** Partidos de un jugador ordenados por fecha. */
export function playerGamesSorted(games: Record<string, NflPlayerGame>): NflPlayerGameRow[] {
  return Object.entries(games ?? {}).map(([id, raw]) => readPlayerGame(id, raw)).sort((a, b) => a.timestamp - b.timestamp);
}

/** Lectura de un partido de un equipo (nfl_team_seasons.games). */
export interface NflTeamGameRow {
  gameId: string;
  timestamp: number;
  opponentId: string;
  isHome: boolean;
  stage: NflStage;
  /** pf pa yds ydsA pas pasA rus rusA to tk sk skA m3 a3 mr ar. */
  stats: Record<string, number>;
}

export function readTeamGame(gameId: string, raw: NflTeamGame): NflTeamGameRow {
  const v = parseTeamGame(raw);
  const stats: Record<string, number> = {};
  for (const [k, x] of Object.entries(v)) {
    if (['ts', 'oppId', 'isHome', 'stage'].includes(k)) continue;
    stats[k] = Number(x) || 0;
  }
  return {
    gameId, timestamp: Number(v.ts), opponentId: String(v.oppId), isHome: Number(v.isHome) === 1,
    stage: String(v.stage) as NflStage, stats,
  };
}

/** "Semana 13" → "Sem 13" (como el calendario de equipo del prototipo). */
export function shortRoundLabel(label: string): string {
  return label.replace('Semana', 'Sem');
}

/** Récord "10-1" o "8-8-1" con empates. */
export function recordText(won: number, lost: number, ties: number): string {
  return ties ? `${won}-${lost}-${ties}` : `${won}-${lost}`;
}
