// Botón redondo del encabezado (campana, búsqueda, atrás, compartir): 38 en el
// inicio de un deporte, 36 el de regresar y 34 los de un detalle (`.ib.sm`).
// En iPhone es de vidrio; en Android queda como estaba: superficie opaca.
// `on` lo pinta de verde (campana o Modo Estadio activos).
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Glass } from './Glass';
import { useV2 } from '../../theme/v2';

interface RoundButtonProps {
  onPress?: () => void;
  accessibilityLabel: string;
  /** Recibe el color que le toca al dibujo. */
  children: (color: string) => React.ReactNode;
  size?: number;
  on?: boolean;
}

export function RoundButton({ onPress, accessibilityLabel, children, size = 38, on }: RoundButtonProps) {
  const v = useV2();
  const color = on ? v.emerald : Platform.OS === 'ios' ? v.t1 : v.t2;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}
    >
      <Glass
        radius={size / 2}
        shadow="0px 2px 10px rgba(0,0,0,0.22)"
        androidColor={on ? v.emeraldDim : v.surface}
        style={{ width: size, height: size }}
      >
        {/* Encendido: 26 % de verde sobre el vidrio, como el prototipo. */}
        {on && Platform.OS === 'ios' && (
          <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, backgroundColor: v.emerald, opacity: 0.26 }]} />
        )}
        <View style={s.center}>{children(color)}</View>
      </Glass>
    </Pressable>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
