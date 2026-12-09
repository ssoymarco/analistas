// «Su camino en la tabla» (`evoChart` del prototipo): el lugar del equipo
// después de cada jornada. Cada jornada se puede tocar para leer su lugar.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Line, Polyline } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { ordinal } from '../../../utils/ordinal';
import { axisTicks, type Evo } from './logic';

const H = 124;

export function EvoChart({ evo, color }: { evo: Evo; color: string }) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const [w, setW] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const R = evo.rounds.length;
  const cur = evo.pos;
  const sel = picked !== null && picked < cur.length ? picked : cur.length - 1;
  const mid = Math.ceil(evo.n / 2);
  // Las cuentas del prototipo, en un lienzo de 100 × 50 que se estira al ancho y al alto.
  const xp = (i: number) => 2 + (i * 96) / Math.max(1, R - 1);           // % del ancho
  const yv = (p: number) => 3 + ((p - 1) * 44) / Math.max(1, evo.n - 1); // de 0 a 50
  const x = (i: number) => (xp(i) / 100) * w;
  const y = (p: number) => (yv(p) / 50) * H;
  const ticks = axisTicks(R);
  const colW = (96 / Math.max(1, R - 1) / 100) * w;
  const side = xp(sel) > 70 ? 'r' : xp(sel) < 30 ? 'l' : 'c';

  const tip = (
    <View style={[s.tip, { backgroundColor: v.elev }]}>
      <Text allowFontScaling={false} numberOfLines={1} style={[s.tipText, { color: v.t2 }]}>
        {t('tx.resumen.round', { n: evo.rounds[sel] })}{' · '}
        <Text style={{ color: v.t1, fontWeight: '800' }}>{ordinal(cur[sel], i18n.language)}</Text>
      </Text>
    </View>
  );

  return (
    <View>
      <View style={s.ch} onLayout={e => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <>
            <Svg width={w} height={H} style={StyleSheet.absoluteFill}>
              {[1, mid, evo.n].map(p => (
                <Line key={`g${p}`} x1={0.02 * w} x2={0.98 * w} y1={y(p)} y2={y(p)} stroke={v.border} strokeWidth={1} strokeDasharray="2 4" />
              ))}
              {ticks.map(i => (
                <Line key={`v${i}`} x1={x(i)} x2={x(i)} y1={(2 / 50) * H} y2={(48 / 50) * H} stroke={v.border2} strokeWidth={1} />
              ))}
              <Polyline
                points={cur.map((p, i) => `${x(i).toFixed(2)},${y(p).toFixed(2)}`).join(' ')}
                fill="none"
                stroke={color}
                strokeWidth={3}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </Svg>
            {cur.map((p, i) => (
              <View key={`d${i}`} style={[s.dt, { left: x(i) - 2.5, top: y(p) - 2.5, backgroundColor: color, boxShadow: `0px 0px 0px 1.5px ${v.card}` }]} />
            ))}
            <View style={[s.gl, { left: x(sel) - 0.5, backgroundColor: v.t3 }]} />
            <View style={[s.d, { left: x(sel) - 5.5, top: y(cur[sel]) - 5.5, backgroundColor: color, boxShadow: `0px 0px 0px 2.5px ${v.card}` }]} />
            {side === 'r' ? (
              <View style={[s.tipPos, { right: w - x(sel) - 14 }]}>{tip}</View>
            ) : side === 'l' ? (
              <View style={[s.tipPos, { left: x(sel) - 14 }]}>{tip}</View>
            ) : (
              <View style={[s.tipPos, s.tipMid, { left: x(sel) - 80 }]}>{tip}</View>
            )}
            {[1, mid, evo.n].map(p => (
              <Text key={`y${p}`} allowFontScaling={false} style={[s.yl, { top: y(p) - lh(9.5) / 2, color: v.t3 }]}>
                {ordinal(p, i18n.language)}
              </Text>
            ))}
            {cur.map((p, i) => (
              <Pressable
                key={`c${i}`}
                onPress={() => setPicked(i)}
                accessibilityRole="button"
                accessibilityLabel={`${t('tx.resumen.round', { n: evo.rounds[i] })}: ${ordinal(p, i18n.language)}`}
                style={[s.col, { left: x(i) - Math.max(10, colW) / 2, width: Math.max(10, colW) }]}
              />
            ))}
          </>
        )}
      </View>
      <View style={s.xl}>
        {w > 0 && ticks.map(i => (
          <View key={i} style={[s.xlItem, { left: x(i) - 20 }]}>
            <Text allowFontScaling={false} numberOfLines={1} style={[s.xlText, { color: v.t3 }]}>
              {t('tx.resumen.roundShort', { n: evo.rounds[i] })}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  ch: { height: H, marginTop: 16, marginRight: 28, marginLeft: 4 },
  dt: { position: 'absolute', width: 5, height: 5, borderRadius: 2.5 },
  gl: { position: 'absolute', top: -4, bottom: 0, width: 1, opacity: 0.55 },
  d: { position: 'absolute', width: 11, height: 11, borderRadius: 5.5 },
  tipPos: { position: 'absolute', top: -25 },
  // Centrado en la jornada: una caja de ancho fijo con el letrero al centro.
  tipMid: { width: 160, alignItems: 'center' },
  tip: { borderRadius: 7, paddingVertical: 3, paddingHorizontal: 7 },
  tipText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5), fontVariant: ['tabular-nums'] },
  yl: { position: 'absolute', right: -26, fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },
  col: { position: 'absolute', top: -6, bottom: -22 },
  xl: { height: 14, marginTop: 7, marginRight: 28, marginLeft: 4 },
  xlItem: { position: 'absolute', top: 0, width: 40, alignItems: 'center' },
  xlText: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5), fontVariant: ['tabular-nums'] },
});
