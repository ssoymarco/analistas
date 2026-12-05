// El juego en vivo y su pizarra (bb.js): la onda «Ofensiva por entrada» (`wave()`,
// con el detalle de cada media entrada al tocar, `waveTip()`), la tira «Ahora»
// (`nowStrip()`), la pizarra por entradas con la media entrada en curso marcada
// (`lvLine()`) o la del final (`ls`), el minuto a minuto (`feedBlk()`) y las
// carreras por entrada (`inningBars()`).
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Text } from '../../../../ui/Text';
import { Blk } from '../../../../ui/v2/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import { fonts } from '../../../../theme/fonts';
import { Cap } from '../../../nfl/match/pieces/Bits';
import { T, cnt, extra, pval, type BG, type FeedEv, type LiveV, type Season, type Seg } from '../model';
import { Crest, Ctl, KeyBox, Legend, TeamSides } from './Bits';

/** «Alta de la 7.ª», «Baja de la 7.ª», «Entradas extra». */
export const segTxt = (s: { i: number | 'x'; half: number }, t: TFunction) =>
  s.half === 2 || s.i === 'x' ? t('bbm.extras') : t(s.half ? 'bbm.bottomOf' : 'bbm.topOf', { n: s.i });
/** «Alta 7.ª», «Baja 7.ª», «Extra». */
export const segShort = (s: Seg | null, t: TFunction) =>
  !s ? '' : s.half === 2 ? t('bbm.extraShort') : t(s.half ? 'bbm.bottomShort' : 'bbm.topShort', { n: s.i });

const nowS = () => Math.floor(Date.now() / 1000);
const pad = (n: number) => String(n).padStart(2, '0');

/** Lo que late (`.bbcur`, `pulse 1.6s`). */
export function usePulse(on: boolean) {
  const a = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!on) { a.setValue(1); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 0.35, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(a, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [on, a]);
  return a;
}

// ── La onda ─────────────────────────────────────────────────────────────────

const WW = 340, WH = 172, WL = 10, WR = 10, WMID = 80, WAMP = 56, N = 9;

export function Wave({ S, g, v: lv, colL, colR }: { S: Season; g: BG; v: LiveV; colL: string; colR: string }) {
  const v = useV2();
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const live = lv.st === 'live';
  const hasX = lv.segs.some(s => s.i === 'x');
  const slots = N * 2 + (hasX ? 2 : 0), sw = (WW - WL - WR) / slots;
  const A = T(S, g.a), Hm = T(S, g.h);
  const bats = (s: Seg): Array<0 | 1> => (s.half === 2 ? [0, 1] : [s.half as 0 | 1]);
  const mx = Math.max(5, ...lv.segs.flatMap(s => bats(s).map(k => pval(s, k))));
  const f = (n: number) => Number(n.toFixed(1));
  const tot: [number, number] = [0, 0];
  let top: { sg: Seg; k: 0 | 1; val: number } | null = null;
  const humps: React.ReactNode[] = [], marks: React.ReactNode[] = [];
  for (const sg of lv.segs) for (const k of bats(sg)) {
    const val = pval(sg, k), slot = sg.i === 'x' ? N * 2 + k : (sg.i - 1) * 2 + k, xc = WL + sw * (slot + 0.5), w = sw * 1.9, x0 = xc - w / 2, x1 = xc + w / 2, dir = k ? 1 : -1;
    const isCur = live && sg === lv.cur, col = k ? colR : colL, key = `${sg.i}${sg.half}${k}`;
    tot[k] += val;
    if (val && (!top || val > top.val)) top = { sg, k, val };
    if (!val) {
      humps.push(<Circle key={key} cx={f(xc)} cy={WMID + dir * 9} r={isCur ? 3 : 1.8} fill={isCur ? col : v.border} />);
      continue;
    }
    const pk = WMID + dir * Math.max(9, (val / mx) * WAMP);
    humps.push(
      <Path
        key={key}
        d={`M${f(x0)},${WMID} C${f(x0 + w * 0.36)},${WMID} ${f(xc - w * 0.24)},${f(pk)} ${f(xc)},${f(pk)} C${f(xc + w * 0.24)},${f(pk)} ${f(x1 - w * 0.36)},${WMID} ${f(x1)},${WMID} Z`}
        fill={col}
        opacity={sg.old ? 0.45 : 0.92}
      />,
    );
    if (sg.C[k]) {
      const cy = WMID + dir * Math.max(15, (val / mx) * WAMP + 2);
      marks.push(
        <G key={`m${key}`}>
          <Circle cx={f(xc)} cy={f(cy)} r={6.5} fill={col} stroke={v.card} strokeWidth={1.5} />
          <SvgText x={f(xc)} y={f(cy + 3)} textAnchor="middle" fontFamily={fonts.text} fontSize={8.5} fontWeight="800" fill="#ffffff">{String(sg.C[k])}</SvgText>
        </G>,
      );
    }
  }
  const grid: React.ReactNode[] = [];
  for (let i = 0; i < N + (hasX ? 1 : 0); i++) {
    const x0 = WL + sw * 2 * i;
    grid.push(
      <G key={i}>
        {!!i && <Line x1={f(x0)} x2={f(x0)} y1={WMID - WAMP - 10} y2={WMID + WAMP + 10} stroke={v.border} strokeWidth={1} />}
        <SvgText x={f(x0 + sw)} y={WH - 5} textAnchor="middle" fontFamily={fonts.text} fontSize={9.5} fill={v.t3}>{i < N ? String(i + 1) : 'EE'}</SvgText>
      </G>,
    );
  }
  const h = width ? (width * WH) / WW : 0;

  const touch = (px: number) => {
    if (!width) return;
    setAt(Math.floor(((px / width) * WW - WL) / sw));
  };
  let tip: React.ReactNode = null;
  if (at != null && width) {
    const slot = at, isX = slot >= N * 2, k = (isX ? slot - N * 2 : slot % 2) as 0 | 1;
    const sg = slot < 0 || k > 1 ? undefined : lv.segs.find(s => (isX ? s.i === 'x' : s.i === Math.floor(slot / 2) + 1 && s.half === k));
    if (sg) {
      const col = k ? colR : colL, dur = sg.t0 ? Math.round(((sg.t1 || nowS()) - sg.t0) / 60) : null;
      const cx = ((WL + sw * (slot + 0.5)) / WW) * width;
      const row = (c: string, label: string, n: number) => (
        <View style={s.tipRow}>
          <View style={[s.tipI, { backgroundColor: c }]} />
          <Text style={[s.tipT, { color: v.t2 }]}>{label}</Text>
          <Text style={[s.tipEm, { color: v.t1 }]}>{n}</Text>
        </View>
      );
      tip = (
        <View pointerEvents="none" style={[s.tip, { left: Math.max(0, Math.min(width - 170, cx + (cx > width / 2 ? -178 : 10))), backgroundColor: v.elev, borderColor: v.border }]}>
          <Text style={[s.tipB, { color: v.t1 }]}>{segTxt(sg, t)} · {(k ? Hm : A).s}</Text>
          {!sg.old && row(col, t('bbm.hits'), sg.H[k])}
          {row(col, t('bbm.runs'), sg.C[k])}
          {!sg.old && row(v.t3, t('bbm.oppErrors'), sg.E[1 - k])}
          {dur != null && !isX && <Text style={[s.pl2, { color: v.t2, borderTopColor: v.border2 }]}>{t(sg.t1 ? 'bbm.lasted' : 'bbm.lasting', { n: dur })}</Text>}
        </View>
      );
    }
  }

  const topTx = top
    ? `${segTxt(top.sg, t)}: ${(top.k ? Hm : A).s} ${top.sg.old
      ? t('bbm.waveTopOld', { n: top.sg.C[top.k] })
      : t('bbm.waveTop', { hits: t('bbm.nHits', { count: top.sg.H[top.k] }), runs: t('bbm.nRuns', { count: top.sg.C[top.k] }) })}${top.sg.t1 && top.sg.t0 ? t('bbm.inMinutes', { n: Math.round((top.sg.t1 - top.sg.t0) / 60) }) : ''}.`
    : '';
  return (
    <Blk title={t('bbm.waveTitle')}>
      <TeamSides S={S} g={g} colL={colL} colR={colR} />
      <View style={{ position: 'relative' }} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {!!width && (
          <Svg width={width} height={h} viewBox={`0 0 ${WW} ${WH}`} accessibilityLabel={t('bbm.waveA11y')}>
            {grid}
            <Line x1={WL} x2={WW - WR} y1={WMID} y2={WMID} stroke={v.t3} strokeWidth={1} opacity={0.55} />
            {humps}
            {marks}
          </Svg>
        )}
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
        { color: v.t3, label: t('bbm.runsOfHalf'), dot: true },
      ]} />
      {!!top && <KeyBox title={t(live ? 'bbm.heaviestLive' : 'bbm.heaviest')}>{topTx}</KeyBox>}
      {tot[0] + tot[1] > 0 && (
        <Ctl
          title={t(live ? 'bbm.pushedLive' : 'bbm.pushed')}
          parts={[
            { n: tot[0], color: colL, label: A.s, value: String(tot[0]) },
            { n: tot[1], color: colR, label: Hm.s, value: String(tot[1]) },
          ]}
        />
      )}
      <Cap>{t('bbm.waveCap')}{lv.part ? ` ${t('bbm.waveCapPart')}` : ''}</Cap>
    </Blk>
  );
}

// ── Ahora ───────────────────────────────────────────────────────────────────

export function NowStrip({ S, g, v: lv }: { S: Season; g: BG; v: LiveV }) {
  const v = useV2();
  const { t } = useTranslation();
  const c = lv.cur;
  if (!c) return null;
  const k = c.half === 2 ? -1 : c.half;
  const n = nowS();
  // Sin lecturas nuevas en media hora, no se presume el tiempo.
  const mins = c.t0 && n - lv.upd < 1800 ? Math.max(0, Math.round((n - c.t0) / 60)) : null;
  return (
    <View style={[s.now, { borderColor: v.border, backgroundColor: v.surface }]}>
      <View style={s.nowCol}>
        <View style={s.nowB}>
          <View style={[s.tri, c.half === 1 ? { borderTopWidth: 8, borderTopColor: v.live } : { borderBottomWidth: 8, borderBottomColor: v.live }]} />
          <Text numberOfLines={1} style={[s.nowBT, { color: v.t1 }]}>{segTxt(c, t)}</Text>
        </View>
        <Text style={[s.nowS, { color: v.t2 }]}>{k < 0 ? t('bbm.nowExtras') : t('bbm.batting', { team: T(S, k ? g.h : g.a).s })}</Text>
      </View>
      <View style={[s.nowCol, { alignItems: 'flex-end' }]}>
        <Text style={[s.nowBT, { color: v.t1, fontVariant: ['tabular-nums'] }]}>
          {k < 0 ? '' : `${t('bbm.nHits', { count: c.H[k as 0 | 1] })} · ${t('bbm.nRuns', { count: c.C[k as 0 | 1] })}`}
        </Text>
        <Text style={[s.nowS, { color: v.t2, textAlign: 'right' }]}>{t('bbm.inThisInning')}{mins == null ? '' : ` · ${t('bbm.min', { n: mins })}`}</Text>
      </View>
    </View>
  );
}

// ── Pizarra ─────────────────────────────────────────────────────────────────

interface LineRow { tid: string; cells: Array<number | null>; x: number | null; R: number; H: number | null; E: number | null; lose: boolean }

/** La pizarra (`.ls.bbls`): una columna por entrada, «EE» con todas las extra, C, H y E. */
function LineTable({ S, cols, hasX, rows, isNow, nowX, xCell }: {
  S: Season; cols: number; hasX: boolean; rows: [LineRow, LineRow];
  isNow?: (k: 0 | 1, j: number) => boolean; nowX?: boolean; xCell: (k: 0 | 1, j: number) => boolean;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const nowBg = v.isDark ? 'rgba(239,68,68,0.16)' : 'rgba(239,68,68,0.16)';
  return (
    <View style={[s.ls, { backgroundColor: v.card }]}>
      <View style={s.tr}>
        <View style={s.tn} />
        {Array.from({ length: cols }, (_, j) => <Text key={j} style={[s.th, { color: v.t3 }]}>{j + 1}</Text>)}
        {hasX && <Text style={[s.th, { color: v.t3 }]}>EE</Text>}
        <Text style={[s.th, s.tot, { color: v.t3, borderLeftColor: v.border }]}>{t('bbm.colR')}</Text>
        <Text style={[s.th, s.he, { color: v.t3 }]}>{t('bbm.colH')}</Text>
        <Text style={[s.th, s.he, { color: v.t3 }]}>{t('bbm.colE')}</Text>
      </View>
      {rows.map((r, k) => {
        const tm = T(S, r.tid);
        const dim = r.lose ? 0.5 : 1;
        return (
          <View key={k} style={[s.tr, { opacity: dim }]}>
            <View style={s.tn}>
              <Crest team={tm} size={18} />
              <Text numberOfLines={1} style={[s.tnText, { color: v.t2 }]}>{tm.a}</Text>
            </View>
            {Array.from({ length: cols }, (_, j) => {
              const q = r.cells[j];
              const on = !!isNow?.(k as 0 | 1, j);
              const x = q == null && xCell(k as 0 | 1, j);
              return (
                <View key={j} style={[s.tdBox, on && { backgroundColor: nowBg, borderRadius: 6 }]}>
                  <Text style={[s.td, { color: (q ?? 0) > 0 || on ? v.t1 : v.t3 }, ((q ?? 0) > 0 || on) && { fontWeight: '800' }, x && { fontSize: 10 }]}>
                    {q == null ? (x ? 'X' : '') : q}
                  </Text>
                </View>
              );
            })}
            {hasX && (
              <View style={[s.tdBox, nowX && { backgroundColor: nowBg, borderRadius: 6 }]}>
                <Text style={[s.td, { color: (r.x ?? 0) > 0 || nowX ? v.t1 : v.t3 }, ((r.x ?? 0) > 0 || nowX) && { fontWeight: '800' }]}>{r.x || 0}</Text>
              </View>
            )}
            <Text style={[s.td, s.tot, s.totV, { color: v.t1, borderLeftColor: v.border }]}>{r.R}</Text>
            <Text style={[s.td, s.he, { color: v.t2 }]}>{r.H == null ? '–' : r.H}</Text>
            <Text style={[s.td, s.he, { color: v.t2 }]}>{r.E == null ? '–' : r.E}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** En vivo (`lvLine`): siempre nueve entradas, con la media entrada en curso marcada. */
export function LiveLine({ S, g, v: lv }: { S: Season; g: BG; v: LiveV }) {
  const f = lv.st === 'final', c = lv.cur, lw = lv.tot[0] > lv.tot[1], rw = lv.tot[1] > lv.tot[0];
  const last = cnt(lv.c[0]) - 1;
  return (
    <LineTable
      S={S}
      cols={9}
      hasX={lv.hasX}
      rows={[
        { tid: g.a, cells: lv.c[0], x: lv.X[0], R: lv.tot[0], H: lv.H[0], E: lv.E[0], lose: f && !lw },
        { tid: g.h, cells: lv.c[1], x: lv.X[1], R: lv.tot[1], H: lv.H[1], E: lv.E[1], lose: f && !rw },
      ]}
      isNow={(k, j) => !!c && c.half === k && c.i === j + 1}
      nowX={!!c && c.half === 2}
      xCell={(k, j) => f && k === 1 && j === last}
    />
  );
}

/** Al final (`ls`): una columna por entrada jugada; la X en la baja que el local no bateó. */
export function FinalLine({ S, g }: { S: Season; g: BG }) {
  const n = g.ai.length, ext = extra(g), lw = g.as > g.hs, rw = g.hs > g.as;
  return (
    <LineTable
      S={S}
      cols={n}
      hasX={ext}
      rows={[
        { tid: g.a, cells: g.ai, x: g.ax, R: g.as, H: g.aH, E: g.aE, lose: !lw },
        { tid: g.h, cells: g.hi, x: g.hx, R: g.hs, H: g.hH, E: g.hE, lose: !rw },
      ]}
      xCell={(k, j) => k === 1 && j === n - 1}
    />
  );
}

// ── Minuto a minuto ─────────────────────────────────────────────────────────

export function Feed({ S, g, v: lv, all: showAll, setAll, colL, colR, timeOf }: {
  S: Season; g: BG; v: LiveV; all: boolean; setAll: (on: boolean) => void; colL: string; colR: string; timeOf: (ts: number) => string;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const A = [T(S, g.a), T(S, g.h)];
  const list = [...lv.feed].reverse();
  const show = showAll ? list : list.slice(0, 10);
  const col = (k: 0 | 1) => (k ? colR : colL);
  const aft = <Text style={[s.fdSmall, { color: v.t3 }]}>{'\n'}{t('bbm.afterFinal')}</Text>;
  const row = (e: FeedEv, i: number) => {
    let ic: React.ReactNode, tx: React.ReactNode, hf = false;
    const B = (x: string) => <Text style={{ color: v.t1, fontWeight: '800' }}>{x}</Text>;
    const small = (x: string) => <Text style={[s.fdSmall, { color: v.t3 }]}>{'\n'}{x}</Text>;
    if (e.k === 'run') {
      ic = <View style={[s.fb, { backgroundColor: col(e.side) }]}><Text style={s.fbT}>{e.n}</Text></View>;
      tx = <>{B(t('bbm.feedRun', { count: e.n, team: A[e.side].s }))}{small(`${A[0].a} ${e.as} – ${e.hs} ${A[1].a}`)}</>;
    } else if (e.k === 'hit') {
      ic = <View style={[s.fb, { borderWidth: 2, borderColor: col(e.side) }]}><Text style={[s.fbT, { color: v.t1, fontSize: 9 }]}>H</Text></View>;
      tx = <>{t('bbm.feedHit', { count: e.n, team: A[e.side].s })}{e.aft ? aft : null}</>;
    } else if (e.k === 'err') {
      ic = <View style={[s.fb, { backgroundColor: v.border }]}><Text style={[s.fbT, { color: v.t2, fontSize: 9 }]}>E</Text></View>;
      tx = <>{t('bbm.feedErr', { count: e.n, team: A[e.side].s })}{e.aft ? aft : null}</>;
    } else if (e.k === 'half') {
      const sg = e.seg, k = sg.half, kk = (k === 1 ? 1 : 0) as 0 | 1;
      hf = true;
      ic = <View style={s.fb}><Text style={[s.fbT, { color: v.t3, fontSize: 11 }]}>—</Text></View>;
      const head = k === 2 ? t('bbm.feedEndExtra') : t(k ? 'bbm.feedEndBottom' : 'bbm.feedEndTop', { n: sg.i });
      tx = <>{head}{k < 2 && !sg.old ? small(`${A[kk].s}: ${t('bbm.nHits', { count: sg.H[kk] })}, ${t('bbm.nRuns', { count: sg.C[kk] })}${sg.t0 && sg.t1 ? ` · ${t('bbm.min', { n: Math.round((sg.t1 - sg.t0) / 60) })}` : ''}`) : null}</>;
    } else if (e.k === 'start') {
      ic = <View style={s.fb}><Text style={[s.fbT, { fontSize: 11 }]}>⚾</Text></View>;
      tx = B(t('bbm.firstPitch'));
    } else if (e.k === 'end') {
      ic = <View style={s.fb}><Text style={[s.fbT, { fontSize: 11 }]}>🏁</Text></View>;
      tx = <>{B(t('bbm.final'))}{small(`${A[0].s} ${e.as}, ${A[1].s} ${e.hs}`)}</>;
    }
    return (
      <View key={i} style={[s.fr, i < show.length - 1 && { borderBottomWidth: 1, borderBottomColor: v.border2 }]}>
        <Text style={[s.fdTime, { color: v.t3 }]}>{timeOf(e.t)}</Text>
        <View style={s.fdIc}>{ic}</View>
        <Text style={[s.fdTx, { color: hf ? v.t3 : v.t2 }, hf && { fontSize: 11.5 }]}>{tx}</Text>
      </View>
    );
  };
  return (
    <Blk title={t('bbm.feedTitle')}>
      <View>{show.map(row)}</View>
      {list.length > show.length && (
        <Pressable onPress={() => setAll(true)} accessibilityRole="button" style={[s.more, { backgroundColor: v.surface }]}>
          <Text style={[s.moreT, { color: v.accent }]}>{t('bbm.seeAllGame', { n: list.length })}</Text>
        </Pressable>
      )}
      <Cap>{t('bbm.feedCap')}</Cap>
    </Blk>
  );
}

// ── Carreras por entrada ────────────────────────────────────────────────────

export function InningBars({ S, g, colL, colR }: { S: Season; g: BG; colL: string; colR: string }) {
  const v = useV2();
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const ext = extra(g), n = g.ai.length, colsN = n + (ext ? 1 : 0);
  const a = [...g.ai, ...(ext ? [g.ax || 0] : [])];
  const hh = [...g.hi, ...Array(Math.max(0, n - g.hi.length)).fill(null), ...(ext ? [g.hx || 0] : [])] as Array<number | null>;
  const mx = Math.max(1, ...a.map(x => x || 0), ...hh.map(x => x || 0));
  const W = 340, H = 150, L = 12, R = 12, mid = 75, amp = 52, cw = (W - L - R) / Math.max(1, colsN), bw = Math.min(22, cw - 8);
  const items: React.ReactNode[] = [];
  for (let k = 0; k < colsN; k++) {
    const cx = L + cw * (k + 0.5), av = a[k], hv = hh[k], lab = ext && k === colsN - 1 ? 'EE' : String(k + 1);
    items.push(
      <G key={k}>
        <SvgText x={cx} y={mid + 3.5} textAnchor="middle" fontFamily={fonts.text} fontSize={10} fontWeight="700" fill={v.t3}>{lab}</SvgText>
        {av ? (
          <>
            <Rect x={cx - bw / 2} y={mid - 10 - (av / mx) * amp} width={bw} height={(av / mx) * amp} rx={4} fill={colL} />
            <SvgText x={cx} y={mid - 14 - (av / mx) * amp} textAnchor="middle" fontFamily={fonts.text} fontSize={10.5} fontWeight="800" fill={v.t1}>{String(av)}</SvgText>
          </>
        ) : <Circle cx={cx} cy={mid - 14} r={1.8} fill={v.border} />}
        {hv ? (
          <>
            <Rect x={cx - bw / 2} y={mid + 10} width={bw} height={(hv / mx) * amp} rx={4} fill={colR} />
            <SvgText x={cx} y={mid + 21 + (hv / mx) * amp} textAnchor="middle" fontFamily={fonts.text} fontSize={10.5} fontWeight="800" fill={v.t1}>{String(hv)}</SvgText>
          </>
        ) : hv === null ? (
          <SvgText x={cx} y={mid + 20} textAnchor="middle" fontFamily={fonts.text} fontSize={9.5} fill={v.t3}>X</SvgText>
        ) : <Circle cx={cx} cy={mid + 14} r={1.8} fill={v.border} />}
      </G>,
    );
  }
  const sc = (arr: Array<number | null>) => arr.filter(x => (x ?? 0) > 0).length;
  const zero = (arr: Array<number | null>) => arr.filter(x => x === 0).length;
  const vsRow = (l: string, x: number, y: number, first?: boolean) => (
    <View style={[s.vs, first ? { borderTopWidth: 0 } : { borderTopColor: v.border2 }]}>
      <Text style={[s.vsB, { color: v.t1 }]}>{x}</Text>
      <Text style={[s.vsL, { color: v.t3 }]}>{l}</Text>
      <Text style={[s.vsB, { color: v.t1, textAlign: 'right' }]}>{y}</Text>
    </View>
  );
  return (
    <Blk title={t('bbm.innBarsTitle')}>
      <TeamSides S={S} g={g} colL={colL} colR={colR} />
      <View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {!!width && (
          <Svg width={width} height={(width * H) / W} viewBox={`0 0 ${W} ${H}`} accessibilityLabel={t('bbm.innBarsA11y')}>
            <Line x1={L} x2={W - R} y1={mid} y2={mid} stroke={v.t3} strokeWidth={1} opacity={0.55} />
            {items}
          </Svg>
        )}
      </View>
      {vsRow(t('bbm.inningsScored'), sc(g.ai), sc(g.hi), true)}
      {vsRow(t('bbm.inningsZero'), zero(g.ai), zero(g.hi))}
      {g.hi.length < n && <Cap>{t('bbm.xCap', { n })}</Cap>}
      {ext && <Cap>{t('bbm.eeCap')}</Cap>}
    </Blk>
  );
}

export const hhmm = (ts: number) => { const d = new Date(ts * 1000); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

const s = StyleSheet.create({
  tip: { position: 'absolute', top: 4, width: 168, borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10, gap: 3, boxShadow: '0px 8px 24px rgba(0,0,0,0.3)', zIndex: 2 },
  tipB: { fontSize: 11, fontWeight: '800', lineHeight: lh(11), marginBottom: 2 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tipI: { width: 10, height: 3, borderRadius: 2 },
  tipT: { flex: 1, fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  tipEm: { fontSize: 11.5, fontWeight: '800', lineHeight: lh(11.5), fontVariant: ['tabular-nums'] },
  pl2: { fontSize: 11, fontWeight: '600', lineHeight: 14.3, borderTopWidth: 1, paddingTop: 4, marginTop: 2 },

  now: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginHorizontal: 14, marginBottom: 10, paddingVertical: 10, paddingHorizontal: 12, borderWidth: 1, borderRadius: 12 },
  nowCol: { gap: 2, minWidth: 0, flexShrink: 1 },
  nowB: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nowBT: { fontSize: 13, fontWeight: '800', lineHeight: lh(13) },
  nowS: { fontSize: 11.5, lineHeight: lh(11.5) },
  tri: { width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderLeftColor: 'transparent', borderRightColor: 'transparent' },

  ls: { marginHorizontal: 16, marginBottom: 12, borderRadius: 12, paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 12 },
  tr: { flexDirection: 'row', alignItems: 'center' },
  tn: { width: 52, flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5 },
  tnText: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), flexShrink: 1 },
  th: { flex: 1, paddingVertical: 3, fontSize: 10, fontWeight: '700', lineHeight: lh(10), textAlign: 'center' },
  tdBox: { flex: 1, alignSelf: 'stretch', justifyContent: 'center' },
  td: { paddingVertical: 5, fontSize: 12, lineHeight: lh(12), textAlign: 'center', fontVariant: ['tabular-nums'] },
  tot: { flex: 0, width: 28, borderLeftWidth: 1 },
  totV: { fontWeight: '800', fontSize: 13.5, lineHeight: lh(13.5) },
  he: { flex: 0, width: 22 },

  fr: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  fdTime: { width: 38, fontSize: 11, lineHeight: lh(11), fontVariant: ['tabular-nums'] },
  fdIc: { width: 22, alignItems: 'center' },
  fb: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  fbT: { fontSize: 10, fontWeight: '800', lineHeight: 12, color: '#ffffff' },
  fdTx: { flex: 1, fontSize: 12.5, lineHeight: 16.25, fontWeight: '500' },
  fdSmall: { fontSize: 11, fontWeight: '500', lineHeight: 14.3 },
  more: { marginTop: 8, padding: 9, borderRadius: 10, alignItems: 'center' },
  moreT: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },

  vs: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1 },
  vsB: { flex: 1, fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5), fontVariant: ['tabular-nums'] },
  vsL: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), textAlign: 'center' },
});
