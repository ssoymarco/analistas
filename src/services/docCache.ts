// Lo último que se vio, guardado en el teléfono, para pintar al instante.
//
// El SDK web de Firebase no guarda nada en disco en React Native: sin esto,
// cada arranque en frío espera a la red antes de mostrar algo. Aquí vive una
// sola memoria (clave → dato con su hora) que se carga del teléfono al abrir
// la app y se vuelve a escribir sola. Todas las lecturas de documentos de
// Firestore pasan por `readDoc` / `watchDoc` / `peekDoc`; las listas (los
// partidos de un día) usan `putCache` / `peekCache` con su propia clave.
//
// Regla del vivo (decisión del dueño, 9-dic-2026): un marcador en vivo
// guardado hace más de dos minutos no se muestra; ver `isLiveFresh`.
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDoc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { db } from './firebase';

const PREFIX = 'dc1:';
/** Lo que lleva más de dos semanas sin verse se borra del teléfono. */
const MAX_AGE_MS = 14 * 24 * 3600_000;
/** Tope de lo guardado (AsyncStorage en Android se llena a los 6 MB y entonces falla TODO lo demás). */
const MAX_CHARS = 3_000_000;
/** Una entrada más grande que esto solo vive en memoria. */
const MAX_ENTRY_CHARS = 600_000;
const WRITE_WAIT_MS = 3000;
/** Una lista en vivo cambia cada pocos segundos: la misma clave no se escribe más seguido que esto. */
const KEY_WRITE_EVERY_MS = 20_000;
/** El guardado que tenía antes la lista de fútbol (se borra del teléfono). */
const OLD_PREFIX = 'cache:fb:matches:';
/** Cuánto vale una lectura suelta antes de volver a pedirla. */
const DOC_FRESH_MS = 5 * 60_000;
/** Un marcador en vivo más viejo que esto no se muestra. */
const LIVE_FRESH_MS = 2 * 60_000;

interface Entry { at: number; data: unknown }

const mem = new Map<string, Entry>();
/** Lo leído del teléfono y aún sin interpretar: «hora\njson». */
const raw = new Map<string, string>();
const dirty = new Set<string>();
const written = new Map<string, number>();
let timer: ReturnType<typeof setTimeout> | null = null;

function flush(): void {
  timer = null;
  const pairs: [string, string][] = [];
  const now = Date.now();
  const later: string[] = [];
  for (const key of dirty) {
    const e = mem.get(key);
    if (!e) continue;
    if (now - (written.get(key) ?? 0) < KEY_WRITE_EVERY_MS) { later.push(key); continue; }
    written.set(key, now);
    try {
      const text = `${e.at}\n${JSON.stringify(e.data)}`;
      if (text.length <= MAX_ENTRY_CHARS) pairs.push([PREFIX + key, text]);
    } catch {
      // Un dato que no se puede escribir se queda solo en memoria.
    }
  }
  dirty.clear();
  for (const key of later) dirty.add(key);
  if (later.length) timer = setTimeout(flush, KEY_WRITE_EVERY_MS);
  if (pairs.length) AsyncStorage.multiSet(pairs).catch(() => {});
}

async function hydrate(): Promise<void> {
  try {
    const all = await AsyncStorage.getAllKeys();
    const old = all.filter(k => k.startsWith(OLD_PREFIX));
    if (old.length) AsyncStorage.multiRemove(old).catch(() => {});
    const keys = all.filter(k => k.startsWith(PREFIX));
    if (!keys.length) return;
    const rows = (await AsyncStorage.multiGet(keys))
      .map(([k, v]) => ({ k, v: v ?? '', at: Number((v ?? '').slice(0, (v ?? '').indexOf('\n'))) || 0 }))
      .sort((a, b) => b.at - a.at);
    const drop: string[] = [];
    let total = 0;
    const now = Date.now();
    for (const r of rows) {
      total += r.v.length;
      if (!r.at || now - r.at > MAX_AGE_MS || total > MAX_CHARS) { drop.push(r.k); continue; }
      const key = r.k.slice(PREFIX.length);
      if (!mem.has(key)) raw.set(key, r.v);
    }
    if (drop.length) AsyncStorage.multiRemove(drop).catch(() => {});
  } catch {
    // Sin lo guardado la app funciona igual, solo que espera a la red.
  }
}

/** Termina cuando lo guardado en el teléfono ya está en memoria (nunca falla). */
const cacheReady: Promise<void> = hydrate();

/** `true` cuando ya se puede pintar con lo guardado; la app espera esto (un instante) antes de dibujar. */
export function useCacheReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    const done = () => { if (alive) setReady(true); };
    // Un teléfono lento no detiene el arranque: pasado medio segundo se sigue sin lo guardado.
    const t = setTimeout(done, 500);
    cacheReady.then(done);
    return () => { alive = false; clearTimeout(t); };
  }, []);
  return ready;
}

/** Lo último guardado con esa clave y cuándo se guardó, sin leer nada. */
export function peekCache<T>(key: string): { at: number; data: T } | undefined {
  const hit = mem.get(key);
  if (hit) return hit as { at: number; data: T };
  const text = raw.get(key);
  if (text === undefined) return undefined;
  raw.delete(key);
  try {
    const cut = text.indexOf('\n');
    const entry: Entry = { at: Number(text.slice(0, cut)) || 0, data: JSON.parse(text.slice(cut + 1)) };
    mem.set(key, entry);
    return entry as { at: number; data: T };
  } catch {
    return undefined;
  }
}

/** Guarda un dato en memoria y, salvo `memoryOnly`, en el teléfono (poco después, varias escrituras juntas). */
export function putCache(key: string, data: unknown, opts: { at?: number; memoryOnly?: boolean } = {}): void {
  raw.delete(key);
  mem.set(key, { at: opts.at ?? Date.now(), data });
  if (opts.memoryOnly) return;
  dirty.add(key);
  if (!timer) timer = setTimeout(flush, WRITE_WAIT_MS);
}

/**
 * Deja en memoria algo que ya se conoce por otro lado (el partido que venía en
 * la lista del día) para que su pantalla abra al instante. No pisa algo más nuevo.
 */
export function seedCache(key: string, data: unknown, at: number): void {
  const have = peekCache(key);
  if (have && have.at >= at) return;
  putCache(key, data, { at, memoryOnly: true });
}

/** ¿Se puede mostrar como «en vivo» algo guardado a esa hora? */
export function isLiveFresh(at: number): boolean {
  return Date.now() - at < LIVE_FRESH_MS;
}

// ── Documentos de Firestore ──────────────────────────────────────────────────

const inflight = new Map<string, Promise<unknown>>();

/** Lo último leído de un documento, sin ir a Firestore (`undefined`: nunca se leyó). */
export function peekDoc<T>(path: string): T | null | undefined {
  return peekCache<T | null>(path)?.data;
}

/** Lee el documento de Firestore y lo deja guardado. Falla si no hay conexión. */
export function fetchDoc<T>(path: string): Promise<T | null> {
  const pending = inflight.get(path);
  if (pending) return pending as Promise<T | null>;
  const p = getDoc(doc(db, path))
    .then(snap => {
      const data = snap.exists() ? (snap.data() as T) : null;
      putCache(path, data, { memoryOnly: data === null });
      return data;
    })
    .finally(() => { inflight.delete(path); });
  inflight.set(path, p);
  return p;
}

/**
 * Un documento como datos simples (`null` si no existe). Si lo guardado tiene
 * menos de `maxAgeMs` no se vuelve a leer; si la lectura falla queda lo guardado.
 */
export function readDoc<T>(path: string, maxAgeMs = DOC_FRESH_MS): Promise<T | null> {
  const hit = peekCache<T | null>(path);
  if (hit && Date.now() - hit.at < maxAgeMs) return Promise.resolve(hit.data);
  return fetchDoc<T>(path).catch(() => hit?.data ?? null);
}

/** Escucha un documento en vivo y lo deja guardado. Sin conexión se queda lo último que llegó. */
export function watchDoc<T>(path: string, onData: (data: T | null) => void, onError?: (err: Error) => void): Unsubscribe {
  return onSnapshot(
    doc(db, path),
    snap => {
      // Sin red y sin nada en su caché, Firestore dice «no existe»: no se toma por cierto si ya se había visto.
      if (!snap.exists() && snap.metadata.fromCache && peekDoc(path) != null) return;
      const data = snap.exists() ? (snap.data() as T) : null;
      putCache(path, data, { memoryOnly: data === null });
      onData(data);
    },
    err => onError?.(err),
  );
}

// ── Lecturas compuestas ──────────────────────────────────────────────────────

/** Lo guardado hace menos de esto se pinta de inmediato mientras se refresca detrás. */
const PAINT_MS = 24 * 3600_000;

/** Lecturas compuestas en curso (aparte de las de documentos: una misma ruta puede tener las dos). */
const loading = new Map<string, Promise<unknown>>();
const refreshed = new Set<() => void>();
let announceTimer: ReturnType<typeof setTimeout> | null = null;

/** Avisa cuando una lectura refrescada detrás ya está guardada (para volver a pintar). */
export function onCacheRefresh(fn: () => void): () => void {
  refreshed.add(fn);
  return () => { refreshed.delete(fn); };
}

function announce(): void {
  if (announceTimer) return;
  announceTimer = setTimeout(() => {
    announceTimer = null;
    for (const fn of [...refreshed]) fn();
  }, 60);
}

/**
 * Una lectura (o consulta) guardada por `key`. Con menos de `freshMs` no se
 * vuelve a leer. Más vieja (hasta un día) se entrega igual, al instante, y se
 * refresca detrás: al terminar avisa por `onCacheRefresh` y quien la pidió la
 * vuelve a pedir (`useLoad` lo hace solo). `calm` aplica la regla del vivo a
 * lo guardado hace más de dos minutos.
 */
export function cachedLoad<T>(
  key: string,
  load: () => Promise<T>,
  opts: { freshMs?: number; calm?: (data: T) => T } = {},
): Promise<T> {
  const hit = peekCache<T>(key);
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && age < (opts.freshMs ?? DOC_FRESH_MS)) return Promise.resolve(hit.data);
  let run = loading.get(key) as Promise<T> | undefined;
  if (!run) {
    run = load()
      .then(data => { putCache(key, data, { memoryOnly: data == null }); return data; })
      .finally(() => { loading.delete(key); });
    loading.set(key, run);
  }
  if (hit && hit.data != null && age < PAINT_MS) {
    run.then(announce, () => {});
    return Promise.resolve(opts.calm && !isLiveFresh(hit.at) ? opts.calm(hit.data) : hit.data);
  }
  return run.catch(err => { if (hit) return hit.data; throw err; });
}

/** Un documento con `cachedLoad`: lo guardado al instante y refresco detrás. */
export function loadDoc<T>(path: string, freshMs?: number): Promise<T | null> {
  return cachedLoad<T | null>(path, () => fetchDoc<T>(path).catch(() => null), { freshMs });
}
