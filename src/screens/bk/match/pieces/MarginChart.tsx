// «Ventaja al cierre de cada cuarto» (`marginChart()` y `.chart.mgc` del
// prototipo): la diferencia al final de cada cuarto, arriba de la línea gana el
// visitante y abajo el local, con su color; una pastilla en cada cierre dice
// quién iba arriba y por cuánto.
import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import { fonts } from '../../../../theme/fonts';
import type { BkView } from '../model';

const W = 320;
const H = 200;
const X0 = 34;
const X1 = W - 26;
const MID = 96;
const AMP = 50;

export function MarginChart({ view, colL, colR }: { view: BkView; colL: string; colR: string }) {
  const v = useV2();
  const { t } = useTranslation();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [width, setWidth] = React.useState(0);
  const n = view.periods;
  const cum = (q: number[], k: number) => q.slice(0, k).reduce((a, b) => a + (b || 0), 0);
  const pts = [0];
  for (let k = 1; k <= n; k++) pts.push(cum(view.lq, k) - cum(view.rq, k));
  const total = Math.max(4, view.lq.length, view.rq.length);
  const mx = Math.max(8, ...pts.map(Math.abs));
  const x = (k: number) => X0 + ((X1 - X0) * k) / total;
  const y = (val: number) => MID - (val / mx) * AMP;
  const labX = (k: number) =>
    k === 0 ? t('bkm.chartStart')
      : k === total && n === total && view.status === 'final' ? t('bkm.chartEnd')
        : k === 2 ? t('bkm.chartHalf')
          : k > 4 ? t('bkm.ot')
            : t('bkm.quarterN', { n: k });
  const line = pts.map((val, k) => `${x(k)},${y(val)}`).join(' ');
  const area = `${x(0)},${MID} ${line} ${x(n)},${MID}`;
  const h = width ? (width * H) / W : 0;

  return (
    <>
      <View style={s.chart} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {!!width && (
          <Svg width={width} height={h} viewBox={`0 0 ${W} ${H}`} accessibilityLabel={t('bkm.marginTitle')}>
            <Defs>
              <ClipPath id={`${id}a`}><Rect x={0} y={0} width={W} height={MID} /></ClipPath>
              <ClipPath id={`${id}b`}><Rect x={0} y={MID} width={W} height={H - MID} /></ClipPath>
            </Defs>
            {Array.from({ length: total + 1 }, (_, k) => (
              <G key={k}>
                <Line x1={x(k)} x2={x(k)} y1={24} y2={H - 30} stroke={v.border} strokeWidth={1} strokeDasharray="3 4" />
                <SvgText x={x(k)} y={H - 8} textAnchor="middle" fontFamily={fonts.text} fontSize={10} fill={v.t3}>{labX(k)}</SvgText>
              </G>
            ))}
            <Polygon points={area} fill={colL} opacity={0.26} clipPath={`url(#${id}a)`} />
            <Polygon points={area} fill={colR} opacity={0.26} clipPath={`url(#${id}b)`} />
            <Line x1={X0 - 8} x2={X1 + 8} y1={MID} y2={MID} stroke={v.t3} strokeWidth={1.2} opacity={0.55} />
            <Polyline points={line} fill="none" stroke={colL} strokeWidth={2.6} strokeLinejoin="round" clipPath={`url(#${id}a)`} />
            <Polyline points={line} fill="none" stroke={colR} strokeWidth={2.6} strokeLinejoin="round" clipPath={`url(#${id}b)`} />
            <Circle cx={x(0)} cy={MID} r={3.5} fill={v.t3} />
            {pts.slice(1).map((val, i) => {
              const k = i + 1;
              const col = val > 0 ? colL : val < 0 ? colR : v.t3;
              const txt = val === 0 ? t('bkm.tie') : `${val > 0 ? view.L.code : view.R.code} +${Math.abs(val)}`;
              const w = txt.length * 6.3 + 12;
              const cy = val >= 0 ? y(val) - 26 : y(val) + 10;
              return (
                <G key={k}>
                  <Circle cx={x(k)} cy={y(val)} r={5.5} fill={col} stroke={v.card} strokeWidth={2.5} />
                  <Rect x={x(k) - w / 2} y={cy} width={w} height={17} rx={8.5} fill={col} />
                  <SvgText x={x(k)} y={cy + 12.3} textAnchor="middle" fontFamily={fonts.text} fontSize={10.5} fontWeight="800" fill={v.card}>{txt}</SvgText>
                </G>
              );
            })}
          </Svg>
        )}
        <View style={[s.mgl, { top: 14 }]}><TeamLogo logo={view.L.logo} size={20} /></View>
        <View style={[s.mgl, { bottom: 36 }]}><TeamLogo logo={view.R.logo} size={20} /></View>
      </View>
      <Text style={[s.cap, { color: v.t3 }]}>
        {t('bkm.marginCap', { left: view.L.shortName, right: view.R.shortName })}
      </Text>
    </>
  );
}

const s = StyleSheet.create({
  chart: { position: 'relative', aspectRatio: W / H },
  mgl: { position: 'absolute', left: 0, width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
});
