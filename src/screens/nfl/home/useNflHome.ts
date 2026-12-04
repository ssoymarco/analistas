// Datos del inicio de la NFL y de su parte en Favoritos. Todo sale de
// Firestore; ver services/nfl/read.ts.
//
// · El calendario de la temporada (una lectura, 10 minutos): las semanas con su
//   cuenta, la semana en curso y «Descansan».
// · Los partidos de la semana elegida, en vivo.
// · Favoritos: los partidos del día de los equipos que sigues (`fav()` del
//   prototipo), en vivo, y su cuenta por día para la tira.
import { useEffect, useMemo, useState } from 'react';
import { useFavorites, sportFollowIds } from '../../../contexts/FavoritesContext';
import {
  cachedNflCurrentIndex, cachedNflWeek, getNflCurrentIndex, nflTeamDayCounts, subscribeNflGamesByDay,
  subscribeNflWeek, type NflSeasonIndex, type NflWeek,
} from '../../../services/nfl/read';
import type { NflGameDoc } from '../../../services/nfl/types';

/** El calendario de la temporada en curso. `undefined` mientras llega; `null` si el servidor no lo tiene. */
export function useNflIndex(enabled = true): NflSeasonIndex | null | undefined {
  const [ix, setIx] = useState<NflSeasonIndex | null | undefined>(() => cachedNflCurrentIndex());
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    getNflCurrentIndex().then(v => { if (alive) setIx(v); }).catch(() => { if (alive) setIx(null); });
    return () => { alive = false; };
  }, [enabled]);
  return ix;
}

/** Los partidos de una semana, en vivo. `loading` mientras llega la primera lectura. */
export function useNflWeek(season: string | undefined, week: NflWeek | null): { games: NflGameDoc[]; loading: boolean } {
  const key = season && week ? `${season}:${week.key}` : '';
  const [state, setState] = useState<{ key: string; games: NflGameDoc[] } | null>(() => {
    const c = season && week ? cachedNflWeek(season, week.key) : undefined;
    return c ? { key, games: c } : null;
  });
  useEffect(() => {
    if (!season || !week) return;
    const c = cachedNflWeek(season, week.key);
    setState(c ? { key, games: c } : null);
    return subscribeNflWeek(
      season, week,
      games => setState({ key, games }),
      () => setState(prev => (prev?.key === key ? prev : { key, games: [] })),
    );
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const ready = !!key && state?.key === key;
  return { games: ready ? state!.games : [], loading: !ready };
}

export interface NflFavDays {
  list: NflGameDoc[];
  loading: boolean;
  counts: Record<string, number>;
}

/** Los partidos de la NFL de Favoritos: los de tus equipos. Sin equipos seguidos no se lee nada. */
export function useNflFavDays(selectedDate: string): NflFavDays {
  const { followedSportKeys } = useFavorites();
  const teamIds = useMemo(() => sportFollowIds(followedSportKeys, 'nfl', 'team'), [followedSportKeys]);
  const teamsKey = [...teamIds].sort().join(',');
  const ix = useNflIndex(!!teamsKey);

  const [day, setDay] = useState<{ date: string; list: NflGameDoc[] } | null>(null);
  useEffect(() => {
    if (!teamsKey) { setDay({ date: selectedDate, list: [] }); return; }
    const mine = new Set(teamsKey.split(','));
    setDay(null);
    return subscribeNflGamesByDay(
      selectedDate,
      games => setDay({
        date: selectedDate,
        list: games.filter(g => mine.has(String(g.homeTeam.id)) || mine.has(String(g.awayTeam.id))),
      }),
      () => setDay({ date: selectedDate, list: [] }),
    );
  }, [teamsKey, selectedDate]);

  const loading = day?.date !== selectedDate;
  const list = useMemo(() => (day?.date === selectedDate ? day.list : []), [day, selectedDate]);

  const counts = useMemo(() => {
    const out: Record<string, number> = teamsKey && ix ? nflTeamDayCounts(ix, teamsKey.split(',')) : {};
    if (teamsKey && !loading) out[selectedDate] = list.length;
    return out;
  }, [ix, teamsKey, loading, list.length, selectedDate]);

  return { list, loading, counts };
}
