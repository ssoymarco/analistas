// Los íconos de la alineación (`kGl`, `kAs`, `kCd`, `.fbsb`, `.fbrt` con estrella de `fb.js`) y su
// leyenda bajo la cancha (`.fblg`).
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { RATING_COLORS, f1, ratingClass, type RatingClass } from './logic';

const SHADOW = { textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 } as const;

/** Balón por gol, con número si son más de uno. `onPitch`: número blanco con sombra. */
export function GoalMark({ n, onPitch }: { n: number; onPitch?: boolean }) {
  const v = useV2();
  if (!n) return null;
  return (
    <View style={s.ki}>
      <Text allowFontScaling={false} style={s.kiBall}>⚽</Text>
      {n > 1 && <Text allowFontScaling={false} style={[s.kiNum, onPitch ? { color: '#fff', ...SHADOW } : { color: v.t1 }]}>{n}</Text>}
    </View>
  );
}

/** Tachón por asistencia, sobre blanco. */
export function AssistMark({ n }: { n: number }) {
  if (!n) return null;
  return (
    <View style={[s.ki, s.kiAs]}>
      <Svg width={12} height={12} viewBox="0 0 24 24">
        <Path fill="#111" d="M2.5 5.5h5.7c.3 2.6 1.7 4.3 4.2 5.1l5.6 1.8c2.3.7 3.5 2.1 3.5 4.1v1H2.5z" />
        <Path fill="#111" d="M4.5 19.3h2.2v1.9H4.5zM9.3 19.3h2.2v1.9H9.3zM14.1 19.3h2.2v1.9h-2.2zM18.9 19.3h2.2v1.9h-2.2z" />
      </Svg>
      {n > 1 && <Text allowFontScaling={false} style={s.asNum}>{n}</Text>}
    </View>
  );
}

/** Tarjeta amarilla o roja. */
export function CardMark({ red, w = 9, h = 12, style }: { red?: boolean; w?: number; h?: number; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  return <View style={[{ width: w, height: h, borderRadius: 2, backgroundColor: red ? v.live : '#facc15' }, style]} />;
}

/** Flecha roja con el minuto en que salió. */
export function SubOffMark({ minute, style }: { minute: number | string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.sb, style]}>
      <Text allowFontScaling={false} style={s.sbText}>▼{minute}'</Text>
    </View>
  );
}

type RtSize = 'pitch' | 'row' | 'head' | 'legend';
const RT: Record<RtSize, { h: number; w: number; f: number; r: number }> = {
  pitch: { h: 17, w: 28, f: 11.5, r: 5 },
  row: { h: 22, w: 34, f: 13, r: 6 },
  head: { h: 24, w: 38, f: 14.5, r: 7 },
  legend: { h: 17, w: 19, f: 11, r: 5 },
};

/** Calificación en su color; la Figura lleva la estrella dentro. */
export function Rt({ value, label, tone, star, size = 'row', style }: {
  value?: number; label?: string; tone?: RatingClass; star?: boolean; size?: RtSize; style?: StyleProp<ViewStyle>;
}) {
  const z = RT[size];
  const cls = tone ?? ratingClass(value ?? 0);
  return (
    <View style={[s.rt, { height: z.h, minWidth: z.w, borderRadius: z.r, backgroundColor: RATING_COLORS[cls] }, style]}>
      {star && <Text allowFontScaling={false} style={[s.star, { fontSize: z.f * 0.95, lineHeight: z.f * 1.1 }]}>★</Text>}
      {(label != null || value != null) && (
        <Text allowFontScaling={false} style={[s.rtText, { fontSize: z.f, lineHeight: z.f * 1.15 }]}>{label ?? f1(value!)}</Text>
      )}
    </View>
  );
}

/** Leyenda de los íconos y, si hay calificaciones, la de sus colores. */
export function Legend({ ratings }: { ratings: boolean }) {
  const v = useV2();
  const { t } = useTranslation();
  const it = (k: string, icon: React.ReactNode) => (
    <View key={k} style={s.lgItem}>
      {icon}
      <Text style={[s.lgText, { color: v.t2 }]}>{t(`mx.alin.${k}`)}</Text>
    </View>
  );
  return (
    <>
      <View style={s.lg}>
        {it('lgGoal', <GoalMark n={1} />)}
        {it('lgAssist', <AssistMark n={1} />)}
        {it('lgYellow', <CardMark />)}
        {it('lgRed', <CardMark red />)}
        {it('lgSubOff', <SubOffMark minute={63} />)}
        {ratings && it('lgMvp', <Rt tone="a" star size="legend" />)}
      </View>
      {ratings && (
        <View style={[s.lg, { marginTop: 8 }]}>
          {([['a', '8+', 'legendTop'], ['b', '7', 'legendGood'], ['c', '6', 'legendFair'], ['d', '5', 'legendPoor']] as const).map(([tone, mark, k]) => (
            <View key={k} style={s.lgItem}>
              <Rt tone={tone} label={mark} size="legend" />
              <Text style={[s.lgText, { color: v.t3 }]}>{t(`mx.alin.${k}`)}</Text>
            </View>
          ))}
        </View>
      )}
    </>
  );
}

const s = StyleSheet.create({
  ki: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 17, minWidth: 17, borderRadius: 99 },
  kiBall: { fontSize: 13, lineHeight: 15 },
  kiNum: { fontSize: 10.5, fontWeight: '800', lineHeight: 12, marginLeft: 1 },
  kiAs: { backgroundColor: '#fff', boxShadow: '0px 0px 0px 1px rgba(0,0,0,0.18)' },
  asNum: { fontSize: 10.5, fontWeight: '800', lineHeight: 12, color: '#111', marginLeft: 1, marginRight: 3 },
  sb: { flexDirection: 'row', alignItems: 'center', height: 16, paddingHorizontal: 4, borderRadius: 5, backgroundColor: '#fff', boxShadow: '0px 0px 0px 1px rgba(0,0,0,0.18)' },
  sbText: { color: '#b91c1c', fontSize: 10.5, fontWeight: '800', lineHeight: 12, fontVariant: ['tabular-nums'] },
  rt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 1, paddingHorizontal: 4 },
  rtText: { color: '#fff', fontWeight: '800', fontVariant: ['tabular-nums'] },
  star: { color: '#fde047' },
  lg: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 8, marginTop: 14, marginHorizontal: 2 },
  lgItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  lgText: { fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
});
