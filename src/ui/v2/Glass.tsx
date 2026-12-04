// Superficie de vidrio de la versión 2, igual a la del prototipo: desenfoque
// de lo que pasa por detrás, relleno translúcido, sombra y filo de luz.
//
//  · `glass`: la barra inferior y los botones redondos (desenfoque de 20).
//  · `sheet`: hojas y menús (desenfoque de 30, relleno más cerrado).
//
// En Android no hay vidrio (decisión del rediseño: Material 3): la superficie
// es opaca, del color que se le pase en `androidColor`.
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { useV2 } from '../../theme/v2';

interface GlassProps {
  variant?: 'glass' | 'sheet';
  radius: number;
  /** Sombra exterior; por defecto la de la variante. `null` la quita. */
  shadow?: string | null;
  /** Color de la superficie en Android (opaca). */
  androidColor?: string;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export function Glass({ variant = 'glass', radius, shadow, androidColor, style, children }: GlassProps) {
  const v = useV2();
  const g = variant === 'sheet' ? v.sheet : v.glass;
  const outer = shadow === undefined ? g.shadow : shadow;

  if (Platform.OS !== 'ios') {
    return (
      <View
        style={[
          { borderRadius: radius, backgroundColor: androidColor ?? (variant === 'sheet' ? v.card : v.surface) },
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  // El filo: anillo de 1 y, en la barra y los botones, un brillo arriba.
  const edge =
    variant === 'sheet'
      ? `inset 0px 0px 0px 1px ${v.sheet.ring}`
      : `inset 0px 0px 0px 1px ${v.glass.ring}, inset 0px 1px 0px 0px ${v.glass.highlight}`;

  return (
    <View style={[{ borderRadius: radius }, outer ? { boxShadow: outer } : null, style]}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]} pointerEvents="none">
        {/* En oscuro el desenfoque es el «dark» del sistema: el material
            ultrafino aclaraba lo de atrás y el vidrio salía más gris que en
            el prototipo (medido en la captura del dueño, 4-dic-2026). */}
        <BlurView
          intensity={variant === 'sheet' ? 85 : 70}
          tint={v.isDark ? 'dark' : 'systemUltraThinMaterialLight'}
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: g.fill }]} />
      </View>
      {children}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, boxShadow: edge }]} />
    </View>
  );
}
