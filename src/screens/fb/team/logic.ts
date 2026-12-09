// Cuentas del perfil de equipo, tal como las hace el prototipo (`fbp.js`):
// resultado de cada partido visto desde el equipo, su balance en casa y de
// visitante, y su lugar en la tabla después de cada jornada.
import { parseRound } from '../../../services/football/rounds';
import type { Match } from '../../../data/types';
import type { RecentMatch } from '../../../hooks/useTeamDetail';

export type Res = 'G' | 'E' | 'P';

/** G / E / P de un partido terminado, visto desde el equipo. */
export function resOf(m: RecentMatch): Res | null {
  return m.result === 'W' ? 'G' : m.result === 'D' ? 'E' : m.result === 'L' ? 'P' : null;
}

export const isLive = (m: RecentMatch) => m.match?.status === 'live' || m.match?.status === 'interrupted';
/** Por jugar: ni terminado ni en juego (los aplazados y cancelados no cuentan). */
export const isNext = (m: RecentMatch) => !m.isFinished && !isLive(m) && m.match?.status === 'scheduled';

/** Liga a la que pertenece un partido del calendario (su id, o el nombre si no trae). */
export const compKey = (m: RecentMatch) => String(m.match?.leagueId || m.league || '');

export interface Balance { pj: number; w: number; d: number; l: number; gf: number; ga: number; cs: number }

/** Balance del equipo en una lista de partidos terminados: [en casa, de visitante, todo]. */
export function balanceOf(list: RecentMatch[]): [Balance, Balance, Balance] {
  const zero = (): Balance => ({ pj: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, cs: 0 });
  const out: [Balance, Balance, Balance] = [zero(), zero(), zero()];
  for (const m of list) {
    if (!m.isFinished) continue;
    const gf = m.isHome ? m.homeScore : m.awayScore;
    const ga = m.isHome ? m.awayScore : m.homeScore;
    for (const b of [out[m.isHome ? 0 : 1], out[2]]) {
      b.pj++;
      b.gf += gf;
      b.ga += ga;
      if (ga === 0) b.cs++;
      // En la tabla, un partido que se decide en penales cuenta como empate.
      if (gf > ga) b.w++; else if (gf < ga) b.l++; else b.d++;
    }
  }
  return out;
}

export interface Evo {
  /** Jornadas jugadas, en orden. */
  rounds: number[];
  /** Lugar del equipo después de cada una. */
  pos: number[];
  /** Equipos de la tabla. */
  n: number;
}

/**
 * El lugar del equipo después de cada jornada, calculado con los resultados de
 * la liga (`evo` del prototipo): puntos, diferencia de goles y goles a favor.
 * Si la temporada tiene dos torneos (Apertura y Clausura), cuenta el que se juega.
 */
export function evolution(fixtures: Match[], teamId: string): Evo | null {
  const league = fixtures
    .map(m => ({ m, r: parseRound(m.roundLabel) }))
    .filter(x => x.r.kind === 'league' && x.r.number !== null && x.m.status === 'finished' && x.m.stateId === undefined);
  if (!league.length) return null;
  const phase = league[league.length - 1].r.phase;
  const gs = league.filter(x => x.r.phase === phase);
  const rounds = [...new Set(gs.map(x => x.r.number as number))].sort((a, b) => a - b);
  const ids = new Set<string>();
  for (const { m } of gs) { ids.add(m.homeTeam.id); ids.add(m.awayTeam.id); }
  if (!ids.has(teamId)) return null;
  const tb: Record<string, [number, number, number]> = {};
  for (const id of ids) tb[id] = [0, 0, 0];
  const pos: number[] = [];
  for (const r of rounds) {
    for (const { m, r: info } of gs) {
      if (info.number !== r) continue;
      const a = m.homeScore, b = m.awayScore, h = tb[m.homeTeam.id], w = tb[m.awayTeam.id];
      h[0] += a > b ? 3 : a === b ? 1 : 0;
      w[0] += b > a ? 3 : a === b ? 1 : 0;
      h[1] += a - b; w[1] += b - a;
      h[2] += a; w[2] += b;
    }
    const order = [...ids].sort((x, y) => tb[y][0] - tb[x][0] || tb[y][1] - tb[x][1] || tb[y][2] - tb[x][2]);
    pos.push(order.indexOf(teamId) + 1);
  }
  return { rounds, pos, n: ids.size };
}

/** Marcas del eje de jornadas: unas siete, y siempre la última. */
export function axisTicks(count: number): number[] {
  const step = Math.ceil(count / 7);
  const tk: number[] = [];
  for (let i = 0; i < count; i += step) tk.push(i);
  if (tk[tk.length - 1] !== count - 1) {
    if (count - 1 - tk[tk.length - 1] < step * 0.6 && tk.length > 1) tk.pop();
    tk.push(count - 1);
  }
  return tk;
}

/** Tramos del partido de las gráficas por minuto. */
export const BUCKETS = ["0-15'", "16-30'", "31-45'", "46-60'", "61-75'", "76-90'"];

/**
 * Totales por tramo en los seis tramos del prototipo. El proveedor separa lo
 * que pasa después del 90 («91-105», «106-120»): se suma al último tramo.
 */
export function sixBuckets(list: { label: string; total: number }[] | undefined): number[] {
  const out = [0, 0, 0, 0, 0, 0];
  for (const b of list ?? []) {
    const start = parseInt(b.label, 10);
    if (isNaN(start)) continue;
    out[start < 16 ? 0 : start < 31 ? 1 : start < 46 ? 2 : start < 61 ? 3 : start < 76 ? 4 : 5] += b.total || 0;
  }
  return out;
}
