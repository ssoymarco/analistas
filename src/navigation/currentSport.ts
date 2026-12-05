// El deporte que se está viendo en la primera pestaña: Fútbol, Favoritos…
// Lo cambian el menú del título y la hoja «Cambiar de deporte» (y, en
// Favoritos, los renglones de «Más de cada deporte»).
//
// Al abrir la app (decisión del dueño, docs/MULTIDEPORTE_PENDIENTES.md,
// «Pantalla inicial»): si la persona ya eligió un deporte en el menú, abre en
// el último que eligió. Si nunca eligió, abre según lo que sigue: Favoritos si
// sigue dos o más deportes, ese deporte si sigue uno solo (solo F1 → Motor) y
// Fútbol si no sigue nada. Lo que se elige solo (al abrir o al terminar la
// bienvenida) no se recuerda: así, quien sigue solo fútbol y luego agrega la
// NBA pasa a abrir en Favoritos.
import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SportId } from '../ui/v2/icons';
import { useFavorites } from '../contexts/FavoritesContext';

const CHOSEN_KEY = 'v2.chosenSport';
const SPORTS: SportId[] = ['mio', 'fb', 'bk', 'nfl', 'f1', 'bb'];

let current: SportId = 'fb';
/** ¿Ya se decidió con qué deporte abrir? Antes, la primera pestaña espera en blanco. */
let decided = false;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const notify = () => listeners.forEach(l => l());

export function getCurrentSport(): SportId {
  return current;
}

/**
 * Cambia el deporte que se ve. `remember`: la persona lo eligió (menú, hoja,
 * renglón de Favoritos) y la app abrirá ahí la próxima vez.
 */
export function setCurrentSport(sport: SportId, opts?: { remember?: boolean }): void {
  if (opts?.remember) AsyncStorage.setItem(CHOSEN_KEY, sport).catch(() => {});
  if (sport === current && decided) return;
  current = sport;
  decided = true;
  notify();
}

export function useCurrentSport(): SportId {
  return useSyncExternalStore(subscribe, () => current);
}

export function useStartSportDecided(): boolean {
  return useSyncExternalStore(subscribe, () => decided);
}

/** Con qué deporte abrir según lo que se sigue (puro). */
export function startSportFor(follows: {
  fb: boolean;
  sportKeys: string[];
}): SportId {
  const followed: SportId[] = [];
  if (follows.fb) followed.push('fb');
  for (const sp of ['bk', 'nfl', 'f1', 'bb'] as const) {
    if (follows.sportKeys.some(k => k.startsWith(`${sp}:`))) followed.push(sp);
  }
  if (followed.length >= 2) return 'mio';
  return followed[0] ?? 'fb';
}

/** Lo que eligió la persona la última vez, o null. */
let chosenRead: Promise<SportId | null> | null = null;
function readChosen(): Promise<SportId | null> {
  chosenRead ??= AsyncStorage.getItem(CHOSEN_KEY)
    .then(v => (SPORTS.includes(v as SportId) ? (v as SportId) : null))
    .catch(() => null);
  return chosenRead;
}

/**
 * Decide, una sola vez por arranque, con qué deporte abre la primera pestaña.
 * Espera a que se haya leído del teléfono lo que se sigue; si algo tarda más
 * de 1.5 s, abre en Fútbol para no dejar la pantalla en blanco.
 */
export function useStartSport(): void {
  const { followedTeamIds, followedPlayerIds, followedLeagueIds, followedSportKeys, favoritesLoaded, sportFollowsLoaded } =
    useFavorites();
  const ready = favoritesLoaded && sportFollowsLoaded;
  const fb = followedTeamIds.length + followedPlayerIds.length + followedLeagueIds.length > 0;

  useEffect(() => {
    if (decided) return;
    const timer = setTimeout(() => {
      if (!decided) setCurrentSport('fb');
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (decided || !ready) return;
    let alive = true;
    readChosen().then(chosen => {
      if (!alive || decided) return;
      setCurrentSport(chosen ?? startSportFor({ fb, sportKeys: followedSportKeys }));
    });
    return () => {
      alive = false;
    };
  }, [ready, fb, followedSportKeys]);
}
