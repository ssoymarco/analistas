// Los partidos de Favoritos: los de los equipos que sigues (con sus selecciones
// menores, como en Partidos) y los partidos que seguiste uno por uno. Los
// rivales no entran (decisión del dueño: «No entran en tus Favoritos»).
//
// · El día elegido se escucha en vivo: marcador y minuto al momento.
// · La cuenta de la tira de días (16 días a cada lado de hoy, como el
//   prototipo) sale de una sola lectura de los partidos de tus equipos en ese
//   rango, guardada 10 minutos.
//
// Todo sale de Firestore (`fb_matches`): no se le pide nada al proveedor. Un día
// que el servidor nunca guardó (muy atrás o muy adelante) se ve sin partidos.
import { useEffect, useMemo, useState } from 'react';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { getTeamsFixturesBetween, subscribeTeamsFixturesByDate } from '../../services/football/matches';
import { localDayRange } from '../../services/football/base';
import { matchFromFb } from '../../services/football/mappers';
import type { FbMatchDoc } from '../../../functions/src/shared/football/model';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useTeamsWithFamily } from '../../hooks/useTeamsWithFamily';
import type { Match } from '../../data/types';
import { isPreKickoffStateId } from '../../utils/deadState';

/** Días a cada lado de hoy con cuenta en la tira (`dayNav` del prototipo). */
export const FAV_RANGE_DAYS = 16;
const TTL_MS = 10 * 60 * 1000;
/** Tope de partidos seguidos uno por uno que se leen (los más recientes). */
const MAX_FOLLOWED_MATCHES = 60;

export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function shiftDay(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDay(new Date(y, m - 1, d + days));
}

/** Día local de un partido («2026-12-02»). */
function dayOf(m: Match): string {
  return m.timestamp ? isoDay(new Date(m.timestamp * 1000)) : m.date;
}

/** En vivo, luego por jugar, luego terminados; dentro de cada grupo, por hora. */
export function favRank(m: Match): number {
  if (isPreKickoffStateId(m.stateId)) return 1;
  if (m.status === 'live' || m.status === 'interrupted') return 0;
  if (m.status === 'finished') return 2;
  return 1;
}
export function sortFav(list: Match[]): Match[] {
  return [...list].sort((a, b) => favRank(a) - favRank(b) || (a.timestamp ?? 0) - (b.timestamp ?? 0));
}

// Rango de los equipos seguidos, guardado por equipos (10 minutos).
const rangeCache = new Map<string, { at: number; from: string; matches: Match[] }>();

export interface FavDays {
  /** Los partidos del día elegido, ya ordenados. */
  list: Match[];
  /** Mientras llega el día elegido. */
  loading: boolean;
  /** Cuántos partidos de favoritos hay cada día (para la tira). */
  counts: Record<string, number>;
}

export function useFavDays(selectedDate: string): FavDays {
  const { followedTeamIds, favoriteIds } = useFavorites();
  const teamIds = useTeamsWithFamily(followedTeamIds);
  const teamsKey = useMemo(() => [...teamIds].sort().join(','), [teamIds]);
  const matchIds = useMemo(() => favoriteIds.slice(-MAX_FOLLOWED_MATCHES), [favoriteIds]);
  const matchKey = matchIds.join(',');
  const today = isoDay(new Date());

  // ── Rango para la cuenta de la tira ─────────────────────────────────────
  const [range, setRange] = useState<Match[]>(() => rangeCache.get(teamsKey)?.matches ?? []);
  useEffect(() => {
    if (!teamsKey) { setRange([]); return; }
    const hit = rangeCache.get(teamsKey);
    if (hit && hit.from === today && Date.now() - hit.at < TTL_MS) { setRange(hit.matches); return; }
    let alive = true;
    const from = localDayRange(shiftDay(today, -FAV_RANGE_DAYS)).start;
    const to = localDayRange(shiftDay(today, FAV_RANGE_DAYS)).end;
    getTeamsFixturesBetween(teamsKey.split(','), from, to)
      .then(matches => {
        rangeCache.set(teamsKey, { at: Date.now(), from: today, matches });
        if (alive) setRange(matches);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [teamsKey, today]);

  // ── Partidos seguidos uno por uno ───────────────────────────────────────
  const [followed, setFollowed] = useState<Match[]>([]);
  useEffect(() => {
    if (!matchIds.length) { setFollowed([]); return; }
    let alive = true;
    Promise.all(matchIds.map(id =>
      getDoc(doc(db, 'fb_matches', String(id)))
        .then(s => (s.exists() ? matchFromFb(s.data() as FbMatchDoc) : null))
        .catch(() => null)))
      .then(list => { if (alive) setFollowed(list.filter((m): m is Match => !!m)); });
    return () => { alive = false; };
  }, [matchKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── El día elegido, en vivo ─────────────────────────────────────────────
  const [teamDay, setTeamDay] = useState<{ date: string; list: Match[] } | null>(null);
  useEffect(() => {
    if (!teamsKey) { setTeamDay({ date: selectedDate, list: [] }); return; }
    setTeamDay(null);
    return subscribeTeamsFixturesByDate(teamsKey.split(','), selectedDate, list => setTeamDay({ date: selectedDate, list }));
  }, [teamsKey, selectedDate]);

  // Los seguidos uno por uno que caen en el día elegido también se escuchan.
  const followedToday = useMemo(() => followed.filter(m => dayOf(m) === selectedDate).map(m => m.id), [followed, selectedDate]);
  const [liveFollowed, setLiveFollowed] = useState<Record<string, Match>>({});
  useEffect(() => {
    const unsubs = followedToday.map(id => onSnapshot(doc(db, 'fb_matches', String(id)), s => {
      if (!s.exists()) return;
      setLiveFollowed(prev => ({ ...prev, [id]: matchFromFb(s.data() as FbMatchDoc) }));
    }, () => {}));
    return () => unsubs.forEach(u => u());
  }, [followedToday.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const byId = new Map<string, Match>();
    for (const m of followed) if (dayOf(m) === selectedDate) byId.set(m.id, liveFollowed[m.id] ?? m);
    if (teamDay?.date === selectedDate) for (const m of teamDay.list) byId.set(m.id, m);
    return sortFav([...byId.values()]);
  }, [followed, liveFollowed, teamDay, selectedDate]);

  const loading = !!teamsKey && teamDay?.date !== selectedDate;

  const counts = useMemo(() => {
    const ids = new Map<string, Set<string>>();
    const add = (m: Match) => {
      const k = dayOf(m);
      if (!ids.has(k)) ids.set(k, new Set());
      ids.get(k)!.add(m.id);
    };
    range.forEach(add);
    followed.forEach(add);
    const out: Record<string, number> = {};
    ids.forEach((set, k) => { out[k] = set.size; });
    // El día elegido usa la cuenta viva de la lista una vez que cargó.
    if (!loading) out[selectedDate] = list.length;
    return out;
  }, [range, followed, list, loading, selectedDate]);

  return { list, loading, counts };
}
