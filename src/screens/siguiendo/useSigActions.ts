// Seguir, dejar de seguir y abrir un renglón de Siguiendo o de la búsqueda, de cualquier deporte.
// Fútbol usa sus listas de siempre (equipos, jugadores y ligas por id); los demás deportes, la
// clave «deporte:tipo:id» del renglón (`fkey`). Igual que en los perfiles, seguir a un rival deja
// de marcarlo como rival.
import { useCallback, useMemo } from 'react';
import { useNavigation, type NavigationProp, type ParamListBase } from '@react-navigation/native';
import { useFavorites, type SportFollowSport } from '../../contexts/FavoritesContext';
import { getRivals, setRival } from '../../services/sportRivals';
import { sigKey, type SigItem } from './useSigCatalog';

/** La clave de Modo Rival de un renglón de otro deporte (equipos; en F1 también pilotos). */
function rivalOf(it: SigItem): { sp: SportFollowSport; key: string } | null {
  if (!it.fkey) return null;
  const [sp, kind, id] = it.fkey.split(':') as [SportFollowSport, string, string];
  if (sp === 'f1') return kind === 'player' ? { sp, key: `d${id}` } : kind === 'team' ? { sp, key: `t${id}` } : null;
  return kind === 'team' ? { sp, key: id } : null;
}

export function useSigActions() {
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const {
    followedTeamIds, isFollowingTeam, toggleFollowTeam,
    followedPlayerIds, isFollowingPlayer, toggleFollowPlayer,
    followedLeagueIds, isFollowingLeague, toggleFollowLeague,
    followedSportKeys, isFollowingSport, toggleFollowSport,
  } = useFavorites();

  /** Las claves de todo lo que sigues (fútbol con `sigKey`, los demás con su clave). */
  const followedKeys = useMemo(
    () =>
      new Set<string>([
        ...followedTeamIds.map(id => sigKey('team', id)),
        ...followedPlayerIds.map(id => sigKey('player', id)),
        ...followedLeagueIds.map(id => sigKey('league', id)),
        ...followedSportKeys,
      ]),
    [followedTeamIds, followedPlayerIds, followedLeagueIds, followedSportKeys],
  );

  const isFol = useCallback(
    (it: SigItem) =>
      it.fkey
        ? isFollowingSport(it.fkey)
        : it.type === 'team' ? isFollowingTeam(it.id) : it.type === 'player' ? isFollowingPlayer(it.id) : isFollowingLeague(it.id),
    [isFollowingSport, isFollowingTeam, isFollowingPlayer, isFollowingLeague],
  );

  const toggle = useCallback(
    (it: SigItem) => {
      if (it.fkey) {
        const rv = rivalOf(it);
        if (rv && !isFollowingSport(it.fkey) && getRivals(rv.sp).has(rv.key)) setRival(rv.sp, rv.key, false);
        toggleFollowSport(it.fkey);
      } else if (it.type === 'team') toggleFollowTeam(it.id);
      else if (it.type === 'player') toggleFollowPlayer(it.id);
      else toggleFollowLeague(it.id);
    },
    [isFollowingSport, toggleFollowSport, toggleFollowTeam, toggleFollowPlayer, toggleFollowLeague],
  );

  /** Abre su perfil. Devuelve false si no hay a dónde ir. */
  const open = useCallback(
    (it: SigItem): boolean => {
      if (it.route) {
        navigation.navigate(it.route.name, it.route.params as never);
        return true;
      }
      const id = Number(it.id);
      if (!id) return false;
      if (it.type === 'team') {
        navigation.navigate('TeamDetail', { teamId: id, teamName: it.name, teamLogo: it.image, seasonId: it.seasonId });
      } else if (it.type === 'league') {
        navigation.navigate('LeagueDetail', { leagueId: id, leagueName: it.name, leagueLogo: it.emoji, seasonId: it.seasonId });
      } else {
        navigation.navigate('PlayerDetail', {
          playerId: id, playerName: it.name, playerImage: it.image, teamName: it.teamName, teamLogo: it.teamLogo, jerseyNumber: it.jerseyNumber,
        });
      }
      return true;
    },
    [navigation],
  );

  return { followedKeys, isFol, toggle, open };
}
