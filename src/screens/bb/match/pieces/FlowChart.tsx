// «Flujo del juego · probabilidad de ganar» (`flowChart()` de bb.js): media entrada
// por media entrada, el visitante arriba y el local abajo, con las carreras de cada
// media entrada marcadas; al tocar, el marcador y la probabilidad en ese momento
// (`init()` del prototipo). En vivo: «Probabilidad de ganar · ahora», con la barra de
// cada lado y el punto que late donde va el juego. Debajo, la entrada que lo movió,
// quién mandó en el marcador, la mayor ventaja y los cambios de líder.
import React, { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Text } from '../../../../ui/Text';
import { Blk } from '../../../../ui/v2/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import { fonts } from '../../../../theme/fonts';
import { Cap, Tiles } from '../../../nfl/match/pieces/Bits';
import type { BbPaneProps } from '../ctx';
import { LG_NAME, T, timelineOf, type TlEv } from '../model';
import { Crest, Ctl, KeyBox, Legend } from './Bits';

const W = 340, H = 190, L = 30, R = 50, TP = 14, BT = 24;
const MID = TP + (H - TP - BT) / 2;
const AMP = (H - TP - BT) / 2;

export const halfTxt = (e: { i: number | 'x'; half: number }, t: TFunction) =>
  e.i === 'x' ? t('bbm.extras') : t(e.half ? 'bbm.bottomOf' : 'bbm.topOf', { n: e.i });

export function FlowChart({ S, G: g, wp, wpKey, colL, colR }: Pick<BbPaneProps, 'S' | 'G' | 'wp' | 'wpKey' | 'colL' | 'colR'>) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const A = T(S, g.a), Hm = T(S, g.h);
  const tl = timelineOf(g, wp), ev = tl.ev, m = ev.length, n = Math.max(1, g.live ? Math.max(18, m) : m);
  const x = (k: number) => L + ((W - L - R) * k) / n;
  const y = (p: number) => MID + (p - 0.5) * 2 * AMP;
  const pts = [[x(0), y(tl.base)], ...ev.map((e, k) => [x(k + 1), y(e.p)])];
  const line = pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${x(0)},${MID} ${line} ${x(m)},${MID}`;
  const inns = [...new Set(ev.map(e => e.i))];
  let k0 = 0;
  const seps: { x0: number; x1: number; i: number | 'x'; first: boolean }[] = [];
  for (const i of inns) { const c = ev.filter(e => e.i === i).length; seps.push({ x0: x(k0), x1: x(k0 + c), i, first: !k0 }); k0 += c; }
  const hw = g.hs > g.as, pn = m ? ev[m - 1].p : tl.base, pa = Math.round((1 - pn) * 100);
  const halves = (c: number) => (c % 2 ? `${Math.floor(c / 2) || ''}½` : String(c / 2));
  const unit = (c: number) => t(c === 1 || c === 2 ? 'bbm.inningN' : 'bbm.inningsN', { n: halves(c) });
  const big = tl.mx >= -tl.mn ? { n: tl.mx, team: A } : { n: -tl.mn, team: Hm };
  const key = tl.key, kt = key ? (key.half ? Hm : A) : null;
  const h = width ? (width * H) / W : 0;
  const pctOf = (e: TlEv, p: number) => Math.round((e.half ? p : 1 - p) * 100);

  const touch = (px: number) => {
    if (!width) return;
    const vx = (px / width) * W;
    setAt(Math.max(0, Math.min(m, Math.round(((vx - L) / (W - L - R)) * n))));
  };
  let tip: React.ReactNode = null;
  if (at != null && width) {
    const e = at ? ev[at - 1] : null, ph = e ? e.p : tl.base;
    const left = Math.max(0, Math.min(width - 170, (x(at) / W) * width + (x(at) > W / 2 ? -178 : 10)));
    tip = (
      <View pointerEvents="none" style={[s.tip, { left, backgroundColor: v.elev, borderColor: v.border }]}>
        <Text style={[s.tipB, { color: v.t1 }]}>{e ? halfTxt(e, t) : t('bbm.beforeFirstPitch')}</Text>
        {([[A, colL, e ? e.as : 0], [Hm, colR, e ? e.hs : 0]] as const).map(([tm, c, sc]) => (
          <View key={tm.id} style={s.tipRow}>
            <View style={[s.tipI, { backgroundColor: c }]} />
            <Text style={[s.tipT, { color: v.t2 }]}>{tm.s}</Text>
            <Text style={[s.tipEm, { color: v.t1 }]}>{sc}</Text>
          </View>
        ))}
        <Text style={[s.pl2, { color: v.t2, borderTopColor: v.border2 }]}>
          {e && e.r ? `${e.half === 2 ? t('bbm.tipScoredBoth', { n: e.r }) : t('bbm.tipScored', { team: (e.half ? Hm : A).s, n: e.r })} ` : ''}
          {t('bbm.tipProb', { a: A.a, pa: Math.round((1 - ph) * 100), h: Hm.a, ph: Math.round(ph * 100) })}
        </Text>
      </View>
    );
  }

  return (
    <Blk title={t(g.live ? 'bbm.flowLive' : 'bbm.flowTitle')}>
      {g.live && (
        <View style={s.pb}>
          <Text style={[s.pbB, { color: v.t1 }]}>{A.a} {pa}%</Text>
          <View style={s.pbT}>
            <View style={[s.pbI, { width: `${pa}%`, backgroundColor: colL }]} />
            <View style={[s.pbI, { flex: 1, backgroundColor: colR }]} />
          </View>
          <Text style={[s.pbB, { color: v.t1 }]}>{100 - pa}% {Hm.a}</Text>
        </View>
      )}
      <View style={{ position: 'relative' }} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {!!width && (
          <Svg width={width} height={h} viewBox={`0 0 ${W} ${H}`} style={{ overflow: 'visible' }} accessibilityLabel={t('bbm.flowA11y')}>
            <Defs>
              <ClipPath id={`${id}a`}><Rect x={0} y={0} width={W} height={MID} /></ClipPath>
              <ClipPath id={`${id}b`}><Rect x={0} y={MID} width={W} height={H - MID} /></ClipPath>
            </Defs>
            {([[0, '100%'], [0.25, '75%'], [0.75, '75%'], [1, '100%']] as const).map(([p, lab]) => (
              <G key={p}>
                <Line x1={L} x2={W - R} y1={y(p)} y2={y(p)} stroke={v.border} strokeWidth={1} />
                <SvgText x={L - 5} y={y(p) + 3} textAnchor="end" fontFamily={fonts.text} fontSize={9.5} fill={v.t3}>{lab}</SvgText>
              </G>
            ))}
            {seps.map(sp => (
              <G key={String(sp.i)}>
                {!sp.first && <Line x1={sp.x0} x2={sp.x0} y1={TP - 4} y2={H - BT + 4} stroke={v.border} strokeWidth={1} />}
                <SvgText x={(sp.x0 + sp.x1) / 2} y={H - 7} textAnchor="middle" fontFamily={fonts.text} fontSize={9.5} fill={v.t3}>{sp.i === 'x' ? 'EE' : String(sp.i)}</SvgText>
              </G>
            ))}
            <Polygon points={area} fill={colL} opacity={0.16} clipPath={`url(#${id}a)`} />
            <Polygon points={area} fill={colR} opacity={0.16} clipPath={`url(#${id}b)`} />
            <Line x1={L} x2={W - R} y1={MID} y2={MID} stroke={v.t3} strokeWidth={1} opacity={0.55} />
            <SvgText x={L - 5} y={MID + 3} textAnchor="end" fontFamily={fonts.text} fontSize={9.5} fill={v.t3}>50%</SvgText>
            <Polyline points={line} fill="none" stroke={colL} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" clipPath={`url(#${id}a)`} />
            <Polyline points={line} fill="none" stroke={colR} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" clipPath={`url(#${id}b)`} />
            {at != null && <Line x1={x(at)} x2={x(at)} y1={TP - 4} y2={H - BT + 4} stroke={v.t3} strokeWidth={1} />}
            {ev.map((e, k) => {
              if (!e.r) return null;
              const cx = x(k + 1), cy = y(e.p);
              const c = e.half === 2 ? (e.hs > e.as ? colR : colL) : e.half ? colR : colL;
              return (
                <G key={k}>
                  <Circle cx={cx} cy={cy} r={e.r >= 3 ? 7.5 : 6} fill={c} stroke={v.card} strokeWidth={1.5} />
                  <SvgText x={cx} y={cy + 3} textAnchor="middle" fontFamily={fonts.text} fontSize={8.5} fontWeight="800" fill="#ffffff">{String(e.r)}</SvgText>
                </G>
              );
            })}
            {g.live
              ? <Circle cx={x(m)} cy={y(pn)} r={4} fill={v.live} />
              : <SvgText x={W - R + 10} y={y(hw ? 1 : 0) + (hw ? 0 : 7)} fontFamily={fonts.text} fontSize={10.5} fontWeight="800" fill={v.t1}>{t('bbm.wins', { team: (hw ? Hm : A).a })}</SvgText>}
          </Svg>
        )}
        <View style={[s.mgl, { top: TP + 4, left: width * 0.095 }]}><Crest team={A} size={18} /></View>
        <View style={[s.mgl, { bottom: BT + 8, left: width * 0.095 }]}><Crest team={Hm} size={18} /></View>
        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onResponderTerminationRequest={() => true}
          onResponderGrant={e => touch(e.nativeEvent.locationX)}
          onResponderMove={e => touch(e.nativeEvent.locationX)}
          onResponderRelease={() => setAt(null)}
        />
        {tip}
      </View>
      <Legend items={[
        { color: colL, label: t('bbm.upTop', { team: A.s }), dot: true },
        { color: colR, label: t('bbm.downBottom', { team: Hm.s }), dot: true },
        { color: v.t3, label: t('bbm.runsInHalf'), dot: true },
      ]} />
      {!!key && !!kt && (
        <KeyBox title={t(g.live ? 'bbm.keyLive' : 'bbm.keyFinal')}>
          {t('bbm.keyText', { half: halfTxt(key, t), team: kt.s, n: key.r, from: pctOf(key, key.p0), to: pctOf(key, key.p) })}
        </KeyBox>
      )}
      <Ctl
        title={t(g.live ? 'bbm.whoLedLive' : 'bbm.whoLed')}
        parts={[
          { n: tl.up, color: colL, label: t('bbm.ahead', { team: A.s }), value: unit(tl.up) },
          { n: tl.tie, color: v.t3, label: t('bbm.tied'), value: unit(tl.tie) },
          { n: tl.dn, color: colR, label: t('bbm.ahead', { team: Hm.s }), value: unit(tl.dn) },
        ]}
      />
      <Tiles
        cols={2}
        style={{ marginTop: 10 }}
        items={[
          { b: `+${big.n}`, label: big.n ? t('bbm.biggestLeadOf', { team: big.team.s }) : t('bbm.biggestLead') },
          { b: tl.chg, label: t('bbm.leadChanges', { count: tl.chg }) },
        ]}
      />
      <Cap style={{ marginTop: 8 }}>
        {t('bbm.flowCapTouch')}
        {wp ? ` ${t('bbm.flowCapSource', { n: wp.n.toLocaleString(i18n.language), lg: LG_NAME[wpKey] ?? 'MLB', y0: wp.y0 })}` : ''}
        {g.live ? ` ${t('bbm.flowCapLive')}` : ''}
      </Cap>
    </Blk>
  );
}

const s = StyleSheet.create({
  pb: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  pbB: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  pbT: { flex: 1, flexDirection: 'row', gap: 2, height: 10 },
  pbI: { borderRadius: 5, minWidth: 4 },
  mgl: { position: 'absolute', width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  tip: { position: 'absolute', top: 4, width: 168, borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10, gap: 3, boxShadow: '0px 8px 24px rgba(0,0,0,0.3)', zIndex: 2 },
  tipB: { fontSize: 11, fontWeight: '800', lineHeight: lh(11), marginBottom: 2 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tipI: { width: 10, height: 3, borderRadius: 2 },
  tipT: { flex: 1, fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  tipEm: { fontSize: 11.5, fontWeight: '800', lineHeight: lh(11.5), fontVariant: ['tabular-nums'] },
  pl2: { fontSize: 11, fontWeight: '600', lineHeight: 14.3, borderTopWidth: 1, paddingTop: 4, marginTop: 2 },
});
