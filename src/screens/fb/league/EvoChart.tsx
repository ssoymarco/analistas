// «La carrera por el primer lugar» (`evoChart` y `.fqev` del prototipo): el lugar
// de cada equipo después de cada jornada. Las líneas de los demás van tenues y
// la del equipo elegido, gruesa; cada jornada se puede tocar para leer su lugar.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path, Polyline } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { useV2 } from '../../../theme/v2';
import { ordinal } from '../../../utils/ordinal';
import type { Evolution } from './logic';

const CH_H = 124;

export function EvoChart({ evo, list, hi, colorOf }: {
  evo: Evolution;
  /** Equipos a dibujar. */
  list: string[];
  /** El resaltado. */
  hi: string;
  colorOf: (teamId: string) => string;
}) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const [w, setW] = useState(0);
  const cur = evo.pos[hi] ?? [];
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => { setPicked(null); }, [hi]);

  const R = evo.rounds.length;
  if (R < 3) return null;
  const sel = picked != null && picked < cur.length ? picked : cur.length - 1;
  const mid = Math.ceil(evo.n / 2);

  // Mismas cuentas que el prototipo, en porcentaje del ancho y del alto.
  const xp = (i: number) => 2 + (i * 96) / Math.max(1, R - 1);
  const yp = (p: number) => ((3 + ((p - 1) * 44) / Math.max(1, evo.n - 1)) / 50) * 100;
  const X = (i: number) => (xp(i) / 100) * w;
  const Y = (p: number) => (yp(p) / 100) * CH_H;

  // Marcas del eje: unas siete, y siempre la última jornada.
  const step = Math.ceil(R / 7);
  const ticks: number[] = [];
  for (let i = 0; i < R; i += step) ticks.push(i);
  if (ticks[ticks.length - 1] !== R - 1) {
    if (R - 1 - ticks[ticks.length - 1] < step * 0.6 && ticks.length > 1) ticks.pop();
    ticks.push(R - 1);
  }

  const line = (id: string) => {
    const ps = evo.pos[id];
    if (!ps) return null;
    const on = id === hi;
    return (
      <Polyline
        key={id}
        points={ps.map((p, i) => `${X(i).toFixed(2)},${Y(p).toFixed(2)}`).join(' ')}
        stroke={colorOf(id)}
        strokeWidth={on ? 3 : 1.6}
        opacity={on ? 1 : 0.32}
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      />
    );
  };

  const selX = xp(sel);
  const hiColor = colorOf(hi);
  const colW = 96 / Math.max(1, R - 1);

  return (
    <View>
      <View style={s.ch} onLayout={e => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <Svg width={w} height={CH_H} style={s.svg}>
            {[1, mid, evo.n].map(p => (
              <Path key={`h${p}`} d={`M${0.02 * w} ${Y(p)}H${0.98 * w}`} stroke={v.border} strokeWidth={1} strokeDasharray="2 4" fill="none" />
            ))}
            {ticks.map(i => (
              <Path key={`v${i}`} d={`M${X(i)} ${0.04 * CH_H}V${0.96 * CH_H}`} stroke={v.border2} strokeWidth={1} fill="none" />
            ))}
            {list.filter(id => id !== hi).map(line)}
            {line(hi)}
          </Svg>
        )}
        {cur.map((p, i) => (
          <View key={`d${i}`} pointerEvents="none" style={[s.fqdt, { left: `${xp(i)}%`, top: `${yp(p)}%`, backgroundColor: hiColor, boxShadow: `0px 0px 0px 1.5px ${v.card}` }]} />
        ))}
        {cur.length > 0 && (
          <>
            <View pointerEvents="none" style={[s.fqgl, { left: `${selX}%`, backgroundColor: v.t3 }]} />
            <View pointerEvents="none" style={[s.fqd, { left: `${selX}%`, top: `${yp(cur[sel])}%`, backgroundColor: hiColor, boxShadow: `0px 0px 0px 2.5px ${v.card}` }]} />
            <View
              pointerEvents="none"
              style={[
                s.fqtip,
                { left: `${selX}%`, backgroundColor: v.elev },
                selX > 70
                  ? { transform: [{ translateX: '-100%' }], marginLeft: 14 }
                  : selX < 30
                    ? { marginLeft: -14 }
                    : { transform: [{ translateX: '-50%' }] },
              ]}
            >
              <Text numberOfLines={1} style={[s.tipText, { color: v.t2 }]}>
                {t('matches.matchday')} {evo.rounds[sel]} · <Text style={{ color: v.t1, fontWeight: '800' }}>{ordinal(cur[sel], i18n.language)}</Text>
              </Text>
            </View>
          </>
        )}
        {cur.map((p, i) => (
          <Pressable
            key={`c${i}`}
            onPress={() => setPicked(i)}
            accessibilityRole="button"
            accessibilityLabel={`${t('matches.matchday')} ${evo.rounds[i]}: ${ordinal(p, i18n.language)}`}
            style={[s.fqcol, { left: `${xp(i)}%`, width: `${colW}%` }]}
          />
        ))}
        {[1, mid, evo.n].map(p => (
          <Text key={`y${p}`} style={[s.yl, { top: `${yp(p)}%`, color: v.t3 }]}>{ordinal(p, i18n.language)}</Text>
        ))}
      </View>
      <View style={s.xl}>
        {ticks.map(i => (
          <Text key={i} numberOfLines={1} style={[s.xlText, { left: `${xp(i)}%`, color: v.t3 }]}>
            {t('lx.roundShort', { n: evo.rounds[i] })}
          </Text>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  ch: { height: CH_H, marginTop: 26, marginRight: 28, marginLeft: 4 },
  svg: { position: 'absolute', left: 0, top: 0 },
  fqdt: { position: 'absolute', width: 5, height: 5, margin: -2.5, borderRadius: 2.5 },
  fqgl: { position: 'absolute', top: -4, bottom: 0, width: 1, marginLeft: -0.5, opacity: 0.55 },
  fqd: { position: 'absolute', width: 11, height: 11, margin: -5.5, borderRadius: 5.5 },
  fqtip: { position: 'absolute', top: -25, borderRadius: 7, paddingVertical: 3, paddingHorizontal: 7 },
  tipText: { fontSize: 10.5, fontWeight: '600', lineHeight: 15.225, fontVariant: ['tabular-nums'] },
  fqcol: { position: 'absolute', top: -6, bottom: -22, minWidth: 10, transform: [{ translateX: '-50%' }] },
  yl: { position: 'absolute', right: -26, fontSize: 9.5, fontWeight: '700', lineHeight: 13.775, transform: [{ translateY: '-50%' }] },
  xl: { height: 14, marginTop: 7, marginRight: 28, marginLeft: 4 },
  xlText: { position: 'absolute', top: 0, fontSize: 9.5, fontWeight: '700', lineHeight: 13.775, fontVariant: ['tabular-nums'], transform: [{ translateX: '-50%' }] },
});
