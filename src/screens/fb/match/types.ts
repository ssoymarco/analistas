// Lo que recibe cada pestaña del partido (v2).
import type { Match, MatchDetail, LeagueStanding } from '../../../data/types';
import type { MatchColors } from '../../../utils/matchColors';

/** Antes, durante o después del partido: decide las pestañas y lo que muestra cada una. */
export type MatchPhase = 'pre' | 'live' | 'final';

/** Las pestañas del prototipo: Previa / En vivo / Resumen, Alineaciones, Estadísticas, Tabla e Historial. */
export type MatchTabKey = 'resumen' | 'alin' | 'stats' | 'tabla' | 'h2h';

export interface MatchPaneProps {
  /** El partido con el marcador y el estado más recientes. */
  match: Match;
  /** Eventos, alineaciones, estadísticas, historial… `null` mientras carga. */
  detail: MatchDetail | null;
  phase: MatchPhase;
  /** Color de cada equipo, ya listo para pintar sobre la tarjeta. */
  colors: MatchColors;
  /** Tabla de la liga (vacía si la competencia no tiene o aún no llega). */
  standings: LeagueStanding[];
  /** Cambia de pestaña («Todas las estadísticas ›», «Ver historial ›»). */
  goTab: (key: MatchTabKey) => void;
  /** La campana del partido: encendida, y el toque que la cambia (botón «Seguir solo este partido» de la Previa). */
  bellOn: boolean;
  onBell: () => void;
}
