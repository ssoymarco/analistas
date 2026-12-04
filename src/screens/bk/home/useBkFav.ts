// Los partidos de básquetbol de Favoritos: los de los equipos que sigues
// (`favItems()` del prototipo: «partidos de tus equipos»). El día elegido se
// escucha en vivo; la cuenta de la tira sale del calendario de la temporada
// (una lectura por liga, guardada 10 minutos). Sin equipos seguidos no se lee
// nada.
import { useEffect, useMemo, useState } from 'react';
import { useFavorites, sportFollowIds } from '../../../contexts/FavoritesContext';
import { bkLocalDay, getBkCurrentIndexes, subscribeBkGamesByDay, type BkSeasonIndex } from '../../../services/basketball/read';
import type { BkGameDoc } from '../../../services/basketball/types';

export interface BkFavDays {
  list: BkGameDoc[];
  loading: boolean;
  counts: Record<string, number>;
}

export function useBkFavDays(selectedDate: string): BkFavDays {
  const { followedSportKeys } = useFavorites();
  const teamIds = useMemo(() => sportFollowIds(followedSportKeys, 'bk', 'team'), [followedSportKeys]);
  const teamsKey = [...teamIds].sort().join(',');

  const [indexes, setIndexes] = useState<BkSeasonIndex[]>([]);
  useEffect(() => {
    if (!teamsKey) return;
    let alive = true;
    getBkCurrentIndexes().then(l => { if (alive) setIndexes(l); }).catch(() => {});
    return () => { alive = false; };
  }, [teamsKey]);

  const [day, setDay] = useState<{ date: string; list: BkGameDoc[] } | null>(null);
  useEffect(() => {
    if (!teamsKey) { setDay({ date: selectedDate, list: [] }); return; }
    const mine = new Set(teamsKey.split(','));
    setDay(null);
    return subscribeBkGamesByDay(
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
    const out: Record<string, number> = {};
    if (!teamsKey) return out;
    const mine = new Set(teamsKey.split(','));
    for (const ix of indexes) {
      for (const g of ix.games) {
        if (!mine.has(g.homeId) && !mine.has(g.awayId)) continue;
        const k = bkLocalDay(g.timestamp);
        out[k] = (out[k] ?? 0) + 1;
      }
    }
    if (!loading) out[selectedDate] = list.length;
    return out;
  }, [indexes, teamsKey, loading, list.length, selectedDate]);

  return { list, loading, counts };
}
