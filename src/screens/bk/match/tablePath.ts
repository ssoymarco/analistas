// «Su camino en la tabla» de la previa de básquetbol (`tablePath(i)` de
// docs/prototipos/multideporte/app.js): el lugar de los dos equipos en su
// conferencia al cierre de cada semana (lunes a domingo), desde el primer
// partido terminado de la temporada regular hasta el último antes del
// partido; la última es la semana en curso. Orden: porcentaje de ganados y,
// a igualdad, más ganados (sobre el orden de la tabla de su conferencia).
//
// Sale del índice de la temporada y de la tabla que la pantalla ya leyó: no
// hace lecturas nuevas. Solo donde hay conferencias (NBA).
import { bkLocalDay } from '../../../services/basketball/read';
import type { BkIndexGameRow, BkStandingsDoc } from '../../../services/basketball/types';
import { confOf, isFinalRow } from './model';

export interface BkTablePath {
  rounds: number[];
  pos: Record<string, number[]>;
  /** Equipos de la conferencia. */
  n: number;
}

/** Semana (lunes a domingo) de un día «AAAA-MM-DD», contada desde 1970. */
const weekOf = (day: string) => Math.floor((Math.floor(Date.parse(`${day}T12:00:00Z`) / 864e5) + 3) / 7);

export function bkTablePath(
  rows: BkIndexGameRow[],
  st: BkStandingsDoc | null | undefined,
  gameTs: number,
  teamIds: [string, string],
): BkTablePath | null {
  const groups = teamIds.map(t => confOf(st, t));
  if (groups.some(g => !g || g.kind !== 'conference')) return null;
  const gday = bkLocalDay(gameTs);
  const fin = rows
    .filter(r => (r.phase === 'regular' || r.phase === 'cup') && isFinalRow(r))
    .map(r => ({ r, day: bkLocalDay(r.timestamp) }))
    .filter(x => x.day < gday)
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  if (!fin.length) return null;

  const rc: Record<string, { w: number; l: number }> = {};
  for (const g of groups) for (const row of g!.rows) rc[row.teamId] = { w: 0, l: 0 };
  const rec = (id: string) => (rc[id] ??= { w: 0, l: 0 });
  const pct = (id: string) => (rc[id].w + rc[id].l ? rc[id].w / (rc[id].w + rc[id].l) : 0);
  const pos: Record<string, number[]> = { [teamIds[0]]: [], [teamIds[1]]: [] };
  const rounds: number[] = [];
  const w0 = weekOf(fin[0].day);
  const wN = weekOf(fin[fin.length - 1].day);
  for (let w = w0, j = 0; w <= wN; w++) {
    for (; j < fin.length && weekOf(fin[j].day) <= w; j++) {
      const { r } = fin[j];
      const hw = r.homeScore! > r.awayScore!;
      rec(r.homeId)[hw ? 'w' : 'l']++;
      rec(r.awayId)[hw ? 'l' : 'w']++;
    }
    teamIds.forEach((t, k) => {
      const order = groups[k]!.rows.map(x => x.teamId).sort((a, b) => pct(b) - pct(a) || rc[b].w - rc[a].w);
      pos[t].push(order.indexOf(t) + 1);
    });
    rounds.push(w - w0 + 1);
  }
  return { rounds, pos, n: Math.max(groups[0]!.rows.length, groups[1]!.rows.length) };
}
