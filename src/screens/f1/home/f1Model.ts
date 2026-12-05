// Cuentas del inicio de Motor, iguales a las del prototipo (docs/prototipos/f1/app.js):
// el estado de cada sesión y de cada Gran Premio según la hora, el Gran Premio
// «de la semana», la temporada terminada, el campeonato a cualquier momento
// (`tableAt`), lo que está en juego (`split`), las encuestas (`questions`) y
// por qué un Gran Premio entra en Favoritos (`f1Why` / `f1Shown`).
//
// Todo sale de `f1_season/{año}` (calendario, resultados compactos, orden
// oficial) y, para el Gran Premio que se ve, de `f1_gp/{gpId}` (tablas
// completas). Sin textos: los arma f1Labels.ts.
import {
  F1_POINTS,
  parseQualiLine,
  parseRaceLine,
  pointsOf,
  type F1GpDoc,
  type F1GpRow,
  type F1SeasonDoc,
  type F1SessionDoc,
  type F1SessionKind,
  type F1SessionRef,
} from '../../../services/f1/types';

/** Una sesión: la del calendario o la del documento del Gran Premio (con sus tablas). */
export type F1Ses = F1SessionRef & Partial<Pick<F1SessionDoc, 'R' | 'Q' | 'fl' | 'fast' | 'dist'>>;
export type SesState = 'sched' | 'live' | 'done' | 'canc';
export type GpState = 'live' | 'done' | 'on' | 'week' | 'future' | 'canc';

/** Una fila de resultado común a carrera, sprint, clasificación y práctica. */
export interface F1Row {
  d: string;
  t: string | null;
  p: number;
  /** Tiempo (carrera, sprint, práctica) o el mejor de la clasificación. */
  tm: string | null;
  l: number | null;
  g: number | null;
  o: '' | 'DNF' | 'DNS' | 'DSQ';
}

export const startMs = (s: { d: string }) => Date.parse(s.d);
export const endMs = (s: { end: number }) => s.end * 1000;

/**
 * Estado de una sesión a la hora `t` (`stt`). Antes de su hora está por
 * empezar y después de su fin terminó, como en el prototipo; el servidor manda
 * cuando dice que está en vivo o cancelada.
 */
export function stt(s: F1SessionRef, t: number): SesState {
  if (s.st === 'canc') return 'canc';
  if (t < startMs(s)) return 'sched';
  if (s.st === 'live') return 'live';
  if (s.st === 'done') return 'done';
  return t < endMs(s) ? 'live' : 'done';
}

/** Las filas de resultado de una sesión (`s.R` del prototipo). */
export function rowsOf(s: F1Ses | undefined): F1Row[] {
  if (!s) return [];
  if (s.Q?.length) return s.Q.map(r => ({ d: r.d, t: r.t, p: r.p, tm: r.q3 || r.q2 || r.q1, l: null, g: null, o: '' as const }));
  return (s.R ?? []).map(r => ({ d: r.d, t: r.t, p: r.p, tm: r.tm, l: r.l, g: r.g ?? null, o: r.o ?? '' }));
}

export const hasRes = (s: F1Ses | undefined, t: number) => !!s && stt(s, t) === 'done' && rowsOf(s).length > 0;
export const out = (r: Pick<F1Row, 'o'>) => !!r.o;
export const raceOf = <S extends F1SessionRef>(g: { s: S[] }) => g.s.find(x => x.k === 'race');
export const qualiOf = <S extends F1SessionRef>(g: { s: S[] }) => g.s.find(x => x.k === 'q');
export const rounds = (sd: F1SeasonDoc) => sd.gps.filter(g => !g.x);
export const nextSession = <S extends F1SessionRef>(g: { s: S[] }, t: number) => g.s.find(x => stt(x, t) === 'sched');
export function lastDone(g: { s: F1Ses[] }, t: number): F1Ses | undefined {
  return [...g.s].reverse().find(x => hasRes(x, t));
}

/** El Gran Premio «de la semana»: el primero cuya carrera terminó hace menos de 36 horas o aún no se corre. */
export function currentGP(sd: F1SeasonDoc, t: number): F1GpRow {
  const rs = rounds(sd);
  return rs.find(g => { const r = raceOf(g); return !!r && endMs(r) + 36 * 3600e3 > t; }) ?? rs[rs.length - 1];
}

export function gpState(sd: F1SeasonDoc, g: { id: string; x?: true; s: F1SessionRef[] }, t: number): GpState {
  if (g.x) return 'canc';
  const st = g.s.map(x => stt(x, t));
  if (st.includes('live')) return 'live';
  if (st.every(x => x === 'done')) return 'done';
  if (st.some(x => x === 'done')) return 'on';
  return g.id === currentGP(sd, t).id ? 'week' : 'future';
}

/** Toda carrera terminó hace más de 36 horas. */
export function seasonOver(sd: F1SeasonDoc, t: number): boolean {
  return rounds(sd).every(g => { const r = raceOf(g); return !r || endMs(r) + 36 * 3600e3 < t; });
}

/** El Gran Premio con que abre el inicio, o 'final' (la temporada terminada). */
export function startGP(sd: F1SeasonDoc, t: number): string {
  return seasonOver(sd, t) ? 'final' : currentGP(sd, t).id;
}

// ── Campeonato a cualquier momento ─────────────────────────────────────────

export interface TblD { id: string; t: string | null; pts: number; wins: number; o: number; pos: number }
export interface TblT { id: string; pts: number; wins: number; o: number; pos: number }
export interface Tbl { d: TblD[]; t: TblT[]; left: number; leftT: number; races: number }

/** El campeonato a la hora `t`, con los resultados (`tableAt`). Desempata el orden oficial. */
export function tableAt(sd: F1SeasonDoc, t: number): Tbl {
  const d = new Map<string, TblD>(sd.official.d.map((id, i) => [id, { id, t: null, pts: 0, wins: 0, o: i, pos: 0 }]));
  const tm = new Map<string, TblT>(sd.official.t.map((id, i) => [id, { id, pts: 0, wins: 0, o: i, pos: 0 }]));
  let left = 0;
  let leftT = 0;
  let races = 0;
  for (const g of rounds(sd)) {
    for (const s of g.s) {
      const P = F1_POINTS[s.k];
      if (!P || (s.k !== 'race' && s.k !== 'spr')) continue;
      const lines = sd.res[g.id]?.[s.k];
      if (t < endMs(s) || !lines?.length) {
        left += P[0];
        leftT += P[0] + P[1];
        if (s.k === 'race') races++;
        continue;
      }
      for (const line of lines) {
        const r = parseRaceLine(line);
        const e = d.get(r.d);
        if (!e) continue;
        if (r.t) e.t = r.t;
        const p = pointsOf(s.k, r);
        e.pts += p;
        if (r.p === 1 && s.k === 'race') e.wins++;
        if (r.t && tm.has(r.t)) tm.get(r.t)!.pts += p;
      }
    }
  }
  const by = (a: { pts: number; wins: number; o: number }, b: { pts: number; wins: number; o: number }) => b.pts - a.pts || b.wins - a.wins || a.o - b.o;
  const tab: Tbl = { d: [...d.values()].filter(e => e.t || e.pts).sort(by), t: [...tm.values()].sort(by), left, leftT, races };
  tab.d.forEach((e, i) => { e.pos = i + 1; });
  tab.t.forEach((e, i) => { e.pos = i + 1; });
  return tab;
}

/** Lugares ya asegurados y la primera pelea abierta (`split`). */
export function split<E extends { pts: number }>(rows: E[], left: number): { locked: E[]; fight: E[] } {
  const lim = Math.min(rows.length - 1, 10);
  let i = 0;
  while (i < lim && rows[i].pts - rows[i + 1].pts > left) i++;
  if (i >= lim) return { locked: rows.slice(0, 3), fight: [] };
  let j = i + 1;
  while (j + 1 < rows.length && rows[j].pts - rows[j + 1].pts <= left && j - i < 3) j++;
  return { locked: rows.slice(0, i), fight: rows.slice(i, j + 1) };
}

// ── Encuestas ───────────────────────────────────────────────────────────────

export type PollKind = 'win' | 'pole' | 'pts' | 'fl';
export interface PollOpt { key: string; driver?: string }
export interface Poll { k: PollKind; closes: number; opts: PollOpt[]; pct: number[]; ans: string | null; mine?: string }

/**
 * Tres preguntas por Gran Premio (`questions`): quién gana, quién hace la pole
 * y, si sigues a un piloto que corre, si termina en los puntos (si no, quién
 * marca la vuelta rápida). Los candidatos son los tres primeros del campeonato
 * antes del fin de semana y «Otro». Los porcentajes son los de muestra del
 * prototipo; cada pregunta se cierra al empezar su sesión y se resuelve con el
 * resultado.
 */
export function questions(sd: F1SeasonDoc, g: F1GpRow, followedDrivers: string[], t: number): Poll[] {
  const before = tableAt(sd, startMs(g.s[0]) - 1).d.filter(e => e.t);
  const top: PollOpt[] = before.slice(0, 3).map(e => ({ key: e.id, driver: e.id }));
  const other: PollOpt = { key: 'o' };
  const race = raceOf(g);
  const q = qualiOf(g);
  const res = sd.res[g.id] ?? {};
  const raceDone = !!race && stt(race, t) === 'done' && !!res.race?.length;
  const qDone = !!q && stt(q, t) === 'done' && !!res.q?.length;
  const raceRows = raceDone ? res.race!.map(parseRaceLine) : [];
  const mineId = followedDrivers.find(id => before.some(e => e.id === id));
  const qs: Poll[] = [
    { k: 'win', closes: race ? startMs(race) : 0, opts: [...top, other], pct: [41, 27, 18, 14], ans: raceDone ? raceRows[0].d : null },
    { k: 'pole', closes: q ? startMs(q) : 0, opts: [...top, other], pct: [38, 26, 20, 16], ans: qDone ? parseQualiLine(res.q![0]).d : null },
  ];
  if (mineId) {
    const r = raceRows.find(x => x.d === mineId);
    qs.push({
      k: 'pts', mine: mineId, closes: race ? startMs(race) : 0,
      opts: [{ key: 'si' }, { key: 'no' }], pct: [34, 66],
      ans: r ? (pointsOf('race', r) ? 'si' : 'no') : null,
    });
  } else {
    qs.push({ k: 'fl', closes: race ? startMs(race) : 0, opts: [...top, other], pct: [35, 29, 19, 17], ans: raceDone && res.fl ? res.fl : null });
  }
  return qs;
}

/** Si la opción es la respuesta («Otro» acierta cuando ganó alguien fuera de los tres). */
export function isRight(p: Poll, key: string): boolean {
  if (p.ans == null) return false;
  return key === p.ans || (key === 'o' && !p.opts.some(o => o.key === p.ans));
}

// ── Favoritos ───────────────────────────────────────────────────────────────

export interface F1Follows {
  all: boolean;
  drivers: string[];
  teams: string[];
  /** Grandes Premios seguidos con su campana: id → tipos de sesión elegidos (`S.gf`). */
  gps?: Record<string, string[]>;
  /** Sesiones de los avisos por omisión según los ajustes de Motor (`defK`). */
  kinds?: F1SessionKind[];
}

/** Sesiones de los avisos por omisión de Motor (clasificación, sprint y carrera). */
export const DEF_KINDS: F1SessionKind[] = ['q', 'sq', 'spr', 'race'];

/** `defK` del prototipo: las sesiones de los avisos por omisión según «De qué sesiones» de los ajustes de Motor. */
export function defKinds(p: { fp: boolean; q: boolean; spr: boolean; race: boolean }): F1SessionKind[] {
  const o: F1SessionKind[] = [];
  if (p.fp) o.push('fp1', 'fp2', 'fp3');
  if (p.q) o.push('q', 'sq');
  if (p.spr) o.push('spr');
  if (p.race) o.push('race');
  return o;
}

/**
 * Por qué un Gran Premio aparece en Favoritos (`f1Why`): sigues la Fórmula 1,
 * ese Gran Premio con su campana, o a pilotos y escuderías. Sin razón no aparece.
 */
export type F1Why = { k: 'all' } | { k: 'gp' } | { k: 'who'; names: string[] } | null;
export function f1Why(sd: F1SeasonDoc, f: F1Follows, gpId?: string): F1Why {
  if (f.all) return { k: 'all' };
  if (gpId && f.gps?.[gpId]?.length) return { k: 'gp' };
  const names = [...f.drivers.map(id => sd.drivers[id]?.s).filter(Boolean), ...f.teams.map(id => sd.teams[id]?.n).filter(Boolean)] as string[];
  return names.length ? { k: 'who', names } : null;
}

/**
 * Qué sesiones de un Gran Premio entran en Favoritos (`f1Shown`): las que tienen
 * aviso (`gset`) y, por seguir a un piloto o escudería, las de los avisos por omisión.
 */
export function f1Shown(sd: F1SeasonDoc, g: F1GpRow, f: F1Follows): F1SessionRef[] {
  if (g.x || !f1Why(sd, f, g.id)) return [];
  const kinds: string[] = f.kinds ?? DEF_KINDS;
  const mine = f.gps?.[g.id];
  const set = new Set<string>(mine ?? (f.all ? g.s.map(s => s.k).filter(k => kinds.includes(k)) : []));
  if (f.drivers.length || f.teams.length) kinds.forEach(k => set.add(k));
  return g.s.filter(s => set.has(s.k));
}

/** El ganador / la pole / el más rápido de una sesión terminada, con lo del documento del Gran Premio o del compacto. */
export function winnerOf(sd: F1SeasonDoc, gp: F1GpRow, s: F1Ses, gpDoc: F1GpDoc | null | undefined): { d: string; t: string | null } | null {
  const full = gpDoc?.s.find(x => x.id === s.id);
  const rows = rowsOf(full ?? s);
  if (rows.length) return { d: rows[0].d, t: rows[0].t };
  const res = sd.res[gp.id];
  const line = s.k === 'race' ? res?.race?.[0] : s.k === 'spr' ? res?.spr?.[0] : s.k === 'q' ? res?.q?.[0] : undefined;
  if (!line) return null;
  const r = s.k === 'q' ? parseQualiLine(line) : parseRaceLine(line);
  return { d: r.d, t: r.t };
}

// ── Temporada (estadísticas calculadas con los resultados, `season()`) ───────

export interface SeasonStats {
  d: Record<string, { id: string; wins: number; pods: number; poles: number; fl: number }>;
  t: Record<string, { id: string; wins: number; pods: number; one2: number }>;
}

export function seasonStats(sd: F1SeasonDoc, t: number): SeasonStats {
  const d: SeasonStats['d'] = {};
  const tm: SeasonStats['t'] = {};
  const gd = (id: string) => d[id] || (d[id] = { id, wins: 0, pods: 0, poles: 0, fl: 0 });
  const gt = (id: string) => tm[id] || (tm[id] = { id, wins: 0, pods: 0, one2: 0 });
  for (const g of rounds(sd)) {
    const res = sd.res[g.id];
    if (!res) continue;
    const race = raceOf(g);
    const q = qualiOf(g);
    if (q && stt(q, t) === 'done' && res.q?.length) gd(parseQualiLine(res.q[0]).d).poles++;
    if (!race || stt(race, t) !== 'done' || !res.race?.length) continue;
    const R = res.race.map(parseRaceLine);
    if (res.fl) gd(res.fl).fl++;
    if (R[0].t && R[1] && R[0].t === R[1].t) gt(R[0].t).one2++;
    for (const r of R) {
      if (r.o) continue;
      if (r.p === 1) { gd(r.d).wins++; if (r.t) gt(r.t).wins++; }
      if (r.p <= 3) { gd(r.d).pods++; if (r.t) gt(r.t).pods++; }
    }
  }
  return { d, t: tm };
}

/** Grandes Premios con algún resultado que da puntos (`doneRounds`). */
export function doneRounds(sd: F1SeasonDoc, t: number): F1GpRow[] {
  return rounds(sd).filter(g => g.s.some(s => (s.k === 'race' || s.k === 'spr') && stt(s, t) === 'done' && !!sd.res[g.id]?.[s.k]?.length));
}

// ── Tiempos ─────────────────────────────────────────────────────────────────

const secs = (x: string | null) => {
  const m = /^(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)$/.exec(x || '');
  return m ? Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
};

/** Mejor marca de la sesión: el tiempo del ganador sin milésimas (carrera) o la vuelta (`bestOf`). */
export function bestOf(s: F1Ses): string {
  const r = rowsOf(s)[0];
  if (!r) return '';
  if (s.k === 'q' || s.k === 'sq') return r.tm || '';
  return (r.tm || '').replace(/(\d+:\d+:\d+)\.\d+$/, '$1');
}

/** Diferencia con el ganador («+31.476», «+1 vuelta»), como `gapOf`; la vuelta la traduce f1Labels. */
export function gapRaw(rows: F1Row[], r: F1Row): string {
  const tm = r.tm || '';
  if (r === rows[0] || !/^\d+:\d+:\d+/.test(tm)) return tm;
  const a = secs(rows[0].tm);
  const b = secs(tm);
  return a != null && b != null && b >= a ? '+' + (b - a).toFixed(3) : tm;
}

export function isSprintWeekend(g: { s: F1SessionRef[] }): boolean {
  return g.s.some(s => s.k === 'spr');
}
