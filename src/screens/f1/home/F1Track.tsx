// Trazado propio de un circuito (`trackSvg` del prototipo). «mini»: la pista de
// un solo color con la meta en verde de la marca, en la tarjeta del Gran
// Premio. «full»: los tres sectores con borde, la meta con la flecha del
// sentido y las curvas numeradas, en la hoja del trazado ampliado.
import React from 'react';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useV2 } from '../../../theme/v2';
import { F1_TRACKS } from '../../../config/f1Tracks';

/** Colores de los sectores (`--s1/--s2/--s3`). */
export const sectorColors = (dark: boolean) => (dark ? ['#f87171', '#38bdf8', '#facc15'] : ['#dc2626', '#0284c7', '#ca8a04']);

export function hasTrack(cid: string) {
  return !!F1_TRACKS[cid];
}

/** Número de curvas del trazado (`turns`). */
export function turnsOf(cid: string): number | null {
  const m = F1_TRACKS[cid];
  return m && m.c.length ? Math.max(...m.c.map(c => parseInt(c[0], 10))) : null;
}

export function F1Track({ cid, mode, width, height, viewBox }: {
  cid: string;
  mode: 'mini' | 'full';
  width: number;
  height?: number;
  /** Solo «full»: la parte visible al acercar (x, y, ancho, alto). */
  viewBox?: [number, number, number, number];
}) {
  const v = useV2();
  const m = F1_TRACKS[cid];
  if (!m) return null;
  const full = mode === 'full';
  const [sx, sy, a] = m.s;
  const sc = sectorColors(v.isDark);
  const vb = viewBox ?? [0, 0, m.w, m.h];
  const h = height ?? (width * m.h) / m.w;
  return (
    <Svg width={width} height={h} viewBox={vb.join(' ')} preserveAspectRatio="xMidYMid meet">
      {full && m.d.map((d, i) => (
        <Path key={`c${i}`} d={d} fill="none" stroke={v.card} strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {m.d.map((d, i) => (
        <Path
          key={`p${i}`}
          d={d}
          fill="none"
          stroke={full ? sc[i % 3] : v.t2}
          strokeWidth={full ? 15 : 26}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {full && m.c.map(([n, x, y, lx, ly]) => (
        <G key={`n${n}`}>
          <Line x1={x} y1={y} x2={lx} y2={ly} stroke={v.t3} strokeWidth={2.5} opacity={0.7} />
          <Circle cx={lx} cy={ly} r={n.length > 2 ? 29 : 25} fill={v.surface} stroke={v.t3} strokeWidth={2} />
          <SvgText x={lx} y={ly + 9} fontSize={26} fontWeight="800" fill={v.t1} textAnchor="middle">{n}</SvgText>
        </G>
      ))}
      <G transform={`translate(${sx} ${sy}) rotate(${a})`}>
        <Rect
          x={-7}
          y={full ? -30 : -42}
          width={14}
          height={full ? 60 : 84}
          rx={3}
          fill={full ? v.t1 : v.brand}
          stroke={full ? v.card : undefined}
          strokeWidth={full ? 4 : 0}
        />
        {full && <Path d="M20 -48h36m-12 -11 12 11-12 11" fill="none" stroke={v.emerald} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />}
      </G>
    </Svg>
  );
}

export function trackSize(cid: string): { w: number; h: number } | null {
  const m = F1_TRACKS[cid];
  return m ? { w: m.w, h: m.h } : null;
}
