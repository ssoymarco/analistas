// «Bajas y dudas» (`absences` del prototipo): una columna por equipo.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk } from '../../../../ui/Blk';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import type { MissingPlayer, Team } from '../../../../data/types';

export function Absences({
  home,
  away,
  homeOut,
  awayOut,
}: {
  home: Team;
  away: Team;
  homeOut: MissingPlayer[];
  awayOut: MissingPlayer[];
}) {
  const v = useV2();
  const { t } = useTranslation();
  if (!homeOut.length && !awayOut.length) return null;
  const doubt = t('absences.doubtful');
  const column = (team: Team, list: MissingPlayer[]) => (
    <View style={s.col}>
      <View style={s.head}>
        <TeamLogo logo={team.logo} size={16} />
        <Text numberOfLines={1} style={[s.team, { color: v.t1 }]}>{team.name}</Text>
      </View>
      {list.length ? (
        list.map((p, i) => {
          const inDoubt = p.detail.startsWith(doubt);
          return (
            <View key={`${p.name}-${i}`} style={s.item}>
              <View style={[s.badge, { backgroundColor: inDoubt ? '#d97706' : v.live }]}>
                <Text allowFontScaling={false} style={s.badgeText}>{inDoubt ? '?' : '✕'}</Text>
              </View>
              <View style={s.who}>
                <Text style={[s.name, { color: v.t1 }]}>{p.name}</Text>
                {!!p.detail && <Text style={[s.why, { color: v.t3 }]}>{p.detail}</Text>}
              </View>
            </View>
          );
        })
      ) : (
        <Text style={[s.none, { color: v.t3 }]}>{t('mx.previa.noAbsences')}</Text>
      )}
    </View>
  );
  return (
    <Blk title={t('mx.previa.absences')}>
      <View style={s.cols}>
        {column(home, homeOut)}
        {column(away, awayOut)}
      </View>
    </Blk>
  );
}

const s = StyleSheet.create({
  cols: { flexDirection: 'row', gap: 14 },
  col: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  team: { fontSize: 12, fontWeight: '700', lineHeight: lh(12), flexShrink: 1 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 5 },
  badge: { width: 16, height: 16, borderRadius: 8, marginTop: 1, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 9, fontWeight: '900', lineHeight: 16, color: '#fff', textAlign: 'center' },
  who: { flex: 1, minWidth: 0, gap: 1 },
  name: { fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
  why: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  none: { fontSize: 12, lineHeight: lh(12), paddingVertical: 5 },
});
