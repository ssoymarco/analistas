// Lo que recibe cada pestaña del partido de básquetbol.
import type {
  BkGameDetailDoc,
  BkIndexGameRow,
  BkSeasonIndexDoc,
  BkStandingsDoc,
} from '../../../services/basketball/types';
import type { BkSeasonIndex } from '../../../services/basketball/read';
import type { BkTeamRef } from '../../../services/basketball/types';
import type { BkView } from './model';

/**
 * Partido de eliminatoria (`koOf` del prototipo): su pestaña Tabla empieza en el
 * cuadro. NBA Cup desde cuartos (los partidos del índice de la Cup) o playoffs
 * de la NBA (el calendario de su temporada; `undefined` mientras carga).
 */
export type BkKo =
  | { kind: 'cup'; rows: BkIndexGameRow[]; teams: Record<string, BkTeamRef> }
  | { kind: 'po'; index: BkSeasonIndex | null | undefined };

export type BkTabKey = 'resumen' | 'jug' | 'stats' | 'tabla' | 'h2h';

export interface BkPaneProps {
  view: BkView;
  /** Estadísticas y jugadores (`null` si aún no hay; `undefined` mientras se lee). */
  detail: BkGameDetailDoc | null | undefined;
  /** Color de cada lado ya mezclado con el texto, para barras y gráficas (`--away` / `--home`). */
  colL: string;
  colR: string;
  /** Color puro de cada equipo (los puntos de la cancha). */
  rawL: string;
  rawR: string;
  standings: BkStandingsDoc | null | undefined;
  /** Temporada en curso de la liga, partido por partido. */
  index: BkSeasonIndexDoc | null | undefined;
  rows: BkIndexGameRow[];
  /** Línea de competencia («NBA · Temporada regular»). */
  comp: string;
  /** «2 dic 2026». */
  dateLong: (ts: number) => string;
  /** «2 dic». */
  dateShort: (ts: number) => string;
  /** «19:00» o «7:00 PM», según lo que eligió el usuario. */
  timeOf: (ts: number) => string;
  openTeam: (teamId: string) => void;
  openPlayer: (playerId: string) => void;
  openGame: (gameId: string) => void;
  /** La campana del partido: encendida, y qué hacer al tocar «Seguir solo este partido». */
  bellOn: boolean;
  onBell: () => void;
  /** Eliminatoria: la pestaña Tabla arranca en el cuadro (null si no lo es). */
  ko: BkKo | null;
}
