// Arranca lo de la pantalla de bloqueo al abrir la app (tokens de las tarjetas y
// el push-to-start) y mantiene al día `laDevices` con lo que sigue la persona,
// para que el servidor encienda solas las tarjetas de sus equipos y pilotos.
// También guarda en el grupo de apps los escudos de lo que sigue (las que
// arranca el servidor no pasan por la app para descargarlos).
import { useEffect } from 'react';
import { useFavorites } from '../contexts/FavoritesContext';
import { cacheFollowedCrests, initLockScreen, lockFollowsOf, lockSupported, setLockFollows } from '../services/lockScreen';

export function LockScreenSync() {
  const { followedTeamIds, followedSportKeys, favoritesLoaded, sportFollowsLoaded } = useFavorites();

  useEffect(() => initLockScreen(), []);

  useEffect(() => {
    if (!favoritesLoaded || !sportFollowsLoaded || !lockSupported()) return;
    const { follows, crests } = lockFollowsOf(followedTeamIds, followedSportKeys);
    setLockFollows(follows);
    cacheFollowedCrests(crests).catch(() => {});
  }, [followedTeamIds, followedSportKeys, favoritesLoaded, sportFollowsLoaded]);

  return null;
}
