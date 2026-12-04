// Pestaña Plantilla del perfil de equipo, copiada del prototipo (`team()` en
// docs/prototipos/f1/fbp.js): los jugadores por posición, con foto, dorsal,
// nombre, posición y edad.
//
// El prototipo además ordena por minutos, goles o calificación y muestra tres
// cifras por jugador (partidos, goles o atajadas y calificación). La app no
// guarda las cifras de temporada de cada jugador, así que esa parte no se dibuja.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Note } from '../../../ui/v2/Blk';
import { isImageUri } from '../../../utils/imageUri';
import type { PartidosStackParamList } from '../../../navigation/AppNavigator';
import type { SquadPlayer } from '../../../hooks/useTeamDetail';
import { Sec, SubH } from '../parts';
import type { TeamPaneProps } from '../types';

const GROUPS = ['POR', 'DEF', 'MED', 'DEL', 'JUG'] as const;

/** Iniciales para cuando el jugador no tiene foto. */
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

export function PlantillaPane({ data }: TeamPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const { info, squad } = data;

  const open = (p: SquadPlayer) =>
    navigation.push('PlayerDetail', {
      playerId: p.playerId,
      playerName: p.displayName || p.name,
      playerImage: p.image,
      teamName: info.name,
      teamLogo: info.logo,
      jerseyNumber: p.number || undefined,
    });

  const row = (p: SquadPlayer, i: number) => (
    <Pressable
      key={p.id}
      onPress={() => open(p)}
      accessibilityRole="button"
      style={[s.fqp, i > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }]}
    >
      {isImageUri(p.image) ? (
        <Image source={{ uri: p.image }} style={[s.ph, { backgroundColor: v.elev }]} contentFit="cover" />
      ) : (
        <View style={[s.ph, s.phNo, { backgroundColor: v.elev }]}>
          <Text allowFontScaling={false} style={[s.phText, { color: v.t3 }]}>{initials(p.displayName || p.name)}</Text>
        </View>
      )}
      <Text allowFontScaling={false} style={[s.nu, { color: v.t3 }]}>{p.number ? p.number : ''}</Text>
      <View style={s.tx}>
        <Text numberOfLines={1} style={[s.txB, { color: v.t1 }]}>{p.displayName || p.name}</Text>
        <Text numberOfLines={1} style={[s.txSmall, { color: v.t3 }]}>
          {t(`tx.plantilla.pos.${p.position}`, { defaultValue: t('tx.plantilla.pos.JUG') })}
          {p.age ? ` · ${t('tx.plantilla.age', { age: p.age })}` : ''}
        </Text>
      </View>
    </Pressable>
  );

  if (!squad.length) return <Note>{t('tx.plantilla.none')}</Note>;

  return (
    <>
      {GROUPS.map(g => {
        const list = squad
          .filter(p => (GROUPS as readonly string[]).includes(p.position) ? p.position === g : g === 'JUG')
          .sort((a, b) => (a.number || 99) - (b.number || 99));
        if (!list.length) return null;
        return (
          <React.Fragment key={g}>
            <SubH>{`${t(`tx.plantilla.group.${g}`)} · ${list.length}`}</SubH>
            <Sec>{list.map(row)}</Sec>
          </React.Fragment>
        );
      })}
    </>
  );
}

const s = StyleSheet.create({
  fqp: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 8, paddingHorizontal: 12 },
  ph: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden' },
  phNo: { alignItems: 'center', justifyContent: 'center' },
  phText: { fontSize: 12, fontWeight: '800', lineHeight: lh(12) },
  nu: { width: 20, textAlign: 'center', fontSize: 12, fontWeight: '800', lineHeight: lh(12), fontVariant: ['tabular-nums'] },
  tx: { flex: 1, minWidth: 0 },
  txB: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  txSmall: { fontSize: 10.5, lineHeight: lh(10.5) },
});
