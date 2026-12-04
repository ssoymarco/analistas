/**
 * services/basketball/types.ts
 *
 * Tipos de básquetbol que lee la app v2 desde Firestore (colecciones bk_*).
 * La fuente única es functions/src/shared/basketball/model.ts (el servidor los
 * escribe con esa misma forma); aquí solo se re-exportan y se añaden ayudas
 * puras que la pantalla necesita para leer las tuplas compactas.
 *
 * Ver docs/NBA_SERVIDOR.md.
 */

export {
  BK_COL,
  BK_LEAGUES,
  BkTopics,
  bkSeasonKey,
  parseIndexGame,
  parseScoreSample,
} from '../../../functions/src/shared/basketball/model';

export type {
  BkSport,
  BkTeamRef,
  BkGameStatus,
  BkStatusShort,
  BkPhase,
  BkGameDoc,
  BkTeamBox,
  BkPlayerLine,
  BkScoreSample,
  BkScoreSampleTuple,
  BkGameDetailDoc,
  BkStandingRow,
  BkStandingsGroup,
  BkStandingsDoc,
  BkIndexGame,
  BkIndexGameTuple,
  BkSeasonIndexDoc,
  BkPlayerGame,
  BkPlayerSeasonDoc,
  BkTeamSeasonDoc,
  BkLeaderRow,
  BkLeadersDoc,
  BkOddsReading,
  BkOddsDoc,
  BkRosterPlayer,
  BkTeamDoc,
  BkH2HDoc,
} from '../../../functions/src/shared/basketball/model';

import {
  parseIndexGame,
  parseScoreSample,
  type BkIndexGame,
  type BkPhase,
  type BkPlayerGame,
  type BkScoreSample,
} from '../../../functions/src/shared/basketball/model';

/** Lectura de una tupla de bk_season_index. */
export interface BkIndexGameRow {
  id: string;
  timestamp: number;
  homeId: string;
  awayId: string;
  homeScore: number | null;
  awayScore: number | null;
  statusShort: string;
  phase: BkPhase;
}

export function readIndexGame(raw: BkIndexGame): BkIndexGameRow {
  const g = parseIndexGame(raw);
  return {
    id: g[0],
    timestamp: g[1],
    homeId: g[2],
    awayId: g[3],
    homeScore: g[4] < 0 ? null : g[4],
    awayScore: g[5] < 0 ? null : g[5],
    statusShort: g[6],
    phase: g[7],
  };
}

/** Lectura de una lectura del marcador (impulso). */
export interface BkScoreSampleRow {
  at: number;
  period: number;
  /** Minutos jugados del periodo; null en descansos. */
  clockMinute: number | null;
  home: number;
  away: number;
}

export function readScoreSample(raw: BkScoreSample): BkScoreSampleRow {
  const s = parseScoreSample(raw);
  return { at: s[0], period: s[1], clockMinute: s[2] < 0 ? null : s[2], home: s[3], away: s[4] };
}

/** Lectura de un partido del registro de un jugador (bk_player_seasons.games). */
export interface BkPlayerGameRow {
  timestamp: number;
  opponentId: string;
  isHome: boolean;
  starter: boolean;
  sec: number;
  pts: number;
  reb: number;
  ast: number;
  fg2m: number;
  fg2a: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  win: boolean;
  phase: BkPhase;
}

export function readPlayerGame(g: BkPlayerGame): BkPlayerGameRow {
  return {
    timestamp: g[0], opponentId: g[1], isHome: g[2] === 1, starter: g[3] === 1, sec: g[4],
    pts: g[5], reb: g[6], ast: g[7], fg2m: g[8], fg2a: g[9], tpm: g[10], tpa: g[11],
    ftm: g[12], fta: g[13], win: g[14] === 1, phase: g[15] ?? 'regular',
  };
}

/** Tiros de campo totales (el proveedor separa dobles y triples). */
export function fieldGoals(l: { fg2m: number | null; fg2a: number | null; tpm: number; tpa: number }): {
  fgm: number; fga: number;
} {
  return { fgm: (l.fg2m ?? 0) + l.tpm, fga: (l.fg2a ?? 0) + l.tpa };
}

/** Minutos que faltan del periodo (reloj sin segundos). */
export function minutesLeft(g: { clockMinute: number | null; periodMinutes: number; period: number | null }): number | null {
  if (g.clockMinute == null || g.period == null) return null;
  const len = g.period > 4 ? 5 : g.periodMinutes;
  return Math.max(0, len - g.clockMinute);
}
