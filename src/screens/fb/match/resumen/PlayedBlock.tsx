// «Cómo se jugó» / «Cómo va el juego» (prototipo: `played` y `shots` de `fb.js`):
// posesión, los remates de cada equipo repartidos en al arco, desviados y
// tapados, y los goles esperados frente a los que anotaron.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Sides } from '../../../../ui/Blk';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import type { MatchPaneProps } from '../types';
import { STAT, f1, mixColor, statMap } from './calc';
import { Cap, Hatch, More, Prob } from './Bits';

export function PlayedBlock({ match, detail, phase, colors, goTab }: Pick<MatchPaneProps, 'match' | 'detail' | 'phase' | 'colors' | 'goTab'>) {
  const { t } = useTranslation();
  const v = useV2();
  const stats = statMap(detail);
  if (!detail || !stats.size) return null;

  const sides = ['home', 'away'] as const;
  const goals = { home: match.homeScore ?? 0, away: match.awayScore ?? 0 };
  const logo = { home: match.homeTeam.logo, away: match.awayTeam.logo };
  const po = stats.get(STAT.possession);
  const xg = stats.get(STAT.xg);
  const total = stats.get(STAT.shots);
  const offColor = mixColor(v.t3, 55, v.card);

  const shotRows = sides.map(side => {
    const tot = total?.[side] ?? 0;
    if (!tot) return null;
    const on = stats.get(STAT.onTarget)?.[side] ?? 0;
    const off = stats.get(STAT.offTarget)?.[side] ?? 0;
    const bl = stats.get(STAT.blocked)?.[side] ?? 0;
    return (
      <View key={side} style={s.sh}>
        <View style={s.sd}>
          <View style={s.sdLogo}><TeamLogo logo={logo[side]} size={16} /></View>
          <Text style={[s.sdNum, { color: v.t1 }]}>{tot}</Text>
          <Text style={[s.sdText, { color: v.t3 }]}>{t('mx.resumen.shotWord', { count: tot })}</Text>
          <Text style={[s.sdGoals, { color: v.t2 }]}>{t('mx.resumen.nGoals', { count: goals[side] })}</Text>
        </View>
        <View style={s.bar}>
          {!!on && <View style={[s.seg, { flex: on, backgroundColor: colors[side] }]} />}
          {!!off && <View style={[s.seg, { flex: off, backgroundColor: offColor }]} />}
          {!!bl && <Hatch style={[s.seg, { flex: bl }]} />}
        </View>
        <View style={s.sk}>
          <View style={s.skItem}>
            <View style={[s.skDot, { backgroundColor: colors[side] }]} />
            <Text style={[s.skText, s.skNum, { color: v.t1 }]}>{on}</Text>
            <Text style={[s.skText, { color: v.t3 }]}>{t('mx.resumen.onTarget')}</Text>
          </View>
          <View style={s.skItem}>
            <View style={[s.skDot, { backgroundColor: offColor }]} />
            <Text style={[s.skText, s.skNum, { color: v.t1 }]}>{off}</Text>
            <Text style={[s.skText, { color: v.t3 }]}>{t('mx.resumen.offTarget', { count: off })}</Text>
          </View>
          <View style={s.skItem}>
            <Hatch style={s.skDot} />
            <Text style={[s.skText, s.skNum, { color: v.t1 }]}>{bl}</Text>
            <Text style={[s.skText, { color: v.t3 }]}>{t('mx.resumen.blocked', { count: bl })}</Text>
          </View>
        </View>
      </View>
    );
  }).filter(Boolean);

  if (!po && !shotRows.length && !xg) return null;
  const xgMax = xg ? Math.max(xg.home, xg.away, goals.home, goals.away, 1) : 1;

  return (
    <Blk title={t(phase === 'live' ? 'mx.resumen.playingTitle' : 'mx.resumen.playedTitle')}>
      <Sides home={match.homeTeam} away={match.awayTeam} colors={colors} />
      {!!po && (
        <Prob
          home={`${Math.round(po.home)}%`}
          away={`${100 - Math.round(po.home)}%`}
          label={t('mx.resumen.possession')}
          colors={colors}
          flex={[po.home, 100 - po.home]}
          style={{ marginBottom: 14 }}
        />
      )}
      {shotRows.map((row, i) => (
        <View key={i} style={i > 0 ? { marginTop: 14 } : undefined}>{row}</View>
      ))}
      {!!xg && (
        <View style={[s.xg, { borderTopColor: v.border2 }]}>
          <Text style={[s.xh, { color: v.t3 }]}>{t('mx.resumen.xgTitle')}</Text>
          {sides.map(side => (
            <View key={side} style={s.xr}>
              <TeamLogo logo={logo[side]} size={18} />
              <View style={[s.xt, { backgroundColor: v.border }]}>
                <View style={[s.xtBar, { width: `${Math.min(100, (100 * xg[side]) / xgMax)}%`, backgroundColor: colors[side] }]} />
                <View style={[s.xtMark, { left: `${Math.min(100, (100 * goals[side]) / xgMax)}%`, backgroundColor: v.t1, borderColor: v.card }]} />
              </View>
              <Text style={[s.xNum, { color: v.t1 }]}>{f1(xg[side])}</Text>
              <Text numberOfLines={1} style={[s.xGoals, { color: v.t3 }]}>{t('mx.resumen.nGoals', { count: goals[side] })}</Text>
            </View>
          ))}
          <Cap>{t('mx.resumen.xgCap')}</Cap>
        </View>
      )}
      <More label={t('mx.resumen.allStats')} onPress={() => goTab('stats')} />
    </Blk>
  );
}

const s = StyleSheet.create({
  sh: { gap: 5 },
  sd: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  sdLogo: { alignSelf: 'center' },
  sdNum: { fontSize: 17, fontWeight: '800', lineHeight: lh(17), fontVariant: ['tabular-nums'] },
  sdText: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  sdGoals: { fontSize: 12, fontWeight: '700', lineHeight: lh(12), marginLeft: 'auto' },
  bar: { flexDirection: 'row', gap: 2, height: 14, borderRadius: 5, overflow: 'hidden' },
  seg: { minWidth: 6 },
  sk: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 3, columnGap: 12 },
  skItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  skDot: { width: 10, height: 10, borderRadius: 3 },
  skText: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  skNum: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  xg: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, gap: 8 },
  xh: { fontSize: 11, fontWeight: '700', letterSpacing: 0.44, lineHeight: lh(11), textTransform: 'uppercase' },
  xr: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  xt: { flex: 1, height: 10, borderRadius: 5 },
  xtBar: { height: '100%', borderRadius: 5 },
  // La marca de los goles: 3 × 18 con un cerco de 2 del color de la tarjeta.
  xtMark: { position: 'absolute', top: -6, width: 7, height: 22, marginLeft: -3.5, borderRadius: 4, borderWidth: 2 },
  xNum: { fontSize: 14, fontWeight: '800', lineHeight: lh(14), fontVariant: ['tabular-nums'] },
  xGoals: { width: 46, fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5), textAlign: 'right' },
});
