// Lo que recibe cada pestaña del Gran Premio.
import type { TFunction } from 'i18next';
import type { F1FlowDoc, F1GpDoc, F1SeasonDoc, F1SessionKind } from '../../../services/f1/types';
import type { Book, GpState, TTable } from './model';

export type GpTabKey = 'resumen' | 'ses' | 'circ' | 'camp';
export type SesSub = 'res' | 'flow' | 'grid' | 'fast' | 'pits';

export interface GpCtx {
  gp: F1GpDoc;
  season: F1SeasonDoc;
  /** Flujo de la carrera (null si no existe: entonces no se muestra). */
  flow: F1FlowDoc | null;
  book: Book;
  now: number;
  st: GpState;
  /** Es el Gran Premio «de la semana». */
  isCurrent: boolean;
  /** Campeonato ahora. */
  table: TTable;
  /** Pilotos y escuderías que sigues (ids). */
  fd: string[];
  ft: string[];
  t: TFunction;
  /** «1.º», «1.ª». */
  ord: (n: number) => string;
  orda: (n: number) => string;
  /** Fechas a la hora del teléfono: «MIÉ», «mié», «2 dic», «10:00». */
  DOW: (iso: string) => string;
  dowl: (iso: string) => string;
  dm: (iso: string) => string;
  hm: (iso: string) => string;
  /** Sesión, tabla y selección de la pestaña Sesiones. */
  ses: F1SessionKind | '';
  sub: SesSub;
  setSes: (k: F1SessionKind) => void;
  setSub: (k: SesSub) => void;
  champ: 'd' | 't';
  setChamp: (k: 'd' | 't') => void;
  flowSel: Set<string>;
  toggleFlow: (id: string) => void;
  /** Aviso de abajo («Te avisaremos de …»). */
  toast: (msg: string) => void;
  presetFlow: (k: 'pod' | 'top' | 'mine' | 'none') => void;
  goTab: (k: GpTabKey) => void;
  openSession: (k: F1SessionKind) => void;
  openFullFlow: () => void;
  openDriver: (id: string) => void;
  openTeam: (id: string) => void;
  openChamp: () => void;
  openPick: () => void;
  openTrack: () => void;
}
