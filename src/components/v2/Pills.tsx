// Fila de filtros de la versión 2, igual a la del prototipo (`.pills` / `.pill`):
// pastillas con su cuenta; la activa va en el verde de la marca.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { haptics } from '../../utils/haptics';

export interface Pill<K extends string = string> {
  key: K;
  label: string;
  /** Cuenta a la derecha del texto. Sin ella no se dibuja la pastillita. */
  count?: number | null;
  /** La cuenta va en rojo de «en vivo». */
  live?: boolean;
}

interface PillsProps<K extends string = string> {
  pills: Pill<K>[];
  activeKey: K;
  onChange: (key: K) => void;
}

export function Pills<K extends string = string>({ pills, activeKey, onChange }: PillsProps<K>) {
  const v = useV2();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
      {pills.map(p => {
        const on = p.key === activeKey;
        return (
          <Pressable
            key={p.key}
            onPress={() => {
              haptics.selection();
              onChange(p.key);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[
              s.pill,
              { backgroundColor: on ? v.brand : v.surface, borderColor: on ? v.brand : v.border },
            ]}
          >
            <Text numberOfLines={1} style={[s.label, { color: on ? v.onBrand : v.t2 }]}>
              {p.label}
            </Text>
            {p.count != null && (
              <View
                style={[
                  s.badge,
                  {
                    // En el prototipo la cuenta de «en vivo» conserva su rojo aun con la pastilla activa.
                    backgroundColor: p.live ? v.liveDim : on ? 'rgba(0,0,0,0.18)' : 'rgba(0,224,150,0.18)',
                  },
                ]}
              >
                <Text style={[s.badgeText, { color: p.live ? v.live : on ? v.onBrand : v.emerald }]}>{p.count}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { gap: 8, paddingHorizontal: 16, paddingTop: 10 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  label: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  badge: { paddingVertical: 1, paddingHorizontal: 6, borderRadius: 8 },
  badgeText: { fontSize: 11, fontWeight: '700', lineHeight: lh(11) },
});
