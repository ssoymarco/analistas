// Datos del inicio de básquetbol: los partidos del día elegido (en vivo) y la
// cuenta de partidos por día de toda la temporada (para la tira de días, «↩ Hoy»
// y los saltos del día sin partidos). Todo sale de Firestore; ver
// services/basketball/read.ts.
import { useEffect, useMemo, useState } from 'react';
import {
  bkDayCounts, cachedBkCurrentIndexes, cachedBkDay, getBkCurrentIndexes, subscribeBkGamesByDay, type BkSeasonIndex,
} from '../../../services/basketball/read';
import type { BkGameDoc } from '../../../services/basketball/types';

/** Los partidos de un día local, en vivo. `loading` mientras llega la primera lectura. */
export function useBkDay(localDate: string): { games: BkGameDoc[]; loading: boolean } {
  const [state, setState] = useState<{ date: string; games: BkGameDoc[] } | null>(() => {
    const c = cachedBkDay(localDate);
    return c ? { date: localDate, games: c } : null;
  });
  useEffect(() => {
    const c = cachedBkDay(localDate);
    setState(c ? { date: localDate, games: c } : null);
    return subscribeBkGamesByDay(
      localDate,
      games => setState({ date: localDate, games }),
      () => setState(prev => (prev?.date === localDate ? prev : { date: localDate, games: [] })),
    );
  }, [localDate]);
  const ready = state?.date === localDate;
  return { games: ready ? state!.games : [], loading: !ready };
}

/** Los calendarios de las temporadas en curso (una lectura por liga, 10 minutos). */
export function useBkIndexes(): BkSeasonIndex[] | null {
  const [indexes, setIndexes] = useState<BkSeasonIndex[] | null>(cachedBkCurrentIndexes);
  useEffect(() => {
    let alive = true;
    getBkCurrentIndexes().then(list => { if (alive) setIndexes(list); }).catch(() => { if (alive) setIndexes(prev => prev ?? []); });
    return () => { alive = false; };
  }, []);
  return indexes;
}

/**
 * Partidos por día para la tira. El día elegido usa la cuenta viva de su lista
 * una vez que cargó (el calendario puede ir unos minutos atrás).
 */
export function useBkCounts(
  indexes: BkSeasonIndex[] | null,
  selectedDate: string,
  dayGames: BkGameDoc[],
  dayLoading: boolean,
): Record<string, number> {
  const base = useMemo(() => (indexes ? bkDayCounts(indexes) : {}), [indexes]);
  return useMemo(() => {
    if (dayLoading) return base;
    return { ...base, [selectedDate]: dayGames.length };
  }, [base, selectedDate, dayGames.length, dayLoading]);
}
