// Cuentas del campeonato y de los perfiles de Fórmula 1, sacadas del documento
// de la temporada (`f1_season/{año}`), igual que en el prototipo (app.js:
// `season()`, `tableAt()`, `h2h()`, `mate()`, `ptSplit()`, `leadersBlock()`).
// La tabla, la evolución y las estadísticas ya vienen hechas del servidor; aquí
// se arman los puntos de cada Gran Premio con quién corrió (para distinguir
// «no corrió» de «0»), la tabla de antes del último Gran Premio, el compañero y
// el «uno contra uno».
import { useEffect, useMemo, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  cachedF1Current, cachedF1Season, getF1Current, subscribeF1Season,
} from '../../../services/f1/read';
import {
  parseQualiLine, parseRaceLine, pointsOf,
  type F1GpRow, type F1QualiLine, type F1RaceLine, type F1SeasonDoc, type F1SessionRef,
} from '../../../services/f1/types';

type T = (key: string, opts?: Record<string, unknown>) => string;

// ── Cargar ──────────────────────────────────────────────────────────────────

/** La temporada que abre la app, en vivo. `undefined` mientras carga; `null` si no hay. */
export function useF1Season(): F1SeasonDoc | null | undefined {
  const [doc, setDoc] = useState<F1SeasonDoc | null | undefined>(() => {
    const cur = cachedF1Current();
    if (cur === undefined) return undefined;
    return cur ? cachedF1Season(cur.season) : null;
  });
  useEffect(() => {
    let alive = true;
    let off: (() => void) | undefined;
    getF1Current().then(cur => {
      if (!alive) return;
      if (!cur) { setDoc(null); return; }
      off = subscribeF1Season(cur.season, d => { if (alive) setDoc(d); }, () => { if (alive) setDoc(x => x ?? null); });
    }).catch(() => { if (alive) setDoc(x => x ?? null); });
    return () => { alive = false; off?.(); };
  }, []);
  return doc;
}

/** El reloj, al minuto (o al segundo cuando falta menos de un día para algo). */
export function useNow(fast = false): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), fast ? 1000 : 30_000);
    return () => clearInterval(id);
  }, [fast]);
  return now;
}

// ── Navegar ─────────────────────────────────────────────────────────────────

type F1Params = {
  F1Gp: { gpId: string; tab?: string };
  F1Champ: { season?: string; tab?: string } | undefined;
  F1Driver: { driverId: string };
  F1Team: { teamId: string };
};

export function useF1Nav() {
  const navigation = useNavigation<NativeStackNavigationProp<F1Params>>();
  return {
    back: () => navigation.goBack(),
    gp: (gpId: string, tab?: string) => navigation.push('F1Gp', tab ? { gpId, tab } : { gpId }),
    champ: () => navigation.push('F1Champ', undefined),
    driver: (driverId: string) => navigation.push('F1Driver', { driverId }),
    team: (teamId: string) => navigation.push('F1Team', { teamId }),
  };
}

// ── Textos ──────────────────────────────────────────────────────────────────

/** Bandera de un país por su código («IT» → 🇮🇹). */
export const flagOf = (cc: string | null | undefined) =>
  cc ? String.fromCodePoint(...[...cc.toUpperCase()].map(ch => 127397 + ch.charCodeAt(0))) : '';

/** «1.º». */
export const ord = (n: number, t: T) => t('f1p.ord', { n });

/** Nombre del país por su código; el proveedor no lo da en español. */
export const country = (cc: string | null | undefined, t: T) => (cc ? t(`f1p.country.${cc}`, { defaultValue: '' }) : '');

/** Lugares del proveedor («Bologna, Italy» → «Bolonia, Italia»): cada parte pasa por las traducciones. */
export function place(raw: string | null | undefined, t: T): string {
  if (raw == null) return '';
  return String(raw).split(', ').map(p => t(`f1p.place.${p.replace(/[ .]/g, '_')}`, { defaultValue: p })).join(', ');
}

/** «25 ago 2006 · 20 años». */
export function born(iso: string, now: number, months: string[], t: T): string {
  const [y, m, d] = iso.split('-').map(Number);
  const n = new Date(now);
  const age = n.getUTCFullYear() - y - (n.getUTCMonth() + 1 < m || (n.getUTCMonth() + 1 === m && n.getUTCDate() < d) ? 1 : 0);
  return t('f1p.born', { date: `${d} ${months[m - 1] ?? ''} ${y}`, age });
}

/** Cuenta regresiva del prototipo (`cdText`): «3 d 04 h 30 min» o «04:30:12». */
export function cdText(ms: number, t: T): string {
  if (ms <= 0) return t('f1p.cdSoon');
  const sec = Math.floor(ms / 1000), d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
  const z = (n: number) => String(n).padStart(2, '0');
  return d ? t('f1p.cdDays', { d, h: z(h), m: z(m) }) : `${z(h)}:${z(m)}:${z(sec % 60)}`;
}

/** «4–6 dic» o «28 nov–1 dic» (`range()`), en la hora del teléfono. */
export function range(g: F1GpRow, months: string[]): string {
  const a = new Date(g.s[0].d), b = new Date(g.s[g.s.length - 1].d);
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()}–${b.getDate()} ${months[b.getMonth()] ?? ''}`
    : `${a.getDate()} ${months[a.getMonth()] ?? ''}–${b.getDate()} ${months[b.getMonth()] ?? ''}`;
}

// ── Sesiones ────────────────────────────────────────────────────────────────

const startMs = (s: F1SessionRef) => Date.parse(s.d);
const endMs = (s: F1SessionRef) => s.end * 1000;
/** Estado por la hora (como el prototipo): por empezar, en curso o terminada. */
export const sessState = (s: F1SessionRef, now: number) =>
  (s.st === 'canc' ? 'canc' : now < startMs(s) ? 'sched' : now < endMs(s) ? 'live' : 'done');

/** El siguiente Gran Premio que no ha terminado, y la sesión que le sigue. */
export function nextGp(doc: F1SeasonDoc, now: number): { g: F1GpRow; at: number } | null {
  for (const g of doc.gps) {
    if (g.x) continue;
    const st = g.s.map(x => sessState(x, now));
    if (st.every(x => x === 'done')) continue;
    const nx = g.s.find(x => sessState(x, now) === 'sched');
    return nx ? { g, at: startMs(nx) } : null;
  }
  return null;
}

// ── La temporada, preparada ─────────────────────────────────────────────────

export interface Prep {
  doc: F1SeasonDoc;
  /** Grandes Premios que se corren (sin los cancelados). */
  rounds: F1GpRow[];
  /** Con puntos ya repartidos (carrera o sprint), en orden. */
  done: F1GpRow[];
  race: Record<string, F1RaceLine[]>;
  spr: Record<string, F1RaceLine[]>;
  q: Record<string, F1QualiLine[]>;
  /** Puntos de cada uno en cada Gran Premio; sin entrada si no corrió. */
  byD: Record<string, Record<string, number>>;
  byT: Record<string, Record<string, number>>;
  /** Lugar en la tabla de antes del último Gran Premio. */
  prevD: Map<string, number>;
  prevT: Map<string, number>;
}

export function prepare(doc: F1SeasonDoc): Prep {
  const rounds = doc.gps.filter(g => !g.x);
  const race: Prep['race'] = {}, spr: Prep['spr'] = {}, q: Prep['q'] = {};
  for (const g of rounds) {
    const r = doc.res[g.id];
    if (!r) continue;
    if (r.race?.length) race[g.id] = r.race.map(parseRaceLine);
    if (r.spr?.length) spr[g.id] = r.spr.map(parseRaceLine);
    if (r.q?.length) q[g.id] = r.q.map(parseQualiLine);
  }
  const done = rounds.filter(g => race[g.id] || spr[g.id]);
  const byD: Prep['byD'] = {}, byT: Prep['byT'] = {};
  const add = (o: Prep['byD'], id: string, gp: string, p: number) => { (o[id] ??= {}); o[id][gp] = (o[id][gp] ?? 0) + p; };
  for (const g of done) {
    for (const [k, rows] of [['spr', spr[g.id]], ['race', race[g.id]]] as const) {
      for (const r of rows ?? []) {
        const p = pointsOf(k, r);
        add(byD, r.d, g.id, p);
        if (r.t) add(byT, r.t, g.id, p);
      }
    }
  }

  // La tabla antes del último Gran Premio (`tableAt(inicio del último) - 1`).
  const before = done.slice(0, -1);
  const offD = new Map(doc.official.d.map((id, i) => [id, i]));
  const offT = new Map(doc.official.t.map((id, i) => [id, i]));
  const dRows = doc.table.d.map((e, i) => {
    let pts = 0, wins = 0, ran = false;
    for (const g of before) {
      const v = byD[e.id]?.[g.id];
      if (v != null) { pts += v; ran = true; }
      if (race[g.id]?.some(r => r.d === e.id && r.p === 1 && !r.o)) wins++;
    }
    return { id: e.id, pts, wins, ran, o: offD.get(e.id) ?? 100 + i };
  }).filter(e => e.ran || e.pts);
  dRows.sort((a, b) => b.pts - a.pts || b.wins - a.wins || a.o - b.o);
  const tRows = doc.table.t.map((e, i) => ({
    id: e.id, pts: before.reduce((a, g) => a + (byT[e.id]?.[g.id] ?? 0), 0), o: offT.get(e.id) ?? 100 + i,
  }));
  tRows.sort((a, b) => b.pts - a.pts || a.o - b.o);
  const prevD = new Map(dRows.map((e, i) => [e.id, i + 1]));
  const prevT = new Map(tRows.map((e, i) => [e.id, i + 1]));

  return { doc, rounds, done, race, spr, q, byD, byT, prevD, prevT };
}

export function usePrep(doc: F1SeasonDoc | null | undefined): Prep | null {
  return useMemo(() => (doc ? prepare(doc) : null), [doc]);
}

const outOf = (r: F1RaceLine) => !!r.o;

/** Quién quedó delante de quién: clasificación y carrera (`h2h`). */
export function h2h(p: Prep, a: string, b: string) {
  const q = [0, 0], r = [0, 0];
  for (const g of p.rounds) {
    const qs = p.q[g.id];
    if (qs) {
      const x = qs.find(v => v.d === a), y = qs.find(v => v.d === b);
      if (x && y) q[x.p < y.p ? 0 : 1]++;
    }
    const rs = p.race[g.id];
    if (rs) {
      const x = rs.find(v => v.d === a), y = rs.find(v => v.d === b);
      if (x && y && !(outOf(x) && outOf(y))) r[outOf(y) || (!outOf(x) && x.p < y.p) ? 0 : 1]++;
    }
  }
  return { q, r };
}

/** El compañero con más carreras juntos en su escudería de ahora (`mate`). */
export function mate(p: Prep, id: string): string | null {
  const e = p.doc.table.d.find(x => x.id === id);
  if (!e?.t) return null;
  const c: Record<string, number> = {};
  for (const g of p.rounds) {
    const rs = p.race[g.id];
    if (rs?.some(r => r.d === id && r.t === e.t)) rs.filter(r => r.t === e.t && r.d !== id).forEach(r => { c[r.d] = (c[r.d] ?? 0) + 1; });
  }
  const m = Object.entries(c).sort((x, y) => y[1] - x[1])[0];
  return m ? m[0] : null;
}

/** Puntos de cada piloto con una escudería, de mayor a menor (`ptSplit`). */
export function split(p: Prep, tid: string): Array<[string, number]> {
  const o: Record<string, number> = {};
  for (const g of p.rounds) {
    for (const [k, rows] of [['race', p.race[g.id]], ['spr', p.spr[g.id]]] as const) {
      for (const r of rows ?? []) {
        if (r.t === tid) o[r.d] = (o[r.d] ?? 0) + pointsOf(k, r);
      }
    }
  }
  // Mismo orden de partida que el prototipo (pilotos por número) antes de ordenar por puntos.
  return Object.keys(o).sort((a, b) => Number(a) - Number(b)).map(id => [id, o[id]] as [string, number])
    .filter(x => x[1]).sort((a, b) => b[1] - a[1]);
}

/** Líderes de una cifra: los tres primeros con algo (`leadersBlock`). */
export function leaders(p: Prep, f: 'wins' | 'pods' | 'poles' | 'fl') {
  return Object.keys(p.doc.stats.d).sort((a, b) => Number(a) - Number(b))
    .map(id => ({ id, n: p.doc.stats.d[id][f] }))
    .filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 3);
}

/** Color y nombre de una escudería (gris y «—» si no está). */
export const teamColor = (doc: F1SeasonDoc, t: string | null | undefined) => (t && doc.teams[t]?.c) || '#64748b';
export const teamName = (doc: F1SeasonDoc, t: string | null | undefined) => (t && doc.teams[t]?.n) || '—';
