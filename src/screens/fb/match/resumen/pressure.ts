// La onda del índice de presión, minuto a minuto (prototipo: `wave` de `fb.js`
// y el cálculo de su preparación de datos).
//
// El servidor guarda lecturas del partido en vivo con los conteos ACUMULADOS de
// cada equipo (remates al arco, dentro del área, remates, tiros de esquina,
// goles esperados y pases). De ahí sale, para cada minuto, cuánto sumó cada
// uno; el valor del minuto es la media de los últimos 6 (pesando más los
// recientes) de la diferencia entre ambos, y se dibuja su raíz respecto al
// máximo del partido: positivo = local (arriba), negativo = visitante (abajo).
import type { PressureSample } from '../../../../data/types';
import { weightedCounts } from './calc';

export interface Wave {
  /** Primer minuto con valor. */
  start: number;
  /** Último minuto con valor. */
  last: number;
  /** Valor de cada minuto de `start` a `last`, en [-1, 1]. */
  values: number[];
}

export function buildWave(series: PressureSample[] | undefined, endMinute: number): Wave | null {
  if (!series?.length) return null;
  const top = endMinute > 0 ? endMinute : 200;

  // Una lectura por minuto (la última manda), en orden.
  const byMinute = new Map<number, PressureSample>();
  for (const p of series) {
    if (!p || !Number.isFinite(p.minute)) continue;
    const m = Math.round(p.minute);
    if (m <= 0 || m > top) continue;
    byMinute.set(m, p);
  }
  let pts = [...byMinute.entries()].sort((a, b) => a[0] - b[0]).map(([m, p]) => ({ m, p }));
  if (pts.length < 3) return null;

  // Lecturas viejas no traen conteos, solo el reparto acumulado: se aproxima como reparto × minuto.
  const withCounts = pts.filter(x => x.p.c && Object.keys(x.p.c).length > 0);
  const exact = withCounts.length >= 3 && withCounts.length >= pts.length * 0.6;
  if (exact) pts = withCounts;

  const total = (x: { m: number; p: PressureSample }): [number, number] => {
    if (exact) return [weightedCounts(x.p.c!, 0), weightedCounts(x.p.c!, 1)];
    const share = Math.max(0, Math.min(100, Number(x.p.home) || 50)) / 100;
    return [share * x.m, (1 - share) * x.m];
  };

  // Si se empezó a medir con el partido avanzado, lo anterior no se reparte: no se sabe cuándo pasó.
  const late = pts[0].m > 10;
  const cum: Array<{ m: number; h: number; a: number }> = [];
  if (late) { const [h, a] = total(pts[0]); cum.push({ m: pts[0].m, h, a }); } else cum.push({ m: 0, h: 0, a: 0 });
  for (const x of late ? pts.slice(1) : pts) {
    const [h, a] = total(x);
    const prev = cum[cum.length - 1];
    cum.push({ m: x.m, h: Math.max(h, prev.h), a: Math.max(a, prev.a) }); // los conteos solo crecen
  }

  const start = cum[0].m + 1;
  const last = cum[cum.length - 1].m;
  if (last - start < 2) return null;

  // Lo que sumó cada uno en cada minuto (entre dos lecturas se reparte parejo).
  const n = last - start + 1;
  const diff = new Array<number>(n).fill(0);
  for (let i = 1; i < cum.length; i++) {
    const p = cum[i - 1];
    const c = cum[i];
    const span = c.m - p.m;
    if (span <= 0) continue;
    const per = (c.h - p.h - (c.a - p.a)) / span;
    for (let m = p.m + 1; m <= c.m; m++) diff[m - start] = per;
  }

  // Media de los últimos 6 minutos, con más peso a los recientes.
  const net = diff.map((_, i) => {
    let s = 0;
    let k = 0;
    for (let j = Math.max(0, i - 5); j <= i; j++) {
      const q = 1 + (j - (i - 5)) * 0.25;
      s += q * diff[j];
      k += q;
    }
    return k ? s / k : 0;
  });
  const mx = Math.max(...net.map(Math.abs));
  const values = net.map(v => (mx > 0 ? Math.sign(v) * Math.sqrt(Math.abs(v) / mx) : 0));
  return { start, last, values };
}

/** Tendencia de los últimos 8 minutos: > 0 aprieta el local, < 0 el visitante. */
export function trend(w: Wave): number {
  const lastVals = w.values.slice(-8);
  return lastVals.reduce((a, x) => a + x, 0) / Math.max(1, lastVals.length);
}
