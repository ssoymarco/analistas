// «Calificación, partido a partido» (`.fqrt` del prototipo): una barra por
// partido, del color de su calificación, con el balón encima si anotó y la
// línea punteada de su promedio.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { Text } from '../../ui/Text';
import { useV2 } from '../../theme/v2';
import { f1, type LogEntry } from './model';

const BAR = { a: '#0f9d63', b: '#2f6fed', c: '#c2570c', d: '#c62828' } as const;
const cls = (v: number) => (v >= 8 ? 'a' : v >= 7 ? 'b' : v >= 6 ? 'c' : 'd');
/** Alto de la barra en % (4.5 queda abajo, 10 arriba; mínimo 6 %). */
const h = (v: number) => Math.max(6, ((v - 4.5) / 5.5) * 100);

const H = 132, PAD = 14;

export function RatingChart({ log, onPress }: { log: LogEntry[]; onPress: (entry: LogEntry) => void }) {
  const v = useV2();
  const [width, setWidth] = React.useState(0);
  const last = log.slice(-24);
  const rated = log.filter(o => o.rating);
  const avg = rated.length ? rated.reduce((s, o) => s + (o.rating as number), 0) / rated.length : 0;
  return (
    <View style={s.box} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      {last.map(o => (
        <Pressable
          key={o.matchId}
          onPress={() => onPress(o)}
          accessibilityRole="button"
          accessibilityLabel={`${o.rival} · ${o.rating ? f1(o.rating) : '—'}`}
          style={[s.bar, { height: ((H - PAD) * (o.rating ? h(o.rating) : 6)) / 100, backgroundColor: o.rating ? BAR[cls(o.rating)] : v.border }]}
        >
          {o.goals > 0 && (
            <Text allowFontScaling={false} numberOfLines={1} style={[s.ball, { color: v.t1 }]}>{`⚽${o.goals > 1 ? o.goals : ''}`}</Text>
          )}
        </Pressable>
      ))}
      {avg > 0 && (
        <View pointerEvents="none" style={[s.avg, { bottom: (H * h(avg)) / 100 - 1.5 }]}>
          {width > 0 && (
            <Svg width={width} height={1.5}>
              <Line x1={0} y1={0.75} x2={width} y2={0.75} stroke={v.t2} strokeWidth={1.5} strokeDasharray="4.5 3" />
            </Svg>
          )}
          <View style={[s.avgTag, { backgroundColor: v.card }]}>
            <Text allowFontScaling={false} style={[s.avgText, { color: v.t1 }]}>{f1(avg)}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  box: { height: H, paddingTop: PAD, marginTop: 6, marginBottom: 12, flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  bar: { flex: 1, minWidth: 0, maxWidth: 22, borderTopLeftRadius: 4, borderTopRightRadius: 4, alignItems: 'center' },
  ball: { position: 'absolute', top: -14, fontSize: 9, lineHeight: 13, width: 30, textAlign: 'center' },
  avg: { position: 'absolute', left: 0, right: 0, height: 1.5, zIndex: 1 },
  avgTag: { position: 'absolute', right: 0, top: -15, paddingHorizontal: 3, borderRadius: 4 },
  avgText: { fontSize: 10, fontWeight: '800', lineHeight: 14.5 },
});
