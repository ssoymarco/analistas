// Piezas de Noticias, iguales a las del prototipo (docs/prototipos/f1/ap.js y
// ap.css: `.apc` portada, `.apk` balazo, `.apm`, `.apr` renglón, `.aph` nota
// principal, `.aps` título de sección, `.empty.fe`, `.toast` y los dibujos).
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { isImageUri } from '../../utils/imageUri';
import { useTabBarSpace } from '../../navigation/tabBar';

// ── Dibujos (`IC` de ap.js) ──────────────────────────────────────────────────

interface IconProps { size: number; color: string }

function Stroke({ size, color, children }: IconProps & { children: React.ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </Svg>
  );
}

export function NewsIcon({ size, color }: IconProps) {
  return (
    <Stroke size={size} color={color}>
      <Path d="M5 4h11a2 2 0 0 1 2 2v13a1 1 0 0 0 2 0V9" />
      <Path d="M5 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14" />
      <Path d="M7 8h7M7 12h7M7 16h4" />
    </Stroke>
  );
}

/** El marcador; relleno cuando la nota está guardada. */
export function MarkIcon({ size, color, filled }: IconProps & { filled?: boolean }) {
  return (
    <Stroke size={size} color={color}>
      <Path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z" fill={filled ? color : 'none'} />
    </Stroke>
  );
}

export function PlayIcon({ size, color }: IconProps) {
  return (
    <Stroke size={size} color={color}>
      <Path d="M8 5.5v13l11-6.5z" fill={color} />
    </Stroke>
  );
}

// ── Portada (`.apc`): la foto o, si no hay, el fondo de superficie ───────────

export function Cover({ uri, style, radius = 0 }: { uri?: string; style: StyleProp<ViewStyle>; radius?: number }) {
  const v = useV2();
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [uri]);
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: v.surface, borderRadius: radius }, style]}>
      {isImageUri(uri) && !failed && (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={uri} transition={150} onError={() => setFailed(true)} />
      )}
    </View>
  );
}

// ── Balazo (`.apk`): cuadrito verde, liga y «Nuevo» ──────────────────────────

export function Kicker({ label, fresh, freshLabel }: { label: string; fresh: boolean; freshLabel: string }) {
  const v = useV2();
  if (!label && !fresh) return null;
  return (
    <View style={s.apk}>
      <View style={[s.apkDot, { backgroundColor: v.emerald }]} />
      {!!label && (
        <Text numberOfLines={1} style={[s.apkT, { color: v.t2 }]}>
          {label}
        </Text>
      )}
      {fresh && (
        <View style={[s.apkNew, { backgroundColor: v.liveDim }]}>
          <Text style={[s.apkNewT, { color: v.live }]}>{freshLabel}</Text>
        </View>
      )}
    </View>
  );
}

// ── Renglón de una nota (`.apr`) ─────────────────────────────────────────────

export interface NewsItem {
  id: string;
  kicker: string;
  title: string;
  summary: string;
  meta: string;
  image?: string;
  fresh: boolean;
}

export const NewsRow = React.memo(function NewsRow({ item, first, freshLabel, onPress }: {
  item: NewsItem; first: boolean; freshLabel: string; onPress: (id: string) => void;
}) {
  const v = useV2();
  return (
    <Pressable
      onPress={() => onPress(item.id)}
      accessibilityRole="button"
      accessibilityLabel={item.title}
      style={({ pressed }) => [s.apr, !first && { borderTopWidth: 1, borderTopColor: v.border2 }, pressed && { opacity: 0.7 }]}
    >
      <View style={s.aprTx}>
        <Kicker label={item.kicker} fresh={item.fresh} freshLabel={freshLabel} />
        <Text numberOfLines={3} style={[s.aprB, { color: v.t1 }]}>
          {item.title}
        </Text>
        <Text numberOfLines={1} style={[s.apm, { color: v.t3 }]}>
          {item.meta}
        </Text>
      </View>
      <Cover uri={item.image} style={s.th} radius={12} />
    </Pressable>
  );
});

/** Lista de renglones en su tarjeta (`.sec.apl`). */
export function NewsList({ items, freshLabel, onPress }: { items: NewsItem[]; freshLabel: string; onPress: (id: string) => void }) {
  const v = useV2();
  return (
    <View style={[s.sec, { backgroundColor: v.card }]}>
      {items.map((it, i) => (
        <NewsRow key={it.id} item={it} first={i === 0} freshLabel={freshLabel} onPress={onPress} />
      ))}
    </View>
  );
}

// ── Nota principal (`.aph`) ──────────────────────────────────────────────────

export function NewsHero({ item, freshLabel, onPress }: { item: NewsItem; freshLabel: string; onPress: (id: string) => void }) {
  const v = useV2();
  return (
    <Pressable
      onPress={() => onPress(item.id)}
      accessibilityRole="button"
      accessibilityLabel={item.title}
      style={({ pressed }) => [s.aph, { backgroundColor: v.card }, pressed && { opacity: 0.85 }]}
    >
      <Cover uri={item.image} style={s.heroCover} />
      <View style={s.aphTx}>
        <Kicker label={item.kicker} fresh={item.fresh} freshLabel={freshLabel} />
        <Text style={[s.aphB, { color: v.t1 }]}>{item.title}</Text>
        {!!item.summary && (
          <Text numberOfLines={2} style={[s.aphSu, { color: v.t2 }]}>
            {item.summary}
          </Text>
        )}
        <Text numberOfLines={1} style={[s.apm, { color: v.t3 }]}>
          {item.meta}
        </Text>
      </View>
    </Pressable>
  );
}

// ── Título de sección (`.aps`) ───────────────────────────────────────────────

export function SectionHead({ title, note }: { title: string; note?: string }) {
  const v = useV2();
  return (
    <View style={s.aps}>
      <Text numberOfLines={1} style={[s.apsT, { color: v.t1 }]}>{title}</Text>
      {!!note && <Text style={[s.apsN, { color: v.t3 }]}>{note}</Text>}
    </View>
  );
}

// ── Vacío (`.empty.fe`) ──────────────────────────────────────────────────────

export function Empty({ emoji, title, body }: { emoji: string; title: string; body: string }) {
  const v = useV2();
  return (
    <View style={s.empty}>
      <View style={s.big}>
        <Text allowFontScaling={false} style={s.bigT}>{emoji}</Text>
      </View>
      <Text style={[s.emptyT, { color: v.t1 }]}>{title}</Text>
      <Text style={[s.emptyB, { color: v.t2 }]}>{body}</Text>
    </View>
  );
}

// ── Aviso (`.toast`): abajo, sobre la barra; se va a los 3 segundos ─────────

export function useToast(): [string | null, (msg: string) => void] {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const show = React.useCallback((m: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMsg(m);
    timer.current = setTimeout(() => setMsg(null), 3000);
  }, []);
  return [msg, show];
}

export function Toast({ message }: { message: string | null }) {
  const v = useV2();
  const space = useTabBarSpace();
  if (!message) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[s.toast, { bottom: Platform.OS === 'ios' ? space + 2 : 12, backgroundColor: v.t1 }]}
    >
      <Text style={[s.toastT, { color: v.bg }]}>{message}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  apk: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  apkDot: { width: 6, height: 6, borderRadius: 2 },
  apkT: { flexShrink: 1, fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.63, textTransform: 'uppercase' },
  apkNew: { paddingVertical: 1, paddingHorizontal: 6, borderRadius: 6 },
  apkNewT: { fontSize: 9.5, fontWeight: '800', lineHeight: lh(9.5), letterSpacing: 0.38, textTransform: 'uppercase' },
  apm: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },

  sec: { marginHorizontal: 16, borderRadius: 12, overflow: 'hidden' },
  apr: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  aprTx: { flex: 1, minWidth: 0, gap: 5 },
  aprB: { fontSize: 14.5, fontWeight: '700', lineHeight: 18.85 },
  th: { width: 84, height: 84 },

  aph: { marginHorizontal: 16, borderRadius: 16, overflow: 'hidden' },
  heroCover: { width: '100%', aspectRatio: 16 / 9 },
  aphTx: { gap: 7, paddingTop: 12, paddingHorizontal: 14, paddingBottom: 14 },
  aphB: { fontSize: 19, fontWeight: '800', lineHeight: 23.18, letterSpacing: -0.2 },
  aphSu: { fontSize: 13.5, lineHeight: 18.9 },

  aps: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginTop: 18, marginHorizontal: 18, marginBottom: 8 },
  apsT: { flexShrink: 1, fontSize: 15.5, fontWeight: '800', lineHeight: lh(15.5), letterSpacing: -0.1 },
  apsN: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },

  empty: { alignItems: 'center', paddingTop: 44, paddingHorizontal: 28, paddingBottom: 30 },
  big: { height: 63.8, alignItems: 'center', justifyContent: 'center' },
  bigT: { fontSize: 44, lineHeight: 63.8 },
  emptyT: { marginTop: 8, marginBottom: 4, fontSize: 17, fontWeight: '700', lineHeight: lh(17), textAlign: 'center' },
  emptyB: { fontSize: 14, lineHeight: lh(14), textAlign: 'center' },

  toast: {
    position: 'absolute', left: 16, right: 16, zIndex: 9, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 14,
    boxShadow: '0px 8px 24px rgba(0,0,0,0.3)',
  },
  toastT: { fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
});
