// Pestaña «Previa» (`panePrevia` del prototipo): predicciones, lectura de los
// momios, cómo llegan, bajas, últimos enfrentamientos, información y el botón
// para seguir solo este partido. Lo que la app no sabe no se muestra.
import React, { useMemo } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk } from '../../../../ui/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import { haptics } from '../../../../utils/haptics';
import { translateNationalTeam } from '../../../../utils/nationalTeams';
import { getLeagueDisplayName, isFriendliesLeague } from '../../../../config/leagues';
import { InfoBlock } from '../common/InfoBlock';
import { Predictions } from '../previa/Predictions';
import { Market } from '../previa/Market';
import { readMarket } from '../previa/marketReading';
import { How } from '../previa/How';
import { TablePathDuo } from '../previa/TablePathDuo';
import { Absences } from '../previa/Absences';
import { H2HRow } from '../previa/H2HRow';
import { formResults, pastMeetings, shortDate, standingOf } from '../previa/data';
import type { MatchPaneProps } from '../types';

export function PreviaPane({ match, detail, colors, standings, goTab, bellOn: following, onBell }: MatchPaneProps) {
  const v = useV2();
  const { t } = useTranslation();

  const home = useMemo(() => ({ ...match.homeTeam, name: translateNationalTeam(match.homeTeam.name) }), [match.homeTeam]);
  const away = useMemo(() => ({ ...match.awayTeam, name: translateNationalTeam(match.awayTeam.name) }), [match.awayTeam]);
  const friendly = isFriendliesLeague(match.league);
  const league = friendly ? t('league.friendly') : getLeagueDisplayName(match.leagueId, match.league);
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];

  const reading = useMemo(() => readMarket(detail?.odds), [detail?.odds]);
  const meetings = useMemo(() => pastMeetings(match, detail), [match, detail]);

  return (
    <>
      {/* Los amistosos no llevan predicciones (decisión del dueño). */}
      {!friendly && <Predictions match={match} league={league} homeName={home.name} awayName={away.name} reading={reading} />}
      {!!reading && (
        <Market
          reading={reading}
          homeName={home.name}
          awayName={away.name}
          homeAbbr={home.shortName || home.name}
          awayAbbr={away.shortName || away.name}
          colors={colors}
          standings={standings}
        />
      )}
      <How
        home={home}
        away={away}
        league={league}
        homeRow={standingOf(standings, match.homeTeam.id)}
        awayRow={standingOf(standings, match.awayTeam.id)}
        homeForm={formResults(detail?.homeForm)}
        awayForm={formResults(detail?.awayForm)}
      />
      <TablePathDuo match={match} home={home} away={away} colors={colors} />
      <Absences home={home} away={away} homeOut={detail?.missingPlayers?.home ?? []} awayOut={detail?.missingPlayers?.away ?? []} />
      {meetings.length > 0 && (
        <Blk title={t('mx.previa.lastMeetings')}>
          {meetings.slice(0, 3).map((r, i) => (
            <H2HRow key={`${r.date}-${i}`} row={r} home={home} away={away} date={shortDate(r.date, months)} first={i === 0} />
          ))}
          <Pressable
            onPress={() => { haptics.light(); goTab('h2h'); }}
            accessibilityRole="button"
            style={[s.more, { borderTopColor: v.border2 }]}
          >
            <Text style={[s.moreText, { color: v.accent }]}>{t('mx.previa.seeHistory')}</Text>
          </Pressable>
        </Blk>
      )}
      <InfoBlock match={match} detail={detail} />
      <Pressable
        onPress={onBell}
        accessibilityRole="button"
        accessibilityState={{ selected: following }}
        style={[
          s.cta,
          following
            ? { backgroundColor: v.emeraldDim, borderWidth: 1.5, borderColor: v.emerald }
            : { backgroundColor: v.brand },
        ]}
      >
        <Text style={[s.ctaText, { color: following ? v.emerald : v.onBrand }]}>
          {following ? t('mx.previa.following') : t('mx.previa.follow')}
        </Text>
      </Pressable>
    </>
  );
}

const s = StyleSheet.create({
  more: { marginTop: 8, paddingTop: 10, paddingHorizontal: 14, borderTopWidth: 1, alignItems: 'center' },
  moreText: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, borderRadius: 12 },
  ctaText: { fontSize: 14, fontWeight: '800', lineHeight: lh(14) },
});
