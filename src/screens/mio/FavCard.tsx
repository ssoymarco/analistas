// Tarjeta de un partido en Favoritos (`FB.favCard` del prototipo): el renglón de
// partido de siempre con su competencia arriba («LaLiga · Jornada 23»), porque
// en Favoritos no hay encabezados de liga.
import React from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { MatchCard } from '../../components/MatchCard';
import { getLeagueDisplayFlag, getLeagueDisplayName } from '../../config/leagues';
import { roundDisplayName } from '../../utils/roundLabel';
import { isImageUri } from '../../utils/imageUri';
import type { Match } from '../../data/types';

export function FavCard({ match, last, onPress }: { match: Match; last: boolean; onPress: (m: Match) => void }) {
  const v = useV2();
  const { t } = useTranslation();
  const name = getLeagueDisplayName(match.leagueId, match.league);
  const round = roundDisplayName(match.roundLabel, t, match.leagueId);
  const flag = getLeagueDisplayFlag(match.leagueId, match.leagueLogo || '🏆');
  return (
    <View style={[s.card, !last && { borderBottomWidth: 1, borderBottomColor: v.border }]}>
      <Pressable onPress={() => onPress(match)} style={s.meta} accessibilityRole="button">
        {isImageUri(flag) ? (
          <Image source={{ uri: flag }} style={s.logo} contentFit="contain" />
        ) : (
          <RNText style={s.emoji}>{flag}</RNText>
        )}
        <Text numberOfLines={1} style={[s.metaText, { color: v.t3 }]}>
          {round ? `${name} · ${round}` : name}
        </Text>
      </Pressable>
      <MatchCard match={match} onPress={onPress} last />
    </View>
  );
}

const s = StyleSheet.create({
  // `.mc` lleva 12 arriba y `.mc-meta` sube 2: la línea empieza a 10. Entre
  // ella y el renglón van 8; el renglón ya trae sus 12 propios, de ahí el -4.
  card: { paddingTop: 10 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 16, marginBottom: -4, zIndex: 1 },
  logo: { width: 14, height: 14 },
  emoji: { fontSize: 11, lineHeight: 15 },
  metaText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5), flexShrink: 1 },
});
