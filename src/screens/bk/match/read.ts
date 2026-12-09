// Lecturas de Firestore de la pantalla del partido de básquetbol (colecciones
// `bk_*`, ver docs/NBA_SERVIDOR.md). Mismo patrón que `services/football/*`:
// la app solo lee documentos; lo que el servidor guarda a pedido (plantel con
// posiciones, historial entre los dos y estadísticas faltantes de un final) se
// pide a la función `bkOnDemand` y después se vuelve a leer el documento.
//
// Las lecturas pasan por `services/docCache`: lo ya visto se pinta al instante
// (también al abrir la app) y se refresca detrás.
import { getFunctions, httpsCallable } from 'firebase/functions';
import { readDoc } from '../../../services/docCache';
import app from '../../../services/firebase';

export { peekDoc as peekBk, readDoc as readBk, watchDoc as watchBk } from '../../../services/docCache';

const REGION = 'us-central1';
const CALL_TIMEOUT_MS = 25_000;

const inflight = new Map<string, Promise<unknown>>();

/** Lo que entiende `bkOnDemand` (functions/src/basketball/on-demand.ts). */
export type BkOnDemandRequest =
  | { kind: 'team'; teamId: string }
  | { kind: 'h2h'; teamA: string; teamB: string }
  | { kind: 'game'; gameId: string };

async function callOnDemand(req: BkOnDemandRequest): Promise<boolean> {
  const key = JSON.stringify(req);
  const pending = inflight.get(key);
  if (pending) return pending as Promise<boolean>;
  const fn = httpsCallable<BkOnDemandRequest, { ok: boolean; source: string }>(
    getFunctions(app, REGION), 'bkOnDemand', { timeout: CALL_TIMEOUT_MS },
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
 * `bkOnDemand` y se lee otra vez. Si la función no responde queda la copia vieja.
 */
export async function loadOnDemand<T>(
  path: string,
  req: BkOnDemandRequest,
  fresh: (doc: T) => boolean,
): Promise<T | null> {
  const cached = await readDoc<T>(path);
  if (cached && fresh(cached)) return cached;
  const fetched = await callOnDemand(req);
  if (!fetched) return cached;
  return (await readDoc<T>(path, 0)) ?? cached;
}

/** Pide al servidor las estadísticas de un final que llegó sin ellas. */
export function requestBox(gameId: string): Promise<boolean> {
  return callOnDemand({ kind: 'game', gameId });
}
