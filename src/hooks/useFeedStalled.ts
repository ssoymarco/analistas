// ── useFeedStalled — "el proveedor no está siguiendo este partido" ───────────
//
// True cuando el partido sigue en "No iniciado" (NS) 10+ minutos después de su
// hora: API-Sports no está cubriendo el partido en vivo (cuartos de final de la
// Liga MX, 26 y 29-nov-2026). En vez de la hora de inicio — que parece "aún no
// empieza" — la UI dice "Sin datos en vivo". Regla compartida con el servidor
// en functions/src/shared/football/feedStall.ts.
//
// Sin tick por segundo: un solo setTimeout despierta al componente justo cuando
// el partido cruza el umbral; cualquier otro render reevalúa con Date.now().

import { useEffect, useState } from 'react';
import { feedStallStartsAt } from '../../functions/src/shared/football/feedStall';
import type { Match } from '../data/types';

const MAX_WAIT_MS = 24 * 3600_000;

export function useFeedStalled(
  match: Pick<Match, 'status' | 'statusShort' | 'timestamp' | 'stateId'>,
): boolean {
  // Solo partidos programados de verdad (un retraso conocido ya tiene su pastilla).
  const at = match.status === 'scheduled' && match.stateId == null ? feedStallStartsAt(match) : null;
  const [, wake] = useState(0);

  useEffect(() => {
    if (at === null) return;
    const wait = at * 1000 - Date.now();
    if (wait <= 0 || wait > MAX_WAIT_MS) return;
    const id = setTimeout(() => wake(n => n + 1), wait + 250);
    return () => clearTimeout(id);
  }, [at]);

  return at !== null && Date.now() / 1000 >= at;
}
