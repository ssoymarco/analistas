// Los dos entrenadores bajo la cancha (`.fbdts` del prototipo): foto o «DT»,
// «Entrenador · RSO» y el nombre. Tocar abre su ficha.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { isImageUri } from '../../../utils/imageUri';
import type { MatchLineup, Team } from '../../../data/types';

export function Coaches({
  home,
  away,
  lineups,
  onPress,
  inBlock,
}: {
  home: Team;
  away: Team;
  lineups: [MatchLineup, MatchLineup];
  onPress?: (isHome: boolean) => void;
  /** En su propio bloque («Entrenadores»): su margen de 12 se funde con el de 10 del título. */
  inBlock?: boolean;
}) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <View style={[s.row, inBlock && { marginTop: 2 }]}>
      {lineups.map((l, i) => {
        const team = i ? away : home;
        const can = !!onPress && !!l.coach;
        return (
          <Pressable
            key={i}
            onPress={can ? () => onPress!(!i) : undefined}
            disabled={!can}
            accessibilityRole="button"
            style={[s.btn, { backgroundColor: v.surface }]}
          >
            {l.coachImageUrl && isImageUri(l.coachImageUrl) ? (
              <Image source={{ uri: l.coachImageUrl }} style={[s.pic, { backgroundColor: v.elev }]} contentFit="cover" />
            ) : (
              <View style={[s.pic, s.noPic, { backgroundColor: v.elev }]}>
                <Text allowFontScaling={false} style={[s.dt, { color: v.t3 }]}>{t('mx.alin.coachInitials')}</Text>
              </View>
            )}
            <View style={s.txt}>
              <Text style={[s.small, { color: v.t3 }]}>{t('mx.alin.coach', { team: team.shortName })}</Text>
              <Text numberOfLines={1} style={[s.name, { color: v.t1 }]}>{l.coach || t('mx.alin.noData')}</Text>
            </View>
            <Text allowFontScaling={false} style={[s.chv, { color: v.t3 }]}>›</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: 12, marginBottom: 10 },
  btn: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 8, paddingRight: 8, paddingLeft: 9, borderRadius: 12 },
  pic: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden' },
  noPic: { alignItems: 'center', justifyContent: 'center' },
  dt: { fontSize: 11, fontWeight: '800', lineHeight: lh(11) },
  txt: { flex: 1, minWidth: 0 },
  small: { fontSize: 10, fontWeight: '700', letterSpacing: 0.2, lineHeight: lh(10) },
  name: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },
  chv: { fontSize: 18, lineHeight: 18 },
});
