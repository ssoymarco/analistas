// Lo que recibe cada pestaña del perfil de equipo (v2).
import type { TeamDetailData } from '../../../hooks/useTeamDetail';

export type TeamTabKey = 'resumen' | 'partidos' | 'plantilla' | 'stats' | 'tabla';

export interface TeamPaneProps {
  teamId: number;
  data: TeamDetailData;
  /** Color del equipo (`--home` en el prototipo): líneas y barras de sus gráficas. */
  color: string;
  /** Nombre de su liga, como se muestra. */
  leagueName: string;
}
