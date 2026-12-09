// Piezas del perfil de equipo, con las medidas del prototipo (`fbp.css` y las
// clases comunes): el cuadrito de resultado (`.fqr`), la leyenda (`.lg`), los
// recuadros de cifras (`.tile`), el selector (`.tseg`), las pastillas de filtro
// (`.sch`), el título de sección (`.subh`), la tarjeta de lista (`.sec`), el
// «ver más» (`.more`) y la nota al pie (`.cap`).
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import type { Res } from './logic';

export const RES_COLOR: Record<Res, string> = { G: '#12905a', E: '#737373', P: '#dc2626' };

/** Cuadrito G / E / P de un resultado. Sin resultado ocupa su lugar, vacío; en juego lleva el punto rojo. */
export function ResBox({ res, live, label }: { res?: Res | null; live?: boolean; label?: string }) {
  const v = useV2();
  if (live) {
    return (
      <View style={s.fqr}>
        <Text allowFontScaling={false} style={[s.fqrLive, { color: v.live }]}>●</Text>
      </View>
    );
  }
  return (
    <View style={[s.fqr, !!res && { backgroundColor: RES_COLOR[res] }]}>
      {!!res && <Text allowFontScaling={false} style={s.fqrText}>{label ?? res}</Text>}
    </View>
  );
}

/** Leyenda de una gráfica: cuadrito de color y su nombre. */
export function Legend({ items, style }: { items: { color: string; label: string }[]; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  return (
    <View style={[s.lg, style]}>
      {items.map(it => (
        <View key={it.label} style={s.lgItem}>
          <View style={[s.lgSq, { backgroundColor: it.color }]} />
          <Text style={[s.lgText, { color: v.t3 }]}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Fila de recuadros de cifras: de cuatro (`.tiles.c4.fqt4`) o de tres (`.tiles.c3`). */
export function Tiles({
  items,
  style,
}: {
  items: { value: React.ReactNode; small?: string; label: string }[];
  style?: StyleProp<ViewStyle>;
}) {
  const v = useV2();
  const four = items.length === 4;
  return (
    <View style={[s.tiles, style]}>
      {items.map((it, i) => (
        <View
          key={i}
          style={[s.tile, four ? s.tile4 : s.tile3, { backgroundColor: v.surface, borderColor: v.border }]}
        >
          <Text allowFontScaling={false} style={[four ? s.tileB4 : s.tileB3, { color: v.t1 }]}>
            {it.value}
            {!!it.small && <Text style={[s.tileSmall, { color: v.t3 }]}>{` ${it.small}`}</Text>}
          </Text>
          <Text style={[four ? s.tileL4 : s.tileL3, { color: v.t3 }]}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Selector segmentado dentro de una pestaña. `small` es el de cuatro opciones de la plantilla. */
export function TSeg<K extends string>({
  options,
  value,
  onChange,
  small,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  small?: boolean;
}) {
  const v = useV2();
  return (
    <View style={[s.tseg, { backgroundColor: v.surface }]} accessibilityRole="tablist">
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[s.tsegBtn, small && s.tsegBtnSm, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}
          >
            <Text numberOfLines={1} style={[s.tsegText, small && s.tsegTextSm, { color: on ? v.t1 : v.t3 }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Pastillas de filtro que se desplazan a lo ancho («Todos», «LaLiga», «Europa League»…). */
export function Chips<K extends string>({ options, value, onChange }: { options: { key: K; label: string }[]; value: K; onChange: (key: K) => void }) {
  const v = useV2();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.schs} contentContainerStyle={s.schsIn}>
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[s.sch, { backgroundColor: on ? v.brand : v.surface, borderColor: on ? v.brand : v.border }]}
          >
            <Text style={[s.schText, { color: on ? v.onBrand : v.t2 }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Título de una sección de la lista («Próximos», «Noviembre de 2026», «Porteros · 4»). */
export function SubH({ children }: { children: React.ReactNode }) {
  const v = useV2();
  return <Text style={[s.subh, { color: v.t3 }]}>{children}</Text>;
}

/** Tarjeta de una lista de renglones. */
export function Sec({ children }: { children: React.ReactNode }) {
  const v = useV2();
  return <View style={[s.sec, { backgroundColor: v.card }]}>{children}</View>;
}

/** «Ver los 27 que faltan ›». `inBlock` es el que va al pie de un bloque, sin raya. */
export function More({ label, onPress, inBlock }: { label: string; onPress: () => void; inBlock?: boolean }) {
  const v = useV2();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[s.more, inBlock ? s.moreBlk : { borderTopWidth: 1, borderTopColor: v.border2 }]}
    >
      <Text style={[s.moreText, { color: v.accent }]}>{label}</Text>
    </Pressable>
  );
}

/** Nota al pie de un bloque o de una pestaña. */
export function Cap({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const v = useV2();
  return <Text style={[s.cap, { color: v.t3 }, style]}>{children}</Text>;
}

const s = StyleSheet.create({
  fqr: { width: 16, height: 16, borderRadius: 4, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  fqrText: { fontSize: 9, fontWeight: '800', lineHeight: 16, color: '#fff', textAlign: 'center' },
  fqrLive: { fontSize: 11, lineHeight: 16, textAlign: 'center' },

  lg: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  lgItem: { flexDirection: 'row', alignItems: 'center' },
  lgSq: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },
  lgText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },

  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, alignItems: 'center' },
  tile4: { paddingVertical: 10, paddingHorizontal: 2 },
  tile3: { paddingVertical: 12, paddingHorizontal: 6 },
  tileB4: { ...scoreFont(17, '800'), lineHeight: lh(17), textAlign: 'center' },
  tileB3: { ...scoreFont(20, '800'), lineHeight: lh(20), textAlign: 'center' },
  tileSmall: { fontSize: 11, fontWeight: "600" },
  tileL4: { fontSize: 9.5, fontWeight: '600', lineHeight: 11.4, textAlign: 'center' },
  tileL3: { fontSize: 11, fontWeight: '600', lineHeight: 20.3, textAlign: 'center' },

  tseg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12 },
  tsegBtn: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', padding: 8, borderRadius: 9 },
  tsegBtnSm: { paddingHorizontal: 4 },
  tsegText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  tsegTextSm: { fontSize: 11.5, lineHeight: lh(11.5) },

  schs: { marginHorizontal: -2, flexGrow: 0 },
  schsIn: { gap: 6, paddingBottom: 2 },
  sch: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: 16, borderWidth: 1 },
  schText: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },

  subh: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.77, textTransform: 'uppercase', marginTop: 6, marginHorizontal: 2, marginBottom: -4 },
  sec: { borderRadius: 12, overflow: 'hidden' },
  more: { padding: 10, alignItems: 'center' },
  moreBlk: { marginTop: 8, paddingBottom: 0 },
  moreText: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
});
