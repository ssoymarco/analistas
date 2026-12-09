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
 * Lo leído se guarda (services/docCache) para pintar al instante al volver o al abrir la app.
 * Ver docs/F1_SERVIDOR.md.
 */

import type { Unsubscribe } from 'firebase/firestore';
import { isLiveFresh, peekCache, readDoc, watchDoc } from '../docCache';
import {
  F1_COL,
  type F1CurrentDoc,
  type F1FlowDoc,
  type F1GpDoc,
  type F1HistoryIndexDoc,
  type F1HistorySeasonDoc,
  type F1SeasonDoc,
  type F1SessionDoc,
  type F1SessionRef,
} from './types';

const TTL_MS = 10 * 60 * 1000;

/** Lee un documento una vez; lo guardado vale `ttl` ms (services/docCache). */
function load<T>(col: string, id: string, ttl = TTL_MS): Promise<T | null> {
  return readDoc<T>(`${col}/${id}`, ttl);
}

/**
 * Regla del vivo: una sesión en vivo guardada hace rato se muestra como antes de
 * empezar (quién corre y a qué hora), sin vueltas ni posiciones.
 */
function calmSession<S extends F1SessionRef | F1SessionDoc>(x: S): S {
  if (x.st !== 'live') return x;
  const { lap: _lap, R: _r, Q: _q, fast: _fast, ...rest } = x as F1SessionDoc;
  return { ...rest, st: 'sched' } as S;
}

/** Lo que ya está guardado, sin leer nada (undefined: nunca se leyó). `calm` aplica la regla del vivo. */
function cached<T>(col: string, id: string, calm?: (v: T) => T): T | null | undefined {
  const hit = peekCache<T | null>(`${col}/${id}`);
  if (!hit) return undefined;
  return hit.data && calm && !isLiveFresh(hit.at) ? calm(hit.data) : hit.data;
}

const calmSeason = (v: F1SeasonDoc): F1SeasonDoc =>
  (v.gps.some(g => g.s.some(x => x.st === 'live')) ? { ...v, gps: v.gps.map(g => ({ ...g, s: g.s.map(calmSession) })) } : v);
const calmGp = (v: F1GpDoc): F1GpDoc => (v.s.some(x => x.st === 'live') ? { ...v, s: v.s.map(calmSession) } : v);

/** Escucha un documento en vivo y lo deja guardado. */
function listen<T>(col: string, id: string, onChange: (v: T | null) => void, onError?: (e: Error) => void): Unsubscribe {
  return watchDoc<T>(`${col}/${id}`, onChange, onError);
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
  return cached<F1SeasonDoc>(F1_COL.season, season, calmSeason);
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
export function cachedF1Gp(gpId: string): F1GpDoc | null | undefined {
  return cached<F1GpDoc>(F1_COL.gp, gpId, calmGp);
}
/** Un Gran Premio en vivo (las filas cambian mientras corre una sesión). */
export function subscribeF1Gp(gpId: string, onChange: (g: F1GpDoc | null) => void, onError?: (e: Error) => void): Unsubscribe {
  return listen<F1GpDoc>(F1_COL.gp, gpId, onChange, onError);
}
export function cachedF1Flow(gpId: string): F1FlowDoc | null | undefined {
  // El flujo de una carrera que se quedó en vivo hace rato no se enseña hasta que llega lo nuevo.
  const gp = peekCache<F1GpDoc | null>(`${F1_COL.gp}/${gpId}`);
  if (gp?.data && !isLiveFresh(gp.at) && gp.data.s.some(x => x.st === 'live')) return undefined;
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
export function getF1HistorySeason(season: string): Promise<F1HistorySeasonDoc | null> {
  return load<F1HistorySeasonDoc>(F1_COL.history, season, HISTORY_TTL_MS);
}
