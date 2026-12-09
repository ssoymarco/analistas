// Remates de cada equipo (`.fbsh` del prototipo): el total, los goles y una
// barra partida en «al arco», «desviados» y «tapados por un defensa», con su
// leyenda debajo.
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import { mix } from './values';

export interface ShotsSide {
  logo: string;
  color: string;
  total: number;
  on: number;
  off: number;
  blocked: number;
  goals: number;
}

/** Fondo de rayas en diagonal (los remates tapados): 4 px de un tono y 4 del otro, a 135°. */
function Stripes({ style, width, height }: { style?: StyleProp<ViewStyle>; width: number; height: number }) {
  const v = useV2();
  const period = 8 * Math.SQRT2;
  const n = Math.ceil((width + height) / period) + 1;
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: mix(v.t3, v.card, 20) }, style]}>
      {Array.from({ length: n }, (_, k) => (
        <View
          key={k}
          style={{
            position: 'absolute',
            top: '50%',
            marginTop: -20,
            left: k * period + 2 * Math.SQRT2 - height / 2 - 2,
            width: 4,
            height: 40,
            backgroundColor: mix(v.t3, v.card, 38),
            transform: [{ rotate: '45deg' }],
          }}
        />
      ))}
    </View>
  );
}

function ShotsRow({ side, first }: { side: ShotsSide; first: boolean }) {
  const v = useV2();
  const { t } = useTranslation();
  const [w, setW] = React.useState(340);
  const key = { fontSize: 11.5, fontWeight: '600' as const, lineHeight: lh(11.5), color: v.t3 };
  const n = { color: v.t1, fontWeight: '800' as const, fontVariant: ['tabular-nums' as const] };
  return (
    <View style={[s.fbsh, !first && { marginTop: 14 }]}>
      <View style={s.fbsd}>
        <View style={s.logo}><TeamLogo logo={side.logo} size={16} /></View>
        <Text style={[s.tot, { color: v.t1 }]}>{side.total}</Text>
        <Text style={[s.sdText, { color: v.t3 }]}>{t('mx.stats.shotWord', { count: side.total })}</Text>
        <Text style={[s.sdText, s.goals, { color: v.t2 }]}>{t('mx.stats.goals', { count: side.goals })}</Text>
      </View>
      <View style={s.bar} onLayout={e => setW(e.nativeEvent.layout.width)}>
        {side.on > 0 && <View style={[s.seg, { flexGrow: side.on, backgroundColor: side.color }]} />}
        {side.off > 0 && <View style={[s.seg, { flexGrow: side.off, backgroundColor: mix(v.t3, v.card, 55) }]} />}
        {side.blocked > 0 && <Stripes width={(w * side.blocked) / Math.max(1, side.on + side.off + side.blocked) + 12} height={14} style={[s.seg, { flexGrow: side.blocked }]} />}
      </View>
      <View style={s.fbsk}>
        <View style={s.k}>
          <View style={[s.sq, { backgroundColor: side.color }]} />
          <Text style={[key, n]}>{side.on}</Text>
          <Text style={key}>{t('mx.stats.onTarget')}</Text>
        </View>
        <View style={s.k}>
          <View style={[s.sq, { backgroundColor: mix(v.t3, v.card, 55) }]} />
          <Text style={[key, n]}>{side.off}</Text>
          <Text style={key}>{t('mx.stats.offTarget', { count: side.off })}</Text>
        </View>
        <View style={s.k}>
          <Stripes width={10} height={10} style={s.sq} />
          <Text style={[key, n]}>{side.blocked}</Text>
          <Text style={key}>{t('mx.stats.blocked', { count: side.blocked })}</Text>
        </View>
      </View>
    </View>
  );
}

/** Los dos equipos; el que no tiene remates no se pinta. */
export function Shots({ sides }: { sides: ShotsSide[] }) {
  const shown = sides.filter(x => x.total > 0);
  return <>{shown.map((x, i) => <ShotsRow key={i} side={x} first={i === 0} />)}</>;
}

const s = StyleSheet.create({
  fbsh: { gap: 5 },
  fbsd: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  logo: { alignSelf: 'center' },
  tot: { fontSize: 17, fontWeight: '800', lineHeight: lh(17), fontVariant: ['tabular-nums'] },
  sdText: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  goals: { marginLeft: 'auto', fontWeight: '700' },
  bar: { flexDirection: 'row', gap: 2, height: 14, borderRadius: 5, overflow: 'hidden' },
  seg: { minWidth: 6, flexBasis: 0, height: '100%' },
  fbsk: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 3 },
  k: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sq: { width: 10, height: 10, borderRadius: 3 },
});
