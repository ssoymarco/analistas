// Tarjeta de partido de fútbol (`.mc` de fb.js en el prototipo). Sin campana en la
// fila, como en el prototipo y en NBA y NFL: la campana del partido está en su
// encabezado. Con ella la hora no quedaba centrada (pedido del dueño, 6-dic-2026).
import React from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';
import { Text } from '../ui/Text';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { lh, useV2 } from '../theme/v2';
import { scoreFont } from '../theme/fonts';
import { StadiumIcon } from '../ui/v2/icons';
import { AnimatedPressable } from './AnimatedPressable';
import { useLiveTick, computeLiveMinuteSeconds, formatLiveMinute } from '../hooks/useLiveTick';
import { useFeedStalled } from '../hooks/useFeedStalled';
import { useTimeFormat } from '../contexts/TimeFormatContext';
import { formatMatchTime } from '../utils/formatMatchTime';
import { isImageUri } from '../utils/imageUri';
import { deadStateLabelKey, isPreKickoffStateId } from '../utils/deadState';
import type { Match } from '../data/types';
import { isCupLeague } from '../services/football/catalog';
import { getDisplayVenueName, getDisplayVenueCity } from '../config/worldCupVenues';
import { translateNationalTeam } from '../utils/nationalTeams';
import { localizeCityName, localizeVenueName } from '../utils/cityI18n';

/** Renders a team logo — Image if URL, Text if emoji/short string */
const TeamLogo = ({ logo, size = 24 }: { logo: string; size?: number }) => {
  // Production builds resolve bundled `require()` assets to `file://...`
  // URIs (Cruz Azul override case) — `isImageUri()` accepts both http and
  // file/asset/data so we render the image correctly instead of falling
  // through to <Text> and printing the file path as a string.
  if (isImageUri(logo)) {
    return (
      <Image
        source={{ uri: logo }}
        style={{ width: size, height: size, borderRadius: 3 }}
        contentFit="contain"
      />
    );
  }
  return <Text style={{ fontSize: size - 4 }}>{logo}</Text>;
};

interface MatchCardProps {
  match: Match;
  onPress?: (match: Match) => void;
  /** Último renglón de su grupo: no lleva raya abajo. */
  last?: boolean;
}

export const MatchCard: React.FC<MatchCardProps> = ({ match, onPress, last }) => {
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();

  // Retraso pre-partido (SM 16 DELAYED / 13 TBA / 26 PENDING): el servidor lo
  // manda como 'finished' para que el reloj no se dispare, pero el balón NO ha
  // rodado — se renderiza como PREVIA (pastilla "Retrasado", sin marcador). Sin
  // esto la tarjeta decía "0 – 0 · Finalizado" de un partido sin empezar.
  const isPreKickoffDelay = isPreKickoffStateId(match.stateId);

  const isLive        = match.status === 'live'      && !isPreKickoffDelay;
  const isFinished    = match.status === 'finished'  && !isPreKickoffDelay;
  const isScheduled   = match.status === 'scheduled' ||  isPreKickoffDelay;
  const isInterrupted = match.status === 'interrupted';

  // Venue label — only shown for cup competitions where stadiums vary
  // (World Cup, Copa Libertadores, FA Cup, etc.). For regular leagues the
  // home team's stadium is implicit, so we omit it to keep the card compact.
  const leagueIdNum = Number(match.leagueId) || 0;
  const isCup = isCupLeague(leagueIdNum);
  // Estadio y ciudad en el idioma de la app («Estadio Emirates · Londres»).
  const rawVenue = isCup ? getDisplayVenueName(match.venueId, leagueIdNum, match.venueName) : null;
  const rawCity = isCup ? getDisplayVenueCity(match.venueId, leagueIdNum, match.venueCity, match.venueName) : null;
  const venueName = rawVenue ? localizeVenueName(rawVenue) : null;
  const venueCity = rawCity ? localizeCityName(rawCity) : null;
  // For WC matches, the FIFA name already encodes the city ("Estadio Boston"),
  // so showing the city again would be redundant. Hide city when the name and
  // city share the same word.
  const showCity = !!venueCity && !!venueName
    && !venueName.toLowerCase().includes(venueCity.toLowerCase());

  // Aplazado o cancelado: no se jugó, así que no hay marcador que mostrar (antes decía «0 – 0 · Aplazado»).
  const deadKey = isFinished ? deadStateLabelKey(match.stateId) : null;
  const notPlayed = !!deadKey && (match.statusShort === 'PST' || match.statusShort === 'CANC');
  const hasPens = typeof match.homePenScore === 'number' && typeof match.awayPenScore === 'number';
  // Gana quien ganó la tanda, aunque el marcador quede empatado.
  const homeGoals = hasPens && match.homeScore === match.awayScore ? match.homePenScore! : match.homeScore;
  const awayGoals = hasPens && match.homeScore === match.awayScore ? match.awayPenScore! : match.awayScore;
  const homeWon = isFinished && !deadKey && homeGoals > awayGoals;
  const awayWon = isFinished && !deadKey && awayGoals > homeGoals;
  // El global, solo en la vuelta de una eliminatoria a dos partidos y con el balón ya rodando.
  const leg = (isLive || isInterrupted || (isFinished && !deadKey)) ? match.firstLeg : undefined;

  // Shared 1-Hz tick — advances the minute locally between API polls so the
  // list view never freezes at the minute it was first loaded. We only
  // subscribe for live matches so finished/scheduled cards don't re-render.
  const now = useLiveTick(isLive);
  const liveDisplay = isLive ? computeLiveMinuteSeconds(match, now) : null;
  const liveMinuteLabel = liveDisplay ? (formatLiveMinute(liveDisplay) ?? match.time) : match.time;
  // Ya debió empezar y el proveedor sigue en "No iniciado" → aviso honesto bajo la hora.
  const feedStalled = useFeedStalled(match);

  return (
    <AnimatedPressable
      style={[s.card, { backgroundColor: v.card, borderBottomColor: v.border }, last && s.cardLast]}
      onPress={() => onPress?.(match)}
      scaleValue={0.98}
      haptic="none"
    >
      <View style={s.row}>
        {/* Home team (left) */}
        <View style={s.teamLeft}>
          <TeamLogo logo={match.homeTeam.logo} />
          <Text
            style={[s.teamName, { color: v.t1 }, homeWon && s.teamNameBold]}
            numberOfLines={1}
          >
            {translateNationalTeam(match.homeTeam.name)}
          </Text>
          {!!match.homeRedCards && <RedCards count={match.homeRedCards} color={v.live} />}
        </View>

        {/* Score / Time (center) */}
        <View style={[s.center, timeFormat === '12h' && { width: 98 }]}>
          {notPlayed ? (
            <View style={[s.timePill, { backgroundColor: v.surface, maxWidth: '100%', paddingHorizontal: 6 }]}>
              <Text style={[s.timePillText, { color: v.t3 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {t(deadKey!)}
              </Text>
            </View>
          ) : isScheduled ? (
            match.stateId === 16 ? (
              <View style={[s.timePill, { backgroundColor: 'rgba(245,158,11,0.12)' }]}>
                <Text style={[s.timePillText, { color: v.amber }]} numberOfLines={1}>
                  {t('matchStatus.delayed')}
                </Text>
              </View>
            ) : (
              <View style={[s.timePill, { backgroundColor: v.surface }]}>
                <Text style={[s.timePillText, { color: v.t2 }]} numberOfLines={1}>
                  {formatMatchTime(match.time, timeFormat)}
                </Text>
              </View>
            )
          ) : (
            <View style={s.scoreRow}>
              <Text style={[s.scoreNum, { color: v.t1 }, awayWon && { color: v.t3 }]}>
                {match.homeScore}
              </Text>
              <Text style={[s.scoreDash, { color: v.t3 }]}>–</Text>
              <Text style={[s.scoreNum, { color: v.t1 }, homeWon && { color: v.t3 }]}>
                {match.awayScore}
              </Text>
            </View>
          )}
          {/* Live indicator — but ONLY when the match is actually live. The
              `match.stateLabel === 'HT'` check used to render the "DESCANSO"
              label on finished penalty matches because the old server mapper
              left a stale 'HT' label sitting in Firestore. Now that
              stateLabel is cleared at write time when status='finished'
              (see functions/src/mappers.ts), this branch is gated on isLive. */}
          {isLive && (
            <Text style={[s.liveMin, { color: v.live }]}>
              {match.stateLabel === 'HT'
                ? t('matchStatus.halfTime')
                : match.stateLabel === 'ETB'
                ? t('matchStatus.etBreak')
                : match.stateLabel === 'R90'
                ? t('matchStatus.regulationEnd')
                : match.stateLabel === 'PEN'
                ? [t('matchStatus.penalties'), hasPens ? `${match.homePenScore}-${match.awayPenScore}` : ''].filter(Boolean).join(' ')
                : liveMinuteLabel}
            </Text>
          )}
          {isScheduled && feedStalled && (
            <Text
              style={[s.ftLabel, s.noDataLabel, { color: v.amber }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {t('matchStatus.noLiveData')}
            </Text>
          )}
          {isInterrupted && (
            <Text style={[s.liveMin, { color: v.amber }]}>
              {t(match.statusShort === 'SUSP' ? 'matchStatus.suspended' : 'matchStatus.interrupted')}
            </Text>
          )}
          {isFinished && !notPlayed && (
            <Text style={[s.ftLabel, { color: v.t3 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {/* Cancelado/Aplazado si SM marcó el partido muerto (ver
                  utils/deadState.ts); si no, resultado normal. FotMob-style
                  inline shootout: "Final · 4-2 pen" para tandas. */}
              {deadKey
                ? t(deadKey)
                : hasPens
                  ? `${t('mx.shell.final')} · ${match.homePenScore}-${match.awayPenScore} pen`
                  : match.statusShort === 'AET'
                    ? `${t('mx.shell.final')} · ${t('matchStatus.extraShort')}`
                    : t('mx.shell.final')}
            </Text>
          )}
          {!!leg && (
            <Text style={[s.ftLabel, { color: v.t3 }]} numberOfLines={1}>
              ({t('matches.aggregate')} {leg.home + match.homeScore}-{leg.away + match.awayScore})
            </Text>
          )}
        </View>

        {/* Away team (right) */}
        <View style={s.teamRight}>
          {!!match.awayRedCards && <RedCards count={match.awayRedCards} color={v.live} />}
          <Text
            style={[s.teamName, s.teamNameRight, { color: v.t1 }, awayWon && s.teamNameBold]}
            numberOfLines={1}
          >
            {translateNationalTeam(match.awayTeam.name)}
          </Text>
          <TeamLogo logo={match.awayTeam.logo} />
        </View>
      </View>

      {/* Venue line — appears for cup competitions only */}
      {venueName ? (
        <View style={s.venueRow}>
          <StadiumIcon size={13} color={v.t3} />
          <Text style={[s.venueText, { color: v.t3 }]} numberOfLines={1}>
            {venueName}{showCity ? ` · ${venueCity}` : ''}
          </Text>
        </View>
      ) : null}
    </AnimatedPressable>
  );
};

// Red card indicator — one small rectangle per expelled player
/** Tarjeta roja junto al equipo; si son varias, lleva el número (`.fbrc`). */
const RedCards = ({ count, color }: { count: number; color: string }) => (
  <View style={[s.redCard, { backgroundColor: color }]}>
    {count > 1 && <Text style={s.redCardNum}>{count}</Text>}
  </View>
);

const s = StyleSheet.create({
  card: {
    borderBottomWidth: 1,
  },
  cardLast: { borderBottomWidth: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 6,
  },
  // Venue (stadium) sub-label — shown for cup competitions only
  venueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 12,
    marginTop: -6, // 6 entre el renglón y el estadio, como `.vn`
  },
  venueText: {
    fontSize: 11,
    lineHeight: lh(11),
    fontWeight: '500',
    letterSpacing: 0.15,
    flex: 1,
  },

  // Teams
  teamLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  teamRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    minWidth: 0,
  },
  teamLogo: { fontSize: 20 },
  teamName: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: lh(13),
    letterSpacing: -0.15,
    flexShrink: 1,
  },
  teamNameRight: { textAlign: 'right' },
  teamNameBold: { fontWeight: '700' },

  // Score center
  center: {
    width: 76,
    alignItems: 'center',
    flexShrink: 0,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  // Marcador en cifras condensadas (versión 2).
  scoreNum: {
    ...scoreFont(19, '800'),
    lineHeight: lh(19),
  },
  scoreDash: {
    fontSize: 13,
    fontWeight: '400',
  },
  liveMin: {
    fontSize: 10,
    fontWeight: '700',
    lineHeight: lh(10),
    marginTop: 2,
  },
  ftLabel: {
    fontSize: 10,
    lineHeight: lh(10),
    marginTop: 2,
  },
  noDataLabel: {
    fontWeight: '700',
  },

  // Time pill (scheduled)
  timePill: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  timePillText: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: lh(13),
  },

  // Red cards
  redCard: {
    width: 9,
    height: 12,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  redCardNum: { fontSize: 7.5, fontWeight: '800', color: '#ffffff', lineHeight: 10 },
});
