// Zonas de la tabla (a qué clasifica cada lugar), como en el prototipo: salen de
// la descripción que la competencia pone en cada renglón.
import type { LeagueStanding } from '../../../data/types';
import type { V2Tokens } from '../../../theme/v2';

/** 1: clasifica al torneo principal · 2: segunda plaza · 3: tercera plaza · r: descenso · 0: nada. */
export type Zone = 0 | 1 | 2 | 3 | 'r';

export function zoneOf(description?: string | null): Zone {
  const d = (description ?? '').toLowerCase();
  if (!d) return 0;
  if (d.includes('relegation')) return 'r';
  if (['champions league', 'quarter-finals', 'libertadores', '1/8-finals', 'knockout', 'semi-finals'].some(k => d.includes(k))) return 1;
  if (['europa league', 'play-in', 'sudamericana', 'play offs', 'reclasificacion'].some(k => d.includes(k))) return 2;
  if (d.includes('conference')) return 3;
  return 0;
}

export function zoneColor(z: Zone, v: V2Tokens): string | null {
  return z === 1 ? v.emerald : z === 2 ? v.accent : z === 3 ? '#f59e0b' : z === 'r' ? v.live : null;
}

/**
 * Nombre de una zona para la leyenda: el torneo al que clasifica (nombre propio,
 * no se traduce) o una clave de `mx.tabla.zone` para los genéricos.
 */
export function zoneName(z: Exclude<Zone, 0>, rows: LeagueStanding[]): { text?: string; key?: 'relegation' | 'playIn' | 'finals' | 'z1' | 'z2' | 'z3' } {
  const row = rows.find(r => zoneOf(r.description) === z);
  const d = row?.description ?? '';
  if (/Champions/i.test(d)) return { text: 'Champions League' };
  if (/Europa League/i.test(d)) return { text: 'Europa League' };
  if (/Conference/i.test(d)) return { text: 'Conference League' };
  if (/Relegation/i.test(d)) return { key: 'relegation' };
  if (/Libertadores/i.test(d)) return { text: 'Copa Libertadores' };
  if (/Sudamericana/i.test(d)) return { text: 'Copa Sudamericana' };
  if (/Play.?in|Reclasif/i.test(d)) return { key: 'playIn' };
  if (/Quarter|Play Offs|1\/8|Knockout|Semi/i.test(d)) return { key: 'finals' };
  return { key: z === 1 ? 'z1' : z === 2 ? 'z2' : z === 3 ? 'z3' : 'relegation' };
}
