// «Su camino en la tabla» de la previa de la NFL (`tablePath(g)` de
// docs/prototipos/f1/nfl.js): el lugar de los dos equipos en su conferencia al
// cierre de cada semana jugada de la temporada regular, antes de la semana del
// partido. Mismo orden que la pestaña Tabla: primero los cuatro líderes de
// división y después el resto. Los empates de las semanas pasadas se deshacen
// con la marca en la división, en la conferencia y la diferencia de puntos (el
// proveedor solo da la tabla de hoy); la última semana usa el orden de la Tabla
// para que el lugar sea el mismo en toda la pantalla.
//
// Sale del índice de la temporada y de la tabla que la pantalla ya leyó: no
// hace lecturas nuevas.
import type { NflStandingsDoc } from '../../../services/nfl/types';
import { isFinalRow, pctOf, seedsOf, type NflRows } from './model';

export interface NflTablePath {
  /** Número de cada semana («Semana 7» → 7). */
  rounds: number[];
  /** Lugar de cada equipo al cierre de cada semana. */
  pos: Record<string, number[]>;
}

type Rec = { won: number; lost: number; ties: number };
type Row = Rec & { pf: number; pa: number; d: Rec; c: Rec };

export function nflTablePath(
  R: NflRows,
  st: NflStandingsDoc | null | undefined,
  gameId: string,
  teamIds: [string, string],
): NflTablePath | null {
  if (!st?.rows.length) return null;
  const me = R.rows.find(r => r.id === gameId);
  if (!me) return null;
  const reg = R.rows.filter(r => R.stageOf(r.round) === 'reg');
  const wks = [...new Set(reg.map(r => r.round))]
    .sort((a, b) => a - b)
    .filter(w => w < me.round && reg.filter(r => r.round === w).every(isFinalRow));
  if (!wks.length) return null;

  const info = new Map(st.rows.map(r => [r.teamId, r]));
  const ids = st.rows.map(r => r.teamId);
  const Z = (): Rec => ({ won: 0, lost: 0, ties: 0 });
  const rc: Record<string, Row> = {};
  for (const id of ids) rc[id] = { ...Z(), pf: 0, pa: 0, d: Z(), c: Z() };
  const pos: Record<string, number[]> = { [teamIds[0]]: [], [teamIds[1]]: [] };
  const by = (a: string, b: string) =>
    pctOf(rc[b]) - pctOf(rc[a]) ||
    pctOf(rc[b].d) - pctOf(rc[a].d) ||
    pctOf(rc[b].c) - pctOf(rc[a].c) ||
    (rc[b].pf - rc[b].pa) - (rc[a].pf - rc[a].pa);
  const add = (r: Rec, k: 'won' | 'lost' | 'ties') => { r[k]++; };

  wks.forEach((w, n) => {
    for (const x of reg) {
      if (x.round !== w) continue;
      const H = rc[x.homeId];
      const A = rc[x.awayId];
      if (!H || !A) continue;
      const hp = x.homeScore ?? 0;
      const ap = x.awayScore ?? 0;
      const hi = info.get(x.homeId)!;
      const ai = info.get(x.awayId)!;
      const same = hi.conference === ai.conference;
      const dv = same && hi.division === ai.division;
      const rs: ['won' | 'lost' | 'ties', 'won' | 'lost' | 'ties'] = hp > ap ? ['won', 'lost'] : ap > hp ? ['lost', 'won'] : ['ties', 'ties'];
      H.pf += hp; H.pa += ap; A.pf += ap; A.pa += hp;
      add(H, rs[0]); add(A, rs[1]);
      if (same) { add(H.c, rs[0]); add(A.c, rs[1]); }
      if (dv) { add(H.d, rs[0]); add(A.d, rs[1]); }
    }
    // La tabla de hoy es justo la de esta semana: se usa su orden (el de la pestaña Tabla).
    const hoy = n === wks.length - 1 && st.rows.every(r => r.won === rc[r.teamId].won && r.lost === rc[r.teamId].lost && r.ties === rc[r.teamId].ties);
    for (const t of teamIds) {
      const conf = info.get(t)?.conference;
      if (!conf) { pos[t].push(0); continue; }
      let order: string[];
      if (hoy) {
        order = seedsOf(st, conf).map(r => r.teamId);
      } else {
        const cf = ids.filter(k => info.get(k)!.conference === conf).sort(by);
        const lead = new Set<string>();
        for (const k of cf) {
          const d = info.get(k)!.division;
          if (![...lead].some(l => info.get(l)!.division === d)) lead.add(k);
        }
        order = [...cf.filter(k => lead.has(k)), ...cf.filter(k => !lead.has(k))];
      }
      pos[t].push(order.indexOf(t) + 1);
    }
  });
  if (teamIds.some(t => pos[t].some(p => p < 1))) return null;
  return { rounds: wks.map(w => Number(R.labelOf(w).replace(/\D/g, '')) || 0), pos };
}
