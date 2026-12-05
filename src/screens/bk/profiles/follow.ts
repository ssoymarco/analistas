// Seguir y Modo Rival en los perfiles de básquetbol.
//
// Seguir usa las claves por deporte de `FavoritesContext` («bk:team:145»,
// «bk:player:612», «bk:league:12»), las mismas que lee Favoritos.
//
// Modo Rival se guarda en el teléfono (services/sportRivals.ts) y lo usan los
// avisos (services/sportTopics.ts). Marcar un rival enciende «Avisos de tus
// rivales» de este deporte, como el prototipo.
// Igual que en fútbol, seguir y ser rival no van juntos.
import { useCallback } from 'react';
import { sportFollowKey, useFavorites, type SportFollowKind } from '../../../contexts/FavoritesContext';
import { getRivals, setRival, useRivalSet } from '../../../services/sportRivals';
import { setSportPref } from '../../../services/sportNotif';

export function useBkFollow(kind: SportFollowKind, id: string) {
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const key = sportFollowKey('bk', kind, id);
  const on = isFollowingSport(key);
  const toggle = useCallback(() => {
    // Si era rival y ahora lo sigue, deja de ser rival.
    if (kind === 'team' && !on && getRivals('bk').has(id)) setRival('bk', id, false);
    toggleFollowSport(key);
  }, [kind, on, id, key, toggleFollowSport]);
  return { on, toggle };
}

export function useBkRival(teamId: string) {
  const set = useRivalSet('bk');
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const key = sportFollowKey('bk', 'team', teamId);
  const on = set.has(teamId);
  /** Activa (y deja de seguirlo si lo seguía) o quita el rival. */
  const toggle = useCallback(() => {
    if (!on && isFollowingSport(key)) toggleFollowSport(key);
    setRival('bk', teamId, !on);
    if (!on) setSportPref('bk', 'rival', true);
  }, [on, teamId, key, isFollowingSport, toggleFollowSport]);
  return { on, toggle };
}
