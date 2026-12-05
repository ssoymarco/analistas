// Datos del inicio de la NFL y de su parte en Favoritos. Todo sale de
// Firestore; ver services/nfl/read.ts.
//
// · El calendario de la temporada (una lectura, 10 minutos): las semanas con su
//   cuenta, la semana en curso y «Descansan».
// · Los partidos de la semana elegida, en vivo.
// · Favoritos: los partidos del día de los equipos que sigues (menos los que
//   silenciaste con su campana) y los que sigues solos con su campana (`fav()`
//   del prototipo), en vivo, y su cuenta por día para la tira.
import { useEffect, useMemo, useState } from 'react';
import { useFavorites, sportFollowIds } from '../../../contexts/FavoritesContext';
import {
  cachedNflCurrentIndex, cachedNflWeek, getNflCurrentIndex, nflLocalDay, subscribeNflGamesByDay,
  subscribeNflWeek, type NflSeasonIndex, type NflWeek,
} from '../../../services/nfl/read';
import type { NflGameDoc } from '../../../services/nfl/types';
import { useSportNotif } from '../../../services/sportNotif';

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
  /** Los que están solo por su campana («Sigues este partido»). */
  only: Set<string>;
  loading: boolean;
  counts: Record<string, number>;
}

/**
 * Los partidos de la NFL de Favoritos (`fav()` del prototipo): los de tus equipos
 * que no silenciaste y los que sigues solos con su campana. Sin nada seguido no se lee nada.
 */
export function useNflFavDays(selectedDate: string): NflFavDays {
  const { followedSportKeys } = useFavorites();
  const teamIds = useMemo(() => sportFollowIds(followedSportKeys, 'nfl', 'team'), [followedSportKeys]);
  const teamsKey = [...teamIds].sort().join(',');
  const { games: bells, mutes } = useSportNotif();
  const gamesKey = Object.keys(bells.nfl).sort().join(',');
  const mutedKey = Object.keys(mutes.nfl).sort().join(',');
  const any = !!(teamsKey || gamesKey);
  const ix = useNflIndex(any);

  // `fav()`: partido seguido solo, o de tu equipo y no silenciado.
  const keep = useMemo(() => {
    const mine = new Set(teamsKey ? teamsKey.split(',') : []);
    const one = new Set(gamesKey ? gamesKey.split(',') : []);
    const muted = new Set(mutedKey ? mutedKey.split(',') : []);
    return (id: string, home: string, away: string) => one.has(id) || ((mine.has(home) || mine.has(away)) && !muted.has(id));
  }, [teamsKey, gamesKey, mutedKey]);

  const [day, setDay] = useState<{ date: string; list: NflGameDoc[] } | null>(null);
  useEffect(() => {
    if (!any) { setDay({ date: selectedDate, list: [] }); return; }
    setDay(null);
    return subscribeNflGamesByDay(
      selectedDate,
      games => setDay({
        date: selectedDate,
        list: games.filter(g => keep(String(g.id), String(g.homeTeam.id), String(g.awayTeam.id))),
      }),
      () => setDay({ date: selectedDate, list: [] }),
    );
  }, [any, keep, selectedDate]);

  const loading = day?.date !== selectedDate;
  const list = useMemo(() => (day?.date === selectedDate ? day.list : []), [day, selectedDate]);
  const only = useMemo(() => {
    const mine = new Set(teamIds);
    return new Set(list.filter(g => String(g.id) in bells.nfl && !mine.has(String(g.homeTeam.id)) && !mine.has(String(g.awayTeam.id))).map(g => String(g.id)));
  }, [list, bells.nfl, teamIds]);

  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    if (any && ix) {
      for (const g of ix.games) {
        if (g.statusShort === 'CANC' || !keep(g.id, g.homeId, g.awayId)) continue;
        const k = nflLocalDay(g.timestamp);
        out[k] = (out[k] ?? 0) + 1;
      }
    }
    if (any && !loading) out[selectedDate] = list.length;
    return out;
  }, [ix, any, keep, loading, list.length, selectedDate]);

  return { list, only, loading, counts };
}
