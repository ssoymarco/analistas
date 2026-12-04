// Botón redondo de 38 del encabezado (campana, búsqueda, atrás, compartir).
// En iPhone es de vidrio; en Android queda como estaba: superficie opaca.
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Glass } from './Glass';
import { useV2 } from '../../theme/v2';

interface RoundButtonProps {
  onPress?: () => void;
  accessibilityLabel: string;
  /** Recibe el color que le toca al dibujo. */
  children: (color: string) => React.ReactNode;
}

export function RoundButton({ onPress, accessibilityLabel, children }: RoundButtonProps) {
  const v = useV2();
  const color = Platform.OS === 'ios' ? v.t1 : v.t2;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}
    >
      <Glass radius={19} shadow="0px 2px 10px rgba(0,0,0,0.22)" androidColor={v.surface} style={s.box}>
        <View style={s.center}>{children(color)}</View>
      </Glass>
    </Pressable>
  );
}

const s = StyleSheet.create({
  box: { width: 38, height: 38 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
