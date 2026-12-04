/**
 * services/f1/read.ts
 *
 * Lecturas de Fórmula 1 (Motor) de la app v2. Todo sale de Firestore
 * (colecciones f1_*, que escribe el servidor): la app nunca le pide nada al
 * proveedor.
 *
 * · `f1_season/current` dice qué temporada se abre (la terminada se queda
 *   hasta 30 días antes de la siguiente).
 * · `f1_season/{año}`: toda la temporada en un documento (calendario con cada
 *   sesión, pilotos, escuderías, resultados compactos, campeonato, evolución y
 *   estadísticas). Con eso salen el inicio, Favoritos, Siguiendo, el
 *   campeonato, los perfiles y las encuestas. Se escucha en vivo.
 * · `f1_gp/{gpId}`: un fin de semana con las tablas completas de cada sesión.
 * · `f1_flow/{gpId}`: el flujo de la carrera (solo desde que se encendió).
 * · `f1_history/index` y `f1_history/{año}`: temporadas anteriores.
 *
 * Lo leído se guarda en memoria para pintar al instante al volver.
 * Ver docs/F1_SERVIDOR.md.
 */

import { doc, getDoc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { db } from '../firebase';
import {
  F1_COL,
  type F1CurrentDoc,
  type F1FlowDoc,
  type F1GpDoc,
  type F1HistoryIndexDoc,
  type F1HistorySeasonDoc,
  type F1SeasonDoc,
} from './types';

const TTL_MS = 10 * 60 * 1000;

type Entry<T> = { at: number; value: T | null };
const cache = new Map<string, Entry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

/** Lee un documento una vez, con memoria de `ttl` ms. */
function load<T>(col: string, id: string, ttl = TTL_MS): Promise<T | null> {
  const key = `${col}/${id}`;
  const hit = cache.get(key) as Entry<T> | undefined;
  if (hit && Date.now() - hit.at < ttl) return Promise.resolve(hit.value);
  const pending = inFlight.get(key) as Promise<T | null> | undefined;
  if (pending) return pending;
  const p = getDoc(doc(db, col, id))
    .then(snap => {
      const value = snap.exists() ? (snap.data() as T) : null;
      cache.set(key, { at: Date.now(), value });
      return value;
    })
    .catch(() => hit?.value ?? null)
    .finally(() => inFlight.delete(key));
  inFlight.set(key, p);
  return p;
}

/** Lo que ya está guardado, sin leer nada (undefined: nunca se leyó). */
function cached<T>(col: string, id: string): T | null | undefined {
  return (cache.get(`${col}/${id}`) as Entry<T> | undefined)?.value;
}

/** Escucha un documento en vivo y lo deja guardado. */
function listen<T>(col: string, id: string, onChange: (v: T | null) => void, onError?: (e: Error) => void): Unsubscribe {
  const key = `${col}/${id}`;
  return onSnapshot(
    doc(db, col, id),
    snap => {
      const value = snap.exists() ? (snap.data() as T) : null;
      cache.set(key, { at: Date.now(), value });
      onChange(value);
    },
    err => onError?.(err),
  );
}

// ── Temporada ────────────────────────────────────────────────────────────────

/** Qué temporada abre la app (null si el servidor aún no la tiene). */
export function getF1Current(): Promise<F1CurrentDoc | null> {
  return load<F1CurrentDoc>(F1_COL.season, 'current');
}
export function cachedF1Current(): F1CurrentDoc | null | undefined {
  return cached<F1CurrentDoc>(F1_COL.season, 'current');
}

/** Una temporada completa, una vez. */
export function getF1Season(season: string): Promise<F1SeasonDoc | null> {
  return load<F1SeasonDoc>(F1_COL.season, season);
}
export function cachedF1Season(season: string): F1SeasonDoc | null | undefined {
  return cached<F1SeasonDoc>(F1_COL.season, season);
}
/** Una temporada completa, en vivo (cambia al terminar cada sesión). */
export function subscribeF1Season(
  season: string,
  onChange: (s: F1SeasonDoc | null) => void,
  onError?: (e: Error) => void,
): Unsubscribe {
  return listen<F1SeasonDoc>(F1_COL.season, season, onChange, onError);
}

/** La temporada que abre la app, una vez. */
export async function getF1CurrentSeason(): Promise<F1SeasonDoc | null> {
  const cur = await getF1Current();
  return cur ? getF1Season(cur.season) : null;
}
export function cachedF1CurrentSeason(): F1SeasonDoc | null | undefined {
  const cur = cachedF1Current();
  if (cur === undefined) return undefined;
  return cur ? cachedF1Season(cur.season) : null;
}

// ── Gran Premio ──────────────────────────────────────────────────────────────

export function getF1Gp(gpId: string): Promise<F1GpDoc | null> {
  return load<F1GpDoc>(F1_COL.gp, gpId);
}
export function cachedF1Gp(gpId: string): F1GpDoc | null | undefined {
  return cached<F1GpDoc>(F1_COL.gp, gpId);
}
/** Un Gran Premio en vivo (las filas cambian mientras corre una sesión). */
export function subscribeF1Gp(gpId: string, onChange: (g: F1GpDoc | null) => void, onError?: (e: Error) => void): Unsubscribe {
  return listen<F1GpDoc>(F1_COL.gp, gpId, onChange, onError);
}

/** Flujo de la carrera (null: no hay, p. ej. carreras de antes de encender el servidor). */
export function getF1Flow(gpId: string): Promise<F1FlowDoc | null> {
  return load<F1FlowDoc>(F1_COL.flow, gpId);
}
export function cachedF1Flow(gpId: string): F1FlowDoc | null | undefined {
  return cached<F1FlowDoc>(F1_COL.flow, gpId);
}
export function subscribeF1Flow(gpId: string, onChange: (f: F1FlowDoc | null) => void): Unsubscribe {
  return listen<F1FlowDoc>(F1_COL.flow, gpId, onChange);
}

// ── Temporadas anteriores ────────────────────────────────────────────────────

const HISTORY_TTL_MS = 24 * 60 * 60 * 1000;

export function getF1HistoryIndex(): Promise<F1HistoryIndexDoc | null> {
  return load<F1HistoryIndexDoc>(F1_COL.history, 'index', HISTORY_TTL_MS);
}
export function cachedF1HistoryIndex(): F1HistoryIndexDoc | null | undefined {
  return cached<F1HistoryIndexDoc>(F1_COL.history, 'index');
}
export function getF1HistorySeason(season: string): Promise<F1HistorySeasonDoc | null> {
  return load<F1HistorySeasonDoc>(F1_COL.history, season, HISTORY_TTL_MS);
}
export function cachedF1HistorySeason(season: string): F1HistorySeasonDoc | null | undefined {
  return cached<F1HistorySeasonDoc>(F1_COL.history, season);
}
