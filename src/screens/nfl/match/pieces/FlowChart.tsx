// «Flujo del partido» (`flowChart()` del prototipo): la ventaja en el marcador
// minuto a minuto, arriba el visitante y abajo el local, con cada anotación
// marcada (círculo: touchdown; rombo: gol de campo o safety). Al tocar la
// gráfica se ve el marcador en ese momento (`init()` del prototipo). Debajo,
// quién mandó en el marcador, la mayor ventaja y los cambios de líder.
//
// En vivo (el prototipo aún no lo tiene) el eje es el del partido completo y
// la línea llega hasta el minuto que se juega.
import React, { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk } from '../../../../ui/v2/Blk';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import { fonts } from '../../../../theme/fonts';
import type { NflPaneProps } from '../ctx';
import { mmss, readPlay, type NflEv } from '../model';
import { Tiles } from './Bits';
import { usePlayText } from './playText';

const W = 340, H = 196, L = 28, R = 46, TP = 16, B = 24;
const MID = TP + (H - TP - B) / 2;
const AMP = (H - TP - B) / 2 - 4;

export function FlowChart({ view, tl, info, colL, colR }: Pick<NflPaneProps, 'view' | 'tl' | 'info' | 'colL' | 'colR'>) {
  const v = useV2();
  const { t } = useTranslation();
  const playText = usePlayText();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const A = view.L, Hm = view.R;

  const mxv = Math.max(7, Math.ceil(Math.max(tl.mx, -tl.mn) / 7) * 7);
  const step = mxv > 21 ? 14 : 7;
  const x = (m: number) => L + ((W - L - R) * m) / tl.len;
  const y = (val: number) => MID - (val / mxv) * AMP;
  const pts: [number, number][] = [[x(0), y(0)]];
  let pv = 0;
  for (const e of tl.ev) { pts.push([x(e.t), y(pv)], [x(e.t), y(e.lead)]); pv = e.lead; }
  pts.push([x(tl.end), y(pv)]);
  const line = pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${x(0)},${MID} ${line} ${x(tl.end)},${MID}`;
  const end = pv ? `${(pv > 0 ? A : Hm).code} +${Math.abs(pv)}` : t('nflm.tie');
  const nq = tl.len > 60 ? 5 : 4;
  const qs = (q: number) => (q < 4 ? t('nflm.qShort', { n: q + 1 }) : t('nflm.ot'));
  const qn = (q: number) => t(`nflm.qName${q + 1}`);

  const ctl: [number, string, string][] = [
    [tl.up, colL, t('nflm.ahead', { team: A.shortName })],
    [tl.tie, v.t3, t('nflm.tiedRun')],
    [tl.dn, colR, t('nflm.ahead', { team: Hm.shortName })],
  ];
  const big = tl.mx >= -tl.mn ? { n: tl.mx, team: A } : { n: -tl.mn, team: Hm };
  const h = width ? (width * H) / W : 0;

  // ── Lectura al tocar ──
  const touch = (px: number) => {
    if (!width) return;
    const vx = (px / width) * W;
    let m = Math.max(0, Math.min(tl.end, ((vx - L) / (W - L - R)) * tl.len));
    const near = tl.ev.map(e => [Math.abs(e.t - m), e] as const).sort((a, b) => a[0] - b[0])[0];
    if (near && near[0] < 1.6) m = near[1].t;
    setAt(m);
  };
  let tip: React.ReactNode = null;
  if (at != null && width) {
    const near = tl.ev.map(e => [Math.abs(e.t - at), e] as const).sort((a, b) => a[0] - b[0])[0];
    const hit: NflEv | null = near && near[0] < 1.6 ? near[1] : null;
    const prev = tl.ev.filter(e => e.t <= at).slice(-1)[0];
    const q = Math.min(tl.len > 60 ? 4 : 3, Math.floor(at / 15));
    const rem = (q > 3 ? 10 : 15) - (at - q * 15);
    const left = Math.max(0, Math.min(width - 160, (x(at) / W) * width + (x(at) > W / 2 ? -168 : 10)));
    const who = hit ? (hit.pid && info(hit.pid).name !== '?' ? info(hit.pid).name : hit.name || (hit.team === A.id ? A : Hm).shortName) : '';
    tip = (
      <View pointerEvents="none" style={[s.tip, { left, backgroundColor: v.elev, borderColor: v.border }]}>
        <Text style={[s.tipB, { color: v.t1 }]}>{qn(q)} · {hit ? hit.clock : mmss(Math.max(0, rem) * 60)}</Text>
        {[[A, colL, prev ? prev.as : 0], [Hm, colR, prev ? prev.hs : 0]].map(([team, c, n]: any) => (
          <View key={team.id} style={s.tipRow}>
            <View style={[s.tipI, { backgroundColor: c }]} />
            <Text style={[s.tipT, { color: v.t2 }]}>{team.shortName}</Text>
            <Text style={[s.tipEm, { color: v.t1 }]}>{n}</Text>
          </View>
        ))}
        {!!hit && (
          <Text style={[s.pl2, { color: v.t2, borderTopColor: v.border2 }]}>{who}: {playText(readPlay(hit.text)).main}</Text>
        )}
      </View>
    );
  }

  return (
    <Blk title={t('nflm.flowTitle')}>
      <View style={{ position: 'relative' }} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {!!width && (
          <Svg width={width} height={h} viewBox={`0 0 ${W} ${H}`} style={{ overflow: 'visible' }} accessibilityLabel={t('nflm.flowA11y')}>
            <Defs>
              <ClipPath id={`${id}a`}><Rect x={0} y={0} width={W} height={MID} /></ClipPath>
              <ClipPath id={`${id}b`}><Rect x={0} y={MID} width={W} height={H - MID} /></ClipPath>
            </Defs>
            {Array.from({ length: Math.floor(mxv / step) }, (_, k) => (k + 1) * step).flatMap(val => [1, -1].map(sg => (
              <G key={`${val}${sg}`}>
                <Line x1={L} x2={W - R} y1={y(val * sg)} y2={y(val * sg)} stroke={v.border} strokeWidth={1} />
                <SvgText x={L - 5} y={y(val * sg) + 3} textAnchor="end" fontFamily={fonts.text} fontSize={9.5} fill={v.t3}>{`+${val}`}</SvgText>
              </G>
            )))}
            {Array.from({ length: nq }, (_, q) => {
              const a = q * 15, b = q < 4 ? a + 15 : tl.len;
              return (
                <G key={`q${q}`}>
                  {q > 0 && <Line x1={x(a)} x2={x(a)} y1={TP - 4} y2={H - B + 4} stroke={v.border} strokeWidth={1} />}
                  <SvgText x={(x(a) + x(b)) / 2} y={H - 7} textAnchor="middle" fontFamily={fonts.text} fontSize={9.5} fill={v.t3}>{qs(q)}</SvgText>
                </G>
              );
            })}
            <Polygon points={area} fill={colL} opacity={0.16} clipPath={`url(#${id}a)`} />
            <Polygon points={area} fill={colR} opacity={0.16} clipPath={`url(#${id}b)`} />
            <Line x1={L} x2={W - R} y1={MID} y2={MID} stroke={v.t3} strokeWidth={1} opacity={0.55} />
            <Polyline points={line} fill="none" stroke={colL} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" clipPath={`url(#${id}a)`} />
            <Polyline points={line} fill="none" stroke={colR} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" clipPath={`url(#${id}b)`} />
            {at != null && <Line x1={x(at)} x2={x(at)} y1={TP - 4} y2={H - B + 4} stroke={v.t3} strokeWidth={1} />}
            {tl.ev.map((e, k) => {
              const c = e.team === A.id ? colL : colR, cx = x(e.t), cy = y(e.lead);
              return e.type === 'TD'
                ? <Circle key={k} cx={cx} cy={cy} r={4.5} fill={c} stroke={v.card} strokeWidth={2} />
                : <Rect key={k} x={cx - 3.6} y={cy - 3.6} width={7.2} height={7.2} transform={`rotate(45 ${cx} ${cy})`} fill={c} stroke={v.card} strokeWidth={2} />;
            })}
            <SvgText x={W - R + 7} y={y(pv) + 3.5} fontFamily={fonts.text} fontSize={10.5} fontWeight="800" fill={v.t1}>{end}</SvgText>
          </Svg>
        )}
        <View style={[s.mgl, { top: TP + 6, left: width * 0.095 }]}><TeamLogo logo={A.logo} size={18} /></View>
        <View style={[s.mgl, { bottom: B + 10, left: width * 0.095 }]}><TeamLogo logo={Hm.logo} size={18} /></View>
        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onResponderTerminationRequest={() => true}
          onResponderGrant={e => touch(e.nativeEvent.locationX)}
          onResponderMove={e => touch(e.nativeEvent.locationX)}
        />
        {tip}
      </View>

      <View style={s.lg}>
        <Legend color={colL} label={t('nflm.flowUp', { team: A.shortName })} />
        <Legend color={colR} label={t('nflm.flowDown', { team: Hm.shortName })} />
        <Legend color={v.t3} label={t('nflm.touchdown')} shape="dot" />
        <Legend color={v.t3} label={tl.ev.some(e => !['TD', 'FG'].includes(e.type)) ? t('nflm.fgOrSafety') : t('nflm.fieldGoal')} shape="dia" />
      </View>

      <View style={[s.ctl, { borderTopColor: v.border2 }]}>
        <Text style={[s.h4, { color: v.t3 }]}>{t('nflm.whoLed')}</Text>
        <View style={s.seg}>
          {ctl.filter(c => c[0] > 0).map((c, k) => <View key={k} style={[s.segI, { flex: c[0], backgroundColor: c[1] }]} />)}
        </View>
        <View style={s.keys}>
          {ctl.map((c, k) => (
            <View key={k} style={s.key}>
              <View style={[s.keyI, { backgroundColor: c[1] }]} />
              <Text style={[s.keyT, { color: v.t2 }]}>{c[2]}</Text>
              <Text style={[s.keyB, { color: v.t1 }]}>{mmss(c[0] * 60)}</Text>
            </View>
          ))}
        </View>
      </View>
      <Tiles
        cols={2}
        style={{ marginTop: 10 }}
        items={[
          { b: `+${big.n}`, label: t('nflm.biggestLead', { team: big.team.shortName }) },
          { b: tl.chg, label: t('nflm.leadChanges', { count: tl.chg }) },
        ]}
      />
      <Text style={[s.cap, { color: v.t3 }]}>{t('nflm.flowCap')}</Text>
    </Blk>
  );
}

function Legend({ color, label, shape }: { color: string; label: string; shape?: 'dot' | 'dia' }) {
  const v = useV2();
  return (
    <View style={s.lgItem}>
      <View style={[s.lgI, { backgroundColor: color }, shape === 'dot' && { borderRadius: 4 }, shape === 'dia' && s.dia]} />
      <Text style={[s.lgT, { color: v.t3 }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  mgl: { position: 'absolute', width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  tip: { position: 'absolute', top: 4, width: 158, borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10, gap: 3, boxShadow: '0px 8px 24px rgba(0,0,0,0.3)', zIndex: 2 },
  tipB: { fontSize: 11, fontWeight: '800', lineHeight: lh(11), marginBottom: 2 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tipI: { width: 10, height: 3, borderRadius: 2 },
  tipT: { flex: 1, fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  tipEm: { fontSize: 11.5, fontWeight: '800', lineHeight: lh(11.5), fontVariant: ['tabular-nums'] },
  pl2: { fontSize: 11, fontWeight: '600', lineHeight: 14.3, borderTopWidth: 1, paddingTop: 4, marginTop: 2 },
  lg: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 12, marginTop: 8 },
  lgItem: { flexDirection: 'row', alignItems: 'center' },
  lgI: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },
  dia: { borderRadius: 1, transform: [{ rotate: '45deg' }, { scale: 0.85 }] },
  lgT: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  ctl: { marginTop: 14, paddingTop: 12, borderTopWidth: 1 },
  h4: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), letterSpacing: 0.7, textTransform: 'uppercase', marginBottom: 8 },
  seg: { flexDirection: 'row', gap: 2, height: 8 },
  segI: { borderRadius: 4, minWidth: 3 },
  keys: { gap: 5, marginTop: 9 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  keyI: { width: 8, height: 8, borderRadius: 2 },
  keyT: { flex: 1, fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
  keyB: { fontSize: 12.5, fontWeight: '800', lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
});
