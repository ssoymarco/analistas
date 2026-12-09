// «Hacia dónde se inclina»: la lectura de los momios (`market` del prototipo).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Kv } from '../../../../ui/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import type { LeagueStanding } from '../../../../data/types';
import type { MatchColors } from '../../../../utils/matchColors';
import type { MarketReading } from './marketReading';

export const f1 = (x: number) => x.toFixed(1);

/** Goles por partido en la liga, con lo jugado hasta hoy. */
export function leagueAverage(standings: LeagueStanding[]): number | null {
  let goals = 0, played = 0;
  for (const r of standings) { goals += r.goalsFor; played += r.played; }
  return played ? goals / (played / 2) : null;
}

export function Market({
  reading,
  homeName,
  awayName,
  homeAbbr,
  awayAbbr,
  colors,
  standings,
}: {
  reading: MarketReading;
  homeName: string;
  awayName: string;
  homeAbbr: string;
  awayAbbr: string;
  colors: MatchColors;
  standings: LeagueStanding[];
}) {
  const v = useV2();
  const { t } = useTranslation();
  const [a, x, b] = reading.p.map(Math.round);
  const avg = leagueAverage(standings);
  const fav = a >= b ? homeName : awayName;
  const top = Math.max(a, b);

  const value = (text: string, small?: string) => (
    <View style={s.value}>
      <Text style={[s.valueText, { color: v.t1 }]}>{text}</Text>
      {!!small && <Text style={[s.valueSmall, { color: v.t3 }]}>{small}</Text>}
    </View>
  );

  const rows: { label: string; value: React.ReactNode }[] = [];
  if (reading.total) {
    rows.push({ label: t('mx.previa.expectedGoals'), value: value(f1(reading.total), avg ? t('mx.previa.leagueAvg', { n: f1(avg) }) : undefined) });
  }
  if (reading.score) {
    rows.push({ label: t('mx.previa.suggestedScore'), value: `${homeAbbr} ${reading.score[0]} – ${reading.score[1]} ${awayAbbr}` });
  }
  if (reading.both != null) rows.push({ label: t('mx.previa.bothScore'), value: `${Math.round(reading.both)}%` });
  if (reading.over25 != null) rows.push({ label: t('mx.previa.threePlus'), value: `${Math.round(reading.over25)}%` });
  if (reading.half) {
    const [h, d, w] = reading.half;
    rows.push({
      label: t('mx.previa.halftime'),
      value: d >= Math.max(h, w) ? `${t('predictions.draw')} ${Math.round(d)}%` : `${h > w ? homeName : awayName} ${Math.round(Math.max(h, w))}%`,
    });
  }

  // La frase: el favorito va resaltado.
  const MARK = '\u0001';
  const phrase = top >= 60 ? t('mx.previa.favClear', { team: MARK }) : top >= 45 ? t('mx.previa.favEdge', { team: MARK }) : t('mx.previa.open');
  const [before, after] = phrase.includes(MARK) ? phrase.split(MARK) : [phrase, null];
  const goals = reading.total && avg
    ? reading.total > avg + 0.35 ? ` ${t('mx.previa.moreGoals')}` : reading.total < avg - 0.35 ? ` ${t('mx.previa.fewGoals')}` : ''
    : '';

  return (
    <Blk title={t('mx.previa.market')}>
      <View style={s.three}>
        <View style={s.col}>
          <Text style={[s.pct, { color: v.t1 }]}>{a}%</Text>
          <Text numberOfLines={1} style={[s.small, { color: v.t3 }]}>{homeName}</Text>
        </View>
        <View style={s.mid}>
          <Text style={[s.pctMid, { color: v.t2 }]}>{x}%</Text>
          <Text numberOfLines={1} style={[s.small, { color: v.t3, textAlign: 'center' }]}>{t('predictions.draw')}</Text>
        </View>
        <View style={[s.col, { alignItems: 'flex-end' }]}>
          <Text style={[s.pct, { color: v.t1 }]}>{b}%</Text>
          <Text numberOfLines={1} style={[s.small, { color: v.t3, textAlign: 'right' }]}>{awayName}</Text>
        </View>
      </View>
      <View style={s.track}>
        <View style={{ flex: a, backgroundColor: colors.home }} />
        <View style={{ flex: x, backgroundColor: v.border }} />
        <View style={{ flex: b, backgroundColor: colors.away }} />
      </View>
      {rows.length > 0 && (
        <View style={[s.rows, { borderTopColor: v.border2 }]}>
          {rows.map((r, i) => (
            <Kv key={r.label} label={r.label} value={r.value} first={i === 0} last={i === rows.length - 1} />
          ))}
        </View>
      )}
      <Text style={[s.story, { color: v.t1 }]}>
        {before}
        {after != null && <Text style={{ color: v.emerald, fontWeight: '700' }}>{fav}</Text>}
        {after}
        {goals}
      </Text>
      <Text style={[s.cap, { color: v.t3 }]}>{t('mx.previa.marketNote')}</Text>
    </Blk>
  );
}

const s = StyleSheet.create({
  three: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginBottom: 8 },
  col: { flex: 1, minWidth: 0, gap: 1 },
  mid: { alignItems: 'center', gap: 1 },
  pct: { fontSize: 22, fontWeight: '800', lineHeight: 24.2, fontVariant: ['tabular-nums'] },
  pctMid: { fontSize: 17, fontWeight: '800', lineHeight: 18.7, fontVariant: ['tabular-nums'], textAlign: 'center' },
  small: { fontSize: 11, fontWeight: '600', lineHeight: lh(11) },
  track: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  rows: { marginTop: 12, borderTopWidth: 1, paddingTop: 8 },
  value: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1 },
  valueText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  valueSmall: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), marginLeft: 7, flexShrink: 1 },
  story: { fontSize: 13.5, fontWeight: '500', lineHeight: lh(13.5), marginTop: 10 },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
});
