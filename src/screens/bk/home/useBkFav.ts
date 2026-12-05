// Los partidos de básquetbol de Favoritos: los de los equipos que sigues
// (`favItems()` del prototipo: «partidos de tus equipos») y los que sigues solos
// con su campana, hasta que terminan (`gfollow`). El día elegido se escucha en
// vivo; la cuenta de la tira sale del calendario de la temporada (una lectura por
// liga, guardada 10 minutos). Sin equipos ni partidos seguidos no se lee nada.
import { useEffect, useMemo, useState } from 'react';
import { useFavorites, sportFollowIds } from '../../../contexts/FavoritesContext';
import { bkLocalDay, getBkCurrentIndexes, subscribeBkGamesByDay, type BkSeasonIndex } from '../../../services/basketball/read';
import type { BkGameDoc } from '../../../services/basketball/types';
import { useSportNotif } from '../../../services/sportNotif';

export interface BkFavDays {
  list: BkGameDoc[];
  /** Los que están solo por su campana («Sigues este partido»). */
  only: Set<string>;
  loading: boolean;
  counts: Record<string, number>;
}

export function useBkFavDays(selectedDate: string): BkFavDays {
  const { followedSportKeys } = useFavorites();
  const teamIds = useMemo(() => sportFollowIds(followedSportKeys, 'bk', 'team'), [followedSportKeys]);
  const teamsKey = [...teamIds].sort().join(',');
  const { games: bells } = useSportNotif();
  const gamesKey = Object.keys(bells.bk).sort().join(',');
  const any = !!(teamsKey || gamesKey);

  const [indexes, setIndexes] = useState<BkSeasonIndex[]>([]);
  useEffect(() => {
    if (!any) return;
    let alive = true;
    getBkCurrentIndexes().then(l => { if (alive) setIndexes(l); }).catch(() => {});
    return () => { alive = false; };
  }, [any]);

  const [day, setDay] = useState<{ date: string; list: BkGameDoc[] } | null>(null);
  useEffect(() => {
    if (!any) { setDay({ date: selectedDate, list: [] }); return; }
    const mine = new Set(teamsKey ? teamsKey.split(',') : []);
    const one = new Set(gamesKey ? gamesKey.split(',') : []);
    setDay(null);
    return subscribeBkGamesByDay(
      selectedDate,
      games => setDay({
        date: selectedDate,
        list: games.filter(g => mine.has(String(g.homeTeam.id)) || mine.has(String(g.awayTeam.id)) || one.has(String(g.id))),
      }),
      () => setDay({ date: selectedDate, list: [] }),
    );
  }, [any, teamsKey, gamesKey, selectedDate]);

  const loading = day?.date !== selectedDate;
  const list = useMemo(() => (day?.date === selectedDate ? day.list : []), [day, selectedDate]);
  const only = useMemo(() => {
    const mine = new Set(teamIds);
    return new Set(list.filter(g => String(g.id) in bells.bk && !mine.has(String(g.homeTeam.id)) && !mine.has(String(g.awayTeam.id))).map(g => String(g.id)));
  }, [list, bells.bk, teamIds]);

  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    if (!any) return out;
    const mine = new Set(teamsKey ? teamsKey.split(',') : []);
    const one = new Set(gamesKey ? gamesKey.split(',') : []);
    for (const ix of indexes) {
      for (const g of ix.games) {
        if (!mine.has(g.homeId) && !mine.has(g.awayId) && !one.has(g.id)) continue;
        const k = bkLocalDay(g.timestamp);
        out[k] = (out[k] ?? 0) + 1;
      }
    }
    if (!loading) out[selectedDate] = list.length;
    return out;
  }, [indexes, any, teamsKey, gamesKey, loading, list.length, selectedDate]);

  return { list, only, loading, counts };
}
