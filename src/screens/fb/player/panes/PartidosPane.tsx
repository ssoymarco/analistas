// Perfil de jugador (v2) · Partidos: cada partido que jugó, con el resultado,
// sus minutos, sus goles y asistencias y su calificación. Copia de `player()`
// en docs/prototipos/f1/fbp.js.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { Note } from '../../../../ui/Blk';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { RatingChip } from '../../match/alin/RatingChip';
import { ResultBadge } from '../parts';
import type { PlayerPaneProps } from '../types';

export function PartidosPane({ profile: p, openMatch }: PlayerPaneProps) {
  const { t } = useTranslation();
  const v = useV2();
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  if (!p.log.length) return <Note strong={t('px.noLog')}>{t('px.noLogBody')}</Note>;
  const goals = p.log.reduce((n, o) => n + o.goals, 0);
  const assists = p.log.reduce((n, o) => n + o.assists, 0);
  return (
    <>
      <View style={s.rec}>
        <Text style={[s.recTitle, { color: v.t1 }]}>{t('px.logCount', { count: p.log.length })}</Text>
        <Text style={[s.recNum, { color: v.t2 }]}>{t('px.nGoals', { count: goals })}</Text>
        <Text style={[s.recNum, { color: v.t2 }]}>{t('px.nAssists', { count: assists })}</Text>
      </View>
      <View style={[s.sec, { backgroundColor: v.card }]}>
        {[...p.log].reverse().map((o, i) => {
          const d = new Date(o.ts * 1000);
          return (
            <Pressable
              key={o.matchId}
              onPress={() => openMatch(o)}
              accessibilityRole="button"
              style={({ pressed }) => [s.row, i > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }, pressed && { opacity: 0.7 }]}
            >
              <View style={s.d}>
                <Text numberOfLines={1} style={[s.dDay, { color: v.t1 }]}>{`${d.getDate()} ${months[d.getMonth()]}`}</Text>
                <Text numberOfLines={1} style={[s.dLg, { color: v.t3 }]}>{o.league}</Text>
              </View>
              <View style={s.rv}>
                <TeamLogo logo={o.rivalLogo} size={24} />
                <View style={{ flexShrink: 1, minWidth: 0 }}>
                  <Text numberOfLines={1} style={[s.rvName, { color: v.t1 }]}>{o.rival}</Text>
                  <View style={s.rvSmall}>
                    <Text style={[s.rvScore, { color: v.t3 }]}>{`${o.gf}–${o.ga}`}</Text>
                    <ResultBadge result={o.result} label={t(`px.res.${o.result}`)} />
                  </View>
                </View>
              </View>
              <View style={s.ev}>
                {o.goals > 0 && <Text allowFontScaling={false} style={[s.evText, { color: v.t1 }]}>{`⚽${o.goals > 1 ? o.goals : ''}`}</Text>}
                {o.assists > 0 && <Text allowFontScaling={false} style={[s.evText, { color: v.t1 }]}>{`🅰${o.assists > 1 ? o.assists : ''}`}</Text>}
              </View>
              <Text allowFontScaling={false} style={[s.mn, { color: v.t3 }]}>{`${o.minutes}'`}</Text>
              {o.rating ? (
                <RatingChip value={o.rating} />
              ) : (
                <View style={s.noRt}>
                  <Text allowFontScaling={false} style={[s.noRtText, { color: v.t3 }]}>—</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  rec: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6, marginHorizontal: 2 },
  recTitle: { flex: 1, fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  recNum: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  sec: { borderRadius: 12, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12 },
  d: { width: 54, gap: 1 },
  dDay: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  dLg: { fontSize: 10, lineHeight: lh(10) },
  rv: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 },
  rvName: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  rvSmall: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rvScore: { fontSize: 10.5, lineHeight: 16, fontVariant: ['tabular-nums'] },
  ev: { flexDirection: 'row', gap: 4 },
  evText: { fontSize: 11, lineHeight: lh(11) },
  mn: { width: 30, textAlign: 'right', fontSize: 11.5, fontWeight: '700', lineHeight: lh(11.5) },
  noRt: { minWidth: 26, height: 17, borderRadius: 5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  noRtText: { fontSize: 10.5, fontWeight: '800', lineHeight: 12 },
});
