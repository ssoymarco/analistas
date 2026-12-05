// Piezas chicas del Gran Premio, con las medidas del prototipo
// (docs/prototipos/f1/app.js y sus hojas de estilo):
//   Dv      la foto redonda del piloto con el color de su escudería (`.dv`)
//   Tk      la rayita de color de la escudería (`.tk`)
//   Slabel  el rótulo de una sección (`.slabel`)
//   Cap     la nota chica bajo un bloque (`.cap`)
//   More    el renglón azul «Ver…» al pie de una tarjeta (`.more`)
//   Cta     el botón verde (`.cta`)
//   Card    la tarjeta con borde (`.pc`)
//   Wait    el bloque de espera de una sesión (`.blk.wait`)
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { alphaColor, mixColor } from '../../../match/resumen/calc';
import type { F1Driver } from '../../../../services/f1/types';
import { cdText } from '../model';

export function Dv({ driver, color, size = 34 }: { driver: F1Driver; color: string; size?: number }) {
  const v = useV2();
  return (
    <View
      style={[
        s.dv,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: mixColor(color, 30, v.surface),
          borderColor: alphaColor(color, 0.7),
        },
      ]}
    >
      {driver.img ? (
        <Image
          source={{ uri: driver.img }}
          style={{ position: 'absolute', left: -0.22 * size, top: 0, width: 1.44 * size, height: 1.44 * size }}
          contentFit="cover"
          contentPosition="top"
        />
      ) : (
        <Text allowFontScaling={false} style={{ fontSize: size * 0.3, fontWeight: '800', lineHeight: lh(size * 0.3), color: v.t2 }}>
          {driver.a.slice(0, 2)}
        </Text>
      )}
    </View>
  );
}

export function Tk({ color, height = 14 }: { color: string; height?: number }) {
  return <View style={{ width: 3, height, borderRadius: 2, backgroundColor: color }} />;
}

export function Slabel({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const v = useV2();
  return <Text style={[s.slabel, { color: v.t3 }, style]}>{children}</Text>;
}

export function Cap({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const v = useV2();
  return <Text style={[s.cap, { color: v.t3 }, style]}>{children}</Text>;
}

export function More({ label, onPress, style }: { label: string; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[s.more, { borderTopColor: v.border2 }, style]}>
      <Text style={[s.moreText, { color: v.accent }]}>{label}</Text>
    </Pressable>
  );
}

export function Cta({ label, onPress }: { label: string; onPress: () => void }) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[s.cta, { backgroundColor: v.brand }]}>
      <Text style={[s.ctaText, { color: v.onBrand }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  return <View style={[s.pc, { backgroundColor: v.card, borderColor: v.border }, style]}>{children}</View>;
}

/** Cuenta regresiva que se mueve cada segundo (sin redibujar toda la pantalla). */
export function Countdown({ to, style }: { to: number; style: StyleProp<TextStyle> }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return <Text allowFontScaling={false} style={style}>{cdText(to - now, t('f1g.soon'))}</Text>;
}

/** Bloque de espera: un emoji grande, la fecha, la cuenta regresiva y qué se verá ahí. */
export function Wait({ big, title, cdTo, body, children }: { big: string; title: string; cdTo?: number; body?: string; children?: React.ReactNode }) {
  const v = useV2();
  return (
    <View style={[s.wait, { backgroundColor: v.card }]}>
      <Text allowFontScaling={false} style={s.waitBig}>{big}</Text>
      <Text style={[s.waitB, { color: v.t1 }]}>{title}</Text>
      {cdTo != null && <Countdown to={cdTo} style={[s.waitCd, { color: v.emerald }]} />}
      {!!body && <Text style={[s.waitP, { color: v.t3 }]}>{body}</Text>}
      {children}
    </View>
  );
}

/** Lo que se repite en los renglones de tablas: fondo verde si es tuyo. */
export const meBg = (on: boolean, emeraldDim: string) => (on ? { backgroundColor: emeraldDim } : null);

const s = StyleSheet.create({
  dv: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, flexShrink: 0 },
  slabel: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 1, textTransform: 'uppercase', marginTop: 4, marginHorizontal: 2, marginBottom: -4 },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
  more: { paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: 1, alignItems: 'center' },
  moreText: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), textAlign: 'center' },
  cta: { alignItems: 'center', justifyContent: 'center', borderRadius: 12, padding: 12 },
  ctaText: { fontSize: 14, fontWeight: '800', lineHeight: lh(14) },
  pc: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  wait: { borderRadius: 14, padding: 14, alignItems: 'center', gap: 6 },
  waitBig: { fontSize: 34, lineHeight: lh(34) },
  waitB: { fontSize: 16, fontWeight: '800', lineHeight: lh(16), textAlign: 'center' },
  waitCd: { fontSize: 24, fontWeight: '800', lineHeight: lh(24), fontVariant: ['tabular-nums'], letterSpacing: 1.44, marginTop: 2 },
  waitP: { fontSize: 12.5, lineHeight: lh(12.5), textAlign: 'center', maxWidth: 282 },
});
