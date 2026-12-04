import React, { useRef, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, TouchableOpacity, StyleSheet, Animated, Easing } from 'react-native';
import { Text } from '../ui/Text';
import { Image } from 'expo-image';
import { lh, useV2 } from '../theme/v2';
import { roundDisplayName } from '../utils/roundLabel';
import { isCupLeague } from '../services/football/catalog';
import type { Match } from '../data/types';
import type { LeagueWithMatches } from '../services/football/matches';
import { translateLeagueCountry } from '../utils/nationalTeams';
import { MatchCard } from './MatchCard';
import { PulseDot } from '../ui/v2/PulseDot';
import { getLeagueDisplayName, getLeagueDisplayFlag, isCopyrightSensitiveLeague } from '../config/leagues';
import { isImageUri } from '../utils/imageUri';

/** Renders a league flag — Image if URL, Text if emoji */
const LeagueFlag = ({ logo, size = 18 }: { logo: string; size?: number }) => {
  const isUrl = isImageUri(logo);
  if (isUrl) {
    return (
      <Image
        source={{ uri: logo }}
        style={{ width: size, height: size, borderRadius: 2 }}
        contentFit="contain"
      />
    );
  }
  return <Text style={{ fontSize: size - 2 }}>{logo}</Text>;
};

interface LeagueSectionProps {
  league: LeagueWithMatches;
  onMatchPress?: (match: Match) => void;
  onLeaguePress?: (league: LeagueWithMatches) => void;
  /** Index in parent list — drives staggered entry animation */
  index?: number;
  /** Jornada o fase, ya traducida («Jornada 23», «Semifinales»): va tras el nombre. */
  round?: string;
}

/**
 * Parte una liga en un grupo por jornada o fase, como el prototipo
 * («LaLiga · Jornada 23»). Casi siempre devuelve un solo grupo.
 */
export function splitLeagueByRound(
  league: LeagueWithMatches,
  t: (key: string, opts?: Record<string, unknown>) => string,
): { league: LeagueWithMatches; round: string; key: string }[] {
  // Las secciones armadas por la app («Mis equipos», amistosos) no se parten.
  if (league.id.startsWith('__')) return [{ league, round: '', key: league.id }];
  const groups: { league: LeagueWithMatches; round: string; key: string }[] = [];
  for (const m of league.matches) {
    const round = roundDisplayName(m.roundLabel, t);
    let g = groups.find(x => x.round === round);
    if (!g) groups.push((g = { league: { ...league, matches: [] }, round, key: `${league.id}|${round}` }));
    g.league.matches.push(m);
  }
  return groups;
}

const LEAGUE_FLAGS: Record<string, string> = {
  'premier-league':   '🇬🇧',
  'la-liga':          '🇪🇸',
  'liga-mx':          '🇲🇽',
  'serie-a':          '🇮🇹',
  'ligue-1':          '🇫🇷',
  'bundesliga':       '🇩🇪',
  'brasileirao':      '🇧🇷',
  'champions-league': '🏆',
};

// Tope de revelado progresivo por sección (ver comentario en el render).
// Los dos primeros números son los del prototipo: más de 12 → se ven 8.
const CAP_THRESHOLD = 12; // más de esto → se corta
const CAP_INITIAL = 8;    // primeras visibles
const CAP_STEP = 20;      // cuánto agrega cada "Ver más"

export const LeagueSection: React.FC<LeagueSectionProps> = ({ league, onMatchPress, onLeaguePress, index = 0, round }) => {
  const v = useV2();
  const { t } = useTranslation();
  const hasLive = league.matches.some(m => m.status === 'live');
  const [visibleCount, setVisibleCount] = useState(CAP_INITIAL);

  // Resolve display name + flag using the centralised helpers. For
  // trademark-sensitive leagues (e.g. WC 2026) these return the curated
  // config values; for everything else they pass through SportMonks' data.
  const baseName = getLeagueDisplayName(league.id, league.name);
  // Leagues outside the curated catalog keep the data's own name, and many
  // countries share one ("Premier League", "Primera División"): say which.
  const countryLabel = league.curated === false && league.country && league.country !== 'World'
    ? translateLeagueCountry(league.country.replace(/-/g, ' '))
    : '';
  const displayName = countryLabel && !baseName.toLowerCase().includes(countryLabel.toLowerCase())
    ? `${baseName} · ${countryLabel}`
    : baseName;
  const fallbackLogo = league.logo || LEAGUE_FLAGS[league.id] || '🏆';
  const flag = getLeagueDisplayFlag(league.id, fallbackLogo);

  // ── Staggered entry animation ──────────────────────────────────────────────
  const entryAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(entryAnim, {
      toValue: 1,
      duration: 450,
      delay: index * 80,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const entryStyle = {
    opacity: entryAnim,
    transform: [{
      translateY: entryAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [18, 0],
      }),
    }],
  };

  // Las secciones armadas por la app («Mis equipos», amistosos) no tienen
  // perfil de liga: no llevan «Tabla ›».
  const synthetic = league.id.startsWith('__');
  const goLabel = synthetic ? '' : isCupLeague(Number(league.id)) ? t('matches.seeLeague') : t('matchTabs.standings');

  return (
    <Animated.View style={[s.card, { backgroundColor: v.card }, entryStyle]}>
      {/* Header */}
      <TouchableOpacity style={[s.header, { backgroundColor: v.surface, borderBottomColor: v.border }]} activeOpacity={0.7} onPress={() => onLeaguePress?.(league)}>
        <LeagueFlag logo={flag} />
        <Text style={[s.leagueName, { color: v.t2, flexShrink: 1 }]} numberOfLines={1}>
          {round ? `${displayName} · ${round}` : displayName}
        </Text>
        {hasLive && (
          <View style={s.liveBadge}>
            <PulseDot size={5} color={v.live} />
            <Text style={[s.liveText, { color: v.live }]}>EN VIVO</Text>
          </View>
        )}
        <View style={{ flex: 1 }} />
        {!!goLabel && <Text style={[s.go, { color: v.accent }]}>{goLabel} ›</Text>}
      </TouchableOpacity>

      {/* Matches — las secciones largas se cortan como en el prototipo (más
          de 12 → 8 y «Ver más partidos»). En las gigantes (amistosos: 100+
          partidos el mismo día) cada toque suma 20, no todas de golpe
          (reporte del dueño, 4 jul 2026: la lista inmensa «se llega a ver mal»). */}
      {(league.matches.length > CAP_THRESHOLD
        ? league.matches.slice(0, visibleCount)
        : league.matches
      ).map((match, i, shown) => (
        <MatchCard key={match.id} match={match} onPress={onMatchPress} last={i === shown.length - 1 && shown.length === league.matches.length} />
      ))}
      {league.matches.length > CAP_THRESHOLD && visibleCount < league.matches.length && (
        <TouchableOpacity
          style={[s.showMoreBtn, { borderTopColor: v.border2 }]}
          activeOpacity={0.7}
          onPress={() => setVisibleCount(n => n + CAP_STEP)}
        >
          <Text style={[s.showMoreText, { color: v.accent }]}>
            {t('league.showMoreMatches', { count: league.matches.length - visibleCount })}
          </Text>
        </TouchableOpacity>
      )}
    </Animated.View>
  );
};

const s = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  flag: { fontSize: 16 },
  showMoreBtn: {
    borderTopWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  showMoreText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: lh(12),
  },
  leagueName: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: lh(12),
  },
  go: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  liveText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.72,
    lineHeight: lh(9),
  },
});
