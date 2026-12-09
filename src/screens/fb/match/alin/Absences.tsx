// «Bajas y dudas» (`absences` del prototipo): una columna por equipo, con una
// equis roja para la baja y un signo ámbar para la duda. Sin bajas, no hay bloque.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk } from '../../../../ui/Blk';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import { absenceDoubtfulLabel } from '../../../../utils/absenceReasons';
import type { MissingPlayer, Team } from '../../../../data/types';
import { NoneRow } from './Bench';

export function Absences({ home, away, missing }: { home: Team; away: Team; missing?: { home: MissingPlayer[]; away: MissingPlayer[] } }) {
  const v = useV2();
  const { t } = useTranslation();
  const lists = [missing?.home ?? [], missing?.away ?? []];
  if (!lists[0].length && !lists[1].length) return null;
  const doubt = absenceDoubtfulLabel();
  return (
    <Blk title={t('mx.alin.absences')}>
      <View style={s.cols}>
        {lists.map((list, i) => {
          const team = i ? away : home;
          return (
            <View key={i} style={s.col}>
              <View style={s.h}>
                <TeamLogo logo={team.logo} size={16} />
                <Text numberOfLines={1} style={[s.hText, { color: v.t1 }]}>{team.name}</Text>
              </View>
              {list.length ? (
                list.map((b, k) => {
                  const isDoubt = !!b.detail && b.detail.startsWith(doubt);
                  return (
                    <View key={`${b.name}-${k}`} style={s.bj}>
                      <View style={[s.ic, { backgroundColor: isDoubt ? '#d97706' : v.live }]}>
                        <Text allowFontScaling={false} style={s.icText}>{isDoubt ? '?' : '✕'}</Text>
                      </View>
                      <View style={s.txt}>
                        <Text style={[s.name, { color: v.t1 }]}>{b.name}</Text>
                        {!!b.detail && <Text style={[s.why, { color: v.t3 }]}>{b.detail}</Text>}
                      </View>
                    </View>
                  );
                })
              ) : (
                <NoneRow>{t('mx.alin.noAbsences')}</NoneRow>
              )}
            </View>
          );
        })}
      </View>
    </Blk>
  );
}

const s = StyleSheet.create({
  cols: { flexDirection: 'row', gap: 14 },
  col: { flex: 1, minWidth: 0 },
  h: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  hText: { flexShrink: 1, fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  bj: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 5 },
  ic: { width: 16, height: 16, borderRadius: 8, marginTop: 1, alignItems: 'center', justifyContent: 'center' },
  icText: { color: '#fff', fontSize: 9, fontWeight: '900', lineHeight: 11 },
  txt: { flex: 1, minWidth: 0, gap: 1 },
  name: { fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
  why: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
});
