// Piezas del perfil de jugador (v2), con las medidas del prototipo
// (docs/prototipos/f1/fbp.css, clases «fq»): aro de porcentaje, barra delgada,
// recuadros de cifras, filtros, selector, insignia de resultado y la foto.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle } from 'react-native-svg';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { scoreFont } from '../../theme/fonts';
import { isImageUri } from '../../utils/imageUri';

/** Distancia entre dos colores `#rrggbb` (0 a 441). */
function distance(a: string, b: string): number {
  const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  if (!/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return 441;
  const [x, y] = [rgb(a), rgb(b)];
  return Math.sqrt((x[0] - y[0]) ** 2 + (x[1] - y[1]) ** 2 + (x[2] - y[2]) ** 2);
}

/** El color del equipo; si falta o se pierde contra la tarjeta (negro sobre oscuro, blanco sobre claro), uno que sí se vea. */
export function useTeamColor(color: string): string {
  const v = useV2();
  if (!color) return v.accent;
  return distance(color, v.card) < 48 ? v.t2 : color;
}

/** Aro de porcentaje (`.fqdn`): 58 en «Su papel», 50 en las estadísticas. */
export function Ring({ pct, color, size = 58 }: { pct: number | null; color: string; size?: 58 | 50 }) {
  const v = useV2();
  const w = size === 58 ? 7 : 6;
  const r = (size - w) / 2;
  const len = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, pct ?? 0));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={v.surface} strokeWidth={w} fill="none" />
        {p > 0 && (
          <Circle
            cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={w} fill="none"
            strokeDasharray={`${(len * p) / 100} ${len}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </Svg>
      <Text allowFontScaling={false} style={[size === 58 ? s.ring58 : s.ring50, { color: v.t1 }]}>{pct == null ? '—' : `${pct}%`}</Text>
    </View>
  );
}

/** Aro con su rótulo y su detalle (`.fqrg`). */
export function RingStat({ label, sub, pct, color }: { label: string; sub: string; pct: number | null; color: string }) {
  const v = useV2();
  return (
    <View style={s.rg}>
      <Ring pct={pct} color={color} size={50} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[s.rgLabel, { color: v.t1 }]}>{label}</Text>
        <Text style={[s.rgSub, { color: v.t3 }]}>{sub}</Text>
      </View>
    </View>
  );
}

/** Barra delgada con su rótulo y su cifra (`.fqsb`). */
export function StatBar({ label, value, pct, color }: { label: string; value: string; pct: number; color: string }) {
  const v = useV2();
  return (
    <View style={s.sb}>
      <View style={s.sbHead}>
        <Text style={[s.sbLabel, { color: v.t2 }]}>{label}</Text>
        <Text style={[s.sbValue, { color: v.t1 }]}>{value}</Text>
      </View>
      <Track pct={pct} color={color} height={7} />
    </View>
  );
}

/** Riel con su relleno (`.fqb`, `.fqsb .t`). */
export function Track({ pct, color, height, style }: { pct: number; color: string; height: number; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  return (
    <View style={[{ height, borderRadius: 4, backgroundColor: v.surface, overflow: 'hidden' }, style]}>
      <View style={{ height, borderRadius: 4, backgroundColor: color, width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </View>
  );
}

/** Recuadros de cifras (`.tiles.c3` y `.tiles.c4`). */
export function Tiles({ items, cols, style }: { items: { value: string; label: string }[]; cols: 3 | 4; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  const c4 = cols === 4;
  return (
    <View style={[s.tiles, style]}>
      {items.map((it, i) => (
        <View key={i} style={[s.tile, c4 && s.tile4, { backgroundColor: v.surface, borderColor: v.border }]}>
          <Text allowFontScaling={false} style={[scoreFont(c4 ? 17 : 20, '800'), c4 ? s.tileNum4 : s.tileNum, { color: v.t1 }]}>{it.value}</Text>
          <Text style={[c4 ? s.tileLabel4 : s.tileLabel, { color: v.t3 }]}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Filtros en fila que se desliza (`.schs.fqch`). */
export function Chips<K extends string>({ options, value, onChange }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  const v = useV2();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chips} contentContainerStyle={s.chipsRow}>
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[s.chip, { backgroundColor: on ? v.brand : v.surface, borderColor: on ? v.brand : v.border }]}
          >
            <Text numberOfLines={1} style={[s.chipText, { color: on ? v.onBrand : v.t2 }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Selector de dos opciones fuera de un bloque (`.tseg`): botones de 8 de relleno. */
export function Seg2<K extends string>({ options, value, onChange }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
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
            style={[s.segBtn, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}
          >
            <Text numberOfLines={1} style={[s.segText, { color: on ? v.t1 : v.t3 }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const RESULT_BG = { G: '#12905a', E: '#737373', P: '#dc2626' } as const;

/** Cuadrito del resultado (`.fqr`): G verde, E gris, P rojo. */
export function ResultBadge({ result, label }: { result: 'G' | 'E' | 'P'; label: string }) {
  return (
    <View style={[s.fqr, { backgroundColor: RESULT_BG[result] }]}>
      <Text allowFontScaling={false} style={s.fqrText}>{label}</Text>
    </View>
  );
}

/** Columna de cifra con su rótulo debajo (`.st`). `children` reemplaza a la cifra (el recuadro de calificación). */
export function StCol({ value, label, children }: { value?: string | number; label: string; children?: React.ReactNode }) {
  const v = useV2();
  return (
    <View style={s.st}>
      {children ?? <Text allowFontScaling={false} style={[s.stValue, { color: v.t1 }]}>{value}</Text>}
      <Text allowFontScaling={false} numberOfLines={1} style={[s.stLabel, { color: v.t3 }]}>{label}</Text>
    </View>
  );
}

/** Foto redonda del jugador (`.fqph`); sin foto, sus iniciales. */
export function PlayerPhoto({ uri, name, size, ring }: { uri?: string; name: string; size: number; ring?: string }) {
  const v = useV2();
  const shadow = ring ? `0px 0px 0px 3px ${ring}, 0px 6px 18px rgba(0,0,0,0.25)` : undefined;
  const initials = name.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ ]/g, '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: v.elev, boxShadow: shadow, alignItems: 'center', justifyContent: 'center' }}>
      {uri && isImageUri(uri) ? (
        <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" />
      ) : (
        <Text allowFontScaling={false} style={{ fontSize: 12, fontWeight: '800', color: v.t3 }}>{initials || '?'}</Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  ring58: { fontSize: 12.5, fontWeight: '800', lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
  ring50: { fontSize: 11, fontWeight: '800', lineHeight: lh(11), fontVariant: ['tabular-nums'] },
  rg: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rgLabel: { fontSize: 12.5, fontWeight: '700', lineHeight: 15 },
  rgSub: { fontSize: 10.5, lineHeight: lh(10.5) },
  sb: { paddingVertical: 6 },
  sbHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  sbLabel: { fontSize: 13, lineHeight: lh(13) },
  sbValue: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  tiles: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  tile: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' },
  tile4: { paddingVertical: 10, paddingHorizontal: 2 },
  tileNum: { lineHeight: 29, textAlign: 'center' },
  tileLabel: { fontSize: 11, fontWeight: '600', lineHeight: 20.3, textAlign: 'center' },
  tileNum4: { lineHeight: lh(17), textAlign: 'center' },
  tileLabel4: { fontSize: 9.5, fontWeight: '600', lineHeight: 11.4, textAlign: 'center' },
  chips: { marginHorizontal: -2, flexGrow: 0 },
  chipsRow: { gap: 6, paddingBottom: 2 },
  chip: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: 16, borderWidth: 1 },
  chipText: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },
  seg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12 },
  segBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8, borderRadius: 9 },
  segText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  fqr: { width: 16, height: 16, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  fqrText: { fontSize: 9, fontWeight: '800', lineHeight: 13, color: '#fff' },
  st: { width: 36, alignItems: 'center', gap: 1 },
  stValue: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5), fontVariant: ['tabular-nums'] },
  stLabel: { fontSize: 9, fontWeight: '600', lineHeight: lh(9) },
});
