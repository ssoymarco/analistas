// Piezas de la búsqueda global, iguales a las del prototipo
// (docs/prototipos/f1/ap.js: `search`, `searchBody`, `row`; ap.css: `.aps`,
// `.aprq`, `.apmore`, `.apr`, `.apk`, `.apm`, `.apc.th`; f1.css: `.sq`, `.schs`).
// Los renglones de equipos, jugadores y ligas son los de Siguiendo (`SigRow`).
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle, Path } from 'react-native-svg';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { SportIcon, type SportId } from '../../ui/v2/icons';
import { haptics } from '../../utils/haptics';
import { isImageUri } from '../../utils/imageUri';

// ── Encabezado de sección (`.aps`): título a la izquierda; cuenta, nota o botón a la derecha ──

interface HeadProps {
  title: string;
  /** Texto gris de la derecha (la cuenta o «Los más seguidos»). */
  note?: string;
  /** Botón azul de la derecha («Borrar»). */
  action?: string;
  onAction?: () => void;
}

export function SearchHead({ title, note, action, onAction }: HeadProps) {
  const v = useV2();
  return (
    <View style={s.aps}>
      <Text numberOfLines={1} style={[s.apsT, { color: v.t1 }]}>
        {title}
      </Text>
      {!!note && <Text style={[s.apsN, { color: v.t3 }]}>{note}</Text>}
      {!!action && (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <Text style={[s.apsB, { color: v.accent }]}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** La tarjeta que agrupa renglones (`.sec`, sin encabezado propio). */
export function SearchCard({ children }: { children: React.ReactNode }) {
  const v = useV2();
  return <View style={[s.sec, { backgroundColor: v.card }]}>{children}</View>;
}

/** «y N más: afina la búsqueda o filtra por deporte» (`.apmore`). */
export function SearchMore({ label }: { label: string }) {
  const v = useV2();
  return (
    <View style={[s.more, { borderTopColor: v.border2 }]}>
      <Text style={[s.moreT, { color: v.t3 }]}>{label}</Text>
    </View>
  );
}

// ── Búsquedas recientes (`.aprq`) ────────────────────────────────────────────

function ClockGlyph({ color }: { color: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={12} r={8.5} />
      <Path d="M12 7.5V12l3 2" />
    </Svg>
  );
}

export function RecentChips({ items, onPress }: { items: { key: string; label: string }[]; onPress: (label: string) => void }) {
  const v = useV2();
  return (
    <View style={s.aprq}>
      {items.map(it => (
        <Pressable
          key={it.key}
          onPress={() => onPress(it.label)}
          accessibilityRole="button"
          style={({ pressed }) => [s.rq, { backgroundColor: v.surface, borderColor: v.border }, pressed && { opacity: 0.7 }]}
        >
          <ClockGlyph color={v.t3} />
          <Text numberOfLines={1} style={[s.rqT, { color: v.t2 }]}>
            {it.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// ── Filtros por deporte (`.schs.apf`): «Todo» y un deporte cada uno ──────────

export interface SearchChip {
  key: string;
  label: string;
  sport?: SportId;
}

export function SearchChips({ chips, activeKey, onChange }: { chips: SearchChip[]; activeKey: string; onChange: (key: string) => void }) {
  const v = useV2();
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.schs}>
        {chips.map(c => {
          const on = c.key === activeKey;
          const color = on ? v.onBrand : v.t2;
          return (
            <Pressable
              key={c.key}
              onPress={() => {
                haptics.selection();
                onChange(c.key);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[s.sch, { backgroundColor: on ? v.brand : v.surface, borderColor: on ? v.brand : v.border }]}
            >
              {c.sport && (
                <View style={s.schIc}>
                  <SportIcon sport={c.sport} size={14.4} color={color} />
                </View>
              )}
              <Text numberOfLines={1} style={[s.schT, { color }]}>
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ── Renglón de una nota (`.apr`): balazo, título, hace cuánto y la foto ──────

export interface NewsRowData {
  id: string;
  kicker: string;
  title: string;
  meta: string;
  image?: string;
  fresh: boolean;
}

export function NewsRow({ item, first, newLabel, onPress }: { item: NewsRowData; first: boolean; newLabel: string; onPress: () => void }) {
  const v = useV2();
  const [failed, setFailed] = React.useState(false);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={item.title}
      style={({ pressed }) => [s.apr, !first && { borderTopWidth: 1, borderTopColor: v.border2 }, pressed && { opacity: 0.7 }]}
    >
      <View style={s.aprTx}>
        <View style={s.apk}>
          <View style={[s.apkDot, { backgroundColor: v.emerald }]} />
          <Text numberOfLines={1} style={[s.apkT, { color: v.t2 }]}>
            {item.kicker}
          </Text>
          {item.fresh && (
            <View style={[s.apkNew, { backgroundColor: v.liveDim }]}>
              <Text style={[s.apkNewT, { color: v.live }]}>{newLabel}</Text>
            </View>
          )}
        </View>
        <Text numberOfLines={3} style={[s.aprB, { color: v.t1 }]}>
          {item.title}
        </Text>
        <Text numberOfLines={1} style={[s.apm, { color: v.t3 }]}>
          {item.meta}
        </Text>
      </View>
      <View style={[s.th, { backgroundColor: v.surface }]}>
        {isImageUri(item.image) && !failed && (
          <Image source={{ uri: item.image }} style={s.thImg} contentFit="cover" recyclingKey={item.image} onError={() => setFailed(true)} />
        )}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  aps: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginTop: 18, marginHorizontal: 18, marginBottom: 8 },
  apsT: { flexShrink: 1, fontSize: 15.5, fontWeight: '800', lineHeight: lh(15.5), letterSpacing: -0.1 },
  apsN: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  apsB: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },

  sec: { marginHorizontal: 16, marginBottom: 8, borderRadius: 12, overflow: 'hidden' },
  more: { paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: 1 },
  moreT: { fontSize: 11.5, lineHeight: lh(11.5) },

  aprq: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16 },
  rq: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, maxWidth: '100%' },
  rqT: { flexShrink: 1, fontSize: 13, fontWeight: '600', lineHeight: lh(13) },

  schs: { gap: 6, paddingTop: 10, paddingHorizontal: 16, paddingBottom: 6 },
  sch: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 11, borderRadius: 16, borderWidth: 1 },
  schIc: { marginRight: 1 },
  schT: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },

  apr: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  aprTx: { flex: 1, minWidth: 0, gap: 5 },
  apk: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  apkDot: { width: 6, height: 6, borderRadius: 2 },
  apkT: { flexShrink: 1, fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.63, textTransform: 'uppercase' },
  apkNew: { paddingVertical: 1, paddingHorizontal: 6, borderRadius: 6 },
  apkNewT: { fontSize: 9.5, fontWeight: '800', lineHeight: lh(9.5), letterSpacing: 0.38, textTransform: 'uppercase' },
  aprB: { fontSize: 14.5, fontWeight: '700', lineHeight: 18.85 },
  apm: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  th: { width: 84, height: 84, borderRadius: 12, overflow: 'hidden' },
  thImg: { width: 84, height: 84 },
});
