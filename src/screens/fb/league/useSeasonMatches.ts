// Todos los partidos de una temporada de la liga, como los entrega el calendario
// guardado (un documento por liga y temporada, ya en memoria si la pantalla lo
// pidió antes). De aquí salen las jornadas, la carrera por el primer lugar y las
// tarjetas de la pestaña Partidos.
import { useEffect, useState } from 'react';
import { InteractionManager } from 'react-native';
import { getSeasonFixtures } from '../../../services/football/leagueData';
import type { Match } from '../../../data/types';

export function useSeasonMatches(seasonId: number | null): { matches: Match[]; loading: boolean } {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(!!seasonId);

  useEffect(() => {
    if (!seasonId || seasonId <= 0) { setMatches([]); setLoading(false); return; }
    let cancelled = false;
    setMatches([]);
    setLoading(true);
    // Después de la animación de entrada, para no competir con ella.
    const task = InteractionManager.runAfterInteractions(() => {
      getSeasonFixtures(seasonId)
        .then(list => { if (!cancelled) setMatches(list); })
        .catch(() => { /* sin calendario: la pestaña lo dice */ })
        .finally(() => { if (!cancelled) setLoading(false); });
    });
    return () => { cancelled = true; task.cancel(); };
  }, [seasonId]);

  return { matches, loading };
}
