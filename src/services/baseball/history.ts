// Temporadas anteriores de béisbol (`bbh.js` del prototipo). Las tablas, la postemporada y
// los números de cada temporada terminada vienen ya armados y comprobados contra las tablas
// oficiales (`bbh_prep.py` del prototipo: nombres de entonces, juegos dados por ganados,
// formatos de cada año). Van dentro de la app: no cambian y no gastan consultas.
// MLB: 2015-2018 y 2020-2025 (a las demás les faltan juegos en el proveedor); LMB: 2021-2025;
// LMP: 2019-20 a 2025-26.
import type { BbLeagueKey } from './read';
import IDX from '../../data/bbh/index.json';

/** [año, etiqueta, id del campeón, nombre del campeón, ¿escudo de entonces?] */
export type BbhEntry = [number, string, number, string, number];

const FILES: Record<string, () => unknown> = {
  'mlb:2025': () => require('../../data/bbh/mlb_2025.json'),
  'mlb:2024': () => require('../../data/bbh/mlb_2024.json'),
  'mlb:2023': () => require('../../data/bbh/mlb_2023.json'),
  'mlb:2022': () => require('../../data/bbh/mlb_2022.json'),
  'mlb:2021': () => require('../../data/bbh/mlb_2021.json'),
  'mlb:2020': () => require('../../data/bbh/mlb_2020.json'),
  'mlb:2018': () => require('../../data/bbh/mlb_2018.json'),
  'mlb:2017': () => require('../../data/bbh/mlb_2017.json'),
  'mlb:2016': () => require('../../data/bbh/mlb_2016.json'),
  'mlb:2015': () => require('../../data/bbh/mlb_2015.json'),
  'lmb:2025': () => require('../../data/bbh/lmb_2025.json'),
  'lmb:2024': () => require('../../data/bbh/lmb_2024.json'),
  'lmb:2023': () => require('../../data/bbh/lmb_2023.json'),
  'lmb:2022': () => require('../../data/bbh/lmb_2022.json'),
  'lmb:2021': () => require('../../data/bbh/lmb_2021.json'),
  'lmp:2025': () => require('../../data/bbh/lmp_2025.json'),
  'lmp:2024': () => require('../../data/bbh/lmp_2024.json'),
  'lmp:2023': () => require('../../data/bbh/lmp_2023.json'),
  'lmp:2022': () => require('../../data/bbh/lmp_2022.json'),
  'lmp:2021': () => require('../../data/bbh/lmp_2021.json'),
  'lmp:2020': () => require('../../data/bbh/lmp_2020.json'),
  'lmp:2019': () => require('../../data/bbh/lmp_2019.json'),
};

/** Equipo como era esa temporada: [nombre completo, corto, siglas, 1 si su escudo de hoy no le corresponde, liga o zona, división]. */
export type BbhTeam = [string, string, string, number, string, string];

export interface BbhStand {
  t: number; w: number; l: number; rf: number; ra: number; hw: number; hl: number; aw: number; al: number;
  h: number; hn: number; e: number; sho: number; r1w: number; r1l: number; n: number;
}
export interface BbhGame { id: number; ts: number; a: number; h: number; as: number; hs: number; x: number }
export interface BbhSeries { k: string; cf: string; a: number; b: number; wa: number; wb: number; win: number; gs: BbhGame[] }
export interface BbhHalf { a: number; b: number; r: Array<{ t: number; w: number; l: number; rf: number; ra: number; pts: number }> }
export interface BbhNums {
  n: number; r: number; h: number; hn: number; hw: number; one: number; ext: number; sho: number; wo: number;
  ni: number; first: number; come: number; inn: number[];
}
export interface BbhSeason {
  y: number; lbl?: string; n: number; nq: number; wc: number; nj?: number; nota?: string; ch: number;
  T: Record<string, BbhTeam>;
  C: Record<string, number[]>;
  PT?: Record<string, [number, number]>;
  st: Record<string, BbhStand>;
  seed: Record<string, number>;
  po: BbhSeries[];
  v?: BbhHalf[];
  nu: BbhNums;
}

/** Las temporadas anteriores que se ofrecen, de la más nueva a la más vieja. */
export function bbhSeasons(k: BbLeagueKey): BbhEntry[] {
  return ((IDX as unknown as Record<string, BbhEntry[]>)[k] ?? []);
}

export function bbhEntry(k: BbLeagueKey, y: string | number): BbhEntry | null {
  return bbhSeasons(k).find(e => String(e[0]) === String(y)) ?? null;
}

const cache = new Map<string, BbhSeason>();

/** Una temporada anterior, ya lista para pintar (`prep`). */
export function bbhSeason(k: BbLeagueKey, y: string | number): BbhSeason | null {
  const id = `${k}:${y}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const f = FILES[id];
  if (!f) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = f() as any;
  const st: Record<string, BbhStand> = {};
  for (const t in d.ST) {
    const r = d.ST[t];
    st[t] = { t: +t, w: r[0], l: r[1], rf: r[2], ra: r[3], hw: r[4], hl: r[5], aw: r[6], al: r[7], h: r[8], hn: r[9], e: r[10], sho: r[11], r1w: r[12], r1l: r[13], n: r[0] + r[1] };
  }
  const seed: Record<string, number> = {};
  for (const cf in d.C) (d.C[cf] as number[]).forEach((t, n) => { seed[t] = n + 1; });
  const po: BbhSeries[] = (d.PO as unknown[][]).map(p => ({
    k: p[0] as string, cf: p[1] as string, a: p[2] as number, b: p[3] as number, wa: p[4] as number, wb: p[5] as number,
    win: (p[4] as number) > (p[5] as number) ? (p[2] as number) : (p[3] as number),
    gs: (p[6] as number[][]).map(g => ({ id: g[0], ts: g[1], a: g[2], h: g[3], as: g[4], hs: g[5], x: g[6] })),
  }));
  const v: BbhHalf[] | undefined = d.V?.map((x: { a: number; b: number; r: number[][] }) => ({
    a: x.a, b: x.b, r: x.r.map(r => ({ t: r[0], w: r[1], l: r[2], rf: r[3], ra: r[4], pts: r[5] })),
  }));
  const N = d.N;
  const nu: BbhNums = { n: N[0], r: N[1], h: N[2], hn: N[3], hw: N[4], one: N[5], ext: N[6], sho: N[7], wo: N[8], ni: N[9], first: N[10], come: N[11], inn: N[12] };
  const out: BbhSeason = { y: d.y, lbl: d.lbl, n: d.n, nq: d.nq, wc: d.wc, nj: d.nj, nota: d.nota, ch: d.ch, T: d.T, C: d.C, PT: d.PT, st, seed, po, v, nu };
  cache.set(id, out);
  return out;
}
