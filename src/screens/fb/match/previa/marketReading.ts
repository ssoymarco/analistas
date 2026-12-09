// Lectura de los momios («Hacia dónde se inclina»): mismos cálculos que el
// prototipo. De cada mercado sale la probabilidad que le da a cada resultado,
// repartiendo el margen; nunca se nombra una casa de apuestas.
import type { OddsMarket } from '../../../../data/types';

export interface MarketReading {
  /** Local, empate y visitante, en porcentaje. */
  p: [number, number, number];
  /** Goles esperados en el partido. */
  total?: number;
  /** Marcador más probable (local, visitante). */
  score?: [number, number];
  /** Anotan los dos (%). */
  both?: number;
  /** Tres goles o más (%). */
  over25?: number;
  /** Al descanso: local, empate y visitante (%). */
  half?: [number, number, number];
}

function implied(odds: number[]): number[] {
  const inv = odds.map(o => 1 / o);
  const sum = inv.reduce((a, b) => a + b, 0);
  return inv.map(x => Math.round((1000 * x) / sum) / 10);
}

const norm = (s: string) => s.trim().toLowerCase();

function marketOf(odds: OddsMarket[], names: string[]): Map<string, number> | null {
  const m = odds.find(o => names.includes(norm(o.name)));
  if (!m) return null;
  const out = new Map<string, number>();
  for (const o of m.options) if (o.value > 1) out.set(norm(o.label), o.value);
  return out;
}

function threeWay(m: Map<string, number> | null): [number, number, number] | null {
  if (!m) return null;
  const h = m.get('home') ?? m.get('1'), x = m.get('draw') ?? m.get('x'), a = m.get('away') ?? m.get('2');
  if (!h || !x || !a) return null;
  const [ph, px, pa] = implied([h, x, a]);
  return [ph, px, pa];
}

/** Media de Poisson que da esa probabilidad de pasar de la línea de goles. */
function expectedGoals(line: number, overPct: number): number {
  let lo = 0.2, hi = 7, lam = 0;
  for (let i = 0; i < 40; i++) {
    lam = (lo + hi) / 2;
    let cdf = 0, term = Math.exp(-lam);
    for (let k = 0; k <= Math.floor(line); k++) { cdf += term; term = (term * lam) / (k + 1); }
    if (1 - cdf < overPct / 100) lo = lam; else hi = lam;
  }
  return Math.round(lam * 10) / 10;
}

export function readMarket(odds: OddsMarket[] | undefined): MarketReading | null {
  if (!odds || !odds.length) return null;
  const p = threeWay(marketOf(odds, ['match winner', 'fulltime result', 'full time result', '1x2']));
  if (!p) return null;
  const out: MarketReading = { p };

  const ou = marketOf(odds, ['goals over/under', 'over/under']);
  if (ou) {
    let best: [number, number] | null = null;
    for (const [label, over] of ou) {
      if (!label.startsWith('over ')) continue;
      const line = label.slice(5);
      const under = ou.get(`under ${line}`);
      if (!under || !isFinite(Number(line))) continue;
      const po = implied([over, under])[0];
      if (line === '2.5') out.over25 = po;
      if (!best || Math.abs(po - 50) < Math.abs(best[1] - 50)) best = [Number(line), po];
    }
    if (best) out.total = expectedGoals(best[0], best[1]);
  }

  const bt = marketOf(odds, ['both teams score', 'both teams to score']);
  const yes = bt?.get('yes'), no = bt?.get('no');
  if (yes && no) out.both = implied([yes, no])[0];

  const exact = marketOf(odds, ['exact score', 'correct score']);
  if (exact && exact.size) {
    const top = [...exact].sort((a, b) => a[1] - b[1])[0][0].split(/[:\-–]/).map(n => Number(n.trim()));
    if (top.length === 2 && top.every(n => Number.isInteger(n))) out.score = [top[0], top[1]];
  }

  const half = threeWay(marketOf(odds, ['first half winner', 'half time result', 'halftime result']));
  if (half) out.half = half;
  return out;
}
