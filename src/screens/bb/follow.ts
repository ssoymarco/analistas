// Seguir y Modo Rival en béisbol (pantallas de liga, equipo, búsqueda y bienvenida).
//
// Seguir usa las claves por deporte de `FavoritesContext`, como el resto de los
// deportes: «bb:team:<club>» (Charros es un solo club en LMB y LMP: 303; `fk()`
// del prototipo) y «bb:league:<id>» (1 MLB, 21 LMB, 22 LMP). Se guardan en la
// cuenta con lo demás (users/{uid}.sports).
//
// Modo Rival se guarda en el teléfono (services/sportRivals.ts, por club) y lo
// usan los avisos (`bb_rival_{club}`). Marcar un rival enciende «Avisos de tus
// rivales» de béisbol, y seguir y ser rival no van juntos (como en los demás).
import { useCallback } from 'react';
import { sportFollowKey, useFavorites, type SportFollowKind } from '../../contexts/FavoritesContext';
import { getRivals, setRival, useRivalSet } from '../../services/sportRivals';
import { setSportPref } from '../../services/sportNotif';
import { bbClubOf } from '../../services/baseball/types';

/** La clave para seguir: la del club en equipos (un perfil de segunda liga sigue a su club). */
export function bbFollowKey(kind: SportFollowKind, id: string): string {
  return sportFollowKey('bb', kind, kind === 'team' ? bbClubOf(id) : id);
}

export function useBbFollow(kind: SportFollowKind, id: string) {
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const key = bbFollowKey(kind, id);
  const club = kind === 'team' ? bbClubOf(id) : id;
  const on = isFollowingSport(key);
  const toggle = useCallback(() => {
    // Si era rival y ahora lo sigue, deja de ser rival.
    if (kind === 'team' && !on && getRivals('bb').has(club)) setRival('bb', club, false);
    toggleFollowSport(key);
  }, [kind, on, club, key, toggleFollowSport]);
  return { on, toggle };
}

export function useBbRival(teamId: string) {
  const set = useRivalSet('bb');
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const club = bbClubOf(teamId);
  const key = sportFollowKey('bb', 'team', club);
  const on = set.has(club);
  /** Activa (y deja de seguirlo si lo seguía) o quita el rival. */
  const toggle = useCallback(() => {
    if (!on && isFollowingSport(key)) toggleFollowSport(key);
    setRival('bb', club, !on);
    if (!on) setSportPref('bb', 'rival', true);
  }, [on, club, key, isFollowingSport, toggleFollowSport]);
  return { on, toggle };
}
