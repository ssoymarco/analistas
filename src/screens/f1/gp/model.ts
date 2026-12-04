// Cuentas de la pantalla del Gran Premio, las mismas del prototipo
// (docs/prototipos/f1/app.js): estado de cada sesión y del fin de semana, el
// Gran Premio «de la semana», el campeonato a cualquier fecha (antes y después
// de este Gran Premio), diferencias, mejores tiempos y las preguntas de las
// Predicciones.
//
// Todo sale de `f1_season/{año}` y `f1_gp/{gpId}` (services/f1/read.ts).
import {
  F1_POINTS,
  parseRaceLine,
  type F1Driver,
  type F1GpDoc,
  type F1GpRow,
  type F1QualiRow,
  type F1ResultRow,
  type F1SeasonDoc,
  type F1SessionDoc,
  type F1SessionKind,
  type F1SessionRef,
  type F1Team,
} from '../../../services/f1/types';

export type SesState = 'sched' | 'live' | 'done' | 'canc';
export type GpState = 'canc' | 'live' | 'done' | 'on' | 'week' | 'future';
type AnySession = Pick<F1SessionRef, 'k' | 'd' | 'st' | 'end'>;

export const startOf = (s: Pick<F1SessionRef, 'd'>) => Date.parse(s.d);
export const endOf = (s: Pick<F1SessionRef, 'end'>) => s.end * 1000;

/**
 * Estado de una sesión: cancelada; en vivo o terminada si el servidor ya lo
 * dice; si no, por la hora (como `stt` del prototipo).
 */
export function stt(s: AnySession, t: number): SesState {
  if (s.st === 'canc') return 'canc';
  if (s.st === 'live' || s.st === 'done') return s.st;
  return t < startOf(s) ? 'sched' : t < endOf(s) ? 'live' : 'done';
}

export const raceOf = <S extends { k: F1SessionKind }>(ss: S[]) => ss.find(s => s.k === 'race');

/** El Gran Premio «de la semana»: el primero cuya carrera terminó hace menos de 36 h o aún no se corre. */
export function currentGpId(season: F1SeasonDoc, t: number): string | null {
  const rs = season.gps.filter(g => !g.x);
  const cur = rs.find(g => { const r = raceOf(g.s); return r ? endOf(r) + 36 * 3600e3 > t : false; }) ?? rs[rs.length - 1];
  return cur?.id ?? null;
}

export function gpState(gp: { x?: true; s: AnySession[] }, isCurrent: boolean, t: number): GpState {
  if (gp.x) return 'canc';
  const st = gp.s.map(s => stt(s, t));
  if (st.includes('live')) return 'live';
  if (st.every(x => x === 'done')) return 'done';
  if (st.some(x => x === 'done')) return 'on';
  return isCurrent ? 'week' : 'future';
}

// ── Renglones de una sesión ───────────────────────────────────────────────

/** Renglón común de cualquier tabla (carrera, sprint, práctica o clasificación). */
export interface Row {
  d: string;
  t: string | null;
  p: number;
  o?: 'DNF' | 'DNS' | 'DSQ';
}

export const isQuali = (k: F1SessionKind) => k === 'q' || k === 'sq';
export const rowsOf = (s: F1SessionDoc): Row[] => (isQuali(s.k) ? s.Q ?? [] : s.R ?? []);
export const hasRes = (s: F1SessionDoc | undefined, t: number): s is F1SessionDoc =>
  !!s && stt(s, t) === 'done' && rowsOf(s).length > 0;
export const nextSession = <S extends AnySession>(ss: S[], t: number) => ss.find(s => stt(s, t) === 'sched');
export const lastDone = (ss: F1SessionDoc[], t: number) => [...ss].reverse().find(s => hasRes(s, t));

/** Renglones compactos de la temporada («id,escudería,lugar,DNF,salida,vueltas»). */
export const parseLines = (lines: string[]) => lines.map(parseRaceLine);

export const out = (r: { o?: string }) => !!r.o;
export const ptsOf = (k: F1SessionKind, r: Row) => (out(r) ? 0 : F1_POINTS[k]?.[r.p - 1] ?? 0);

/**
 * Diferencia con el ganador (`gapOf` del prototipo): «+0.639» con los segundos
 * que da el servidor, «+1 vuelta» / «+2 vueltas» con las vueltas perdidas, o el
 * texto tal cual. `lapWord(uno)` da «vuelta» / «vueltas».
 */
export function gapOf(rows: F1ResultRow[], r: F1ResultRow, lapWord: (one: boolean) => string): string {
  if (r !== rows[0]) {
    if (r.gs != null) return '+' + r.gs.toFixed(3);
    if (r.gl) return `+${r.gl} ${lapWord(r.gl === 1)}`;
  }
  return r.tm ?? '';
}

/** Mejor tiempo de la sesión: el del primero (en carrera sin décimas). */
export function bestOf(s: F1SessionDoc): string {
  if (isQuali(s.k)) { const q = (s.Q ?? [])[0]; return q ? q.q3 || q.q2 || q.q1 || '' : ''; }
  return ((s.R ?? [])[0]?.tm ?? '').replace(/(\d+:\d+:\d+)\.\d+$/, '$1');
}

// ── Campeonato a cualquier fecha ─────────────────────────────────────────

export interface TEntry { id: string; t: string | null; pts: number; wins: number; pos: number; o: number }
export interface TTable { d: TEntry[]; t: TEntry[]; left: number; leftT: number; races: number }

/** El campeonato con los resultados hasta el instante `t` (`tableAt` del prototipo). */
export function tableAt(season: F1SeasonDoc, t: number): TTable {
  const d = new Map<string, TEntry>();
  const tm = new Map<string, TEntry>();
  (season.official?.d ?? []).forEach((id, i) => d.set(id, { id, t: null, pts: 0, wins: 0, pos: 0, o: i }));
  (season.official?.t ?? []).forEach((id, i) => tm.set(id, { id, t: null, pts: 0, wins: 0, pos: 0, o: i }));
  let left = 0, leftT = 0, races = 0;
  for (const g of season.gps) {
    if (g.x) continue;
    for (const s of g.s) {
      const P = F1_POINTS[s.k];
      if (!P || (s.k !== 'race' && s.k !== 'spr')) continue;
      const lines = season.res?.[g.id]?.[s.k];
      if (t < endOf(s) || !lines?.length) { left += P[0]; leftT += P[0] + P[1]; if (s.k === 'race') races++; continue; }
      for (const line of lines) {
        const r = parseRaceLine(line);
        let e = d.get(r.d);
        if (!e) { e = { id: r.d, t: null, pts: 0, wins: 0, pos: 0, o: 1000 + d.size }; d.set(r.d, e); }
        if (r.t) e.t = r.t;
        const p = r.o ? 0 : P[r.p - 1] ?? 0;
        e.pts += p;
        if (r.p === 1 && !r.o && s.k === 'race') e.wins++;
        if (r.t && tm.has(r.t)) tm.get(r.t)!.pts += p;
      }
    }
  }
  const by = (a: TEntry, b: TEntry) => b.pts - a.pts || b.wins - a.wins || a.o - b.o;
  const tab: TTable = { d: [...d.values()].filter(e => e.t || e.pts).sort(by), t: [...tm.values()].sort(by), left, leftT, races };
  tab.d.forEach((e, i) => { e.pos = i + 1; });
  tab.t.forEach((e, i) => { e.pos = i + 1; });
  return tab;
}

export const beforeGP = (season: F1SeasonDoc, gp: F1GpDoc) => tableAt(season, startOf(gp.s[0]) - 1);
export function afterGP(season: F1SeasonDoc, gp: F1GpDoc, now: number) {
  const race = raceOf(gp.s);
  return tableAt(season, Math.min(now, race ? endOf(race) + 1 : now));
}

// ── Nombres ──────────────────────────────────────────────────────────────

export interface Book {
  driver: (id: string) => F1Driver;
  team: (id: string | null) => F1Team | null;
  color: (teamId: string | null | undefined) => string;
}

const NO_DRIVER: F1Driver = { n: '?', s: '?', a: '?', cc: null, num: null, img: null, t: null };

/** Pilotos y escuderías de la temporada; los que ya no corren salen de `hd` del Gran Premio. */
export function makeBook(season: F1SeasonDoc, gp: F1GpDoc | null): Book {
  return {
    driver: id => season.drivers[id] ?? (gp?.hd?.[id] ? { ...NO_DRIVER, ...gp.hd[id], a: gp.hd[id].s.slice(0, 3).toUpperCase() } : { ...NO_DRIVER, n: id, s: id }),
    team: id => (id ? season.teams[id] ?? null : null),
    color: id => (id && season.teams[id]?.c) || '#64748b',
  };
}

// ── Predicciones ─────────────────────────────────────────────────────────

export interface Question {
  k: 'win' | 'pole' | 'pts' | 'fl';
  closes: number;
  /** [clave, grande, chico]: abreviatura y apellido, «Otro / piloto» o «Sí / No». */
  opts: Array<[string, string, string]>;
  pct: number[];
  ans: string | null;
  /** Para «¿X termina en los puntos?». */
  who?: string;
}

/**
 * Las tres preguntas del prototipo (`questions`): quién gana, quién hace la
 * pole y, si sigues a un piloto, si termina en los puntos (si no, quién marca
 * la vuelta rápida). Las opciones son los tres primeros del campeonato antes
 * del Gran Premio y «Otro piloto».
 */
export function questions(
  season: F1SeasonDoc,
  gp: F1GpDoc,
  book: Book,
  followed: string[],
  now: number,
  other: [string, string],
  yesNo: [[string, string], [string, string]],
): Question[] {
  const b = beforeGP(season, gp).d.filter(e => e.t);
  const top = b.slice(0, 3).map(e => [e.id, book.driver(e.id).a, book.driver(e.id).s] as [string, string, string]);
  const oth: [string, string, string] = ['o', other[0], other[1]];
  const race = raceOf(gp.s);
  const q = gp.s.find(s => s.k === 'q');
  const raceRes = hasRes(race, now) ? race!.R ?? [] : null;
  const mineId = followed.find(id => b.some(e => e.id === id));
  const qs: Question[] = [];
  if (race) qs.push({ k: 'win', closes: startOf(race), opts: [...top, oth], pct: [41, 27, 18, 14], ans: raceRes ? raceRes[0].d : null });
  if (q) qs.push({ k: 'pole', closes: startOf(q), opts: [...top, oth], pct: [38, 26, 20, 16], ans: hasRes(q, now) ? (q.Q ?? [])[0]?.d ?? null : null });
  if (race && mineId) {
    const r = raceRes?.find(x => x.d === mineId);
    qs.push({
      k: 'pts', who: book.driver(mineId).s, closes: startOf(race),
      opts: [['si', yesNo[0][0], yesNo[0][1]], ['no', yesNo[1][0], yesNo[1][1]]], pct: [34, 66],
      ans: r ? (ptsOf('race', r) ? 'si' : 'no') : null,
    });
  } else if (race) {
    qs.push({ k: 'fl', closes: startOf(race), opts: [...top, oth], pct: [35, 29, 19, 17], ans: raceRes && race.fl ? race.fl.d : null });
  }
  return qs;
}

// ── Varios ───────────────────────────────────────────────────────────────

/** Curvas del trazado (la más alta numerada). */
export function turnsOf(track: { c: Array<[string, ...number[]]> } | undefined): number | null {
  return track && track.c.length ? Math.max(...track.c.map(c => parseInt(c[0], 10))) : null;
}

/** «19–21 nov» o «28 nov–1 dic». */
export function rangeText(ss: Array<Pick<F1SessionRef, 'd'>>, months: string[]): string {
  if (!ss.length) return '';
  const a = new Date(ss[0].d), b = new Date(ss[ss.length - 1].d);
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()}–${b.getDate()} ${months[b.getMonth()]}`
    : `${a.getDate()} ${months[a.getMonth()]}–${b.getDate()} ${months[b.getMonth()]}`;
}

/** Cuenta regresiva: «3 d 04 h 12 min» o «04:12:09». */
export function cdText(ms: number, soon: string): string {
  if (ms <= 0) return soon;
  const z = (n: number) => String(n).padStart(2, '0');
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d} d ${z(h)} h ${z(m)} min` : `${z(h)}:${z(m)}:${z(s % 60)}`;
}

export const km = (x: number | null | undefined) => (x == null ? '—' : String(Math.round(x * 10) / 10));

export type { F1GpRow, F1QualiRow };
