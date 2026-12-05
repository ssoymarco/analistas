// «Su camino en la tabla» con los dos equipos de un partido: pieza común de la
// previa de fútbol, NFL y NBA (`camino()` de docs/prototipos/f1/app.js, clases
// `fqev cam` de fbp.css). Es la gráfica del perfil de equipo (EvoChart) con dos
// líneas, una del color de cada equipo. Al tocar una jornada o semana se lee el
// lugar de los dos. Cada deporte calcula los lugares y llama a <TablePath>.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Line, Polyline } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../Text';
import { lh, useV2 } from '../../theme/v2';
import { ordinal } from '../../utils/ordinal';
import { Blk } from './Blk';

export interface TablePathTeam {
  /** Siglas, para el letrero de la ronda tocada. */
  abbr: string;
  name: string;
  /** Escudo ya dibujado (18 × 18). */
  logo: React.ReactNode;
  /** Color de su línea (el del equipo mezclado con el texto, como en el prototipo). */
  color: string;
  /** Lugar después de cada ronda (mismo largo que `rounds`). */
  pos: number[];
  /** Debajo del nombre, pequeño (la conferencia en NFL y NBA). */
  sub?: string;
}

const H = 124;

/** Marcas del eje: unas siete, y siempre la última (las del prototipo). */
function ticksFor(count: number): number[] {
  const step = Math.ceil(count / 7);
  const tk: number[] = [];
  for (let i = 0; i < count; i += step) tk.push(i);
  if (tk[tk.length - 1] !== count - 1) {
    if (count - 1 - tk[tk.length - 1] < step * 0.6 && tk.length > 1) tk.pop();
    tk.push(count - 1);
  }
  return tk;
}

export function TablePath({
  teams,
  rounds,
  n,
  marks,
  unit,
  short,
  caption,
}: {
  /** Izquierda y derecha, en el orden en que el partido los muestra. */
  teams: [TablePathTeam, TablePathTeam];
  /** Número de cada ronda jugada («Jornada 13», «Semana 7»). */
  rounds: number[];
  /** Equipos de la tabla. */
  n: number;
  /** Lugares con línea punteada y etiqueta a la derecha. */
  marks: number[];
  /** «Jornada 13» / «Semana 7». */
  unit: (round: number) => string;
  /** «J13» / «S7», en el eje. */
  short: (round: number) => string;
  caption?: string;
}) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const [w, setW] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const R = rounds.length;
  if (R < 3 || teams.some(tm => tm.pos.length !== R)) return null;
  const sel = picked !== null && picked < R ? picked : R - 1;
  const xp = (i: number) => 2 + (i * 96) / Math.max(1, R - 1); // % del ancho
  const yv = (p: number) => 3 + ((p - 1) * 44) / Math.max(1, n - 1); // de 0 a 50
  const x = (i: number) => (xp(i) / 100) * w;
  const y = (p: number) => (yv(p) / 50) * H;
  const ticks = ticksFor(R);
  const colW = (96 / Math.max(1, R - 1) / 100) * w;
  const side = xp(sel) > 60 ? 'r' : xp(sel) < 40 ? 'l' : 'c';
  const ord = (p: number) => ordinal(p, i18n.language);

  const tip = (
    <View style={[s.tip, { backgroundColor: v.elev }]}>
      <Text allowFontScaling={false} numberOfLines={1} style={[s.tipText, { color: v.t2 }]}>
        {unit(rounds[sel])}
        {teams.map(tm => (
          <Text key={tm.abbr + tm.name}>
            {' · '}
            <Text style={{ color: tm.color }}>● </Text>
            {tm.abbr} <Text style={{ color: v.t1, fontWeight: '800' }}>{ord(tm.pos[sel])}</Text>
          </Text>
        ))}
      </Text>
    </View>
  );

  const head = (tm: TablePathTeam, right: boolean) => (
    <View style={[s.side, right && s.sideR]}>
      {!right && <View style={[s.dot, { backgroundColor: tm.color }]} />}
      {!right && tm.logo}
      <Text numberOfLines={1} style={[s.name, { color: v.t1 }]}>
        {tm.name}
        {!!tm.sub && <Text style={[s.sub, { color: v.t3 }]}> {tm.sub}</Text>}
      </Text>
      {right && tm.logo}
      {right && <View style={[s.dot, { backgroundColor: tm.color }]} />}
    </View>
  );

  return (
    <Blk title={t('tp.title')}>
      <View style={s.sides}>
        {head(teams[0], false)}
        {head(teams[1], true)}
      </View>
      <View style={s.ch} onLayout={e => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <>
            <Svg width={w} height={H} style={StyleSheet.absoluteFill}>
              {marks.map(p => (
                <Line key={`g${p}`} x1={0.02 * w} x2={0.98 * w} y1={y(p)} y2={y(p)} stroke={v.border} strokeWidth={1} strokeDasharray="2 4" />
              ))}
              {ticks.map(i => (
                <Line key={`v${i}`} x1={x(i)} x2={x(i)} y1={(2 / 50) * H} y2={(48 / 50) * H} stroke={v.border2} strokeWidth={1} />
              ))}
              {teams.map((tm, k) => (
                <Polyline
                  key={`l${k}`}
                  points={tm.pos.map((p, i) => `${x(i).toFixed(2)},${y(p).toFixed(2)}`).join(' ')}
                  fill="none"
                  stroke={tm.color}
                  strokeWidth={2.6}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ))}
            </Svg>
            {teams.map((tm, k) =>
              tm.pos.map((p, i) => (
                <View
                  key={`d${k}-${i}`}
                  style={[s.dt, { left: x(i) - 2.5, top: y(p) - 2.5, backgroundColor: tm.color, boxShadow: `0px 0px 0px 1.5px ${v.card}` }]}
                />
              )),
            )}
            <View style={[s.gl, { left: x(sel) - 0.5, backgroundColor: v.t3 }]} />
            {teams.map((tm, k) => (
              <View
                key={`s${k}`}
                style={[s.d, { left: x(sel) - 5.5, top: y(tm.pos[sel]) - 5.5, backgroundColor: tm.color, boxShadow: `0px 0px 0px 2.5px ${v.card}` }]}
              />
            ))}
            {side === 'r' ? (
              <View style={[s.tipPos, { right: w - x(sel) - 14 }]}>{tip}</View>
            ) : side === 'l' ? (
              <View style={[s.tipPos, { left: x(sel) - 14 }]}>{tip}</View>
            ) : (
              <View style={[s.tipPos, s.tipMid, { left: x(sel) - 140 }]}>{tip}</View>
            )}
            {marks.map(p => (
              <Text key={`y${p}`} allowFontScaling={false} style={[s.yl, { top: y(p) - lh(9.5) / 2, color: v.t3 }]}>
                {ord(p)}
              </Text>
            ))}
            {rounds.map((r, i) => (
              <Pressable
                key={`c${i}`}
                onPress={() => setPicked(i)}
                accessibilityRole="button"
                accessibilityLabel={`${unit(r)}: ${teams.map(tm => t('tp.a11y', { name: tm.name, pos: ord(tm.pos[i]) })).join('; ')}`}
                style={[s.col, { left: x(i) - Math.max(10, colW) / 2, width: Math.max(10, colW) }]}
              />
            ))}
          </>
        )}
      </View>
      <View style={s.xl}>
        {w > 0 &&
          ticks.map(i => (
            <View key={i} style={[s.xlItem, { left: x(i) - 20 }]}>
              <Text allowFontScaling={false} numberOfLines={1} style={[s.xlText, { color: v.t3 }]}>
                {short(rounds[i])}
              </Text>
            </View>
          ))}
      </View>
      {!!caption && <Text style={[s.cap, { color: v.t3 }]}>{caption}</Text>}
    </Blk>
  );
}

const s = StyleSheet.create({
  // `.sides.cams`: 12 px, 700; el punto redondo de 8; 2 de margen abajo.
  sides: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 2 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  sideR: { justifyContent: 'flex-end' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { fontSize: 12, fontWeight: '700', lineHeight: lh(12), flexShrink: 1 },
  sub: { fontSize: 11, fontWeight: '600' },
  ch: { height: H, marginTop: 26, marginRight: 28, marginLeft: 4 },
  dt: { position: 'absolute', width: 5, height: 5, borderRadius: 2.5 },
  gl: { position: 'absolute', top: -4, bottom: 0, width: 1, opacity: 0.55 },
  d: { position: 'absolute', width: 11, height: 11, borderRadius: 5.5 },
  tipPos: { position: 'absolute', top: -25 },
  // Centrado en la ronda: una caja de ancho fijo con el letrero al centro.
  tipMid: { width: 280, alignItems: 'center' },
  tip: { borderRadius: 7, paddingVertical: 3, paddingHorizontal: 7 },
  tipText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5), fontVariant: ['tabular-nums'] },
  yl: { position: 'absolute', right: -26, fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },
  col: { position: 'absolute', top: -6, bottom: -22 },
  xl: { height: 14, marginTop: 7, marginRight: 28, marginLeft: 4 },
  xlItem: { position: 'absolute', top: 0, width: 40, alignItems: 'center' },
  xlText: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5), fontVariant: ['tabular-nums'] },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
});
