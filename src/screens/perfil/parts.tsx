// Piezas del Perfil y de las pantallas que abre (Racha, Hazte Titular, Ícono),
// copiadas del prototipo (docs/prototipos/f1/ap.js y ap.css, «Paso 5»):
// la barra de arriba de un detalle (`.top`), el título de sección (`.slabel`),
// la tarjeta de renglones (`.sec`) con su renglón (`.mrw.nrow`), los botones de
// opción (`.ldc`), los recuadros de cifras (`.tiles.c3`), la invitación a ser
// Titular (`.appr`), los botones grandes (`.cta`), el interruptor (`.sw`) y la
// hoja (`.sheet`).
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2, type V2Tokens } from '../../theme/v2';
import { scoreFont } from '../../theme/fonts';
import { Glass } from '../../ui/v2/Glass';
import { RoundButton } from '../../ui/v2/RoundButton';
import { BackIcon } from '../../ui/v2/icons';

const IOS = Platform.OS === 'ios';

/** Naranja de la racha (`#ff8a1f`) y el tono oscuro de lo que va encima. */
export const ORANGE = '#ff8a1f';
export const ON_ORANGE = '#1f1000';

/** Mezcla dos colores #rrggbb como `color-mix(in srgb, a p%, b)`. */
export function mix(a: string, b: string, p: number): string {
  const ca = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const cb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  const c = ca.map((x, i) => Math.round(x * p + cb[i] * (1 - p)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Raya fuerte del prototipo (`--hborder`): círculos de la semana y botón «Editar». */
export const hborder = (v: V2Tokens) => (v.isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.2)');

// ── Dibujos ───────────────────────────────────────────────────────────────────

function Stroke({ size, color, width = 2, children }: { size: number; color: string; width?: number; children: React.ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </Svg>
  );
}

export function UserIcon({ size, color }: { size: number; color: string }) {
  return (
    <Stroke size={size} color={color}>
      <Circle cx={12} cy={8} r={4} />
      <Path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
    </Stroke>
  );
}

export function CrownIcon({ size, color }: { size: number; color: string }) {
  return (
    <Stroke size={size} color={color}>
      <Path d="M4 18h16M5 15 3.5 7l5 3.5L12 5l3.5 5.5 5-3.5L19 15z" />
    </Stroke>
  );
}

export function TickIcon({ size, color, width = 2 }: { size: number; color: string; width?: number }) {
  return (
    <Stroke size={size} color={color} width={width}>
      <Path d="m5 12 5 5 9-10" />
    </Stroke>
  );
}

/** Ícono de la app (`.apic2`): esquinas de 22.5 % y un filo de 1 (o la sombra que se pida). */
export function IconPic({ source, size, shadow, style }: { source: ImageSourcePropType; size: number; shadow?: string; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  const r = size * 0.225;
  return (
    <View style={[{ width: size, height: size, borderRadius: r, boxShadow: shadow ?? `0px 0px 0px 1px ${v.border2}` }, style]}>
      <Image source={source} style={{ width: size, height: size, borderRadius: r }} />
    </View>
  );
}

// ── Barra de arriba de un detalle (`.top`) ────────────────────────────────────

export function TopBar({ title, onBack, right }: { title: string; onBack: () => void; right?: React.ReactNode }) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <View style={s.top}>
      <RoundButton size={36} onPress={onBack} accessibilityLabel={t('tx.back')}>
        {c => <BackIcon size={20} color={c} />}
      </RoundButton>
      <View style={s.ttlWrap}>
        <Text numberOfLines={1} style={[s.ttl, { color: v.t2 }]}>{title}</Text>
      </View>
      {right ?? <View style={{ width: 36, height: 36 }} />}
    </View>
  );
}

// ── Título de sección y tarjeta de renglones ─────────────────────────────────

export function SLabel({ children }: { children: string }) {
  const v = useV2();
  return <Text style={[s.slabel, { color: v.t3 }]}>{children}</Text>;
}

export function Sec({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  const kids = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[s.sec, { backgroundColor: v.card }, style]}>
      {kids.map((k, i) =>
        React.isValidElement(k) ? React.cloneElement(k as React.ReactElement<{ last?: boolean }>, { last: i === kids.length - 1 }) : k,
      )}
    </View>
  );
}

/** Renglón de la tarjeta: emoji, nombre (y debajo una línea) y lo de la derecha. */
export function Row({
  emoji,
  label,
  sub,
  right,
  onPress,
  last,
  chevron = true,
  accessibilityLabel,
}: {
  emoji: string;
  label: string;
  sub?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  last?: boolean;
  /** `›` al final cuando no hay otra cosa a la derecha. */
  chevron?: boolean;
  accessibilityLabel?: string;
}) {
  const v = useV2();
  const body = (
    <>
      <Text style={s.rowE}>{emoji}</Text>
      <View style={s.rowTx}>
        <Text numberOfLines={1} style={[s.rowB, { color: v.t1 }]}>{label}</Text>
        {!!sub && <Text style={[s.rowS, { color: v.t3 }]}>{sub}</Text>}
      </View>
      {right}
      {right === undefined && chevron && <Chevron />}
    </>
  );
  const style = [s.row, !last && { borderBottomWidth: 1, borderBottomColor: v.border }];
  if (!onPress) return <View style={style}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [style, pressed && { backgroundColor: v.border2 }]}
    >
      {body}
    </Pressable>
  );
}

export function Chevron() {
  const v = useV2();
  return <Text style={[s.chv, { color: v.t3 }]}>›</Text>;
}

/** Botones de opción en fila (`.ldc`): el elegido va en verde. */
export function Ldc<K extends string>({ options, value, onChange }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  const v = useV2();
  return (
    <View style={s.ldc} accessibilityRole="radiogroup">
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[s.ldcBtn, { backgroundColor: on ? v.brand : v.surface, borderColor: on ? v.brand : v.border }]}
          >
            <Text style={[s.ldcT, { color: on ? v.onBrand : v.t2 }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ── Recuadros de cifras (`.tiles.c3`) ─────────────────────────────────────────

export function Tile({ value, label, extra, onPress }: { value: string; label: string; extra?: string; onPress?: () => void }) {
  const v = useV2();
  const inner = (
    <>
      <Text allowFontScaling={false} style={[scoreFont(20, '800'), s.tileN, { color: v.t1 }]}>
        {value}
        {!!extra && <Text style={[s.tileX, { color: v.t1 }]}>{extra}</Text>}
      </Text>
      <Text style={[s.tileL, { color: v.t3 }]}>{label}</Text>
    </>
  );
  const box = [s.tile, { backgroundColor: v.surface, borderColor: v.border }];
  if (!onPress) return <View style={box}>{inner}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [box, pressed && { opacity: 0.7 }]}>
      {inner}
    </Pressable>
  );
}

export function Tiles({ children }: { children: React.ReactNode }) {
  return <View style={s.tiles}>{children}</View>;
}

// ── Pastilla verde (`.apup`) e invitación a ser Titular (`.appr`) ────────────

export function Apup({ children }: { children: string }) {
  const v = useV2();
  return (
    <View style={[s.apup, { backgroundColor: v.brand }]}>
      <Text style={[s.apupT, { color: v.onBrand }]}>{children}</Text>
    </View>
  );
}

/** Cuadro dorado con la corona (`.cr`). */
export function Crown({ size = 40, radius = 12, icon = 21 }: { size?: number; radius?: number; icon?: number }) {
  return (
    <LinearGradient colors={['#ffd24a', '#f5a301']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.cr, { width: size, height: size, borderRadius: radius }]}>
      <CrownIcon size={icon} color="#241800" />
    </LinearGradient>
  );
}

export function Appr({ title, sub, cta, onPress }: { title: string; sub: string; cta: string; onPress: () => void }) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.85 }}>
      <LinearGradient
        colors={[mix('#f5b301', v.card, 0.24), v.card, v.card]}
        locations={[0, 0.7, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.appr}
      >
        <Crown />
        <View style={s.apprTx}>
          <Text numberOfLines={1} style={[s.apprB, { color: v.t1 }]}>{title}</Text>
          <Text style={[s.apprS, { color: v.t2 }]}>{sub}</Text>
        </View>
        <Apup>{cta}</Apup>
      </LinearGradient>
    </Pressable>
  );
}

// ── Botones grandes (`.cta`, `.cta.ghost`, `.cta.apdanger`) ─────────────────

export function Cta({
  label,
  onPress,
  kind = 'brand',
  disabled,
  busy,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'brand' | 'ghost' | 'danger';
  disabled?: boolean;
  /** Mientras la tienda o el servidor responden. */
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = useV2();
  const bg = kind === 'brand' ? v.brand : kind === 'danger' ? '#dc2626' : v.surface;
  const fg = kind === 'brand' ? v.onBrand : kind === 'danger' ? '#ffffff' : v.t1;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      style={({ pressed }) => [s.cta, { backgroundColor: bg }, (disabled || busy) && { opacity: 0.45 }, pressed && { opacity: 0.85 }, style]}
    >
      <Text style={[kind === 'ghost' ? s.ctaGhostT : s.ctaT, { color: fg }]}>{busy ? '…' : label}</Text>
    </Pressable>
  );
}

// ── Interruptor (`.sw`) ───────────────────────────────────────────────────────

export function Switch({ value, onChange, accessibilityLabel }: { value: boolean; onChange: (next: boolean) => void; accessibilityLabel: string }) {
  const v = useV2();
  const x = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(x, { toValue: value ? 1 : 0, duration: 150, useNativeDriver: true }).start();
  }, [value, x]);
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      style={[s.sw, { backgroundColor: value ? v.brand : v.border, boxShadow: `inset 0px 0px 0px 1px ${v.border}` }]}
    >
      <Animated.View style={[s.swKnob, { transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 18] }) }] }]} />
    </Pressable>
  );
}

// ── Hoja (`.sheet`) ───────────────────────────────────────────────────────────
// La misma de «Cambiar de deporte» (components/v2/SportSheet.tsx): en iPhone,
// vidrio a 8 de los bordes con esquinas de 32; en Android, Material 3 pegada
// abajo. `scroll` la deja crecer hasta el 85 % del alto y desplazarse (legales).

export function Sheet({
  visible,
  onClose,
  title,
  children,
  scroll,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  scroll?: boolean;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const anim = useRef(new Animated.Value(0)).current;
  // Se monta primero y se anima después, ya con la hoja en pantalla.
  useEffect(() => {
    if (visible) {
      setMounted(true);
      return;
    }
    Animated.timing(anim, { toValue: 0, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
      if (finished) setMounted(false);
    });
  }, [visible, anim]);
  useEffect(() => {
    if (mounted && visible) {
      Animated.timing(anim, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }
  }, [mounted, visible, anim]);

  if (!mounted) return null;

  const head = (
    <>
      <View
        style={[
          IOS ? s.grab : s.grabAndroid,
          { backgroundColor: IOS ? (v.isDark ? 'rgba(255,255,255,0.3)' : 'rgba(17,17,17,0.3)') : v.isDark ? 'rgba(214,214,219,0.4)' : 'rgba(71,71,71,0.4)' },
        ]}
      />
      <View style={s.shHead}>
        <Text style={[IOS ? s.shTitle : s.shTitleAndroid, { color: v.t1 }]}>{title}</Text>
        <Pressable onPress={onClose} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('pfx.close')}>
          <Glass radius={18} shadow="0px 2px 10px rgba(0,0,0,0.22)" androidColor="transparent" style={s.shClose}>
            <Text style={[s.shCloseT, { color: IOS ? v.t1 : v.t2 }]}>✕</Text>
          </Glass>
        </Pressable>
      </View>
    </>
  );
  const body = scroll ? (
    <ScrollView style={s.shScroll} showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  ) : (
    children
  );
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [640, 0] });

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: anim }]}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: IOS ? v.scrim : 'rgba(0,0,0,0.32)' }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('pfx.close')}
        />
      </Animated.View>
      <Animated.View style={[IOS ? s.pos : s.posAndroid, { transform: [{ translateY }] }]} pointerEvents="box-none">
        {IOS ? (
          <Glass variant="sheet" radius={32} style={[s.sheet, scroll && s.sheetTall]}>
            {head}
            {body}
          </Glass>
        ) : (
          <View style={[s.sheetAndroid, scroll && s.sheetTall, { backgroundColor: v.isDark ? v.card : '#f4f4f4', paddingBottom: 34 + insets.bottom }]}>
            {head}
            {body}
          </View>
        )}
      </Animated.View>
    </Modal>
  );
}

/** Párrafo de una hoja (`.aptxt`). */
export function SheetText({ children }: { children: React.ReactNode }) {
  const v = useV2();
  return <Text style={[s.aptxt, { color: v.t2 }]}>{children}</Text>;
}

export const ps = StyleSheet.create({
  // `.pane.p2`: 12 arriba, 16 a los lados, 30 abajo y 10 entre bloques.
  pane: { paddingTop: 12, paddingHorizontal: 16, paddingBottom: 30, gap: 10 },
});

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 8 },
  ttlWrap: { flex: 1, minWidth: 0, alignItems: 'center' },
  ttl: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },

  slabel: {
    marginTop: 4,
    marginHorizontal: 2,
    marginBottom: -4,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: lh(11),
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  sec: { borderRadius: 12, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 16 },
  rowE: { fontSize: 17, lineHeight: lh(17) },
  rowTx: { flex: 1, minWidth: 0 },
  rowB: { fontSize: 14.5, fontWeight: '700', lineHeight: lh(14.5) },
  rowS: { fontSize: 11.5, lineHeight: lh(11.5) },
  chv: { fontSize: 18, lineHeight: 18 },

  ldc: { flexDirection: 'row', gap: 5 },
  ldcBtn: { paddingVertical: 5, paddingHorizontal: 9, borderRadius: 10, borderWidth: 1 },
  ldcT: { fontSize: 11.5, fontWeight: '700', lineHeight: lh(11.5) },

  tiles: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  tile: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' },
  tileN: { lineHeight: 29, textAlign: 'center' },
  tileX: { fontFamily: 'Geist', fontSize: 12, fontWeight: '400', fontVariant: [] },
  tileL: { fontSize: 11, fontWeight: '600', lineHeight: 20.3, textAlign: 'center' },

  apup: { paddingVertical: 7, paddingHorizontal: 11, borderRadius: 14 },
  apupT: { fontSize: 12, fontWeight: '800', lineHeight: lh(12) },
  cr: { alignItems: 'center', justifyContent: 'center' },
  appr: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16 },
  apprTx: { flex: 1, minWidth: 0 },
  apprB: { fontSize: 15, fontWeight: '800', lineHeight: lh(15) },
  apprS: { fontSize: 12, lineHeight: 15.6 },

  cta: { alignItems: 'center', justifyContent: 'center', padding: 12, borderRadius: 12 },
  ctaT: { fontSize: 14, fontWeight: '800', lineHeight: lh(14) },
  ctaGhostT: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },

  sw: { width: 46, height: 28, borderRadius: 14 },
  swKnob: {
    position: 'absolute',
    top: 3,
    left: 3,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#ffffff',
    boxShadow: '0px 1px 3px rgba(0,0,0,0.3)',
  },

  pos: { position: 'absolute', left: 8, right: 8, bottom: 8 },
  sheet: { paddingTop: 8, paddingHorizontal: 16, paddingBottom: 26 },
  sheetTall: { maxHeight: '85%' },
  grab: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, marginBottom: 8 },
  shHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  shTitle: { fontSize: 16, fontWeight: '800', lineHeight: lh(16), letterSpacing: -0.16 },
  shClose: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  shCloseT: { fontSize: 14, lineHeight: lh(14) },
  shScroll: { flexGrow: 0, flexShrink: 1 },
  posAndroid: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheetAndroid: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16 },
  grabAndroid: { alignSelf: 'center', width: 32, height: 4, borderRadius: 2, marginTop: 14, marginBottom: 12 },
  shTitleAndroid: { fontSize: 18, fontWeight: '600', lineHeight: lh(18) },

  aptxt: { fontSize: 13.5, lineHeight: 20.25, marginTop: 4, marginBottom: 12 },
});
