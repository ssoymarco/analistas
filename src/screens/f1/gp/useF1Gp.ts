// Datos de la pantalla del Gran Premio: el fin de semana (`f1_gp/{gpId}`), su
// temporada (`f1_season/{año}`) y, si existe, el flujo de la carrera
// (`f1_flow/{gpId}`). Los tres se escuchan en vivo: mientras corre una sesión
// llegan sus renglones.
import { useEffect, useState } from 'react';
import {
  cachedF1Flow,
  cachedF1Gp,
  cachedF1Season,
  subscribeF1Flow,
  subscribeF1Gp,
  subscribeF1Season,
} from '../../../services/f1/read';
import type { F1FlowDoc, F1GpDoc, F1SeasonDoc } from '../../../services/f1/types';

export function useF1Gp(gpId: string) {
  // undefined: aún no se lee; null: no existe.
  const [gp, setGp] = useState<F1GpDoc | null | undefined>(() => cachedF1Gp(gpId));
  const [flow, setFlow] = useState<F1FlowDoc | null | undefined>(() => cachedF1Flow(gpId));
  const seasonId = gp?.season;
  const [season, setSeason] = useState<F1SeasonDoc | null | undefined>(() => (seasonId ? cachedF1Season(seasonId) : undefined));

  useEffect(() => {
    setGp(cachedF1Gp(gpId));
    return subscribeF1Gp(gpId, setGp, () => setGp(g => (g === undefined ? null : g)));
  }, [gpId]);

  useEffect(() => {
    setFlow(cachedF1Flow(gpId));
    return subscribeF1Flow(gpId, setFlow);
  }, [gpId]);

  useEffect(() => {
    if (!seasonId) return;
    setSeason(cachedF1Season(seasonId));
    return subscribeF1Season(seasonId, setSeason, () => setSeason(x => (x === undefined ? null : x)));
  }, [seasonId]);

  return {
    gp,
    season: seasonId ? season : gp === null ? null : undefined,
    flow,
    loading: gp === undefined || (!!seasonId && season === undefined),
  };
}
