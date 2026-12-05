// Piezas de la bienvenida, iguales a las del prototipo (docs/prototipos/f1/ap.js:
// `onboard`, `jersey`; ap.css: `.apoh`, `.apop`, `.apob`, `.apof`, `.aposp`,
// `.apolv`, `.apotr`, `.apot`, `.apor`, `.apopc`, `.apowl`, `.apoes`, `.apocu`,
// `.apocf`, `.orb`; f1.css: `.swr`, `.sw`, `.tile`).
import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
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
  children: React.ReactNode;
}

export function Shell({ step, title, sub, onBack, backLabel, skipLabel, onSkip, footer, foot, children }: ShellProps) {
  const v = useV2();
  return (
    <Screen>
      <View style={s.apoh}>
        <RoundButton size={36} onPress={onBack} accessibilityLabel={backLabel}>
          {c => <BackIcon size={20} color={c} />}
        </RoundButton>
        <View style={s.apop} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: 8, now: step }}>
          {Array.from({ length: 8 }).map((_, j) => (
            <View key={j} style={[s.apopI, { backgroundColor: j < step ? v.brand : v.border }]} />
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
      <ScrollView style={s.flex} contentContainerStyle={s.apob} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={[s.h1, { color: v.t1 }]}>{title}</Text>
        <Text style={[s.sub, { color: v.t2 }]}>{sub}</Text>
        {children}
      </ScrollView>
      <Footer foot={foot}>{footer}</Footer>
    </Screen>
  );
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
  return (
    <View style={[s.ck, on ? { backgroundColor: v.brand, borderColor: v.brand } : { borderColor: v.t3 }]}>
      {on && <CheckIcon size={14} color={v.onBrand} />}
    </View>
  );
}

// ── 1 · El círculo de deportes con la «A» (`.orb`) ───────────────────────────

const ORB_SPORTS: SportId[] = ['fb', 'bk', 'nfl', 'bb', 'f1'];

export function Orb() {
  const v = useV2();
  return (
    <View style={s.orb}>
      {ORB_SPORTS.map((sp, j) => {
        const a = (j * 72 * Math.PI) / 180;
        return (
          <View
            key={sp}
            style={[
              s.orbI,
              { left: 95 + 86 * Math.sin(a) - 23, top: 95 - 86 * Math.cos(a) - 23, backgroundColor: v.card, borderColor: v.border },
            ]}
          >
            <SportIcon sport={sp} size={25.3} color={v.t1} />
          </View>
        );
      })}
      <View style={[s.orbA, { backgroundColor: v.brand }]}>
        <Text allowFontScaling={false} style={[s.orbAT, { color: v.onBrand }]}>
          A
        </Text>
      </View>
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

// ── 3 · Nivel de afición: tarjeta y riel de 4 puntos (`.apolv`, `.apotr`) ────

export function LevelCard({ emoji, sport, name, desc }: { emoji: string; sport?: SportId; name: string; desc: string }) {
  const v = useV2();
  return (
    <View style={[s.lv, { backgroundColor: v.card }]}>
      {sport ? (
        <View style={s.lvIc}>
          <SportIcon sport={sport} size={64.4} color={v.t1} />
        </View>
      ) : (
        <Text allowFontScaling={false} style={s.lvE}>
          {emoji}
        </Text>
      )}
      <Text style={[s.lvB, { color: v.t1 }]}>{name}</Text>
      <Text style={[s.lvP, { color: v.t2 }]}>{desc}</Text>
    </View>
  );
}

export function LevelTrack({ labels, value, onChange }: { labels: string[]; value: number; onChange: (i: number) => void }) {
  const v = useV2();
  return (
    <View style={s.tr} accessibilityRole="radiogroup">
      <View style={[s.trLine, { backgroundColor: v.border }]} />
      {labels.map((l, j) => {
        const on = j <= value;
        const cur = j === value;
        return (
          <Pressable
            key={l}
            onPress={() => {
              haptics.selection();
              onChange(j);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: cur }}
            style={s.trB}
          >
            <View style={s.trDotBox}>
              {cur && <View style={[s.trHalo, { backgroundColor: v.brand }]} />}
              <View style={[s.trDot, on ? { backgroundColor: v.brand, borderColor: v.brand } : { backgroundColor: v.surface, borderColor: v.border }]} />
            </View>
            <Text numberOfLines={1} style={[s.trT, { color: cur ? v.t1 : v.t3 }]}>
              {l}
            </Text>
          </Pressable>
        );
      })}
    </View>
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

// ── 10 · Confeti, cuadritos de cifras y rótulo (`.apocf`, `.tiles.c3`, `.apol`) ──

const CONFETTI = ['#00E096', '#ff8a1f', '#f5b301', '#60a5fa', '#f87171'];

export function Confetti() {
  return (
    <View style={s.cf}>
      {Array.from({ length: 14 }).map((_, j) => (
        <View
          key={j}
          style={[
            s.cfI,
            {
              left: `${(j * 37) % 100}%`,
              top: `${(j * 53) % 70}%`,
              backgroundColor: CONFETTI[j % 5],
              transform: [{ rotate: `${j * 47}deg` }],
            },
          ]}
        />
      ))}
    </View>
  );
}

export function Tiles({ items }: { items: { value: number; label: string }[] }) {
  const v = useV2();
  return (
    <View style={s.tiles}>
      {items.map(it => (
        <View key={it.label} style={[s.tl, { backgroundColor: v.surface, borderColor: v.border }]}>
          <Text allowFontScaling={false} style={[s.tlB, { color: v.t1 }]}>
            {it.value}
          </Text>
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
  apopI: { flex: 1, height: 4, borderRadius: 2 },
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

  orb: { width: 190, height: 190, alignItems: 'center', justifyContent: 'center' },
  orbI: { position: 'absolute', width: 46, height: 46, borderRadius: 23, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  orbA: {
    width: 84,
    height: 84,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 10px 40px rgba(0,224,150,0.45)',
  },
  orbAT: { fontSize: 44, fontWeight: '900', lineHeight: 63.8 },

  sp: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1.5 },
  spE: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  spB: { fontSize: 16, fontWeight: '800', lineHeight: lh(16) },
  spS: { fontSize: 12, lineHeight: lh(12) },

  lv: { alignItems: 'center', gap: 4, paddingVertical: 26, paddingHorizontal: 16, borderRadius: 20 },
  lvIc: { height: 64.4, justifyContent: 'center' },
  lvE: { fontSize: 56, lineHeight: 61.6 },
  lvB: { fontSize: 24, fontWeight: '800', lineHeight: lh(24), letterSpacing: -0.3 },
  lvP: { fontSize: 14, lineHeight: lh(14), textAlign: 'center' },

  tr: { flexDirection: 'row', marginTop: 6, marginHorizontal: 4 },
  trLine: { position: 'absolute', left: '12.5%', right: '12.5%', top: 11, height: 4, borderRadius: 2 },
  trB: { flex: 1, alignItems: 'center', gap: 8 },
  trDotBox: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  trHalo: { position: 'absolute', width: 36, height: 36, borderRadius: 18, opacity: 0.28 },
  trDot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2 },
  trT: { fontSize: 11.5, fontWeight: '700', lineHeight: lh(11.5) },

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

  cf: { position: 'absolute', top: 0, left: 0, right: 0, height: 210, overflow: 'hidden', pointerEvents: 'none' },
  cfI: { position: 'absolute', width: 8, height: 14, borderRadius: 2, opacity: 0.85 },

  tiles: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  tl: { flex: 1, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6, borderRadius: 12, borderWidth: 1 },
  tlB: { ...scoreFont(20, '800'), lineHeight: 29 },
  tlS: { fontSize: 11, fontWeight: '600', lineHeight: 14 },

  apol: { alignSelf: 'flex-start', marginBottom: -6, fontSize: 11, fontWeight: '800', lineHeight: lh(11), letterSpacing: 0.77, textTransform: 'uppercase' },
});

/** La rejilla de equipos (`.apog`): 3 columnas con 8 entre ellas. */
export const gridStyle = s.grid;
