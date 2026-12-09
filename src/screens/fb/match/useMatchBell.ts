// La campana de un partido de fútbol (`gf` de fb.js) y el botón «🔔 Seguir solo este
// partido» / «✓ Sigues este partido» de su Previa. Hace lo mismo que la de básquetbol,
// NFL y béisbol (avisos/GameBell.tsx):
//
// · No sigues a ninguno de los dos equipos: un toque sigue solo ese partido. Se guarda
//   en los partidos seguidos uno por uno (FavoritesContext), por eso aparece en
//   Favoritos, y el servidor le manda sus avisos al teléfono (services/matchSession.ts).
// · Sigues a uno de los dos: un toque silencia ese partido, otro lo reactiva.
//
// Antes abría la hoja «Notificaciones de este partido» de la versión anterior, que no
// seguía nada si no se movía un interruptor (reporte del dueño, 6-dic-2026).
import { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { Match } from '../../../data/types';
import { useFavorites } from '../../../contexts/FavoritesContext';
import { useNotificationPrefs } from '../../../contexts/NotificationPrefsContext';
import { ensureMatchSession, scheduleMatchSessionSync } from '../../../services/matchSession';
import { haptics } from '../../../utils/haptics';

export function useMatchBell(match: Match, final: boolean) {
  const { t } = useTranslation();
  const { isFavorite, toggleFavorite, isFollowingTeam } = useFavorites();
  const { isMatchMuted, toggleMatchMute, matchEventOverrides, clearAllMatchEventOverrides } = useNotificationPrefs();
  const id = match.id;
  const homeId = match.homeTeam.id;
  const awayId = match.awayTeam.id;
  const teamF = isFollowingTeam(homeId) || isFollowingTeam(awayId);
  const alone = isFavorite(id);
  // Ajustes propios guardados con la hoja anterior: cuentan como seguirlo.
  const own = Object.keys(matchEventOverrides[id] ?? {}).length > 0;
  const muted = isMatchMuted(id);
  const on = !muted && (teamF || alone || own);

  // Si el aviso al servidor falló al seguirlo (sin señal), se reintenta al abrir el partido.
  useEffect(() => {
    if (!final && !muted && (alone || own)) ensureMatchSession({ id, homeTeamId: homeId, awayTeamId: awayId }).catch(() => {});
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Cambia la campana y devuelve el aviso que se muestra abajo. */
  const toggle = useCallback((): string => {
    haptics.light();
    const ref = { id, homeTeamId: homeId, awayTeamId: awayId };
    if (on) {
      if (teamF) { toggleMatchMute(id); return t('av5.tMuted'); }
      if (alone) toggleFavorite(id);
      if (own) clearAllMatchEventOverrides(id);
      scheduleMatchSessionSync(ref);
      return t('av5.tUnfollowed');
    }
    if (!teamF && !alone) toggleFavorite(id);
    if (muted) toggleMatchMute(id);
    scheduleMatchSessionSync(ref);
    return t(teamF ? 'av5.tUnmuted' : 'av5.tFollowFb');
  }, [on, teamF, alone, own, muted, id, homeId, awayId, toggleMatchMute, toggleFavorite, clearAllMatchEventOverrides, t]);

  return { on, toggle };
}
