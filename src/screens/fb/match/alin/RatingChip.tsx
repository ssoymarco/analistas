// Calificación de un jugador en su recuadro de color (`.fbrt` del prototipo):
// verde 8+, azul 7, ámbar 6 y rojo por debajo.
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '../../../../ui/Text';
import { RATING_COLORS, ratingClass, type RatingClass } from './logic';

type Size = 'row' | 'dot' | 'legend';

export function RatingChip({
  value,
  label,
  tone,
  size = 'row',
  style,
}: {
  /** La calificación (se muestra con un decimal). */
  value?: number;
  /** Texto fijo en lugar de la calificación (la leyenda: «8+», «7»…). */
  label?: string;
  tone?: RatingClass;
  size?: Size;
  style?: StyleProp<ViewStyle>;
}) {
  const cls = tone ?? ratingClass(value ?? 0);
  const box = size === 'dot' ? s.dot : size === 'legend' ? s.legend : s.row;
  const font = size === 'row' ? s.rowText : size === 'legend' ? s.legendText : s.smallText;
  return (
    <View style={[s.base, box, { backgroundColor: RATING_COLORS[cls] }, style]}>
      <Text allowFontScaling={false} style={[s.text, font]}>{label ?? (Math.round((value ?? 0) * 10) / 10).toFixed(1)}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, flexShrink: 0 },
  row: { minWidth: 26, height: 17, borderRadius: 5 },
  dot: { minWidth: 23, height: 14, borderRadius: 4, boxShadow: '0px 0px 0px 1px rgba(0,0,0,0.25)' },
  // En la leyenda del prototipo el número va arriba a la izquierda del recuadro, no centrado.
  legend: { minWidth: 22, height: 15, borderRadius: 2, alignItems: 'flex-start', justifyContent: 'flex-start' },
  text: { color: '#fff', fontWeight: '800', fontVariant: ['tabular-nums'] },
  rowText: { fontSize: 10.5, lineHeight: 12 },
  smallText: { fontSize: 9, lineHeight: 10.5 },
  legendText: { fontSize: 9, lineHeight: 9 },
});
