// Cargar datos con su estado. Si la lectura entregó algo guardado y lo refrescó
// detrás (`services/docCache`), se vuelve a pedir sola, sin pasar por «cargando».
import { useEffect, useState } from 'react';
import { onCacheRefresh } from '../services/docCache';

export interface Loaded<T> { data: T | undefined; loading: boolean; error: boolean }

/** Carga algo al montar (y cuando cambian `deps`). */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[], enabled = true): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ data: undefined, loading: enabled, error: false });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setState(s => ({ data: s.data, loading: true, error: false }));
    const run = (quiet: boolean) => load()
      .then(data => { if (alive) setState({ data, loading: false, error: false }); })
      .catch(() => { if (alive && !quiet) setState({ data: undefined, loading: false, error: true }); });
    run(false);
    const off = onCacheRefresh(() => { if (alive) run(true); });
    return () => { alive = false; off(); };
  }, [enabled, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}
