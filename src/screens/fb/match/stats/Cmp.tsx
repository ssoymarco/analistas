// Renglón de comparación (`.cmp .r` del prototipo): la cifra de cada equipo, el
// nombre al centro y una barra doble con el color de cada uno. La mayor va en
// negrita (o la menor, cuando menos es mejor: faltas, tarjetas…).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';

export interface CmpRowData {
  key: string;
  label: string;
  a: number;
  b: number;
  /** Menos es mejor. */
  low?: boolean;
  /** Tope de la barra (100 en los porcentajes). Sin él, el mayor de los dos. */
  max?: number;
  fmt?: (v: number) => string;
}

/** Una cifra: entera tal cual; con decimales, a uno. */
export const f1 = (v: number) => v.toFixed(1);
const plain = (v: number) => (Number.isInteger(v) ? String(v) : f1(v));

export function CmpList({ rows, colors }: { rows: CmpRowData[]; colors: { home: string; away: string } }) {
  return (
    <View style={s.cmp}>
      {rows.map(r => <CmpRow key={r.key} row={r} colors={colors} />)}
    </View>
  );
}

function CmpRow({ row, colors }: { row: CmpRowData; colors: { home: string; away: string } }) {
  const v = useV2();
  const { a, b, low } = row;
  const mx = row.max || Math.max(a, b, 1e-9);
  const fmt = row.fmt ?? plain;
  const hi = low ? a < b : a > b;
  const lo = low ? b < a : b > a;
  const num = (on: boolean) => [s.num, on ? { color: v.t1 } : { color: v.t3, fontWeight: '600' as const }];
  return (
    <View style={s.r}>
      <View style={s.h}>
        <Text style={[num(hi), s.side]}>{fmt(a)}</Text>
        <Text style={[s.label, { color: v.t2 }]}>{row.label}</Text>
        <Text style={[num(lo), s.side, { textAlign: 'right' }]}>{fmt(b)}</Text>
      </View>
      <View style={s.t}>
        <View style={[s.track, { backgroundColor: v.border, justifyContent: 'flex-end' }]}>
          <View style={[s.fill, { width: `${Math.min(100, Math.max(3, (100 * a) / mx))}%`, backgroundColor: colors.home }, !hi && s.dim]} />
        </View>
        <View style={[s.track, { backgroundColor: v.border }]}>
          <View style={[s.fill, { width: `${Math.min(100, Math.max(3, (100 * b) / mx))}%`, backgroundColor: colors.away }, !lo && s.dim]} />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  cmp: { gap: 14 },
  r: { gap: 5 },
  h: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  side: { flex: 1 },
  num: { fontSize: 14, fontWeight: '800', lineHeight: lh(14), fontVariant: ['tabular-nums'] },
  label: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), textAlign: 'center' },
  t: { flexDirection: 'row', gap: 4 },
  track: { flex: 1, flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  dim: { opacity: 0.35 },
});
