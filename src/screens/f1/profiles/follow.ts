// Seguir y Modo Rival en los perfiles de Fórmula 1.
//
// Seguir usa las claves por deporte de `FavoritesContext` («f1:player:106» para un
// piloto y «f1:team:5» para una escudería), las que leen Favoritos y Siguiendo.
//
// Modo Rival se guarda en el teléfono (services/sportRivals.ts, «d106» piloto,
// «t5» escudería, como el prototipo) y lo usan los avisos (services/sportTopics.ts).
// Marcar un rival enciende «Avisos de tus rivales» de Motor. Igual que en los
// demás deportes, seguir y ser rival no van juntos.
import { useCallback } from 'react';
import { sportFollowKey, useFavorites } from '../../../contexts/FavoritesContext';
import { getRivals, setRival, useRivalSet } from '../../../services/sportRivals';
import { setSportPref } from '../../../services/sportNotif';

export type F1Kind = 'd' | 't';
const kindOf = (k: F1Kind) => (k === 'd' ? 'player' : 'team');

export function useF1Follow(kind: F1Kind, id: string) {
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const key = sportFollowKey('f1', kindOf(kind), id);
  const on = isFollowingSport(key);
  const toggle = useCallback(() => {
    // Si era rival y ahora lo sigue, deja de ser rival.
    if (!on && getRivals('f1').has(kind + id)) setRival('f1', kind + id, false);
    toggleFollowSport(key);
  }, [on, kind, id, key, toggleFollowSport]);
  return { on, toggle };
}

export function useF1Rival(kind: F1Kind, id: string) {
  const set = useRivalSet('f1');
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const key = sportFollowKey('f1', kindOf(kind), id);
  const on = set.has(kind + id);
  /** Activa (y deja de seguirlo si lo seguía) o quita el rival. */
  const toggle = useCallback(() => {
    if (!on && isFollowingSport(key)) toggleFollowSport(key);
    setRival('f1', kind + id, !on);
    if (!on) setSportPref('f1', 'rival', true);
  }, [on, kind, id, key, isFollowingSport, toggleFollowSport]);
  return { on, toggle };
}
