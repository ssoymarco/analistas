// La fila de modos del partido (`.prow` del prototipo, f1.css) y su botón
// «Pantalla de bloqueo» con + / ✓ (`.lapl`; en Android, «Aviso fijo»). Elegido
// por el dueño el 5-dic-2026 entre tres variantes. La fila va arriba del
// marcador: en la previa junto a la fecha y la hora; en vivo junto a la franja
// de Modo Estadio (acortada a «Modo Estadio · 3 min»).
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../Text';
import { lh, useV2 } from '../../theme/v2';
import { haptics } from '../../utils/haptics';
import { CheckIcon, ClockIcon, LockScreenIcon } from './icons';

export function LockPill({ on, onPress }: { on: boolean; onPress: () => void }) {
  const v = useV2();
  const { t } = useTranslation();
  const label = t(Platform.OS === 'android' ? 'liveActivity.lockAndroid' : 'liveActivity.lock');
  const col = on ? v.emerald : v.t2;
  return (
    <Pressable
      onPress={() => { haptics.selection(); onPress(); }}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={t(on ? 'liveActivity.a11yOn' : 'liveActivity.a11yOff', { label })}
      hitSlop={4}
      style={[s.lapl, on ? { borderColor: v.emerald, backgroundColor: v.emeraldDim } : { borderColor: v.border, backgroundColor: v.card }]}
    >
      <LockScreenIcon size={15} color={col} />
      <Text allowFontScaling={false} numberOfLines={1} style={[s.lbl, { color: col }]}>{label}</Text>
      <View style={[s.b, on ? { borderColor: v.emerald, backgroundColor: v.emerald, borderRadius: 6 } : { borderColor: v.border }]}>
        {on
          ? <CheckIcon size={11} color="#ffffff" />
          : <Text allowFontScaling={false} style={[s.plus, { color: v.t2 }]}>+</Text>}
      </View>
    </Pressable>
  );
}

/** La fecha y la hora dentro de la fila (`.prow .whenp`). */
export function WhenChip({ text }: { text: string }) {
  const v = useV2();
  return (
    <View style={[s.whenp, { backgroundColor: v.surface }]}>
      <ClockIcon size={15} color={v.t2} />
      <Text style={[s.whenpText, { color: v.t2 }]}>{text}</Text>
    </View>
  );
}

/** Modo Estadio encendido, en corto (`.prow .estp`). */
export function EstadioChip({ min }: { min: number }) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <View style={[s.estp, { borderColor: v.emerald, backgroundColor: v.emeraldDim }]}>
      <Text style={[s.estpText, { color: v.emerald }]}>{t('liveActivity.estadioShort', { min })}</Text>
    </View>
  );
}

export function ModesRow({ children }: { children: React.ReactNode }) {
  return <View style={s.prow}>{children}</View>;
}

const s = StyleSheet.create({
  prow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 2, marginHorizontal: 16, marginBottom: 8 },
  lapl: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingLeft: 10, paddingRight: 6, borderRadius: 20, borderWidth: 1.5 },
  lbl: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  b: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  plus: { fontSize: 13, fontWeight: '800', lineHeight: 15 },
  whenp: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 30, borderRadius: 20, paddingHorizontal: 14 },
  whenpText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  estp: { height: 30, justifyContent: 'center', borderWidth: 1.5, borderRadius: 20, paddingHorizontal: 14 },
  estpText: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
});
