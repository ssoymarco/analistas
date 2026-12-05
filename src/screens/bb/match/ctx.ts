// Lo que recibe cada pestaña del juego de béisbol.
import type { BbH2HDoc, BbOddsReading, BbWinProbDoc } from '../../../services/baseball/types';
import type { BG, LiveV, Season } from './model';

export type BbTabKey = 'resumen' | 'stats' | 'tabla' | 'h2h';

export interface BbPaneProps {
  S: Season;
  /** El juego (con el marcador del documento, el que se escucha en vivo). */
  g: BG;
  /** En vivo: el juego reconstruido con las lecturas; si no, el mismo `g`. */
  G: BG;
  /** Lecturas del vivo (onda y minuto a minuto); null si no hay. */
  v: LiveV | null;
  live: boolean;
  final: boolean;
  /** Probabilidad de ganar: la tabla de la liga (o la de MLB) y de cuál es. */
  wp: BbWinProbDoc | null;
  wpKey: string;
  odds: BbOddsReading | null | undefined;
  h2h: BbH2HDoc | null | undefined;
  /** Color de cada lado ya mezclado con el texto (`--away` / `--home`). */
  colL: string;
  colR: string;
  /** «2 dic». */
  dateShort: (ts: number) => string;
  /** «2 dic 2026». */
  dateLong: (ts: number) => string;
  /** «19:00» o «7:00 PM». */
  timeOf: (ts: number) => string;
  /** «Mié 2 dic 2026 · 19:10». */
  startText: (ts: number) => string;
  ord: (n: number) => string;
  openTeam: (teamId: string) => void;
  openGame: (gameId: string) => void;
  goTab: (tab: BbTabKey) => void;
  bellOn: boolean;
  onBell: () => void;
  /** Minuto a minuto completo. */
  feedAll: boolean;
  setFeedAll: (on: boolean) => void;
}
