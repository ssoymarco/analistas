// Cálculos de la pestaña Resumen / En vivo, portados del prototipo (`fb.js`):
// lectura de las estadísticas del partido, dominio y mezcla de colores.
import type { MatchDetail, PressureSample } from '../../../../data/types';

// ── Estadísticas ─────────────────────────────────────────────────────────────
// El servidor escribe cada estadística con un rótulo fijo en español; solo
// aparecen las que el partido trae.
export const STAT = {
  possession: 'Posesión',
  xg: 'Goles esperados (xG)',
  shots: 'Total remates',
  onTarget: 'Remates al arco',
  offTarget: 'Remates fuera',
  blocked: 'Remates bloqueados',
  insideBox: 'Remates dentro del área',
  corners: 'Saques de esquina',
  passes: 'Pases totales',
} as const;

export type StatPair = { home: number; away: number };
export type StatMap = Map<string, StatPair>;

export function statMap(detail: MatchDetail | null): StatMap {
  const m: StatMap = new Map();
  for (const cat of detail?.statistics ?? []) {
    for (const s of cat.stats ?? []) {
      if (!m.has(s.label) && Number.isFinite(s.home) && Number.isFinite(s.away)) m.set(s.label, { home: s.home, away: s.away });
    }
  }
  return m;
}

// ── Dominio ──────────────────────────────────────────────────────────────────
// Pesos del prototipo: remates al arco 3, dentro del área 2, remates 1,
// tiros de esquina 1.2, goles esperados 6 y pases 0.04.
const W = { sog: 3, sib: 2, sh: 1, ck: 1.2, xg: 6, pa: 0.04 } as const;
type CountKey = keyof typeof W;

export function weightedCounts(c: NonNullable<PressureSample['c']>, side: 0 | 1): number {
  let s = 0;
  for (const k of Object.keys(W) as CountKey[]) {
    const v = c[k];
    if (Array.isArray(v) && Number.isFinite(v[side])) s += v[side] * W[k];
  }
  return s;
}

/** Porcentaje de dominio del local (0-100), o `null` si no hay con qué calcularlo. */
export function dominance(stats: StatMap, series?: PressureSample[]): number | null {
  const of = (side: 'home' | 'away') =>
    W.sog * (stats.get(STAT.onTarget)?.[side] ?? 0) +
    W.sib * (stats.get(STAT.insideBox)?.[side] ?? 0) +
    W.sh * (stats.get(STAT.shots)?.[side] ?? 0) +
    W.ck * (stats.get(STAT.corners)?.[side] ?? 0) +
    W.xg * (stats.get(STAT.xg)?.[side] ?? 0) +
    W.pa * (stats.get(STAT.passes)?.[side] ?? 0);
  let a = stats.size ? of('home') : 0;
  let b = stats.size ? of('away') : 0;
  if (!(a + b)) {
    // Sin estadísticas del partido: la última lectura en vivo trae los mismos conteos.
    const last = [...(series ?? [])].reverse().find(p => p?.c && Object.keys(p.c).length > 0);
    if (last?.c) { a = weightedCounts(last.c, 0); b = weightedCounts(last.c, 1); }
  }
  return a + b ? Math.round((100 * a) / (a + b)) : null;
}

// ── Colores ──────────────────────────────────────────────────────────────────
function rgbOf(c: string): [number, number, number] | null {
  const s = c.trim();
  if (s[0] === '#') {
    const h = s.length === 4 ? s.slice(1).split('').map(x => x + x).join('') : s.slice(1, 7);
    const n = parseInt(h, 16);
    return Number.isFinite(n) ? [n >> 16, (n >> 8) & 255, n & 255] : null;
  }
  const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** `color-mix(in srgb, a pct%, b)` del prototipo. */
export function mixColor(a: string, pct: number, b: string): string {
  const x = rgbOf(a);
  const y = rgbOf(b);
  if (!x || !y) return a;
  const p = pct / 100;
  const ch = (i: number) => Math.round(x[i] * p + y[i] * (1 - p));
  return `rgb(${ch(0)},${ch(1)},${ch(2)})`;
}

/** El color con transparencia (`color-mix(in srgb, c pct%, transparent)`). */
export function alphaColor(c: string, alpha: number): string {
  const x = rgbOf(c);
  return x ? `rgba(${x[0]},${x[1]},${x[2]},${alpha})` : c;
}

/** Un decimal, como `f1` del prototipo: 9.81 → «9.8». */
export const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
