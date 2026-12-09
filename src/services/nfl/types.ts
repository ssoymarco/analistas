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
  type NflIndexGame,
  type NflPlayerGame,
  type NflRound,
  type NflScoreSample,
  type NflStage,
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
