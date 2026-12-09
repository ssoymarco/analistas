// Datos del inicio de béisbol: los juegos del día elegido (en vivo), lo que se sabe
// de cada liga (temporada en curso, la siguiente, campeón y cuándo vuelve; para la
// tira de días, «↩ Hoy», los saltos del día sin juegos y «Fuera de temporada») y
// la fecha de la segunda vuelta de la LMP («LMP · Segunda vuelta»). Todo sale de
// Firestore; ver services/baseball/read.ts.
import { useEffect, useMemo, useState } from 'react';
import {
  bbCurrentSeason, bbDayCounts, bbIndexesOf, cachedBbDay, getBbLeaguesNow, getLmpHalf2From, subscribeBbGamesByDay,
  type BbLeagueNow,
} from '../../../services/baseball/read';
import type { BbGameDoc } from '../../../services/baseball/types';
import { onCacheRefresh } from '../../../services/docCache';

/** Los juegos de un día local, en vivo. `loading` mientras llega la primera lectura. */
export function useBbDay(localDate: string, enabled = true): { games: BbGameDoc[]; loading: boolean } {
  const [state, setState] = useState<{ date: string; games: BbGameDoc[] } | null>(() => {
    const c = cachedBbDay(localDate);
    return c ? { date: localDate, games: c } : null;
  });
  useEffect(() => {
    if (!enabled) { setState({ date: localDate, games: [] }); return; }
    const c = cachedBbDay(localDate);
    setState(c ? { date: localDate, games: c } : null);
    return subscribeBbGamesByDay(
      localDate,
      games => setState({ date: localDate, games }),
      () => setState(prev => (prev?.date === localDate ? prev : { date: localDate, games: [] })),
    );
  }, [localDate, enabled]);
  const ready = state?.date === localDate;
  return { games: ready ? state!.games : [], loading: !ready };
}

/** Las tres ligas hoy (una lectura del calendario por liga, guardada 10 minutos). */
export function useBbLeagues(enabled = true): BbLeagueNow[] | null {
  const [list, setList] = useState<BbLeagueNow[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const run = () => getBbLeaguesNow().then(l => { if (alive) setList(l); }).catch(() => { if (alive) setList(prev => prev ?? []); });
    run();
    // El calendario guardado se pinta al instante; cuando llega el nuevo se vuelve a pedir.
    const off = onCacheRefresh(run);
    return () => { alive = false; off(); };
  }, [enabled]);
  return list;
}

/** Desde cuándo se juega la segunda vuelta de la LMP en curso, y esa temporada. */
export function useLmpHalf2(): { half2From: number | null; season: string } {
  const [h, setH] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    getLmpHalf2From().then(x => { if (alive) setH(x); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return { half2From: h, season: bbCurrentSeason('lmp') };
}

/** Juegos por día para la tira. El día elegido usa la cuenta viva de su lista una vez que cargó. */
export function useBbCounts(leagues: BbLeagueNow[] | null, selectedDate: string, dayGames: BbGameDoc[], dayLoading: boolean): Record<string, number> {
  const base = useMemo(() => (leagues ? bbDayCounts(bbIndexesOf(leagues)) : {}), [leagues]);
  return useMemo(() => (dayLoading ? base : { ...base, [selectedDate]: dayGames.length }), [base, selectedDate, dayGames.length, dayLoading]);
}
