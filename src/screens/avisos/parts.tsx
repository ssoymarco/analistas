// Piezas de las pantallas de Notificaciones, copiadas del prototipo (`notif()`
// de app.js y sus estilos): el interruptor `.sw`, el renglón con interruptor
// `.swr`, la tarjeta `.pc`, el rótulo `.slabel`, la lista `.sec` con renglones
// `.mrw.nrow`, la nota `.cap`, los botones de minutos `.ldc` y la barra `.top`.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { RoundButton } from '../../ui/v2/RoundButton';
import { BackIcon } from '../../ui/v2/icons';
import { haptics } from '../../utils/haptics';

/** Barra de arriba: regresar, título centrado y un hueco del tamaño del botón (`.top`). */
export function AvisosTop({ title }: { title: string }) {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation();
  return (
    <View style={s.top}>
      <RoundButton size={36} onPress={() => navigation.goBack()} accessibilityLabel={t('ax.back')}>
        {c => <BackIcon size={20} color={c} />}
      </RoundButton>
      <View style={s.tt}>
        <Text numberOfLines={1} style={[s.ttl, { color: v.t2 }]}>{title}</Text>
      </View>
      <View style={s.ib} />
    </View>
  );
}

/** El interruptor del prototipo (`.sw`): 46×28, verde de marca encendido, perilla blanca de 22. */
export function Switch({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  const v = useV2();
  const x = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(x, { toValue: on ? 1 : 0, duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [on, x]);
  return (
    <Pressable
      onPress={() => { haptics.selection(); onPress(); }}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      hitSlop={6}
      style={[s.sw, { backgroundColor: on ? v.brand : v.border }]}
    >
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.swRing, { borderColor: v.border }]} />
      <Animated.View
        style={[s.swKnob, { transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 18] }) }] }]}
      />
    </Pressable>
  );
}

/** Ícono del renglón (`.nic`): un emoji o un dibujo. */
export function Nic({ children }: { children: React.ReactNode }) {
  return (
    <View style={s.nic}>
      {typeof children === 'string' ? <Text allowFontScaling={false} style={s.nicText}>{children}</Text> : children}
    </View>
  );
}

/** Renglón con interruptor (`.swr`). El primero de su tarjeta va sin raya arriba. */
export function SwRow({
  icon, label, desc, on, onPress, first,
}: {
  icon?: React.ReactNode;
  label: string;
  desc?: string;
  on: boolean;
  onPress: () => void;
  first?: boolean;
}) {
  const v = useV2();
  return (
    <View style={[s.swr, !first && { borderTopWidth: 1, borderTopColor: v.border2 }]}>
      {icon != null && <Nic>{icon}</Nic>}
      <View style={s.tx}>
        <Text numberOfLines={1} style={[s.b, { color: v.t1 }]}>{label}</Text>
        {!!desc && <Text style={[s.small, { color: v.t3 }]}>{desc}</Text>}
      </View>
      <Switch on={on} onPress={onPress} label={label} />
    </View>
  );
}

/** «¿Cuánto antes?» con los botones de minutos (`.ldc`). */
export function LeadRow({ label, options, value, onPick }: {
  label: string;
  options: readonly number[];
  value: number;
  onPick: (m: number) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <View style={[s.swr, { borderTopWidth: 1, borderTopColor: v.border2 }]}>
      <View style={s.tx}>
        <Text style={[s.b, { color: v.t1 }]}>{label}</Text>
      </View>
      <View style={s.ldc}>
        {options.map(m => {
          const on = value === m;
          return (
            <Pressable
              key={m}
              onPress={() => { haptics.selection(); onPick(m); }}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[
                s.ldcBtn,
                on
                  ? { backgroundColor: v.brand, borderColor: v.brand }
                  : { backgroundColor: v.surface, borderColor: v.border },
              ]}
            >
              <Text style={[s.ldcText, { color: on ? v.onBrand : v.t2 }]}>{t('notifications.minutes', { count: m })}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Tarjeta de renglones con interruptor (`.pc`). `dis` la atenúa y la deja sin tocar (`.pc.dis`). */
export function Pc({ children, dis }: { children: React.ReactNode; dis?: boolean }) {
  const v = useV2();
  return (
    <View
      pointerEvents={dis ? 'none' : 'auto'}
      style={[s.pc, { backgroundColor: v.card, borderColor: v.border }, dis && { opacity: 0.45 }]}
    >
      {children}
    </View>
  );
}

/** Rótulo de sección (`.slabel` dentro de `.pane`). */
export function SLabel({ children }: { children: string }) {
  const v = useV2();
  return <Text style={[s.slabel, { color: v.t3 }]}>{children}</Text>;
}

/** Lista de renglones que llevan a otro lado (`.sec`). */
export function Sec({ children }: { children: React.ReactNode }) {
  const v = useV2();
  return <View style={[s.sec, { backgroundColor: v.card }]}>{children}</View>;
}

/** Renglón que abre algo (`.mrw.nrow`): ícono, título, renglón chico y «›». */
export function NavRow({ icon, label, desc, onPress, last }: {
  icon: React.ReactNode;
  label: string;
  desc?: string;
  onPress: () => void;
  last?: boolean;
}) {
  const v = useV2();
  return (
    <Pressable
      onPress={() => { haptics.light(); onPress(); }}
      accessibilityRole="button"
      accessibilityLabel={desc ? `${label}. ${desc}` : label}
      style={({ pressed }) => [
        s.mrw,
        !last && { borderBottomWidth: 1, borderBottomColor: v.border },
        pressed && { opacity: 0.7 },
      ]}
    >
      <View style={s.e}>
        {typeof icon === 'string' ? <Text allowFontScaling={false} style={s.eText}>{icon}</Text> : icon}
      </View>
      <View style={s.tx}>
        <Text numberOfLines={1} style={[s.nb, { color: v.t1 }]}>{label}</Text>
        {!!desc && <Text style={[s.nsmall, { color: v.t3 }]}>{desc}</Text>}
      </View>
      <Text style={[s.chv, { color: v.t3 }]}>›</Text>
    </Pressable>
  );
}

/** Nota chica al pie (`.cap` con `padding: 0 4px`). */
export function Cap({ children, style }: { children: string; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  return (
    <View style={style}>
      <Text style={[s.cap, { color: v.t3 }]}>{children}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 8 },
  tt: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center' },
  ttl: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  ib: { width: 36, height: 36 },

  sw: { width: 46, height: 28, borderRadius: 14 },
  swRing: { borderRadius: 14, borderWidth: 1 },
  swKnob: {
    position: 'absolute', top: 3, left: 3, width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff',
    boxShadow: '0px 1px 3px rgba(0,0,0,0.3)',
  },

  pc: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  swr: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 14 },
  nic: { width: 28, alignItems: 'center', justifyContent: 'center' },
  nicText: { fontSize: 17, lineHeight: lh(17), textAlign: 'center' },
  tx: { flex: 1, minWidth: 0 },
  b: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  small: { fontSize: 11.5, lineHeight: 11.5 * 1.35 },

  ldc: { flexDirection: 'row', gap: 5 },
  ldcBtn: { paddingVertical: 5, paddingHorizontal: 9, borderRadius: 10, borderWidth: 1 },
  ldcText: { fontSize: 11.5, fontWeight: '700', lineHeight: lh(11.5) },

  slabel: {
    fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 1, textTransform: 'uppercase',
    marginTop: 4, marginHorizontal: 2, marginBottom: -4,
  },

  sec: { borderRadius: 12, overflow: 'hidden' },
  mrw: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 16 },
  e: { minWidth: 20, alignItems: 'center', justifyContent: 'center' },
  eText: { fontSize: 17, lineHeight: lh(17) },
  nb: { fontSize: 14.5, fontWeight: '700', lineHeight: lh(14.5) },
  nsmall: { fontSize: 11.5, lineHeight: lh(11.5) },
  chv: { fontSize: 18, lineHeight: 18 },

  cap: { fontSize: 11, lineHeight: lh(11), paddingHorizontal: 4, marginTop: 8 },
});
