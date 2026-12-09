// Bloque «Información» del partido (Previa y Resumen): competencia, inicio,
// estadio y árbitro. Lo que no se sabe no se muestra.
import { localizeCityName, localizeVenueName } from '../../../../utils/cityI18n';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Blk, Kv } from '../../../../ui/Blk';
import { useTimeFormat } from '../../../../contexts/TimeFormatContext';
import { getLeagueDisplayName, isFriendliesLeague } from '../../../../config/leagues';
import { formatMatchTime } from '../../../../utils/formatMatchTime';
import { roundDisplayName } from '../../../../utils/roundLabel';
import type { MatchPaneProps } from '../types';

export function InfoBlock({ match, detail }: Pick<MatchPaneProps, 'match' | 'detail'>) {
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();

  const league = isFriendliesLeague(match.league) ? t('league.friendly') : getLeagueDisplayName(match.leagueId, match.league);
  const round = roundDisplayName(match.roundLabel, t, match.leagueId);

  // «mié 2 dic 2026 · 12:00», en la hora del teléfono.
  const start = match.timestamp ? new Date(match.timestamp * 1000) : null;
  let kickoff = '';
  if (start) {
    const days = t('dates.daysShort', { returnObjects: true }) as string[];
    const months = t('dates.monthsShort', { returnObjects: true }) as string[];
    const hhmm = `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`;
    kickoff = `${days[start.getDay()].toLowerCase()} ${start.getDate()} ${months[start.getMonth()]} ${start.getFullYear()} · ${formatMatchTime(hhmm, timeFormat)}`;
  }

  const venueName = localizeVenueName(detail?.venue?.name || match.venueName || '');
  const venueCity = localizeCityName(detail?.venue?.city || match.venueCity || '');
  const venue = [venueName, venueCity].filter(Boolean).join(' · ');
  const referee = detail?.referee?.name || '';

  const rows = [
    { label: t('mx.info.competition'), value: round ? `${league} · ${round}` : league },
    { label: t('mx.info.kickoff'), value: kickoff },
    { label: t('mx.info.stadium'), value: venue },
    { label: t('mx.info.referee'), value: referee },
  ].filter(r => !!r.value);
  if (!rows.length) return null;

  return (
    <Blk title={t('mx.info.title')}>
      {rows.map((r, i) => (
        <Kv key={r.label} label={r.label} value={r.value} first={i === 0} last={i === rows.length - 1} />
      ))}
    </Blk>
  );
}
