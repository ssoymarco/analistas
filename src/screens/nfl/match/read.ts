// Lecturas de Firestore de la pantalla del partido de NFL (colecciones
// `nfl_*`, ver docs/NFL_SERVIDOR.md). Mismo patrón que `services/football/*`:
// la app solo lee documentos; lo que el servidor guarda a pedido (plantel con
// organigrama y reporte de lesiones, historial entre los dos y el detalle de
// un final que no lo tenga) se pide a la función `nflOnDemand` y después se
// vuelve a leer el documento.
//
// Las lecturas sueltas se guardan unos minutos en memoria: abrir otra vez el
// mismo partido, o pasar de una pestaña a otra, no vuelve a leer.
import { doc, getDoc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import app, { db } from '../../../services/firebase';

const REGION = 'us-central1';
const CALL_TIMEOUT_MS = 25_000;
/** Cuánto vale una lectura guardada en memoria. */
const MEM_MS = 5 * 60_000;

const mem = new Map<string, { at: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

/** Un documento como datos simples (`null` si no existe o no se pudo leer). */
export async function readNfl<T>(path: string, maxAgeMs = MEM_MS): Promise<T | null> {
  const hit = mem.get(path);
  if (hit && Date.now() - hit.at < maxAgeMs) return hit.data as T | null;
  const pending = inflight.get(path);
  if (pending) return pending as Promise<T | null>;
  const p = getDoc(doc(db, path))
    .then(snap => {
      const data = snap.exists() ? (snap.data() as T) : null;
      mem.set(path, { at: Date.now(), data });
      return data;
    })
    .catch(() => (hit ? (hit.data as T | null) : null))
    .finally(() => { inflight.delete(path); });
  inflight.set(path, p);
  return p;
}

/** Lo que entiende `nflOnDemand` (functions/src/nfl/on-demand.ts) y usa esta pantalla. */
export type NflOnDemandRequest =
  | { kind: 'team'; teamId: string }
  | { kind: 'h2h'; teamA: string; teamB: string }
  | { kind: 'game'; gameId: string };

async function callOnDemand(req: NflOnDemandRequest): Promise<boolean> {
  const key = JSON.stringify(req);
  const pending = inflight.get(key);
  if (pending) return pending as Promise<boolean>;
  const fn = httpsCallable<NflOnDemandRequest, { ok: boolean; source: string }>(
    getFunctions(app, REGION), 'nflOnDemand', { timeout: CALL_TIMEOUT_MS },
  );
  const p = fn(req)
    .then(res => res.data.source === 'fetched')
    .catch(() => false)
    .finally(() => { inflight.delete(key); });
  inflight.set(key, p);
  return p;
}

/**
 * Documento que el servidor guarda a pedido: si no está o ya caducó, se pide a
 * `nflOnDemand` y se lee otra vez. Si la función no responde queda la copia vieja.
 */
export async function loadOnDemand<T>(
  path: string,
  req: NflOnDemandRequest,
  fresh: (doc: T) => boolean,
): Promise<T | null> {
  const cached = await readNfl<T>(path);
  if (cached && fresh(cached)) return cached;
  const fetched = await callOnDemand(req);
  if (!fetched) return cached;
  mem.delete(path);
  return (await readNfl<T>(path, 0)) ?? cached;
}

/** Pide al servidor el detalle de un final que llegó sin él. */
export function requestBox(gameId: string): Promise<boolean> {
  return callOnDemand({ kind: 'game', gameId });
}

/** Escucha un documento mientras el partido se juega. */
export function watchNfl<T>(path: string, onData: (data: T | null) => void): Unsubscribe {
  return onSnapshot(
    doc(db, path),
    snap => {
      const data = snap.exists() ? (snap.data() as T) : null;
      mem.set(path, { at: Date.now(), data });
      onData(data);
    },
    () => {
      // Sin conexión: se queda lo último que llegó.
    },
  );
}

/** Lo último leído de un documento, sin ir a Firestore (para pintar al instante). */
export function peekNfl<T>(path: string): T | null | undefined {
  return mem.get(path)?.data as T | null | undefined;
}
