// Piezas de la bienvenida, iguales a las del prototipo (docs/prototipos/f1/ap.js:
// `onboard`, `jersey`; ap.css: `.apoh`, `.apop`, `.apob`, `.apof`, `.aposp`,
// `.apolv`, `.apotr`, `.apot`, `.apor`, `.apopc`, `.apowl`, `.apoes`, `.apocu`,
// `.apocf`, `.orb`; f1.css: `.swr`, `.sw`, `.tile`).
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions,
  type StyleProp, type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { Text } from '../../ui/Text';
import { lh, useV2, type V2Tokens } from '../../theme/v2';
import { fonts, scoreFont } from '../../theme/fonts';
import { BackIcon, CheckIcon, SportIcon, type SportId } from '../../ui/v2/icons';
import { RoundButton } from '../../ui/v2/RoundButton';
import { haptics } from '../../utils/haptics';
import { isImageUri } from '../../utils/imageUri';
import { initials, type SigItem } from '../siguiendo/useSigCatalog';
import { SigAvatar } from '../siguiendo/Parts';

/** `color-mix(in srgb, var(--brand) 9%, var(--card))`: el fondo de lo elegido. */
export function pickedBg(v: V2Tokens): string {
  const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const a = hex(v.brand);
  const b = hex(v.card);
  const c = a.map((x, i) => Math.round(x * 0.09 + b[i] * 0.91));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// ── Movimiento ───────────────────────────────────────────────────────────────
// Todo con `Animated` (ya viene en la app) y en el hilo nativo. Quien tiene «Reducir movimiento»
// encendido en su teléfono ve las pantallas quietas.

const LOGO = require('../../../assets/logo-white.png');

export function useReduceMotion(): boolean {
  const [off, setOff] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then(x => alive && setOff(!!x)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', x => setOff(!!x));
    return () => { alive = false; sub.remove(); };
  }, []);
  return off;
}

/** Entra subiendo un poco y apareciendo. `delay` escalona varias piezas. */
export function FadeIn({ delay = 0, dy = 14, style, children }: { delay?: number; dy?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 360, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [a, delay]);
  return (
    <Animated.View style={[style, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [dy, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Un valor que va y viene entre 0 y 1 sin parar (respirar, flotar). */
function usePingPong(ms: number, on: boolean): Animated.Value {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) { a.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(a, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [a, ms, on]);
  return a;
}

/** Un valor que sigue a `on` con rebote (0 ↔ 1). */
function useSpring(on: boolean): Animated.Value {
  const a = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: on ? 1 : 0, friction: 6, tension: 140, useNativeDriver: true }).start();
  }, [a, on]);
  return a;
}

// ── Botón grande del pie (`.apof .cta`) y enlace gris (`.apolk`) ──────────────

export function Cta({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const v = useV2();
  return (
    <Pressable
      onPress={() => {
        haptics.medium();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [s.cta, { backgroundColor: disabled ? v.surface : v.brand }, pressed && { opacity: 0.85 }]}
    >
      <Text style={[s.ctaT, { color: disabled ? v.t3 : v.onBrand }]}>{label}</Text>
    </Pressable>
  );
}

export function LinkButton({ label, onPress }: { label: string; onPress: () => void }) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.lk, pressed && { opacity: 0.6 }]}>
      <Text style={[s.lkT, { color: v.t2 }]}>{label}</Text>
    </Pressable>
  );
}

// ── El cascarón de cada paso: arriba regresar, avance y «Omitir»; título; pie ──

interface ShellProps {
  /** Paso 1 a 8: cuántas rayitas van encendidas. */
  step: number;
  title: string;
  sub: string;
  onBack: () => void;
  backLabel: string;
  /** «Omitir», si el paso se puede saltar. */
  skipLabel?: string;
  onSkip?: () => void;
  /** El botón (o enlace) del pie. */
  footer: React.ReactNode;
  /** Texto chico bajo el botón. */
  foot?: string;
  /** Con el teclado abierto el pie no sube: se queda detrás (para que no se toque sin querer al escribir). */
  footerBehindKeyboard?: boolean;
  /** Al cambiar, la pantalla vuelve arriba (otro deporte en el mismo paso). */
  scrollKey?: string;
  children: React.ReactNode;
}

/** Si el teclado está abierto. */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  return open;
}

export function Shell({ step, title, sub, onBack, backLabel, skipLabel, onSkip, footer, foot, footerBehindKeyboard, scrollKey, children }: ShellProps) {
  const v = useV2();
  const kb = useKeyboardOpen();
  const scroll = useRef<ScrollView>(null);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [scrollKey]);
  return (
    <Screen>
      <View style={s.apoh}>
        <RoundButton size={36} onPress={onBack} accessibilityLabel={backLabel}>
          {c => <BackIcon size={20} color={c} />}
        </RoundButton>
        <View style={s.apop} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: 8, now: step }}>
          {Array.from({ length: 8 }).map((_, j) => (
            <View key={j} style={[s.apopI, { backgroundColor: v.border }]}>
              {j < step && (j === step - 1 ? <ProgressFill key={step} color={v.brand} /> : <View style={[s.apopF, { backgroundColor: v.brand }]} />)}
            </View>
          ))}
        </View>
        {skipLabel && onSkip ? (
          <Pressable onPress={onSkip} hitSlop={8} accessibilityRole="button" style={s.apos}>
            <Text style={[s.aposT, { color: v.t2 }]}>{skipLabel}</Text>
          </Pressable>
        ) : (
          <View style={s.apos} />
        )}
      </View>
      <ScrollView
        ref={scroll}
        style={s.flex}
        contentContainerStyle={s.apob}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <FadeIn key={step} style={s.apobIn}>
          <Text style={[s.h1, { color: v.t1 }]}>{title}</Text>
          <Text style={[s.sub, { color: v.t2 }]}>{sub}</Text>
          {children}
        </FadeIn>
      </ScrollView>
      {!(footerBehindKeyboard && kb) && <Footer foot={foot}>{footer}</Footer>}
    </Screen>
  );
}

/** La rayita del paso al que se acaba de llegar: se llena de izquierda a derecha. */
function ProgressFill({ color }: { color: string }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [a]);
  return <Animated.View style={[s.apopF, { backgroundColor: color, transformOrigin: 'left', transform: [{ scaleX: a }] }]} />;
}

/** Fondo, área segura arriba y teclado. */
export function Screen({ children }: { children: React.ReactNode }) {
  const v = useV2();
  return (
    <SafeAreaView style={[s.flex, { backgroundColor: v.bg }]} edges={['top']}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Footer({ children, foot }: { children: React.ReactNode; foot?: string }) {
  const v = useV2();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.apof, { backgroundColor: v.bg, paddingBottom: Math.max(26, insets.bottom) }]}>
      {children}
      {!!foot && <Text style={[s.foot, { color: v.t3 }]}>{foot}</Text>}
    </View>
  );
}

// ── Palomita redonda (`.ck`) ─────────────────────────────────────────────────

export function Check({ on }: { on: boolean }) {
  const v = useV2();
  const a = useSpring(on);
  return (
    <View style={[s.ck, { borderColor: v.t3 }]}>
      <Animated.View style={[s.ckOn, { backgroundColor: v.brand, opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}>
        <CheckIcon size={14} color={v.onBrand} />
      </Animated.View>
    </View>
  );
}

// ── 1 · El escudo de Analistas con los deportes girando alrededor (`.orb`) ───

const ORB_SPORTS: SportId[] = ['fb', 'bk', 'nfl', 'bb', 'f1'];
const ORB_R = 92;

function OrbIcon({ sport, angle, spin, enter, on }: { sport: SportId; angle: number; spin: Animated.Value; enter: Animated.Value; on: boolean }) {
  const v = useV2();
  const hi = useSpring(on);
  return (
    <Animated.View
      style={[
        s.orbArm,
        {
          opacity: enter,
          transform: [
            { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: [`${angle}deg`, `${angle + 360}deg`] }) },
            { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [0, -ORB_R] }) },
            { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: [`${-angle}deg`, `${-angle - 360}deg`] }) },
            { scale: hi.interpolate({ inputRange: [0, 1], outputRange: [1, 1.22] }) },
          ],
        },
      ]}
    >
      <View style={[s.orbI, { backgroundColor: v.card, borderColor: v.border }]}>
        <SportIcon sport={sport} size={25.3} color={v.t1} />
      </View>
      <Animated.View style={[s.orbI, s.orbHi, { backgroundColor: v.brand, borderColor: v.brand, opacity: hi }]}>
        <SportIcon sport={sport} size={25.3} color={v.onBrand} />
      </Animated.View>
    </Animated.View>
  );
}

/** `active`: el deporte que se enciende en este momento (la pantalla lo va cambiando). */
export function Orb({ active }: { active?: SportId }) {
  const v = useV2();
  const still = useReduceMotion();
  const spin = useRef(new Animated.Value(0)).current;
  const enter = useRef(new Animated.Value(0)).current;
  const breathe = usePingPong(1800, !still);
  useEffect(() => {
    Animated.spring(enter, { toValue: 1, friction: 7, tension: 50, delay: 120, useNativeDriver: true }).start();
  }, [enter]);
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 38_000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spin, still]);
  return (
    <View style={s.orb}>
      <Animated.View style={[s.orbRing, { borderColor: v.border, opacity: enter }]} />
      <Animated.View
        style={[
          s.orbGlow,
          { backgroundColor: v.brand, opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.26] }), transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.3] }) }] },
        ]}
      />
      {ORB_SPORTS.map((sp, j) => (
        <OrbIcon key={sp} sport={sp} angle={j * 72} spin={spin} enter={enter} on={sp === active} />
      ))}
      <Animated.View style={[s.orbA, { backgroundColor: v.brand, transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] }]}>
        <Image source={LOGO} style={s.orbLogo} contentFit="contain" tintColor={v.onBrand} />
      </Animated.View>
    </View>
  );
}

// ── 2 · Un deporte (`.aposp button`) ─────────────────────────────────────────

export function SportOption({
  sport,
  name,
  desc,
  on,
  soon,
  onPress,
}: {
  sport: SportId;
  name: string;
  desc: string;
  on: boolean;
  /** Aún no está en la app: atenuado y sin poder elegirse (solo en la Beta). */
  soon: boolean;
  onPress: () => void;
}) {
  const v = useV2();
  return (
    <Pressable
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      disabled={soon}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on, disabled: soon }}
      style={[
        s.sp,
        on ? { borderColor: v.emerald, backgroundColor: pickedBg(v) } : { borderColor: v.border, backgroundColor: v.card },
        soon && { opacity: 0.6 },
      ]}
    >
      <View style={[s.spE, { backgroundColor: v.surface }]}>
        <SportIcon sport={sport} size={26.4} color={v.t1} />
      </View>
      <View style={s.tx}>
        <Text numberOfLines={1} style={[s.spB, { color: v.t1 }]}>
          {name}
        </Text>
        <Text numberOfLines={1} style={[s.spS, { color: v.t3 }]}>
          {desc}
        </Text>
      </View>
      <Check on={on} />
    </Pressable>
  );
}

// ── 3 · Nivel de afición: cuatro tarjetas; la elegida se abre y enseña sus avisos ──

/** Las barritas de «intensidad» (1 a 4). */
function Meter({ level, on }: { level: number; on: boolean }) {
  const v = useV2();
  return (
    <View style={s.mt}>
      {[0, 1, 2, 3].map(j => (
        <View key={j} style={[s.mtI, { height: 7 + j * 4, backgroundColor: j <= level ? (on ? v.brand : v.t3) : v.border }]} />
      ))}
    </View>
  );
}

export function LevelOption({ emoji, name, desc, level, on, onPress, children }: {
  emoji: string; name: string; desc: string; level: number; on: boolean; onPress: () => void;
  /** Lo que se ve solo en la elegida: de qué le avisamos. */
  children?: React.ReactNode;
}) {
  const v = useV2();
  const a = useSpring(on);
  return (
    <Pressable
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityLabel={`${name}. ${desc}`}
      accessibilityState={{ checked: on }}
      style={[s.lo, on ? { borderColor: v.emerald, backgroundColor: pickedBg(v) } : { borderColor: v.border, backgroundColor: v.card }]}
    >
      <View style={s.loR}>
        <Animated.Text allowFontScaling={false} style={[s.loE, { transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] }) }] }]}>
          {emoji}
        </Animated.Text>
        <View style={s.tx}>
          <Text numberOfLines={1} style={[s.spB, { color: v.t1 }]}>
            {name}
          </Text>
          <Text style={[s.loS, { color: on ? v.t2 : v.t3 }]}>{desc}</Text>
        </View>
        <Meter level={level} on={on} />
      </View>
      {on && children}
    </Pressable>
  );
}

/** «Te avisaremos de:» y sus etiquetas, dentro de la tarjeta elegida. */
export function LevelAlerts({ label, items }: { label: string; items: string[] }) {
  const v = useV2();
  return (
    <FadeIn dy={6} style={[s.la, { borderTopColor: v.border }]}>
      <Text style={[s.laL, { color: v.t3 }]}>{label}</Text>
      <View style={s.laC}>
        {items.map(x => (
          <View key={x} style={[s.laI, { backgroundColor: v.surface, borderColor: v.border }]}>
            <CheckIcon size={10} color={v.emerald} />
            <Text style={[s.laT, { color: v.t1 }]}>{x}</Text>
          </View>
        ))}
      </View>
    </FadeIn>
  );
}

// ── 4 · Un equipo en la cuadrícula (`.apot`) ─────────────────────────────────

export function TeamTile({ item, on, width, onPress, icon, tag }: {
  item: SigItem; on: boolean; width: number; onPress: () => void;
  /** Escudo propio (las siglas con el color del club en béisbol). */
  icon?: React.ReactNode;
  /** La liga debajo del nombre, donde un deporte mezcla varias (béisbol: «MLB», «LMP y LMB»). */
  tag?: string;
}) {
  const v = useV2();
  const [failed, setFailed] = React.useState(false);
  return (
    <Pressable
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      accessibilityRole="checkbox"
      accessibilityLabel={item.name}
      accessibilityState={{ checked: on }}
      style={[
        s.tile,
        { width },
        on ? { borderColor: v.emerald, backgroundColor: pickedBg(v) } : { borderColor: v.border, backgroundColor: v.card },
      ]}
    >
      <View style={s.tileIc}>
        {icon ?? (isImageUri(item.image) && !failed ? (
          <Image source={{ uri: item.image }} style={s.tileImg} contentFit="contain" recyclingKey={item.image} onError={() => setFailed(true)} />
        ) : (
          <Text allowFontScaling={false} style={[s.tileAv, { color: v.t2 }]}>
            {item.emoji || initials(item.name)}
          </Text>
        ))}
      </View>
      <Text numberOfLines={1} style={[s.tileB, { color: v.t1 }]}>
        {item.name}
      </Text>
      {!!tag && (
        <Text numberOfLines={1} style={[s.tileTag, { color: v.t3 }]}>
          {tag}
        </Text>
      )}
      {on && (
        <View style={[s.tileCk, { backgroundColor: v.brand }]}>
          <CheckIcon size={11} color={v.onBrand} />
        </View>
      )}
    </Pressable>
  );
}

// ── 5 y 6 · Renglón de jugador o liga (`.apor`) ──────────────────────────────

export function PickRow({ item, on, first, tag, onPress }: { item: SigItem; on: boolean; first: boolean; tag?: string; onPress: () => void }) {
  const v = useV2();
  return (
    <Pressable
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      accessibilityRole="checkbox"
      accessibilityLabel={item.name}
      accessibilityState={{ checked: on }}
      style={[s.apor, !first && { borderTopWidth: 1, borderTopColor: v.border2 }]}
    >
      <SigAvatar item={item} />
      <View style={s.tx}>
        <Text numberOfLines={1} style={[s.aporB, { color: v.t1 }]}>
          {item.name}
        </Text>
        <Text numberOfLines={1} style={[s.aporS, { color: v.t3 }]}>
          {item.sub}
        </Text>
      </View>
      {!!tag && (
        <View style={[s.tag, { backgroundColor: v.surface, borderColor: v.border }]}>
          <Text numberOfLines={1} style={[s.tagT, { color: v.t2 }]}>
            {tag}
          </Text>
        </View>
      )}
      <Check on={on} />
    </Pressable>
  );
}

/** Encabezado de un grupo por deporte («⚽ Fútbol · 3»), cuando se eligió más de uno. */
export function SportHead({ sport, name, count }: { sport: SportId; name: string; count?: number }) {
  const v = useV2();
  return (
    <View style={s.sh}>
      <SportIcon sport={sport} size={16} color={v.t2} />
      <Text style={[s.shT, { color: v.t2 }]}>{name}</Text>
      {!!count && (
        <View style={[s.shN, { backgroundColor: v.brand }]}>
          <Text allowFontScaling={false} style={[s.shNT, { color: v.onBrand }]}>{count}</Text>
        </View>
      )}
    </View>
  );
}

/** La tarjeta que agrupa renglones (`.sec`). */
export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  return <View style={[s.sec, { backgroundColor: v.card }, style]}>{children}</View>;
}

export function EmptyLine({ text }: { text: string }) {
  const v = useV2();
  return <Text style={[s.apoe, { color: v.t3 }]}>{text}</Text>;
}

// ── 7 · Tarjeta de vista previa (`.apopc`) y lo que trae la app (`.apowl`) ───

export function PreviewCard({ badge, tone, children }: { badge: string; tone: 'live' | 'next' | 'last'; children: React.ReactNode }) {
  const v = useV2();
  const color = tone === 'live' ? v.live : tone === 'last' ? v.t3 : v.t2;
  return (
    <View style={[s.pc, { backgroundColor: v.card }]}>
      <Text style={[s.bd, { color }]}>{badge}</Text>
      {children}
    </View>
  );
}

export function Feature({ emoji, title, sub }: { emoji: string; title: string; sub: string }) {
  const v = useV2();
  return (
    <View style={[s.wl, { backgroundColor: v.surface }]}>
      <Text allowFontScaling={false} style={s.wlE}>
        {emoji}
      </Text>
      <View style={s.tx}>
        <Text style={[s.wlB, { color: v.t1 }]}>{title}</Text>
        <Text style={[s.wlS, { color: v.t3 }]}>{sub}</Text>
      </View>
    </View>
  );
}

// ── 8 · Avisos: renglón con interruptor (`.swr`, `.sw`) y Modo Estadio ───────

export function Switch({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  const v = useV2();
  return (
    <Pressable
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      hitSlop={6}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      style={[s.sw, { backgroundColor: on ? v.brand : v.border, borderColor: v.border }]}
    >
      <View style={[s.swI, on && { transform: [{ translateX: 18 }] }]} />
    </Pressable>
  );
}

export function SwitchRow({ emoji, title, sub, on, first, onPress }: { emoji: string; title: string; sub: string; on: boolean; first: boolean; onPress: () => void }) {
  const v = useV2();
  return (
    <View style={[s.swr, !first && { borderTopWidth: 1, borderTopColor: v.border2 }]}>
      <Text allowFontScaling={false} style={s.nic}>
        {emoji}
      </Text>
      <View style={s.tx}>
        <Text numberOfLines={1} style={[s.swrB, { color: v.t1 }]}>
          {title}
        </Text>
        <Text style={[s.swrS, { color: v.t3 }]}>{sub}</Text>
      </View>
      <Switch on={on} onPress={onPress} label={title} />
    </View>
  );
}

export function EstadioCard({ title, badge, body }: { title: string; badge: string; body: string }) {
  const v = useV2();
  return (
    <View style={[s.es, { backgroundColor: v.surface, borderColor: v.border }]}>
      <Text allowFontScaling={false} style={s.esE}>
        🏟️
      </Text>
      <View style={s.tx}>
        <View style={s.esH}>
          <Text style={[s.esB, { color: v.t1 }]}>{title}</Text>
          <View style={[s.esEm, { backgroundColor: v.brand }]}>
            <Text style={[s.esEmT, { color: v.onBrand }]}>{badge}</Text>
          </View>
        </View>
        <Text style={[s.esS, { color: v.t2 }]}>{body}</Text>
      </View>
    </View>
  );
}

// ── 9 · La playera con el nombre (`jersey`) y la tarjeta de la cuenta ────────

export function Jersey({ name, placeholder }: { name: string; placeholder: string }) {
  const v = useV2();
  const label = (name.trim() || placeholder).toUpperCase();
  return (
    <View style={s.jw}>
      <View style={s.jShadow}>
        <Svg width={176} height={167.2} viewBox="0 0 200 190">
          <Path d="M62 12 28 26 6 62l28 20 14-16v112h104V66l14 16 28-20-22-36-34-14c-6 12-20 18-38 18S68 24 62 12z" fill={v.brand} />
          <Path d="M62 12c6 12 20 18 38 18s32-6 38-18" fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth={5} />
          <Path d="M48 150h104" stroke="rgba(0,0,0,0.14)" strokeWidth={10} />
          <SvgText
            x={100}
            y={74}
            textAnchor="middle"
            fontSize={label.length > 11 ? 15 : 19}
            fontWeight="800"
            fontFamily={fonts.text}
            fill="#06281c"
            letterSpacing={1}
          >
            {label}
          </SvgText>
          <SvgText x={100} y={136} textAnchor="middle" fontSize={62} fontWeight="800" fontFamily={fonts.text} fill="#06281c">
            10
          </SvgText>
        </Svg>
      </View>
    </View>
  );
}

export function SignInButton({ label, kind, onPress, disabled }: { label: string; kind: 'apple' | 'google'; onPress: () => void; disabled?: boolean }) {
  const v = useV2();
  const apple = kind === 'apple';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.si,
        apple ? { backgroundColor: v.t1, borderColor: 'transparent' } : { backgroundColor: v.surface, borderColor: v.border },
        (pressed || disabled) && { opacity: 0.7 },
      ]}
    >
      {!apple && <Text style={[s.siG, { color: v.t1 }]}>G</Text>}
      <Text style={[s.siT, { color: apple ? v.bg : v.t1 }]}>{label}</Text>
    </Pressable>
  );
}

// ── 10 · Confeti que cae, el escudo, cifras que cuentan y lo que sigues ──────

const CONFETTI = ['#00E096', '#ff8a1f', '#f5b301', '#60a5fa', '#f87171'];
const CONFETTI_N = 28;

function ConfettiPiece({ j, width }: { j: number; width: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 2400 + ((j * 131) % 1400), delay: (j * 67) % 900, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
  }, [a, j]);
  const x = ((j * 37) % 100) / 100 * width;
  const sway = ((j % 2 ? 1 : -1) * (18 + ((j * 13) % 30)));
  return (
    <Animated.View
      style={[
        s.cfI,
        j % 3 === 0 && s.cfRound,
        {
          left: x,
          top: -20,
          backgroundColor: CONFETTI[j % 5],
          opacity: a.interpolate({ inputRange: [0, 0.75, 1], outputRange: [0.95, 0.9, 0] }),
          transform: [
            { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, 520] }) },
            { translateX: a.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, sway, 0] }) },
            { rotate: a.interpolate({ inputRange: [0, 1], outputRange: [`${j * 47}deg`, `${j * 47 + (j % 2 ? 540 : -540)}deg`] }) },
          ],
        },
      ]}
    />
  );
}

export function Confetti() {
  const { width } = useWindowDimensions();
  const still = useReduceMotion();
  if (still) {
    return (
      <View style={[s.cf, s.cfStill]}>
        {Array.from({ length: 14 }).map((_, j) => (
          <View key={j} style={[s.cfI, { left: `${(j * 37) % 100}%`, top: `${(j * 53) % 70}%`, backgroundColor: CONFETTI[j % 5], transform: [{ rotate: `${j * 47}deg` }] }]} />
        ))}
      </View>
    );
  }
  return (
    <View style={s.cf}>
      {Array.from({ length: CONFETTI_N }).map((_, j) => (
        <ConfettiPiece key={j} j={j} width={width} />
      ))}
    </View>
  );
}

/** El escudo de Analistas que llega con rebote, su palomita y una onda que se abre. */
export function DoneBadge() {
  const v = useV2();
  const pop = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const ck = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
      Animated.parallel([
        Animated.spring(ck, { toValue: 1, friction: 5, tension: 160, useNativeDriver: true }),
        Animated.timing(ring, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
    ]).start();
    const id = setTimeout(() => haptics.success(), 350);
    return () => clearTimeout(id);
  }, [pop, ring, ck]);
  return (
    <View style={s.db}>
      <Animated.View
        style={[
          s.dbRing,
          { borderColor: v.brand, opacity: ring.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.6, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.9] }) }] },
        ]}
      />
      <Animated.View style={[s.dbT, { backgroundColor: v.brand, opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }]}>
        <Image source={LOGO} style={s.dbLogo} contentFit="contain" tintColor={v.onBrand} />
      </Animated.View>
      <Animated.View style={[s.dbCk, { backgroundColor: v.t1, borderColor: v.bg, opacity: ck, transform: [{ scale: ck }] }]}>
        <CheckIcon size={14} color={v.bg} />
      </Animated.View>
    </View>
  );
}

/** Una cifra que cuenta desde cero. */
function CountUp({ to, style }: { to: number; style: StyleProp<import('react-native').TextStyle> }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (to <= 0) { setN(0); return; }
    const a = new Animated.Value(0);
    const id = a.addListener(({ value }) => setN(Math.round(value)));
    Animated.timing(a, { toValue: to, duration: 900, delay: 350, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => a.removeListener(id);
  }, [to]);
  return (
    <Text allowFontScaling={false} style={style}>
      {n}
    </Text>
  );
}

/** Lo que eligió, a la vista: sus deportes y los escudos y caras de lo que sigue. */
export function FollowSummary({ title, sports, items }: { title: string; sports: { id: SportId; name: string }[]; items: SigItem[] }) {
  const v = useV2();
  const MAX = 6;
  const shown = items.slice(0, MAX);
  const rest = items.length - shown.length;
  return (
    <View style={[s.fs, { backgroundColor: v.card }]}>
      <Text style={[s.apol, s.fsL, { color: v.t3 }]}>{title}</Text>
      <View style={s.fsC}>
        {sports.map(sp => (
          <View key={sp.id} style={[s.fsI, { backgroundColor: v.surface, borderColor: v.border }]}>
            <SportIcon sport={sp.id} size={15} color={v.t1} />
            <Text style={[s.laT, { color: v.t1 }]}>{sp.name}</Text>
          </View>
        ))}
      </View>
      {shown.length > 0 && (
        <View style={s.fsA}>
          {shown.map((it, j) => (
            <FadeIn key={it.key} delay={500 + j * 80} dy={8} style={[s.fsAv, { borderColor: v.card, backgroundColor: v.card }, j > 0 && s.fsOver]}>
              <SigAvatar item={it} />
            </FadeIn>
          ))}
          {rest > 0 && (
            <View style={[s.fsMore, s.fsOver, { backgroundColor: v.surface, borderColor: v.card }]}>
              <Text allowFontScaling={false} style={[s.fsMoreT, { color: v.t2 }]}>+{rest}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

/** Un renglón de estado («🔔 Los avisos están activados»). */
export function StatusRow({ emoji, text }: { emoji: string; text: string }) {
  const v = useV2();
  return (
    <View style={[s.st, { backgroundColor: v.surface }]}>
      <Text allowFontScaling={false} style={s.stE}>{emoji}</Text>
      <Text style={[s.stT, { color: v.t2 }]}>{text}</Text>
    </View>
  );
}

export function Tiles({ items }: { items: { value: number; label: string }[] }) {
  const v = useV2();
  return (
    <View style={s.tiles}>
      {items.map(it => (
        <View key={it.label} style={[s.tl, { backgroundColor: v.surface, borderColor: v.border }]}>
          <CountUp to={it.value} style={[s.tlB, { color: v.t1 }]} />
          <Text numberOfLines={1} style={[s.tlS, { color: v.t3 }]}>
            {it.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function Label({ text }: { text: string }) {
  const v = useV2();
  return <Text style={[s.apol, { color: v.t3 }]}>{text}</Text>;
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  tx: { flex: 1, minWidth: 0 },

  // `.apoh`, `.apop`, `.apos`
  apoh: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12, paddingHorizontal: 14, paddingBottom: 6 },
  apop: { flex: 1, flexDirection: 'row', gap: 4 },
  apopI: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  apopF: { flex: 1, borderRadius: 2 },
  apobIn: { gap: 14 },
  apos: { minWidth: 52, alignItems: 'flex-end' },
  aposT: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5), textAlign: 'right' },

  // `.apob`: rejilla con 14 entre piezas
  apob: { paddingTop: 14, paddingHorizontal: 20, paddingBottom: 20, gap: 14 },
  h1: { marginTop: 6, fontSize: 27, fontWeight: '800', lineHeight: 30.24, letterSpacing: -0.5 },
  sub: { marginTop: -6, marginBottom: 4, fontSize: 14.5, lineHeight: lh(14.5) },

  // `.apof`
  apof: { paddingTop: 10, paddingHorizontal: 20, gap: 8 },
  cta: { height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  ctaT: { fontSize: 16, fontWeight: '800', lineHeight: lh(16) },
  foot: { fontSize: 11.5, lineHeight: lh(11.5), textAlign: 'center' },
  lk: { padding: 10, alignItems: 'center' },
  lkT: { fontSize: 14, fontWeight: '700', lineHeight: lh(14), textAlign: 'center' },

  ck: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  ckOn: { position: 'absolute', top: -2, left: -2, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },

  orb: { width: 230, height: 230, alignItems: 'center', justifyContent: 'center' },
  orbRing: { position: 'absolute', width: ORB_R * 2, height: ORB_R * 2, borderRadius: ORB_R, borderWidth: 1, borderStyle: 'dashed' },
  orbGlow: { position: 'absolute', width: 96, height: 96, borderRadius: 48 },
  orbArm: { position: 'absolute', left: 115 - 23, top: 115 - 23, width: 46, height: 46 },
  orbI: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  orbHi: { position: 'absolute', top: 0, left: 0 },
  orbA: {
    width: 92,
    height: 92,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 10px 40px rgba(0,224,150,0.45)',
  },
  orbLogo: { width: 58, height: 66 },

  sp: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1.5 },
  spE: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  spB: { fontSize: 16, fontWeight: '800', lineHeight: lh(16) },
  spS: { fontSize: 12, lineHeight: lh(12) },

  lo: { padding: 14, borderRadius: 16, borderWidth: 1.5 },
  loR: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  loE: { width: 40, fontSize: 28, lineHeight: 36, textAlign: 'center' },
  loS: { fontSize: 12.5, lineHeight: 17 },
  mt: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  mtI: { width: 5, borderRadius: 2 },
  la: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, gap: 8 },
  laL: { fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.6, textTransform: 'uppercase' },
  laC: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  laI: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 12, borderWidth: 1 },
  laT: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },

  sh: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 6, marginBottom: -4 },
  shT: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), letterSpacing: 0.2 },
  shN: { minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  shNT: { fontSize: 11, fontWeight: '800', lineHeight: 14 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { alignItems: 'center', gap: 8, paddingTop: 14, paddingHorizontal: 6, paddingBottom: 12, borderRadius: 14, borderWidth: 1.5 },
  tileIc: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tileImg: { width: 44, height: 44 },
  tileAv: { fontSize: 20, fontWeight: '800', lineHeight: lh(20) },
  tileB: { maxWidth: '100%', fontSize: 12, fontWeight: '700', lineHeight: 14.4, textAlign: 'center' },
  tileTag: { maxWidth: '100%', marginTop: -5, fontSize: 10, fontWeight: '700', lineHeight: lh(10), letterSpacing: 0.2, textAlign: 'center' },
  tileCk: { position: 'absolute', top: 6, right: 6, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },

  sec: { borderRadius: 12, overflow: 'hidden' },
  apor: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 14 },
  aporB: { fontSize: 14.5, fontWeight: '700', lineHeight: lh(14.5) },
  aporS: { fontSize: 11.5, lineHeight: lh(11.5) },
  tag: { paddingVertical: 3, paddingHorizontal: 7, borderRadius: 8, borderWidth: 1, flexShrink: 0 },
  tagT: { fontSize: 10, fontWeight: '800', lineHeight: lh(10), letterSpacing: 0.3, textTransform: 'uppercase' },
  apoe: { fontSize: 13, lineHeight: lh(13), textAlign: 'center', padding: 20 },

  pc: { borderRadius: 14, paddingTop: 26, overflow: 'hidden', pointerEvents: 'none' },
  bd: { position: 'absolute', top: 9, left: 14, fontSize: 9.5, fontWeight: '800', lineHeight: lh(9.5), letterSpacing: 0.76 },
  wl: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14 },
  wlE: { fontSize: 22, lineHeight: lh(22) },
  wlB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  wlS: { fontSize: 12, lineHeight: lh(12) },

  sw: { width: 46, height: 28, borderRadius: 14, borderWidth: 1 },
  swI: {
    position: 'absolute',
    top: 2,
    left: 2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#ffffff',
    boxShadow: '0px 1px 3px rgba(0,0,0,0.3)',
  },
  swr: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 14 },
  nic: { width: 28, textAlign: 'center', fontSize: 17, lineHeight: lh(17) },
  swrB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  swrS: { fontSize: 11.5, lineHeight: 15.525 },

  es: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed' },
  esE: { fontSize: 22, lineHeight: lh(22) },
  esH: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  esB: { fontSize: 14, fontWeight: '800', lineHeight: lh(14) },
  esEm: { paddingVertical: 2, paddingHorizontal: 6, borderRadius: 6 },
  esEmT: { fontSize: 9.5, fontWeight: '800', lineHeight: lh(9.5), letterSpacing: 0.57, textTransform: 'uppercase' },
  esS: { marginTop: 2, fontSize: 12, lineHeight: 16.8 },

  jw: { alignItems: 'center', paddingVertical: 4 },
  // `drop-shadow` del dibujo: en iPhone la sombra de la vista sigue la silueta de la
  // playera; en Android se usa el mismo `drop-shadow` del prototipo.
  jShadow: Platform.select({
    ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.3, shadowRadius: 13 },
    default: { filter: 'drop-shadow(0px 12px 13px rgba(0,0,0,0.3))' },
  }),

  si: { height: 46, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  siG: { fontSize: 16, fontWeight: '900', lineHeight: lh(16) },
  siT: { fontSize: 14.5, fontWeight: '700', lineHeight: lh(14.5) },

  cf: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden', pointerEvents: 'none' },
  cfStill: { bottom: undefined, height: 210 },
  cfI: { position: 'absolute', width: 8, height: 14, borderRadius: 2, opacity: 0.85 },
  cfRound: { width: 9, height: 9, borderRadius: 5 },

  db: { width: 120, height: 104, alignItems: 'center', justifyContent: 'center' },
  dbRing: { position: 'absolute', width: 92, height: 92, borderRadius: 30, borderWidth: 2 },
  dbT: { width: 92, height: 92, borderRadius: 28, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 10px 40px rgba(0,224,150,0.45)' },
  dbLogo: { width: 58, height: 66 },
  dbCk: { position: 'absolute', right: 6, bottom: 0, width: 30, height: 30, borderRadius: 15, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },

  fs: { alignSelf: 'stretch', gap: 12, padding: 14, borderRadius: 16 },
  fsL: { marginBottom: 0 },
  fsC: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fsI: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1 },
  fsA: { flexDirection: 'row', alignItems: 'center' },
  fsAv: { borderRadius: 24, borderWidth: 2 },
  fsOver: { marginLeft: -10 },
  fsMore: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  fsMoreT: { fontSize: 13, fontWeight: '800', lineHeight: lh(13) },

  st: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 14 },
  stE: { fontSize: 17, lineHeight: lh(17) },
  stT: { flex: 1, fontSize: 12.5, lineHeight: 17.5 },

  tiles: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  tl: { flex: 1, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6, borderRadius: 12, borderWidth: 1 },
  tlB: { ...scoreFont(20, '800'), lineHeight: 29 },
  tlS: { fontSize: 11, fontWeight: '600', lineHeight: 14 },

  apol: { alignSelf: 'flex-start', marginBottom: -6, fontSize: 11, fontWeight: '800', lineHeight: lh(11), letterSpacing: 0.77, textTransform: 'uppercase' },
});

/** La rejilla de equipos (`.apog`): 3 columnas con 8 entre ellas. */
export const gridStyle = s.grid;
