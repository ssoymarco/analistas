// «Cómo llegan» (`how` del prototipo): los dos equipos frente a frente con lo
// que llevan en la liga. Cada renglón sale solo si la app tiene el dato.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Sides } from '../../../../ui/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import { ordinal } from '../../../../utils/ordinal';
import type { LeagueStanding, Team } from '../../../../data/types';
import { FormDots, type FormResult } from './FormDots';
import { f1 } from './Market';

export function How({
  home,
  away,
  league,
  homeRow,
  awayRow,
  homeForm,
  awayForm,
}: {
  home: Team;
  away: Team;
  league: string;
  homeRow: LeagueStanding | null;
  awayRow: LeagueStanding | null;
  homeForm: FormResult[];
  awayForm: FormResult[];
}) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const letters = { W: t('preview.formWin'), D: t('preview.formDraw'), L: t('preview.formLoss') };
  const both = !!homeRow && !!awayRow;
  const place = (r: LeagueStanding) => t('mx.previa.placePts', { place: ordinal(r.position, i18n.language), pts: r.points });
  const perGame = (goals: number, played: number) => (played ? f1(goals / played) : '—');

  const rows: { label: string; left: React.ReactNode; right: React.ReactNode }[] = [];
  if (homeRow && awayRow) {
    rows.push({ label: t('mx.previa.place'), left: place(homeRow), right: place(awayRow) });
    rows.push({
      label: t('mx.previa.record'),
      left: `${homeRow.won}-${homeRow.drawn}-${homeRow.lost}`,
      right: `${awayRow.won}-${awayRow.drawn}-${awayRow.lost}`,
    });
  }
  if (homeForm.length > 0 && awayForm.length > 0) {
    rows.push({
      label: t('mx.previa.last5'),
      left: <View style={s.dots}><FormDots results={homeForm} letters={letters} /></View>,
      right: <View style={s.dots}><FormDots results={awayForm} letters={letters} /></View>,
    });
  }
  if (homeRow && awayRow) {
    rows.push({
      label: t('mx.previa.goalsFor'),
      left: perGame(homeRow.goalsFor, homeRow.played),
      right: perGame(awayRow.goalsFor, awayRow.played),
    });
    rows.push({
      label: t('mx.previa.goalsAgainst'),
      left: perGame(homeRow.goalsAgainst, homeRow.played),
      right: perGame(awayRow.goalsAgainst, awayRow.played),
    });
  }
  if (!rows.length) return null;

  return (
    <Blk title={t('mx.previa.how')}>
      <Sides home={home} away={away} />
      {rows.map(r => (
        <View key={r.label} style={[s.row, { borderTopColor: v.border2 }]}>
          <View style={s.side}>
            {typeof r.left === 'string' ? <Text style={[s.value, { color: v.t1 }]}>{r.left}</Text> : r.left}
          </View>
          <Text style={[s.label, { color: v.t3 }]}>{r.label}</Text>
          <View style={[s.side, { alignItems: 'flex-end' }]}>
            {typeof r.right === 'string' ? <Text style={[s.value, { color: v.t1, textAlign: 'right' }]}>{r.right}</Text> : r.right}
          </View>
        </View>
      ))}
      {both && <Text style={[s.cap, { color: v.t3 }]}>{t('mx.previa.seasonNote', { league })}</Text>}
    </Blk>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1 },
  side: { flex: 1, minWidth: 0, minHeight: 19.58, alignItems: 'flex-start', justifyContent: 'center' },
  dots: { height: 20.4, justifyContent: 'center' },
  value: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5), fontVariant: ['tabular-nums'] },
  label: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), textAlign: 'center', flexShrink: 1 },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
});
