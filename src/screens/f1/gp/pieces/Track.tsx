// Trazado propio del circuito (`trackSvg` del prototipo, modo «full»): los
// tres sectores en colores, curvas numeradas, la meta y una flecha con el
// sentido de la carrera. Los dibujos están en config/f1Tracks.ts.
//
// `TrackZoom` es la hoja «Ampliar»: el mismo dibujo con botones ＋ － ⟲, que
// se arrastra con un dedo y se acerca con dos (como `zoomInit`).
import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Text } from '../../../../ui/Text';
import { lh, useV2, type V2Tokens } from '../../../../theme/v2';
import { fonts } from '../../../../theme/fonts';
import type { F1Track } from '../../../../config/f1Tracks';
import { turnsOf } from '../model';

/** Colores de los sectores (`--s1`, `--s2`, `--s3` del prototipo). */
export const sectorColors = (dark: boolean) => (dark ? ['#f87171', '#38bdf8', '#facc15'] : ['#dc2626', '#0284c7', '#ca8a04']);

function shapes(m: F1Track, v: V2Tokens) {
  const sc = sectorColors(v.isDark);
  const [sx, sy, a] = m.s;
  return (
    <>
      {m.d.map((d, i) => <Path key={`c${i}`} d={d} fill="none" stroke={v.card} strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" />)}
      {m.d.map((d, i) => <Path key={`s${i}`} d={d} fill="none" stroke={sc[i] ?? sc[2]} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" />)}
      {m.c.map(([n, x, y, lx, ly]) => (
        <G key={`n${n}`}>
          <Line x1={x} y1={y} x2={lx} y2={ly} stroke={v.t3} strokeWidth={2.5} opacity={0.7} />
          <Circle cx={lx} cy={ly} r={n.length > 2 ? 29 : 25} fill={v.surface} stroke={v.t3} strokeWidth={2} />
          <SvgText x={lx} y={ly + 9} fontFamily={fonts.text} fontSize={26} fontWeight="800" fill={v.t1} textAnchor="middle">{n}</SvgText>
        </G>
      ))}
      <G transform={`translate(${sx} ${sy}) rotate(${a})`}>
        <Rect x={-7} y={-30} width={14} height={60} rx={3} fill={v.t1} stroke={v.card} strokeWidth={4} />
        <Path d="M20 -48h36m-12 -11 12 11-12 11" fill="none" stroke={v.emerald} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
      </G>
    </>
  );
}

/** El dibujo a lo ancho, con alto máximo de 300 (`.trkw .tsvg`). */
export function TrackSvg({ track, width }: { track: F1Track; width: number }) {
  const v = useV2();
  const h = Math.min(300, (width * track.h) / track.w);
  const w = Math.min(width, (h * track.w) / track.h);
  return (
    <View style={{ width, height: h, alignItems: 'center' }}>
      <Svg width={w} height={h} viewBox={`0 0 ${track.w} ${track.h}`}>{shapes(track, v)}</Svg>
    </View>
  );
}

/** Leyenda: tres sectores en una fila, la meta y el número de curva debajo. */
export function TrackLegend({ track, labels }: { track: F1Track; labels: { s: (n: number) => string; fin: string; turn: string } }) {
  const v = useV2();
  const sc = sectorColors(v.isDark);
  const txt = [s.legText, { color: v.t2 }];
  return (
    <View style={s.leg}>
      <View style={s.legRow}>
        {[0, 1, 2].map(i => (
          <View key={i} style={s.legCell}>
            <View style={[s.legSq, { backgroundColor: sc[i] }]} />
            <Text style={txt}>{labels.s(i + 1)}</Text>
          </View>
        ))}
      </View>
      <View style={s.legCell}>
        <View style={[s.legFin, { backgroundColor: v.t1 }]} />
        <Text style={txt}>{labels.fin}</Text>
      </View>
      {!!turnsOf(track) && (
        <View style={s.legCell}>
          <View style={[s.legNb, { backgroundColor: v.surface, borderColor: v.t3 }]}>
            <Text allowFontScaling={false} style={[s.legNbText, { color: v.t1 }]}>7</Text>
          </View>
          <Text style={txt}>{labels.turn}</Text>
        </View>
      )}
    </View>
  );
}

interface View3 { k: number; x: number; y: number }

/** El trazado que se acerca y se arrastra (hoja «Ampliar»). */
export function TrackZoom({ track, labels }: { track: F1Track; labels: { zin: string; zout: string; reset: string } }) {
  const v = useV2();
  const [box, setBox] = useState({ w: 1, h: 300 });
  const [z, setZ] = useState<View3>({ k: 1, x: 0, y: 0 });
  const zr = useRef(z);
  zr.current = z;
  const boxR = useRef(box);
  boxR.current = box;

  // El viewBox de la caja (alto fijo de 300) con el dibujo centrado, como `preserveAspectRatio` del SVG.
  const base = useMemo(() => {
    const ar = box.w / box.h, tr = track.w / track.h;
    const W = ar > tr ? track.h * ar : track.w;
    const H = ar > tr ? track.h : track.w / ar;
    return { X: (track.w - W) / 2, Y: (track.h - H) / 2, W, H };
  }, [box, track]);
  const baseR = useRef(base);
  baseR.current = base;

  const clamp = (n: View3): View3 => {
    const { W, H } = baseR.current;
    const k = Math.max(1, Math.min(6, n.k)), w = W / k, h = H / k;
    return { k, x: Math.max(0, Math.min(W - w, n.x)), y: Math.max(0, Math.min(H - h, n.y)) };
  };
  const zoomBy = (f: number, px: number, py: number) => {
    const { W, H } = baseR.current, o = zr.current;
    const k = Math.max(1, Math.min(6, o.k * f)), ax = o.x + (W / o.k) * px, ay = o.y + (H / o.k) * py;
    setZ(clamp({ k, x: ax - (W / k) * px, y: ay - (H / k) * py }));
  };

  const pinch = useRef<{ d: number; mx: number; my: number } | null>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: e => { last.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }; pinch.current = null; },
    onPanResponderMove: e => {
      const ts = e.nativeEvent.touches;
      const { w, h } = boxR.current, { W, H } = baseR.current;
      if (ts.length >= 2) {
        const [a, b] = ts, d = Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
        const mx = ((a.locationX + b.locationX) / 2) / w, my = ((a.locationY + b.locationY) / 2) / h;
        if (pinch.current && pinch.current.d) zoomBy(d / pinch.current.d, mx, my);
        pinch.current = { d, mx, my };
        last.current = null;
        return;
      }
      const p = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
      if (last.current) {
        const o = zr.current;
        setZ(clamp({ k: o.k, x: o.x - ((p.x - last.current.x) / w) * (W / o.k), y: o.y - ((p.y - last.current.y) / h) * (H / o.k) }));
      }
      last.current = p;
    },
    onPanResponderRelease: () => { last.current = null; pinch.current = null; },
    onPanResponderTerminate: () => { last.current = null; pinch.current = null; },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  const vb = `${base.X + z.x} ${base.Y + z.y} ${base.W / z.k} ${base.H / z.k}`;
  const btn = (label: string, txt: string, on: () => void) => (
    <Pressable onPress={on} accessibilityRole="button" accessibilityLabel={label} style={[s.zb, { backgroundColor: v.elev, borderColor: v.border }]}>
      <Text allowFontScaling={false} style={[s.zbText, { color: v.t1 }]}>{txt}</Text>
    </Pressable>
  );
  return (
    <View style={s.tzw}>
      <View
        style={[s.tz, { backgroundColor: v.card, borderColor: v.border }]}
        onLayout={e => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        {...pan.panHandlers}
      >
        <Svg width={box.w} height={box.h} viewBox={vb}>{shapes(track, v)}</Svg>
      </View>
      <View style={s.tzb}>
        {btn(labels.zin, '＋', () => zoomBy(1.6, 0.5, 0.5))}
        {btn(labels.zout, '－', () => zoomBy(0.625, 0.5, 0.5))}
        {btn(labels.reset, '⟲', () => setZ({ k: 1, x: 0, y: 0 }))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  leg: { gap: 6, marginTop: 10, marginHorizontal: 2 },
  legRow: { flexDirection: 'row', gap: 8 },
  legCell: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  legSq: { width: 10, height: 10, borderRadius: 3, marginRight: 8 },
  legFin: { width: 5, height: 14, borderRadius: 2, marginLeft: 2, marginRight: 11 },
  legNb: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginRight: 6, marginLeft: -4 },
  legNbText: { fontSize: 10, fontWeight: '800', lineHeight: 12 },
  legText: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  tzw: { marginTop: 4 },
  tz: { height: 300, borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  tzb: { position: 'absolute', right: 8, bottom: 8, flexDirection: 'row', gap: 6 },
  zb: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 2px 8px rgba(0,0,0,0.25)' },
  zbText: { fontSize: 18, fontWeight: '700', lineHeight: 22 },
});
