// Perfil de jugador (v2): los datos como los pinta la pantalla, con los mismos
// nombres cortos que usa el prototipo (docs/prototipos/f1/fbp.js, `tot`).
import type { Match } from '../../../data/types';

/** G portero · D defensa · M mediocampista · F delantero. */
export type PosKey = 'G' | 'D' | 'M' | 'F';

/** Cifras de una competencia (o la suma de varias). */
export interface Totals {
  /** Partidos, de titular y minutos. */
  ap: number; st: number; min: number;
  /** Calificación promedio (null si no hay). */
  rt: number | null;
  g: number; a: number;
  /** Remates y remates al arco. */
  sh: number; so: number;
  /** Pases, pases clave y precisión de pase en % (null si no hay). */
  pa: number; kp: number; acc: number | null;
  /** Entradas e intercepciones. */
  tk: number; ic: number;
  /** Duelos y duelos ganados; regates intentados y logrados. */
  du: number; dw: number; da: number; ds: number;
  /** Faltas recibidas y cometidas; amarillas y rojas. */
  fd: number; fc: number; yc: number; rc: number;
  /** Penales anotados y fallados. */
  ps: number; pm: number;
  /** Atajadas y goles recibidos (porteros). */
  sv: number; gc: number;
  /** Veces que entró de cambio. */
  in: number;
}

/** Una competencia de la temporada en curso. */
export interface CompRow extends Totals {
  leagueId: string;
  league: string;
  leagueLogo: string;
}

/** Un partido que jugó, con sus cifras (hoy la app no las guarda por jugador: la lista llega vacía). */
export interface LogEntry {
  matchId: string;
  /** Inicio del partido, en segundos. */
  ts: number;
  leagueId: string;
  league: string;
  rival: string;
  rivalLogo: string;
  /** Goles de su equipo y del rival. */
  gf: number; ga: number;
  result: 'G' | 'E' | 'P';
  minutes: number;
  rating: number | null;
  goals: number;
  assists: number;
  /** El partido, para abrirlo al tocar. */
  match?: Match;
}

/** Una temporada anterior con un equipo. */
export interface HistRow {
  /** «2025/26» o «2025». */
  label: string;
  team: string;
  ap: number; g: number; a: number;
  rt: number | null;
}

/** Un paso de su carrera: el equipo y cuándo llegó. */
export interface CareerStep {
  year: string;
  team: string;
  /** «Llegó de … · tipo» cuando hay traspasos; si no, los años que estuvo. */
  detail: string;
}

/** Un título, con cuántas veces lo ganó. */
export interface Trophy {
  name: string;
  seasons: string[];
  count: number;
}

/** Una lesión o ausencia. */
export interface Absence {
  type: string;
  /** Fecha de inicio «2025-07-16». */
  from: string | null;
  days: number | null;
}

export interface PlayerProfile {
  id: number;
  name: string;
  fullName: string;
  photo: string;
  number: number | null;
  pos: PosKey | null;
  injured: boolean;
  age: number | null;
  /** «2002-09-08». */
  birthDate: string | null;
  country: string | null;
  birthPlace: string | null;
  heightCm: number | null;
  weightKg: number | null;
  team: { id: number; name: string; logo: string } | null;
  /** Color del equipo: anillo de la foto, barras y aros. */
  color: string;
  rows: CompRow[];
  log: LogEntry[];
  hist: HistRow[];
  career: CareerStep[];
  trophies: Trophy[];
  absences: Absence[];
}

const KEYS = ['ap', 'st', 'min', 'g', 'a', 'sh', 'so', 'pa', 'kp', 'tk', 'ic', 'du', 'dw', 'da', 'ds', 'fd', 'fc', 'yc', 'rc', 'ps', 'pm', 'sv', 'gc', 'in'] as const;

/** Suma de las competencias (todas, o una). La calificación se promedia por partidos y la precisión por pases. */
export function totals(rows: CompRow[], leagueId: string | 'all' = 'all', log: LogEntry[] = []): Totals {
  const list = leagueId === 'all' ? rows : rows.filter(r => r.leagueId === leagueId);
  const out = { rt: null, acc: null } as Totals;
  for (const k of KEYS) out[k] = list.reduce((s, r) => s + (r[k] || 0), 0);
  const rated = list.filter(r => r.rt && r.ap);
  const games = rated.reduce((s, r) => s + r.ap, 0);
  if (games) out.rt = rated.reduce((s, r) => s + (r.rt as number) * r.ap, 0) / games;
  // Con su partido a partido, la calificación es el promedio de esos partidos (así lo hace el prototipo).
  const played = log.filter(o => o.rating && (leagueId === 'all' || o.leagueId === leagueId));
  if (played.length) out.rt = played.reduce((s, o) => s + (o.rating as number), 0) / played.length;
  const passed = list.filter(r => r.acc && r.pa);
  const passes = passed.reduce((s, r) => s + r.pa, 0);
  if (passes) out.acc = Math.round(passed.reduce((s, r) => s + (r.acc as number) * r.pa, 0) / passes);
  return out;
}

/** Un decimal, como el prototipo («7.1»). */
export const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

/** Porcentaje entero de a sobre b; null si b es 0. */
export const pc = (a: number, b: number) => (b ? Math.round((100 * a) / b) : null);
