// «Flujo de la carrera · posición vuelta por vuelta» (`flow()` del
// prototipo): una línea por piloto con su lugar al final de cada vuelta. Los
// elegidos van con el color de su escudería (el segundo de un mismo equipo,
// punteado) y un círculo en cada paso por pits; los demás, en gris. Al tocar la
// gráfica se ve el orden de los elegidos en esa vuelta.
//
// En el resumen va compacto (sin la lista de pilotos) con «Elegir pilotos ›».
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { fonts } from '../../../../theme/fonts';
import { BlkTitle } from '../../../../ui/v2/Blk';
import type { F1FlowDoc, F1SessionDoc } from '../../../../services/f1/types';
import type { GpCtx } from '../ctx';
import { Cap, More, Tk } from './Atoms';

const W = 340, L = 20, RM = 36, T = 8, RH = 12;

export function Flow({ c, f, race, compact }: { c: GpCtx; f: F1FlowDoc; race: F1SessionDoc; compact?: boolean }) {
  const v = useV2();
  const { t, book, flowSel: sel } = c;
  const R = race.R ?? [];
  const n = Math.min(f.laps, R[0]?.l || f.laps);
  const N = R.length;
  const H = T + RH * (N - 1) + 22;
  const x = (l: number) => L + ((W - L - RM) * l) / n;
  const y = (p: number) => T + RH * (p - 1);
  const [box, setBox] = useState(0);
  const [lap, setLap] = useState<number | null>(null);

  const ser = useMemo(() => R.map(r => {
    const pts: Array<[number, number]> = [];
    if (r.g) pts.push([0, r.g]);
    (f.P[r.d] ?? []).forEach((p, k) => { if (p) pts.push([k + 1, p]); });
    return { id: r.d, t: r.t, pts };
  }).filter(s => s.pts.length > 1), [R, f]);

  const dash = new Set<string>();
  const seen: Record<string, 1> = {};
  ser.filter(s => sel.has(s.id)).forEach(s => { if (s.t && seen[s.t]) dash.add(s.id); if (s.t) seen[s.t] = 1; });
  const path = (s: { pts: Array<[number, number]> }) => s.pts.map(([l, p], k) => `${k ? 'L' : 'M'}${x(l).toFixed(1)} ${y(p).toFixed(1)}`).join('');
  const pitsBy: Record<string, number[]> = {};
  (race.pits ?? []).forEach(p => { (pitsBy[p.d] = pitsBy[p.d] ?? []).push(p.lap); });
  if (!race.pits?.length && f.pits) Object.assign(pitsBy, f.pits);

  const xs = [0];
  for (let l = 10; l < n - 4; l += 10) xs.push(l);
  xs.push(n);

  // Toque: la vuelta más cercana y el orden de los elegidos en ella.
  const scale = box ? box / W : 1;
  const touch = (px: number) => {
    const sx = px / scale;
    const l = Math.max(0, Math.min(n, Math.round(((sx - x(0)) / (x(n) - x(0))) * n)));
    setLap(l);
  };
  const tipRows = lap == null ? [] : [...sel].map(id => {
    const rr = R.find(r => r.d === id);
    const p = lap ? (f.P[id] ?? [])[lap - 1] : rr?.g;
    return { id, p: p || 0, t: rr?.t ?? null };
  }).filter(r => r.p).sort((a, b) => a.p - b.p);
  const tipLeft = lap == null ? 0 : Math.max(0, Math.min(box - 150, x(lap) * scale + (x(lap) > W / 2 ? -160 : 10)));

  return (
    <View style={[s.blk, { backgroundColor: v.card }]}>
      <BlkTitle style={s.h3}>{t('f1g.flowTitle')}</BlkTitle>
      <View
        onLayout={e => setBox(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => true}
        onResponderGrant={e => touch(e.nativeEvent.locationX)}
        onResponderMove={e => touch(e.nativeEvent.locationX)}
        onResponderRelease={() => setLap(null)}
        onResponderTerminate={() => setLap(null)}
      >
        {box > 0 && (
          <Svg width={box} height={(H * box) / W} viewBox={`0 0 ${W} ${H}`} style={{ overflow: 'visible' }}>
            {[1, 5, 10, 15, 20].filter(p => p <= N).map(p => (
              <React.Fragment key={`y${p}`}>
                <Line x1={L} x2={W - RM} y1={y(p)} y2={y(p)} stroke={v.border} strokeWidth={1} />
                <SvgText x={L - 6} y={y(p) + 3} fontFamily={fonts.text} fontSize={9.5} fill={v.t3} textAnchor="end">{p}</SvgText>
              </React.Fragment>
            ))}
            {xs.map(l => (
              <SvgText key={`x${l}`} x={x(l)} y={H - 6} fontFamily={fonts.text} fontSize={9.5} fill={v.t3} textAnchor="middle">{l ? String(l) : t('f1g.flowStart')}</SvgText>
            ))}
            {ser.filter(s2 => !sel.has(s2.id)).map(s2 => (
              <Path key={`b${s2.id}`} d={path(s2)} fill="none" stroke={v.t3} strokeWidth={1} opacity={0.28} strokeLinejoin="round" />
            ))}
            {lap != null && <Line x1={x(lap)} x2={x(lap)} y1={T - 4} y2={y(N) + 4} stroke={v.t3} strokeWidth={1} />}
            {ser.filter(s2 => sel.has(s2.id)).map(s2 => {
              const col = book.color(s2.t);
              const [ll, lp] = s2.pts[s2.pts.length - 1];
              return (
                <React.Fragment key={`f${s2.id}`}>
                  <Path d={path(s2)} fill="none" stroke={col} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={dash.has(s2.id) ? '5 3' : undefined} />
                  {(pitsBy[s2.id] ?? []).map(l => {
                    const p = (f.P[s2.id] ?? [])[l - 1];
                    return p ? <Circle key={`p${l}`} cx={x(l)} cy={y(p)} r={3} fill={v.card} stroke={col} strokeWidth={1.75} /> : null;
                  })}
                  <Circle cx={x(ll)} cy={y(lp)} r={3.5} fill={col} stroke={v.card} strokeWidth={1.5} />
                  <SvgText x={x(ll) + 7} y={y(lp) + 3.5} fontFamily={fonts.text} fontSize={9} fontWeight="800" fill={v.t1}>{book.driver(s2.id).a}</SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
        )}
        {lap != null && (
          <View pointerEvents="none" style={[s.tip, { left: tipLeft, backgroundColor: v.elev, borderColor: v.border }]}>
            <Text style={[s.tipB, { color: v.t1 }]}>{lap ? t('f1g.flowLap', { l: lap, n }) : t('f1g.flowGrid')}</Text>
            {tipRows.length ? tipRows.map(r => (
              <View key={r.id} style={s.tipRow}>
                <View style={[s.tipDot, { backgroundColor: book.color(r.t) }]} />
                <Text numberOfLines={1} style={[s.tipName, { color: v.t2 }]}>{book.driver(r.id).s}</Text>
                <Text style={[s.tipPos, { color: v.t1 }]}>{c.ord(r.p)}</Text>
              </View>
            )) : <Text style={[s.tipName, { color: v.t2 }]}>{t('f1g.flowPick')}</Text>}
          </View>
        )}
      </View>
      {!compact && (
        <>
          <View style={s.fpre}>
            {(['pod', 'top', ...(c.fd.length ? ['mine'] : []), 'none'] as const).map(k => (
              <Pressable key={k} onPress={() => c.presetFlow(k as 'pod')} accessibilityRole="button" style={[s.fpreBtn, { borderColor: v.border }]}>
                <Text style={[s.fpreText, { color: v.t2 }]}>{t(`f1g.flowPre_${k}`)}</Text>
              </Pressable>
            ))}
          </View>
          <View style={s.fch}>
            {R.map(r => {
              const on = sel.has(r.d);
              return (
                <Pressable
                  key={r.d}
                  onPress={() => c.toggleFlow(r.d)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={[s.fchBtn, { width: Math.floor(((box - 25) / 6) * 100) / 100, backgroundColor: v.surface, borderColor: 'transparent' }, on && { backgroundColor: v.card, borderColor: v.t3 }]}
                >
                  <Tk color={book.color(r.t)} height={10} />
                  <Text style={[s.fchText, { color: on ? v.t1 : v.t3 }]}>{book.driver(r.d).a}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      <Cap>{t('f1g.flowCap')}{compact ? '' : ' ' + t('f1g.flowCapPick')}</Cap>
      {compact && <More label={t('f1g.flowChoose')} onPress={c.openFullFlow} style={s.choose} />}
    </View>
  );
}

const s = StyleSheet.create({
  blk: { padding: 14, borderRadius: 14 },
  h3: { marginBottom: 10 },
  tip: { position: 'absolute', top: 4, width: 150, borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10, gap: 3, boxShadow: '0px 8px 24px rgba(0,0,0,0.3)' },
  tipB: { fontSize: 11, fontWeight: '800', lineHeight: lh(11), marginBottom: 2 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tipDot: { width: 8, height: 8, borderRadius: 2 },
  tipName: { flex: 1, fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  tipPos: { fontSize: 11.5, fontWeight: '800', lineHeight: lh(11.5), fontVariant: ['tabular-nums'] },
  fpre: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  fpreBtn: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1 },
  fpreText: { fontSize: 11.5, fontWeight: '700', lineHeight: lh(11.5) },
  fch: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 8 },
  fchBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 6, borderRadius: 8, borderWidth: 1.5 },
  fchText: { fontSize: 10.5, fontWeight: '700', lineHeight: lh(10.5) },
  choose: { marginTop: 8, paddingBottom: 0 },
});
