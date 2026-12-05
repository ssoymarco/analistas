// Lo que recibe cada pestaña del partido de la NFL.
import type {
  NflGameDetailDoc,
  NflStandingsDoc,
  NflTeamStatsDoc,
} from '../../../services/nfl/types';
import type { Box, NflPlayerInfo, NflRows, NflTimeline, NflView } from './model';
import type { NflTeamsData } from './useNflGame';

export type NflTabKey = 'resumen' | 'alin' | 'stats' | 'tabla' | 'h2h';

export interface NflPaneProps {
  view: NflView;
  /** Anotaciones, estadísticas y jugadores (`null` si aún no hay; `undefined` mientras se lee). */
  detail: NflGameDetailDoc | null | undefined;
  /** Cifras de cada jugador por equipo y grupo. */
  box: Box;
  /** Marcador minuto a minuto con las anotaciones. */
  tl: NflTimeline;
  /** Hay cifras del partido (en vivo o terminado). */
  played: boolean;
  /** Color de cada lado ya mezclado con el texto (`--away` / `--home`). */
  colL: string;
  colR: string;
  /** Color puro de cada equipo (los puntos de la cancha y las barras). */
  rawL: string;
  rawR: string;
  standings: NflStandingsDoc | null | undefined;
  teamStats: NflTeamStatsDoc | null | undefined;
  rows: NflRows;
  /** Plantel y reporte de lesiones de los dos (`undefined` mientras llegan). */
  teams: NflTeamsData | undefined;
  /** Ficha corta de un jugador (nombre, posición, número, foto). */
  info: (id: string) => NflPlayerInfo;
  /** «NFL · Semana 12». */
  comp: string;
  /** «2 dic 2026». */
  dateLong: (ts: number) => string;
  /** «2 dic». */
  dateShort: (ts: number) => string;
  /** «mié 25 nov 2026 · 19:00». */
  startText: (ts: number) => string;
  /** «19:00» o «7:00 PM». */
  timeOf: (ts: number) => string;
  openTeam: (teamId: string) => void;
  openPlayer: (playerId: string) => void;
  openGame: (gameId: string) => void;
  /** La campana del partido: encendida, y qué hacer al tocar «Seguir solo este partido». */
  bellOn: boolean;
  onBell: () => void;
  goTab: (tab: NflTabKey) => void;
}
