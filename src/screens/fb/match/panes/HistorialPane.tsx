// Pestaña «Historial» (`paneH2H` del prototipo): el balance entre los dos, sus
// partidos anteriores y los últimos 5 de cada equipo.
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Note, Sides } from '../../../../ui/Blk';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import { ordinal } from '../../../../utils/ordinal';
import { translateNationalTeam } from '../../../../utils/nationalTeams';
import type { Team } from '../../../../data/types';
import { H2HRow } from '../previa/H2HRow';
import { FormDots, formPoints, type FormResult } from '../previa/FormDots';
import { formResults, pastMeetings, shortDate, standingOf } from '../previa/data';
import type { MatchPaneProps } from '../types';

export function HistorialPane({ match, detail, colors, standings }: MatchPaneProps) {
  const v = useV2();
  const { t, i18n } = useTranslation();

  const home = useMemo(() => ({ ...match.homeTeam, name: translateNationalTeam(match.homeTeam.name) }), [match.homeTeam]);
  const away = useMemo(() => ({ ...match.awayTeam, name: translateNationalTeam(match.awayTeam.name) }), [match.awayTeam]);
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  const letters = { W: t('preview.formWin'), D: t('preview.formDraw'), L: t('preview.formLoss') };

  const meetings = useMemo(() => pastMeetings(match, detail), [match, detail]);
  const homeForm = formResults(detail?.homeForm);
  const awayForm = formResults(detail?.awayForm);
  if (!detail) return null;

  let homeWins = 0, awayWins = 0, draws = 0;
  for (const r of meetings) {
    if (r.homeScore > r.awayScore) homeWins++;
    else if (r.awayScore > r.homeScore) awayWins++;
    else draws++;
  }

  const count = (n: number, label: string) => (
    <View style={s.count}>
      <Text style={[s.countNum, { color: v.t1 }]}>{n}</Text>
      <Text numberOfLines={1} style={[s.countLabel, { color: v.t3 }]}>{label}</Text>
    </View>
  );

  const form = (team: Team, results: FormResult[]) => {
    if (!results.length) return null;
    const row = standingOf(standings, team.id);
    return (
      <View style={[s.card, { backgroundColor: v.card, borderColor: v.border }]}>
        <View style={s.cardHead}>
          <TeamLogo logo={team.logo} size={16} />
          <Text numberOfLines={1} style={[s.cardTitle, { color: v.t2 }]}>{t('mx.hist.last5Of', { team: team.name })}</Text>
          {!!row && (
            <Text style={[s.cardPlace, { color: v.t3 }]}>
              {t('mx.previa.placePts', { place: ordinal(row.position, i18n.language), pts: row.points })}
            </Text>
          )}
        </View>
        <View style={s.cardBody}>
          <FormDots results={results} letters={letters} />
          <Text style={[s.cardPoints, { color: v.t3 }]}>
            {t('mx.hist.pointsOf', { n: formPoints(results), max: Math.min(results.length, 5) * 3 })}
          </Text>
        </View>
      </View>
    );
  };

  const empty = !meetings.length && !homeForm.length && !awayForm.length;

  return (
    <>
      {meetings.length > 0 && (
        <>
          <Blk title={t('mx.hist.between', { n: meetings.length })}>
            <Sides home={home} away={away} colors={colors} />
            <View style={s.counts}>
              {count(homeWins, home.shortName || home.name)}
              {count(draws, t('preview.draws'))}
              {count(awayWins, away.shortName || away.name)}
            </View>
            <View style={s.track}>
              <View style={{ flex: homeWins || 0.15, backgroundColor: colors.home }} />
              <View style={{ flex: draws || 0.15, backgroundColor: v.border }} />
              <View style={{ flex: awayWins || 0.15, backgroundColor: colors.away }} />
            </View>
          </Blk>
          <Blk title={t('mx.hist.previous')}>
            {meetings.map((r, i) => (
              <H2HRow key={`${r.date}-${i}`} row={r} home={home} away={away} date={shortDate(r.date, months)} first={i === 0} />
            ))}
          </Blk>
        </>
      )}
      {empty && <Note strong={t('mx.hist.empty')} />}
      {form(home, homeForm)}
      {form(away, awayForm)}
    </>
  );
}

const s = StyleSheet.create({
  // El margen de arriba (4) se funde con el de la fila de equipos, como en el prototipo.
  counts: { flexDirection: 'row', marginBottom: 10 },
  count: { flex: 1, minWidth: 0, alignItems: 'center' },
  countNum: { fontSize: 26, fontWeight: '800', lineHeight: 28.6, fontVariant: ['tabular-nums'], textAlign: 'center' },
  countLabel: { fontSize: 11, fontWeight: '700', lineHeight: 20.3, textAlign: 'center' },
  track: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  card: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  cardHead: { flexDirection: 'row', alignItems: 'center', minHeight: 41.9, paddingVertical: 12, paddingHorizontal: 14 },
  cardTitle: { flex: 1, marginLeft: 7.5, marginTop: 1.9, fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.8, textTransform: 'uppercase' },
  cardPlace: { fontSize: 11, lineHeight: lh(11), marginLeft: 8 },
  cardBody: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 14, paddingBottom: 12 },
  cardPoints: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
});
