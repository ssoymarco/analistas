// Piezas comunes de las pantallas de detalle, con las medidas del prototipo:
// el bloque (`.blk`), su título (`h3`), la fila de equipos (`.sides`), el
// selector de dos o más opciones (`.tseg`), el renglón dato → valor (`.kv`),
// la nota (`.note`) y la pastilla de rótulo (`.fbtm`).
import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from '../Text';
import { lh, useV2 } from '../../theme/v2';
import { TeamLogo } from './TeamLogo';
import type { Team } from '../../data/types';

/** Tarjeta de un bloque: fondo de tarjeta, esquinas de 14 y 14 de relleno. */
export function Blk({
  title,
  right,
  children,
  style,
}: {
  title?: string;
  /** Va junto al título (una etiqueta «EN VIVO», un contador…). */
  right?: React.ReactNode;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const v = useV2();
  return (
    <View style={[s.blk, { backgroundColor: v.card }, style]}>
      {!!title && (
        <View style={s.h3row}>
          <BlkTitle>{title}</BlkTitle>
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

/** Título de bloque: 11 px, 700, mayúsculas, separación .07em, color terciario. */
export function BlkTitle({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const v = useV2();
  return <Text style={[s.h3, { color: v.t3 }, style]}>{children}</Text>;
}

/**
 * Fila con el local a la izquierda y el visitante a la derecha. Con `colors`
 * lleva el cuadrito de color de cada uno (como en el índice de presión).
 */
export function Sides({
  home,
  away,
  colors,
  size = 12,
  style,
}: {
  home: Team;
  away: Team;
  colors?: { home: string; away: string };
  /** 12 en los bloques con color; 11.5 en el minuto a minuto. */
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const v = useV2();
  const name = { fontSize: size, fontWeight: '700' as const, lineHeight: lh(size), color: v.t1, flexShrink: 1 };
  return (
    <View style={[s.sides, style]}>
      <View style={s.side}>
        {!!colors && <View style={[s.dot, { backgroundColor: colors.home }]} />}
        <TeamLogo logo={home.logo} size={18} />
        <Text numberOfLines={1} style={name}>{home.name}</Text>
      </View>
      <View style={[s.side, { justifyContent: 'flex-end' }]}>
        <Text numberOfLines={1} style={name}>{away.name}</Text>
        <TeamLogo logo={away.logo} size={18} />
        {!!colors && <View style={[s.dot, { backgroundColor: colors.away }]} />}
      </View>
    </View>
  );
}

/** Selector segmentado («Destacados / Todo»). */
export function Seg<K extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { key: K; label: string; icon?: React.ReactNode }[];
  value: K;
  onChange: (key: K) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const v = useV2();
  return (
    <View style={[s.seg, { backgroundColor: v.surface }, style]} accessibilityRole="tablist">
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[s.segBtn, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}
          >
            {o.icon}
            <Text numberOfLines={1} style={[s.segText, { color: on ? v.t1 : v.t3 }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Renglón «dato → valor» del bloque Información. El primero va sin raya. */
export function Kv({ label, value, first, last }: { label: string; value: React.ReactNode; first?: boolean; last?: boolean }) {
  const v = useV2();
  return (
    <View
      style={[
        s.kv,
        first ? { paddingTop: 0 } : { borderTopWidth: 1, borderTopColor: v.border2 },
        last && { paddingBottom: 0 },
      ]}
    >
      <Text style={[s.kvText, { color: v.t3 }]}>{label}</Text>
      {typeof value === 'string' ? (
        <Text style={[s.kvText, s.kvValue, { color: v.t1 }]}>{value}</Text>
      ) : (
        value
      )}
    </View>
  );
}

/** Nota: recuadro punteado para avisos («Sin alineaciones», «Aún no hay estadísticas»). */
export function Note({ strong, children, style }: { strong?: string; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  return (
    <View style={[s.note, { backgroundColor: v.surface, borderColor: v.border }, style]}>
      <Text style={[s.noteText, { color: v.t3 }]}>
        {!!strong && <Text style={{ color: v.t2, fontWeight: '700' }}>{strong} </Text>}
        {children}
      </Text>
    </View>
  );
}

/** Pastilla de rótulo centrada («Primer tiempo», «Medio tiempo · 0–0»). */
export function Mark({ children, strong }: { children: React.ReactNode; strong?: boolean }) {
  const v = useV2();
  return (
    <View style={s.markRow}>
      <View style={[s.mark, { backgroundColor: v.surface }]}>
        <Text style={[s.markText, { color: strong ? v.t1 : v.t2 }, strong && { fontWeight: '800' }]}>{children}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  blk: { padding: 14, borderRadius: 14 },
  h3row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  h3: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.77, textTransform: 'uppercase' },
  sides: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 2 },
  seg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12, marginBottom: 10 },
  segBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, padding: 6, borderRadius: 9 },
  segText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
  kvText: { fontSize: 13, lineHeight: lh(13) },
  kvValue: { fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  note: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 11 },
  noteText: { fontSize: 11.5, lineHeight: lh(11.5) },
  markRow: { alignItems: 'center', paddingTop: 8, paddingBottom: 4 },
  mark: { paddingVertical: 4, paddingHorizontal: 12, borderRadius: 12 },
  markText: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), fontVariant: ['tabular-nums'] },
});
