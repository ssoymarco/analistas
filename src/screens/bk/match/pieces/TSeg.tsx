// Selector de dos o tres opciones de las pestañas de básquetbol (`.tseg` del
// prototipo): fondo de superficie, la opción elegida en tarjeta con sombra.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';

export function TSeg<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string; logo?: string }[];
  value: K;
  onChange: (k: K) => void;
}) {
  const v = useV2();
  return (
    <View style={[s.seg, { backgroundColor: v.surface }]} accessibilityRole="tablist">
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[s.btn, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}
          >
            {!!o.logo && <TeamLogo logo={o.logo} size={18} />}
            <Text numberOfLines={1} style={[s.text, { color: on ? v.t1 : v.t3 }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  seg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12 },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, padding: 8, borderRadius: 9 },
  text: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), flexShrink: 1 },
});
