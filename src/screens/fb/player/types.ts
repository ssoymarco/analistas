// Lo que recibe cada pestaña del perfil de jugador (v2).
import type { LogEntry, PlayerProfile } from './model';

export type PlayerTabKey = 'resumen' | 'stats' | 'partidos' | 'tray';

export interface PlayerPaneProps {
  profile: PlayerProfile;
  /** Color del equipo, ya revisado para que se vea sobre la tarjeta. */
  color: string;
  /** Abre el partido de una fila o de una barra (si se conoce). */
  openMatch: (entry: LogEntry) => void;
}
