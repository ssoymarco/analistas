// «Índice de presión» (prototipo: `pressure` y `wave` de `fb.js`): la onda
// minuto a minuto con el local arriba y el visitante abajo, los goles y las
// rojas en su minuto, el dominio del partido y una frase.
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Note, Sides } from '../../../../ui/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import type { MatchEvent } from '../../../../data/types';
import type { MatchPaneProps } from '../types';
import { alphaColor, dominance, statMap } from './calc';
import { buildWave, trend, type Wave } from './pressure';
import { Cap, LiveTag, Prob, Story } from './Bits';

const CH = 132;      // alto de la gráfica con sus márgenes (`.ch`)
const PAD = 18;      // arriba y abajo quedan los balones de los goles
const SVG_H = CH - PAD * 2;
const H = 44;        // alto del dibujo en sus propias unidades
const MID = H / 2;
const AMP = MID - 3;
const MARK = 15;     // ancho que ocupa un balón: dos goles seguidos no se enciman
const GOALS = new Set<MatchEvent['type']>(['goal', 'penalty-goal', 'own-goal']);
const REDS = new Set<MatchEvent['type']>(['red', 'second-yellow']);

/**
 * Dónde va cada marca (en puntos, ya ordenadas por minuto): en su minuto, pero sin
 * encimarse con la anterior ni salirse del bloque. Antes dos o tres goles seguidos
 * salían uno sobre otro y el de los últimos minutos quedaba cortado por el borde
 * (capturas del dueño, 6-dic-2026).
 */
export function spreadMarks(xs: number[], width: number): number[] {
  const lo = MARK / 2, hi = Math.max(lo, width - MARK / 2);
  const out = xs.map(x => Math.min(hi, Math.max(lo, x)));
  for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1] + MARK);
  if (out.length && out[out.length - 1] > hi) {
    out[out.length - 1] = hi;
    for (let i = out.length - 2; i >= 0; i--) out[i] = Math.min(out[i], out[i + 1] - MARK);
  }
  return out;
}

function WaveChart({
  wave,
  live,
  colors,
  events,
}: {
  wave: Wave;
  live: boolean;
  colors: { home: string; away: string };
  events: MatchEvent[];
}) {
  const { t } = useTranslation();
  const v = useV2();
  const { start, last, values } = wave;
  // En vivo la gráfica deja el hueco de lo que falta por jugar.
  const N = live ? Math.max(96, last + 1) : last;
  const X = (minute: number) => ((minute - 0.5) / N) * 100;
  const off = start > 45 ? start - 1 : 0; // se empezó a medir después del primer tiempo

  const path = (sign: 1 | -1) => {
    let d = `M${X(start).toFixed(2)} ${MID}`;
    values.forEach((val, i) => {
      d += `L${X(start + i).toFixed(2)} ${(MID - sign * Math.max(0, sign * val) * AMP).toFixed(2)}`;
    });
    return `${d}L${X(last).toFixed(2)} ${MID}Z`;
  };

  const xht = last >= 46 ? (Math.max(45, off) / N) * 100 : null;
  const xnow = X(last);
  // El ancho real de la gráfica: las marcas se acomodan en puntos.
  const [width, setWidth] = useState(0);
  const marks = useMemo(() => {
    if (!width) return [];
    const all = events
      .filter(e => GOALS.has(e.type) || REDS.has(e.type))
      .map(e => ({ e, px: (((Math.min(last, Math.max(start, e.minute)) - 0.5) / N) * width), goal: GOALS.has(e.type) }))
      .sort((a, b) => a.px - b.px);
    return (['home', 'away'] as const).flatMap(side => {
      const mine = all.filter(m => m.e.team === side);
      const xs = spreadMarks(mine.map(m => m.px), width);
      return mine.map((m, i) => ({ ...m, px: xs[i] }));
    });
  }, [events, start, last, N, width]);
  const ticks = [15, 30, 60, 75, 90].filter(m => m >= start && m <= last);
  const y = (units: number) => PAD + (units / H) * SVG_H;

  return (
    <View style={s.wv}>
      <View style={s.ch} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        <Svg width="100%" height={SVG_H} viewBox={`0 0 100 ${H}`} preserveAspectRatio="none">
          {!!off && <Rect x={0} y={0} width={(off / N) * 100} height={H} fill={v.surface} />}
          <Path d={path(1)} fill={colors.home} opacity={0.92} />
          <Path d={path(-1)} fill={colors.away} opacity={0.92} />
        </Svg>
        <View style={[s.ax, { backgroundColor: v.border }]} />
        {xht != null && (
          <View style={[s.ht, { left: `${xht}%`, top: y(2), height: y(H - 2) - y(2) }]}>
            {Array.from({ length: Math.ceil((y(H - 2) - y(2)) / 6) }, (_, i) => (
              <View key={i} style={[s.dash, { backgroundColor: v.t3 }]} />
            ))}
          </View>
        )}
        {live && <View style={[s.nw, { left: `${xnow}%`, top: y(1), height: y(H - 1) - y(1), backgroundColor: v.live }]} />}
        {live && (
          <View style={[s.dotWrap, { left: `${xnow}%`, backgroundColor: alphaColor(v.live, 0.3) }]}>
            <View style={[s.dot, { backgroundColor: v.live }]} />
          </View>
        )}
        {marks.map(({ e, px, goal }) => (
          <View key={e.id} style={[s.mkWrap, { left: px }, e.team === 'home' ? { top: 0 } : { bottom: 0 }]}>
            {goal ? <Text allowFontScaling={false} style={s.mk}>⚽</Text> : <View style={s.rd} />}
          </View>
        ))}
      </View>
      <View style={s.axl}>
        <Text style={[s.axText, { color: v.t3, position: 'absolute', left: 0 }]}>0'</Text>
        {ticks.map(m =>
          X(m) > 97 ? (
            // Pegado al borde: centrado se saldría del bloque.
            <Text key={m} style={[s.axText, { color: v.t3, position: 'absolute', right: 0 }]}>{m}'</Text>
          ) : (
            <View key={m} style={[s.axWrap, { left: `${X(m)}%` }]}>
              <Text style={[s.axText, { color: v.t3 }]}>{m}'</Text>
            </View>
          ),
        )}
        {xht != null && (
          <View style={[s.axWrap, { left: `${xht}%` }]}>
            <Text style={[s.axText, { color: v.t2 }]}>{t('mx.resumen.ht')}</Text>
          </View>
        )}
      </View>
      {!!off && <Cap>{t('mx.resumen.lateStart')}</Cap>}
    </View>
  );
}

export function PressureBlock({ match, detail, phase, colors }: Pick<MatchPaneProps, 'match' | 'detail' | 'phase' | 'colors'>) {
  const { t } = useTranslation();
  const live = phase === 'live';
  const series = detail?.pressureIndex?.series;
  const wave = useMemo(
    () => buildWave(series, live && match.minute ? match.minute : 0),
    [series, live, match.minute],
  );
  const dm = useMemo(() => dominance(statMap(detail), series), [detail, series]);
  if (!detail) return null;

  const home = match.homeTeam.name;
  const away = match.awayTeam.name;
  const led = dm == null ? null
    : dm >= 54 ? t('mx.resumen.led', { name: home })
    : dm <= 46 ? t('mx.resumen.led', { name: away })
    : t('mx.resumen.even');
  const prob = dm != null && (
    <Prob home={`${dm}%`} away={`${100 - dm}%`} label={t('mx.resumen.dominance')} colors={colors} flex={[dm, 100 - dm]} />
  );

  if (wave) {
    const tr = trend(wave);
    const story = live
      ? tr > 0.08 ? t('mx.resumen.pushing', { name: home })
        : tr < -0.08 ? t('mx.resumen.pushing', { name: away })
        : t('mx.resumen.evenLately')
      : led;
    return (
      <Blk title={t('mx.resumen.pressureTitle')} right={live ? <LiveTag label={t('mx.resumen.live')} /> : undefined}>
        <Sides home={match.homeTeam} away={match.awayTeam} colors={colors} />
        <WaveChart wave={wave} live={live} colors={colors} events={detail.events ?? []} />
        {prob}
        {!!story && <Story text={story} />}
        <Cap>{t('mx.resumen.pressureCap', { home, away })}</Cap>
      </Blk>
    );
  }

  // Sin lecturas en vivo: al terminar queda el dominio, que sale de los totales del partido.
  if (dm == null || phase !== 'final') return null;
  return (
    <Blk title={t('mx.resumen.pressureTitle')}>
      <Sides home={match.homeTeam} away={match.awayTeam} colors={colors} />
      {prob}
      {!!led && <Story text={led} />}
      <Note strong={t('mx.resumen.noCurveStrong')} style={{ marginTop: 10 }}>{t('mx.resumen.noCurve')}</Note>
    </Blk>
  );
}

const s = StyleSheet.create({
  wv: { marginBottom: 12 },
  ch: { height: CH, paddingVertical: PAD },
  ax: { position: 'absolute', left: 0, right: 0, top: CH / 2 - 0.5, height: 1 },
  ht: { position: 'absolute', width: 1, marginLeft: -0.5, overflow: 'hidden', gap: 3 },
  dash: { width: 1, height: 3 },
  nw: { position: 'absolute', width: 1.5, marginLeft: -0.75 },
  dotWrap: { position: 'absolute', top: CH / 2 - 7.5, width: 15, height: 15, marginLeft: -7.5, borderRadius: 7.5, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 9, height: 9, borderRadius: 4.5 },
  // El renglón del balón es más alto que su letra: con el mismo alto el emoji salía recortado arriba.
  mkWrap: { position: 'absolute', width: 24, height: PAD - 1, marginLeft: -12, alignItems: 'center', justifyContent: 'center', opacity: 0.92 },
  mk: { fontSize: 12, lineHeight: 16 },
  rd: { width: 7, height: 10, borderRadius: 1.5, backgroundColor: '#ef4444', boxShadow: '0px 0px 0px 1px rgba(0,0,0,0.3)' },
  axl: { height: 14, marginTop: 2 },
  axWrap: { position: 'absolute', top: 0, width: 40, marginLeft: -20, alignItems: 'center' },
  axText: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5), fontVariant: ['tabular-nums'] },
});
