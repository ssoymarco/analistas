// La campana de un partido de básquetbol, NFL o béisbol (`gf` del prototipo) y el botón
// «🔔 Seguir solo este partido» / «✓ Sigues este partido» de su Previa.
//
// Igual que el prototipo: si sigues a uno de los dos equipos, la campana silencia
// o reactiva ese partido (tema `bk_mute_{id}` / `nfl_mute_{id}`); si no, lo sigue
// solo a él (`bk_game_{id}` / `nfl_game_{id}`) y aparece en Favoritos hasta que
// termina. Se guarda en services/sportNotif.ts; los temas los pone sportTopics.ts.
import React, { useCallback } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { haptics } from '../../utils/haptics';
import { sportFollowKey, useFavorites } from '../../contexts/FavoritesContext';
import { gameBellOn, toggleGameBell, useSportNotif, type GameBellSport } from '../../services/sportNotif';
import { bbClubOf, type BbGameDoc } from '../../services/baseball/types';

export function useGameBell(sp: GameBellSport, game: { id: string | number; timestamp: number; homeTeam: { id: string | number }; awayTeam: { id: string | number } } | null | undefined) {
  const { t } = useTranslation();
  const { isFollowingSport } = useFavorites();
  const state = useSportNotif();
  const id = game ? String(game.id) : '';
  const teamF = !!game && (isFollowingSport(sportFollowKey(sp, 'team', String(game.homeTeam.id))) || isFollowingSport(sportFollowKey(sp, 'team', String(game.awayTeam.id))));
  const on = !!game && gameBellOn(state, sp, id, teamF);
  /** Cambia la campana y devuelve el aviso que se muestra abajo. */
  const toggle = useCallback((): string => {
    if (!game) return '';
    haptics.light();
    const nowOn = toggleGameBell(sp, id, game.timestamp, teamF);
    if (!nowOn) return sp === 'bb' ? t(teamF ? 'av5.tMutedBb' : 'av5.tUnfollowedBb') : t(teamF ? 'av5.tMuted' : 'av5.tUnfollowed');
    if (sp === 'bb') return t(teamF ? 'av5.tUnmutedBb' : 'av5.tFollowBb');
    return t(teamF ? 'av5.tUnmuted' : sp === 'bk' ? 'av5.tFollowBk' : 'av5.tFollowNfl');
  }, [game, sp, id, teamF, t]);
  return { on, toggle };
}

/**
 * La campana de un juego de béisbol: los equipos se siguen por su club (Charros es
 * uno solo en LMB y LMP) y los avisos dicen «juego» (bb.js › click('gf')).
 */
export function useBbGameBell(game: BbGameDoc | null | undefined) {
  const g = game
    ? { id: game.id, timestamp: game.timestamp, homeTeam: { id: game.home.club ?? bbClubOf(game.home.id) }, awayTeam: { id: game.away.club ?? bbClubOf(game.away.id) } }
    : null;
  return useGameBell('bb', g);
}

/** `.cta` / `.cta.on` al final de la Previa. */
export function FollowGameCta({ on, onPress }: { on: boolean; onPress: () => void }) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[s.cta, on ? { backgroundColor: v.emeraldDim, borderWidth: 1.5, borderColor: v.emerald } : { backgroundColor: v.brand }]}
    >
      <Text style={[s.ctaText, { color: on ? v.emerald : v.onBrand }]}>{t(on ? 'av5.following' : 'av5.followOnly')}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, borderRadius: 12 },
  ctaText: { fontSize: 14, fontWeight: '800', lineHeight: lh(14) },
});
