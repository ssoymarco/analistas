// Nombre de la competencia de un partido de básquetbol, como en el prototipo:
// «NBA · Temporada regular» (encabezado de sección del inicio y línea de
// competencia de Favoritos). NBA Cup va sola.
import type { TFunction } from 'i18next';
import { BK_LEAGUES, type BkGameDoc } from '../../../services/basketball/types';

export function bkCompLabel(g: Pick<BkGameDoc, 'league' | 'leagueId' | 'phase'>, t: TFunction): string {
  if (String(g.leagueId) === BK_LEAGUES.nbaCup.id || g.phase === 'cup') return BK_LEAGUES.nbaCup.name;
  return `${g.league} · ${t(`bkh.phase.${g.phase || 'regular'}`)}`;
}
