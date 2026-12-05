// Los juegos de béisbol de Favoritos (`fav()` de bb.js): los de los equipos que
// sigues (por club: seguir a Charros trae sus juegos de la LMP y de la LMB) y los
// que sigues solos con su campana, hasta que terminan. El día elegido se escucha
// en vivo; la cuenta de la tira sale de los calendarios de la temporada (una
// lectura por liga, guardada 10 minutos). Sin equipos ni juegos seguidos no se
// lee nada. Igual que `useBkFavDays`.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFavorites, sportFollowIds } from '../../../contexts/FavoritesContext';
import {
  bbCurrentSeason, bbIndexesOf, bbLocalDay, getBbLeaguesNow, getLmpHalf2From, subscribeBbGamesByDay, type BbSeasonIndex,
} from '../../../services/baseball/read';
import { bbClubOf, type BbGameDoc, type BbTeamRef } from '../../../services/baseball/types';
import { useSportNotif } from '../../../services/sportNotif';

/** El club de un equipo del juego (Charros en la LMP → 303). */
const bbClubOfRef = (r: BbTeamRef) => r.club ?? bbClubOf(r.id);

export interface BbFavDays {
  list: BbGameDoc[];
  /** Los que están solo por su campana («Sigues este juego»). */
  only: Set<string>;
  loading: boolean;
  counts: Record<string, number>;
  /** El calendario de la temporada de un juego (para cómo va la serie). */
  ixOf: (g: BbGameDoc) => BbSeasonIndex | null;
  /** La línea de liga («LMP · Segunda vuelta», «MLB · Serie Mundial»). */
  half2From: number | null;
  lmpSeason: string;
}

export function useBbFavDays(selectedDate: string): BbFavDays {
  const { followedSportKeys } = useFavorites();
  const clubs = useMemo(() => sportFollowIds(followedSportKeys, 'bb', 'team'), [followedSportKeys]);
  const clubsKey = [...clubs].sort().join(',');
  const { games: bells } = useSportNotif();
  const gamesKey = Object.keys(bells.bb).sort().join(',');
  const any = !!(clubsKey || gamesKey);

  const [indexes, setIndexes] = useState<BbSeasonIndex[]>([]);
  const [half2From, setHalf2From] = useState<number | null>(null);
  useEffect(() => {
    if (!any) return;
    let alive = true;
    getBbLeaguesNow().then(l => { if (alive) setIndexes(bbIndexesOf(l)); }).catch(() => {});
    getLmpHalf2From().then(x => { if (alive) setHalf2From(x); }).catch(() => {});
    return () => { alive = false; };
  }, [any]);
  const ixOf = useCallback(
    (g: BbGameDoc) => indexes.find(ix => ix.leagueId === String(g.leagueId) && ix.season === String(g.season)) ?? null,
    [indexes],
  );

  const [day, setDay] = useState<{ date: string; list: BbGameDoc[] } | null>(null);
  useEffect(() => {
    if (!any) { setDay({ date: selectedDate, list: [] }); return; }
    const mine = new Set(clubsKey ? clubsKey.split(',') : []);
    const one = new Set(gamesKey ? gamesKey.split(',') : []);
    setDay(null);
    return subscribeBbGamesByDay(
      selectedDate,
      games => setDay({
        date: selectedDate,
        list: games.filter(g => mine.has(bbClubOfRef(g.home)) || mine.has(bbClubOfRef(g.away)) || one.has(String(g.id))),
      }),
      () => setDay({ date: selectedDate, list: [] }),
    );
  }, [any, clubsKey, gamesKey, selectedDate]);

  const loading = day?.date !== selectedDate;
  const list = useMemo(() => (day?.date === selectedDate ? day.list : []), [day, selectedDate]);
  const only = useMemo(() => {
    const mine = new Set(clubs);
    return new Set(list.filter(g => String(g.id) in bells.bb && !mine.has(bbClubOfRef(g.home)) && !mine.has(bbClubOfRef(g.away))).map(g => String(g.id)));
  }, [list, bells.bb, clubs]);

  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    if (!any) return out;
    const mine = new Set(clubsKey ? clubsKey.split(',') : []);
    const one = new Set(gamesKey ? gamesKey.split(',') : []);
    for (const ix of indexes) {
      for (const g of ix.games) {
        if (g.st === 'CANC') continue;
        const h = ix.teams[g.home]?.club ?? g.home, a = ix.teams[g.away]?.club ?? g.away;
        if (!mine.has(h) && !mine.has(a) && !one.has(g.id)) continue;
        const k = bbLocalDay(g.ts);
        out[k] = (out[k] ?? 0) + 1;
      }
    }
    if (!loading) out[selectedDate] = list.length;
    return out;
  }, [indexes, any, clubsKey, gamesKey, loading, list.length, selectedDate]);

  return { list, only, loading, counts, ixOf, half2From, lmpSeason: bbCurrentSeason('lmp') };
}
