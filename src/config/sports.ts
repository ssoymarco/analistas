// Los deportes de la versión 2, en el orden del menú «Cambiar de deporte» del
// prototipo. `mio` es «Favoritos»: tus equipos de todos los deportes.
//
// `built` dice si ese deporte ya está construido en la app. Los que no, se ven
// en la Beta atenuados (como `.mi.soon` en el prototipo) y no se pueden abrir;
// en la app de la tienda no aparecen. Cada deporte tendrá además su
// interruptor remoto (plan de construcción, fase 4).
import type { SportId } from '../ui/v2/icons';
import { IS_BETA } from './variant';

export interface SportEntry {
  id: SportId;
  /** Clave de su nombre en los textos (`sports.<nameKey>`). */
  nameKey: 'favorites' | 'football' | 'basketball' | 'nfl' | 'motor' | 'baseball';
  /** Clave del renglón chico bajo el nombre, si lleva. */
  subKey?: 'favoritesSub' | 'basketballSub' | 'nflSub' | 'motorSub' | 'baseballSub';
  built: boolean;
}

const ALL: SportEntry[] = [
  { id: 'mio', nameKey: 'favorites', subKey: 'favoritesSub', built: true },
  { id: 'fb', nameKey: 'football', built: true },
  // Básquetbol: por ahora solo en la Beta (fase 4).
  { id: 'bk', nameKey: 'basketball', subKey: 'basketballSub', built: IS_BETA },
  // NFL: por ahora solo en la Beta (fase 4).
  { id: 'nfl', nameKey: 'nfl', subKey: 'nflSub', built: IS_BETA },
  // Motor (Fórmula 1): por ahora solo en la Beta (fase 4).
  { id: 'f1', nameKey: 'motor', subKey: 'motorSub', built: IS_BETA },
  // Béisbol (MLB, LMB y LMP): por ahora solo en la Beta (fase 4).
  { id: 'bb', nameKey: 'baseball', subKey: 'baseballSub', built: IS_BETA },
];

/** Los deportes que salen en el menú. */
export const SPORTS: SportEntry[] = IS_BETA ? ALL : ALL.filter(s => s.built);

export function sportEntry(id: SportId): SportEntry {
  return ALL.find(s => s.id === id) ?? ALL[1];
}
