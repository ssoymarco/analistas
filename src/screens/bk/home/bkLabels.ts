// Nombre de la competencia de un partido de básquetbol, como en el prototipo:
// «NBA · Temporada regular» (encabezado de sección del inicio y línea de
// competencia de Favoritos). NBA Cup va sola.
import type { TFunction } from 'i18next';
import { BK_LEAGUES, minutesLeft, type BkGameDoc } from '../../../services/basketball/types';

export function bkCompLabel(g: Pick<BkGameDoc, 'league' | 'leagueId' | 'phase'>, t: TFunction): string {
  if (String(g.leagueId) === BK_LEAGUES.nbaCup.id || g.phase === 'cup') return BK_LEAGUES.nbaCup.name;
  return `${g.league} · ${t(`bkh.phase.${g.phase || 'regular'}`)}`;
}

/**
 * Cuarto y minutos que faltan de un partido en vivo («4C · 5 min», «Descanso», «Fin 3C»), igual en la
 * tarjeta del día y en el encabezado del partido. El proveedor da el minuto en curso (del 1 al 12), así
 * que en el último minuto la resta da cero: se escribe «<1 min» («0 min» se leía como partido detenido).
 */
export function bkLiveLabel(
  g: Pick<BkGameDoc, 'statusShort' | 'period' | 'clockMinute' | 'periodMinutes' | 'homeQuarters' | 'awayQuarters'>,
  t: TFunction,
): string {
  const st = String(g.statusShort);
  const q = g.period ?? Math.max(1, g.homeQuarters?.length ?? 0, g.awayQuarters?.length ?? 0);
  if (st === 'HT') return t('bkm.halfTime');
  if (st === 'BT') return q > 4 ? t('bkm.endOT') : t('bkm.endQ', { q });
  const left = minutesLeft(g);
  const min = left == null ? null : left <= 0 ? '<1' : String(left);
  if (q > 4) return min == null ? t('bkm.ot') : t('bkm.liveOT', { min });
  return min == null ? t('bkm.liveQNoClock', { q }) : t('bkm.liveQ', { q, min });
}
