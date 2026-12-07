// Seguir, dejar de seguir y abrir un renglón de Siguiendo o de la búsqueda, de cualquier deporte.
// Fútbol usa sus listas de siempre (equipos, jugadores y ligas por id); los demás deportes, la
// clave «deporte:tipo:id» del renglón (`fkey`). Igual que en los perfiles, seguir a un rival deja
// de marcarlo como rival.
import { useCallback, useMemo } from 'react';
import { useNavigation, type NavigationProp, type ParamListBase } from '@react-navigation/native';
import { useFavorites, type SportFollowSport } from '../../contexts/FavoritesContext';
import { useNotificationPrefs } from '../../contexts/NotificationPrefsContext';
import { scheduleMatchSessionSync } from '../../services/matchSession';
import { getRivals, setRival } from '../../services/sportRivals';
import { setFollowMute } from '../../services/followMute';
import { setGpBell, toggleGameBell, useSportNotif } from '../../services/sportNotif';
import { defKinds, stt } from '../f1/home/f1Model';
import { sigKey, type SigItem } from './useSigCatalog';
import { evKey } from './sportCatalog';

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
    favoriteIds, isFavorite, toggleFavorite,
  } = useFavorites();
  const { isMatchMuted, toggleMatchMute } = useNotificationPrefs();
  const notif = useSportNotif();

  /** Las claves de todo lo que sigues (fútbol con `sigKey`, los demás con su clave). */
  const followedKeys = useMemo(
    () =>
      new Set<string>([
        ...followedTeamIds.map(id => sigKey('team', id)),
        ...followedPlayerIds.map(id => sigKey('player', id)),
        ...followedLeagueIds.map(id => sigKey('league', id)),
        ...followedSportKeys,
        ...favoriteIds.map(id => evKey('fb', id)),
        ...Object.keys(notif.games.bk).map(id => evKey('bk', id)),
        ...Object.keys(notif.games.nfl).map(id => evKey('nfl', id)),
        ...Object.keys(notif.games.bb).map(id => evKey('bb', id)),
        ...Object.entries(notif.gps).filter(([, b]) => Object.keys(b.s).length).map(([id]) => evKey('f1', id)),
      ]),
    [followedTeamIds, followedPlayerIds, followedLeagueIds, followedSportKeys, favoriteIds, notif.games, notif.gps],
  );

  const isFol = useCallback(
    (it: SigItem) =>
      it.ev
        ? it.ev.kind === 'game' ? it.ev.id in notif.games[it.ev.sp]
          : it.ev.kind === 'fb' ? isFavorite(it.ev.id)
          : Object.keys(notif.gps[it.ev.g.id]?.s ?? {}).length > 0
        : it.fkey
        ? isFollowingSport(it.fkey)
        : it.type === 'team' ? isFollowingTeam(it.id) : it.type === 'player' ? isFollowingPlayer(it.id) : isFollowingLeague(it.id),
    [notif, isFavorite, isFollowingSport, isFollowingTeam, isFollowingPlayer, isFollowingLeague],
  );

  const toggle = useCallback(
    (it: SigItem) => {
      // Dejar de seguir un evento borra su campana apagada (lo demás lo borra quien deja de seguirlo).
      if (it.ev) setFollowMute(it.key, false);
      if (it.ev?.kind === 'game') {
        // Seguir solo este partido o dejar de seguirlo (la campana sin equipo seguido, `ngf`).
        toggleGameBell(it.ev.sp, it.ev.id, it.ev.ts, false);
      } else if (it.ev?.kind === 'fb') {
        // Lo mismo que la campana del partido (`useMatchBell`): entra o sale de los partidos seguidos
        // uno por uno y el servidor se entera (services/matchSession.ts). Al dejarlo, su silencio se borra.
        const { id, homeTeamId, awayTeamId } = it.ev;
        if (isFavorite(id) && isMatchMuted(id)) toggleMatchMute(id);
        toggleFavorite(id);
        scheduleMatchSessionSync({ id, homeTeamId, awayTeamId });
      } else if (it.ev?.kind === 'gp') {
        // `setFol` de un Gran Premio: sus sesiones por omisión que faltan, o ninguna.
        const g = it.ev.g;
        const on = Object.keys(notif.gps[g.id]?.s ?? {}).length > 0;
        const def = defKinds(notif.prefs.f1);
        const now = Date.now();
        const sx: Record<string, string> = {};
        if (!on) for (const x of g.s) if (def.includes(x.k) && stt(x, now) === 'sched') sx[x.k] = x.id;
        const until = Math.max(...g.s.map(x => x.end || Date.parse(x.d) / 1000)) + 3600;
        setGpBell(g.id, { s: sx, until });
      } else if (it.fkey) {
        const rv = rivalOf(it);
        if (rv && !isFollowingSport(it.fkey) && getRivals(rv.sp).has(rv.key)) setRival(rv.sp, rv.key, false);
        toggleFollowSport(it.fkey);
      } else if (it.type === 'team') toggleFollowTeam(it.id);
      else if (it.type === 'player') toggleFollowPlayer(it.id);
      else toggleFollowLeague(it.id);
    },
    [notif, isFavorite, toggleFavorite, isMatchMuted, toggleMatchMute, isFollowingSport, toggleFollowSport, toggleFollowTeam, toggleFollowPlayer, toggleFollowLeague],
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
