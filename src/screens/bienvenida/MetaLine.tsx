// La línea de la competencia arriba de un partido («Liga MX · Semifinales»),
// como en las tarjetas de Favoritos (`.mc-meta` de `favCard` en el prototipo).
import React from 'react';
import { StyleSheet, Text as RNText, View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { getLeagueDisplayFlag, getLeagueDisplayName } from '../../config/leagues';
import { roundDisplayName } from '../../utils/roundLabel';
import { isImageUri } from '../../utils/imageUri';
import type { Match } from '../../data/types';

export function MetaLine({ match }: { match: Match }) {
  const v = useV2();
  const { t } = useTranslation();
  const name = getLeagueDisplayName(match.leagueId, match.league);
  const round = roundDisplayName(match.roundLabel, t, match.leagueId);
  const flag = getLeagueDisplayFlag(match.leagueId, match.leagueLogo || '🏆');
  return (
    <View style={s.meta}>
      {isImageUri(flag) ? <Image source={{ uri: flag }} style={s.logo} contentFit="contain" /> : <RNText style={s.emoji}>{flag}</RNText>}
      <Text numberOfLines={1} style={[s.metaText, { color: v.t3 }]}>
        {round ? `${name} · ${round}` : name}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  // `.mc` lleva 12 arriba y `.mc-meta` sube 2: la línea empieza a 10. Entre
  // ella y el renglón van 8; el renglón ya trae sus 12 propios, de ahí el -4.
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingTop: 10, paddingHorizontal: 16, marginBottom: -4, zIndex: 1 },
  logo: { width: 14, height: 14 },
  emoji: { fontSize: 11, lineHeight: 15 },
  metaText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5), flexShrink: 1 },
});
