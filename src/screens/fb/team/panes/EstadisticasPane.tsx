// Pestaña Estadísticas del perfil de equipo, copiada del prototipo (`team()`
// en docs/prototipos/f1/fbp.js): cuándo hace y recibe los goles, en casa y de
// visitante, cómo se para, y rachas, penales y tarjetas. Todo sale de las
// estadísticas de temporada del equipo en su liga (`fb_team_stats`).
//
// «Lo que genera y lo que le generan» (goles esperados partido a partido) no
// se dibuja: haría falta leer el detalle de cada uno de sus últimos partidos.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SkeletonPane } from '../../../../components/Skeleton';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { Blk, Note } from '../../../../ui/Blk';
import { useTeamStats } from '../hooks';
import { BUCKETS, sixBuckets } from '../logic';
import { Cap, Legend, Tiles } from '../parts';
import type { TeamPaneProps } from '../types';

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

export function EstadisticasPane({ teamId, data, color, leagueName }: TeamPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const { stats: st, loading } = useTeamStats(teamId, data.info.currentSeasonId, true);

  if (loading) return <SkeletonPane />;
  if (!st || !st.played?.total) return <Note strong={t('tx.stats.noneStrong')}>{t('tx.stats.none')}</Note>;

  const gf = sixBuckets(st.goalsForByMinute), ga = sixBuckets(st.goalsAgainstByMinute);
  const mx = Math.max(1, ...gf, ...ga);
  const pk = gf.indexOf(Math.max(...gf)), wk = ga.indexOf(Math.max(...ga));
  const yc = sixBuckets(st.yellowByMinute), rc = sixBuckets(st.redByMinute);
  const ymx = Math.max(1, ...yc);
  const reds = sum(rc);
  const formations = [...(st.formations ?? [])].sort((a, b) => b.played - a.played);
  const fmx = Math.max(1, ...formations.map(f => f.played));
  const pensTotal = st.penalties?.total ?? (st.penalties ? st.penalties.scored + st.penalties.missed : 0);

  /** «Anota más entre el |16-30'|»: lo que va entre barras se resalta. */
  const em = (text: string) =>
    text.split('|').map((part, i) => (i % 2 ? <Text key={i} style={{ color: v.emerald, fontWeight: '700' }}>{part}</Text> : part));

  const cmp = (label: string, a: React.ReactNode, b: React.ReactNode) => (
    <View key={label} style={[s.c2, { borderTopColor: v.border2 }]}>
      <Text allowFontScaling={false} style={[s.c2B, { color: v.t1 }]}>{a}</Text>
      <Text style={[s.c2Label, { color: v.t2 }]}>{label}</Text>
      <Text allowFontScaling={false} style={[s.c2B, { color: v.t1, textAlign: 'right' }]}>{b}</Text>
    </View>
  );

  return (
    <>
      <Blk title={t('tx.stats.whenGoals')}>
        <View style={s.gb}>
          {BUCKETS.map((label, i) => (
            <View key={label} style={s.gbCol}>
              <View style={s.gbBars}>
                {([[gf[i], color], [ga[i], v.t3]] as const).map(([n, bg], k) => (
                  <View key={k} style={[s.gbBar, { height: Math.max(2, (112 * n) / mx), backgroundColor: bg }]}>
                    {n > 0 && <Text allowFontScaling={false} numberOfLines={1} style={[s.gbN, { color: v.t2 }]}>{n}</Text>}
                  </View>
                ))}
              </View>
              <Text allowFontScaling={false} numberOfLines={1} style={[s.axis, { color: v.t3 }]}>{label}</Text>
            </View>
          ))}
        </View>
        <Legend items={[{ color, label: t('tx.stats.for') }, { color: v.t3, label: t('tx.stats.against') }]} />
        <Text style={[s.story, { color: v.t1 }]}>
          {gf[pk] ? em(t('tx.stats.scoresMost', { bucket: BUCKETS[pk] })) : t('tx.stats.noGoals')}
          {ga[wk] ? em(t('tx.stats.concedesMost', { bucket: BUCKETS[wk] })) : '.'}
        </Text>
      </Blk>

      <Blk title={t('tx.stats.homeAway')}>
        <View style={[s.c2, s.c2Head]}>
          <Text style={[s.c2H, { color: v.t3 }]}>{t('tx.stats.atHome')}</Text>
          <View style={s.c2Mid} />
          <Text style={[s.c2H, { color: v.t3, textAlign: 'right' }]}>{t('tx.stats.away')}</Text>
        </View>
        {cmp(t('tx.stats.played'), st.played.home, st.played.away)}
        {cmp(t('tx.stats.wdl'), `${st.wins.home}-${st.draws.home}-${st.losses.home}`, `${st.wins.away}-${st.draws.away}-${st.losses.away}`)}
        {cmp(t('tx.stats.gf'), st.goalsFor.home, st.goalsFor.away)}
        {cmp(t('tx.stats.ga'), st.goalsAgainst.home, st.goalsAgainst.away)}
        {cmp(t('tx.stats.cs'), st.cleanSheets.home, st.cleanSheets.away)}
        {cmp(t('tx.stats.fts'), st.failedToScore.home, st.failedToScore.away)}
        {(st.biggest?.winHome || st.biggest?.winAway) && cmp(t('tx.stats.bigWin'), st.biggest.winHome || '—', st.biggest.winAway || '—')}
      </Blk>

      {formations.length > 0 && (
        <Blk title={t('tx.stats.shape')}>
          {formations.map(f => (
            <View key={f.formation} style={s.hb}>
              <Text allowFontScaling={false} numberOfLines={1} style={[s.hbName, { color: v.t1 }]}>{f.formation}</Text>
              <View style={[s.hbTrack, { backgroundColor: v.surface }]}>
                <View style={[s.hbFill, { width: `${(100 * f.played) / fmx}%`, backgroundColor: color }]} />
              </View>
              <Text allowFontScaling={false} style={[s.hbN, { color: v.t2 }]}>{t('tx.stats.times', { count: f.played })}</Text>
            </View>
          ))}
        </Blk>
      )}

      <Blk title={t('tx.stats.streaks')}>
        <Tiles
          items={[
            { value: st.biggest?.streakWins ?? 0, label: t('tx.stats.streak') },
            { value: st.penalties?.scored ?? 0, small: t('tx.stats.pensOf', { n: pensTotal }), label: t('tx.stats.pens') },
            { value: sum(yc), label: reds ? t('tx.stats.yellowsReds', { count: reds }) : t('tx.stats.yellows') },
          ]}
        />
        <View style={s.yc}>
          {BUCKETS.map((label, i) => (
            <View key={label} style={s.ycCol}>
              <View style={s.ycBarBox}>
                <View style={[s.ycBar, { height: Math.max(2, (44 * yc[i]) / ymx) }]} />
              </View>
              <Text allowFontScaling={false} numberOfLines={1} style={[s.axis, { color: v.t3 }]}>{label}</Text>
            </View>
          ))}
        </View>
        <Cap>{t('tx.stats.yellowCap', { league: leagueName })}</Cap>
      </Blk>
    </>
  );
}

const s = StyleSheet.create({
  gb: { flexDirection: 'row', gap: 6, marginTop: 4, marginBottom: 10 },
  gbCol: { flex: 1, minWidth: 0, alignItems: 'center', gap: 5 },
  gbBars: { height: 112, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 3 },
  gbBar: { width: '38%', maxWidth: 18, borderTopLeftRadius: 4, borderTopRightRadius: 4, alignItems: 'center' },
  gbN: { position: 'absolute', top: -14, fontSize: 10, fontWeight: '800', lineHeight: lh(10), width: 30, textAlign: 'center' },
  axis: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },
  story: { fontSize: 13.5, fontWeight: '500', lineHeight: lh(13.5), marginTop: 10 },

  c2: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1 },
  c2Head: { borderTopWidth: 0, paddingTop: 0 },
  c2B: { flex: 1, fontSize: 13, fontWeight: '800', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  c2Label: { flex: 1.3, textAlign: 'center', fontSize: 12.5, lineHeight: lh(12.5) },
  c2Mid: { flex: 1.3 },
  c2H: { flex: 1, fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.525, textTransform: 'uppercase' },

  hb: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 },
  hbName: { width: 62, fontSize: 13, fontWeight: '800', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  hbTrack: { flex: 1, height: 7, borderRadius: 4, overflow: 'hidden' },
  hbFill: { height: 7, borderRadius: 4 },
  hbN: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },

  yc: { flexDirection: 'row', gap: 6, marginTop: 14 },
  ycCol: { flex: 1, minWidth: 0, alignItems: 'center', gap: 4 },
  ycBarBox: { height: 44, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end' },
  ycBar: { width: '46%', maxWidth: 20, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: '#e6b800' },
});
