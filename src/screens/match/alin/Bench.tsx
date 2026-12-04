// La banca y las listas de jugadores (`.tseg`, `.fbbns`, `.fbbn` y `.fbth` del
// prototipo): selector de equipo y renglones con número, nombre, minuto en que
// entró o salió y calificación.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../ui/Text';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../theme/v2';
import type { Team } from '../../../data/types';
import { RatingChip } from './RatingChip';

/** Selector de equipo: local o visitante, con su escudo. */
export function TeamSeg({ home, away, value, onChange }: { home: Team; away: Team; value: 'home' | 'away'; onChange: (side: 'home' | 'away') => void }) {
  const v = useV2();
  return (
    <View style={[s.seg, { backgroundColor: v.surface }]} accessibilityRole="tablist">
      {(['home', 'away'] as const).map(k => {
        const team = k === 'home' ? home : away;
        const on = k === value;
        return (
          <Pressable
            key={k}
            onPress={() => onChange(k)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[s.segBtn, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}
          >
            <TeamLogo logo={team.logo} size={18} />
            <Text numberOfLines={1} style={[s.segText, { color: on ? v.t1 : v.t3 }]}>{team.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Rótulo de línea en la lista sin formación («Portero», «Defensas»…). */
export function LineHeader({ children }: { children: string }) {
  const v = useV2();
  return <Text style={[s.th, { color: v.t3 }]}>{children}</Text>;
}

/** Renglón de un jugador. */
export function PlayerRow({
  number,
  name,
  strong,
  inMinute,
  outMinute,
  rating,
  first,
  onPress,
}: {
  number?: number;
  name: string;
  /** Titular o suplente que entró: nombre en negrita. */
  strong?: boolean;
  inMinute?: number;
  outMinute?: number;
  rating?: number;
  /** El primero (o el que va tras un rótulo) no lleva raya arriba. */
  first?: boolean;
  onPress?: () => void;
}) {
  const v = useV2();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      style={[s.bn, !first && { borderTopWidth: 1, borderTopColor: v.border2 }]}
    >
      <Text style={[s.nu, { color: v.t3 }]}>{number || ''}</Text>
      <Text numberOfLines={1} style={[s.name, strong ? { fontWeight: '700', color: v.t1 } : { fontWeight: '500', color: v.t2 }]}>{name}</Text>
      {inMinute != null && <Text style={[s.min, { color: v.emerald }]}>▲ {inMinute}'</Text>}
      {outMinute != null && <Text style={[s.min, { color: v.live }]}>▼ {outMinute}'</Text>}
      {!!rating && <RatingChip value={rating} />}
    </Pressable>
  );
}

/** «Sin suplentes registrados», «Sin bajas». */
export function NoneRow({ children }: { children: string }) {
  const v = useV2();
  return <Text style={[s.none, { color: v.t3 }]}>{children}</Text>;
}

const s = StyleSheet.create({
  seg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12 },
  segBtn: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, padding: 8, borderRadius: 9 },
  segText: { flexShrink: 1, fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  th: { fontSize: 10, fontWeight: '800', letterSpacing: 0.9, textTransform: 'uppercase', lineHeight: lh(10), paddingTop: 12, paddingHorizontal: 2, paddingBottom: 2 },
  bn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 2 },
  nu: { width: 24, textAlign: 'center', fontSize: 13, fontWeight: '800', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  name: { flex: 1, minWidth: 0, fontSize: 13, lineHeight: lh(13) },
  min: { fontSize: 11, fontWeight: '700', lineHeight: lh(11) },
  none: { fontSize: 12, lineHeight: lh(12), paddingVertical: 5 },
});
