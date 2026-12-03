// ── Team Detail Screen ────────────────────────────────────────────────────────
// Premium national-team page inspired by FotMob + BeSoccer.
// Tabs: Resumen → Partidos → Plantilla → Tabla
// Dark/Light mode. All strings via i18n. Real SportMonks data.
import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { useTabBarScrollProps, reportTabBarScroll } from '../navigation/tabBar';
import {
  View,
  StyleSheet,
  ScrollView,
  Animated,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  PanResponder,
} from 'react-native';
import { Text } from '../ui/Text';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import ViewShot, { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { useTranslation } from 'react-i18next';
import { useThemeColors } from '../theme/useTheme';
import { useDarkMode } from '../contexts/DarkModeContext';
import { useFavorites } from '../contexts/FavoritesContext';
import { useTeamDetail } from '../hooks/useTeamDetail';
import { localDateOf } from '../services/football/base';
import type { PartidosStackParamList } from '../navigation/AppNavigator';
import type { TeamDetailData, SquadPlayer, RecentMatch, FormEntry } from '../hooks/useTeamDetail';
import type { LeagueStanding, Match } from '../data/types';
import { SkeletonTeamDetail } from '../components/Skeleton';
import { BackArrow, ShareIcon } from '../components/NavIcons';
import { translateNationalTeam } from '../utils/nationalTeams';
import { CupBracketView, bracketRoundPillsDragging } from '../components/CupBracketView';
import { useCupBracket } from '../hooks/useCupBracket';
import type { CupTie } from '../services/football/rounds';
import { getLeagueConfig, WORLD_CUP_LEAGUE_ID, type LeagueZone } from '../config/leagues';
import { MODO_RIVAL_ENABLED } from '../config/features';
import { isImageUri } from '../utils/imageUri';

type Props = NativeStackScreenProps<PartidosStackParamList, 'TeamDetail'>;

/** Modo Rival accent — fiery red-orange, distinct from the live red. */
const RIVAL_COLOR = '#FF5630';
type Tab = 'resumen' | 'partidos' | 'plantilla' | 'tabla' | 'bracket';
type MatchFilter = 'all' | 'wc' | 'friendly';

// ── Competition classifier ───────────────────────────────────────────────────
type CompType = 'wc' | 'friendly' | 'other';
interface CompInfo { type: CompType; badge: string; color: string; short: string }

function getCompetitionInfo(leagueName: string): CompInfo {
  const n = leagueName.toLowerCase();
  if (n.includes('world cup') || n.includes('copa del mundo') || n.includes('mundial') || n.includes('fifa wc')) {
    return { type: 'wc', badge: '🏆', color: '#C9A227', short: 'Copa' };
  }
  if (n.includes('friendly') || n.includes('amistoso') || n.includes('nations') || n.includes('naciones')) {
    return { type: 'friendly', badge: '🤝', color: '#8E8E93', short: 'Amistoso' };
  }
  return { type: 'other', badge: '🏟️', color: '#60a5fa', short: leagueName.slice(0, 12) };
}

// ── Date formatter ───────────────────────────────────────────────────────────
function formatMatchDate(dateStr: string, monthsAbbr: string[]): string {
  const [, mm, dd] = dateStr.split('-');
  const month = monthsAbbr[parseInt(mm, 10) - 1] ?? '';
  return `${parseInt(dd, 10)} ${month.toLowerCase()}`;
}

// ── Logo component — graceful fallback ───────────────────────────────────────
const TeamLogo: React.FC<{ uri: string; size: number; radius?: number }> = ({ uri, size, radius }) => {
  const r = radius ?? size / 2;
  if (isImageUri(uri)) {
    return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: r }} />;
  }
  return (
    <View style={{ width: size, height: size, borderRadius: r, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.4 }}>⚽</Text>
    </View>
  );
};

// ── Form badges — score bubbles (new design) ─────────────────────────────────
const FormBadges: React.FC<{ form: FormEntry[]; recentMatches: RecentMatch[] }> = ({ form, recentMatches }) => {
  const colors = { W: '#10b981', D: '#f59e0b', L: '#ef4444' };
  // Score labels of the same matches `form` was built from: the list is
  // chronological, so the five most recent results are its tail.
  const finished = recentMatches.filter(m => m.result !== null).slice(-form.length || -5);
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {form.map((f, i) => {
        const m = finished[i];
        const label = m ? `${m.homeScore}-${m.awayScore}` : f.result;
        return (
          <View key={i} style={{
            minWidth: 32, height: 26, borderRadius: 7,
            backgroundColor: colors[f.result],
            alignItems: 'center', justifyContent: 'center',
            paddingHorizontal: 5,
          }}>
            <Text style={{ fontSize: 10, fontWeight: '800', color: '#fff' }}>{label}</Text>
          </View>
        );
      })}
    </View>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// RESUMEN TAB
// ════════════════════════════════════════════════════════════════════════════

const ResumenTab: React.FC<{ data: TeamDetailData; teamId: number; onSeeFullTable?: () => void }> = ({ data, teamId, onSeeFullTable }) => {
  const { t } = useTranslation();
  const c = useThemeColors();
  const { isDark } = useDarkMode();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const monthsAbbr = t('dates.monthsAbbr', { returnObjects: true }) as string[];

  const textSec = isDark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.45)';
  const cardBg  = c.surface;
  const border  = c.border;

  // Split matches into past / future.
  // PAST = only finished matches (status === 'finished'). A scheduled match
  // whose calendar date is today/yesterday is NOT in the past — it's pending
  // and belongs in "Próximo Partido". Previously this used `m.date <= today`
  // which mis-classified today's upcoming fixtures (e.g. Mexico vs Ghana
  // playing today at 20:00 was shown as "Último Partido").
  // The device's day, like the match dates (a UTC "today" is already tomorrow
  // on a Mexican evening and hid tonight's match from "Próximo partido").
  const today = localDateOf(Math.floor(Date.now() / 1000));
  const pastMatches = data.recentMatches.filter(m => m.isFinished);
  // The list is chronological (whole season): the last played match is its tail.
  const lastMatch   = pastMatches[pastMatches.length - 1] ?? null;

  // Nearest upcoming: filter raw recentMatches for non-finished, sort ASC.
  const upcomingSorted = data.recentMatches
    .filter(m => !m.isFinished && m.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const nextUp = upcomingSorted[0] ?? null;

  // Standings: decide between group-based view (WC, group-stage cups) and
  // single-table view (domestic leagues). For group-based competitions we
  // show the team's group with WC zone semantics. For single-table leagues
  // we show a 5-row window centered on the team's position and use the
  // league's own zone config (Champions League / Descenso / Liguilla / etc.)
  // from src/config/leagues.ts.
  const teamStanding = data.teamStanding;
  const teamLeagueConfig = getLeagueConfig(data.info.leagueId);
  const isGroupBased = (teamStanding?.groupId ?? null) !== null;
  const leagueZones = teamLeagueConfig?.zones;

  // Group filter + position renumber (1..N within the group). SportMonks
  // returns global standings positions (e.g. Colombia at #44 across all 48
  // WC teams) — useless inside a 4-team group. Sort by the global position
  // (which already encodes pts → GD → GF tie-breakers) then renumber.
  const groupStandings = useMemo(() => {
    if (!teamStanding?.groupId) return [];
    return data.standings
      .filter(s => s.groupId === teamStanding.groupId)
      .sort((a, b) => a.position - b.position)
      .map((s, i) => ({ ...s, position: i + 1 }));
  }, [data.standings, teamStanding]);

  // Compute a window of standings centered around the team's position for
  // single-table leagues. Returns 5 entries clamped to the table bounds.
  const tableWindow = useMemo(() => {
    if (isGroupBased || data.standings.length === 0) return [];
    const sorted = [...data.standings].sort((a, b) => a.position - b.position);
    const teamIdx = sorted.findIndex(s => s.team.id === String(teamId));
    if (teamIdx < 0) return sorted.slice(0, 5);
    const start = Math.max(0, Math.min(teamIdx - 2, sorted.length - 5));
    return sorted.slice(start, start + 5);
  }, [data.standings, teamId, isGroupBased]);

  // Resolve a zone color for a given position using either WC semantics
  // (group-based) or the league's configured zones (single-table).
  const getZoneColorForPosition = (position: number, groupSize: number): string => {
    if (isGroupBased) {
      // WC group: 1-2 advance, 3 best 3rd, 4 eliminated
      if (position <= 2) return c.accent;
      if (position === 3 && groupSize >= 4) return '#f59e0b';
      if (position === groupSize) return '#ef4444';
      return 'transparent';
    }
    if (!leagueZones) return 'transparent';
    for (const z of leagueZones) {
      if (position >= z.from && position <= z.to) return z.color;
    }
    return 'transparent';
  };

  // Coach
  const { coach, coachImage, coachAge } = data.info;

  // Navigate to match detail
  const goToMatch = useCallback((m: RecentMatch) => {
    // The calendar row carries the full match (right competition, status,
    // season); the rebuilt stub is only a fallback.
    const match: Match = m.match ?? {
      id: String(m.id),
      homeTeam: { id: String(m.homeId), name: m.homeName, shortName: m.homeShort, logo: m.homeLogo },
      awayTeam: { id: String(m.awayId), name: m.awayName, shortName: m.awayShort, logo: m.awayLogo },
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      status: m.isFinished ? 'finished' : 'scheduled',
      time: m.isFinished ? 'FT' : '',
      league: m.league || data.info.leagueName,
      leagueId: String(data.info.leagueId),
      date: m.date,
    };
    navigation.navigate('MatchDetail', { match });
  }, [navigation, data.info]);

  // ── Match card (last or next) ────────────────────────────────────────────
  const MatchCard: React.FC<{ match: RecentMatch; isNext?: boolean }> = ({ match, isNext }) => {
    const comp = getCompetitionInfo(match.league);
    const dateStr = formatMatchDate(match.date, monthsAbbr);
    // `match.result` (W/D/L pill) intentionally not rendered — the score
    // already conveys win/draw/loss to the user.

    return (
      <TouchableOpacity
        onPress={() => goToMatch(match)}
        activeOpacity={0.75}
        style={[rs.matchCard, { backgroundColor: cardBg, borderColor: border }]}
      >
        {/* Competition badge */}
        <View style={rs.matchCardTop}>
          <View style={[rs.compBadge, { backgroundColor: comp.color + '22' }]}>
            <Text style={[rs.compBadgeText, { color: comp.color }]}>{comp.badge} {comp.short}</Text>
          </View>
          <Text style={[rs.matchDateText, { color: textSec }]}>{dateStr}</Text>
        </View>

        {/* Teams + score — score aligned to logo height (bottom row) */}
        <View style={rs.matchTeamsRow}>
          {/* Home */}
          <View style={[rs.matchTeamBlock, { alignItems: 'flex-end' }]}>
            <Text style={[rs.matchTeamName, { color: c.textPrimary }]} numberOfLines={1}>{translateNationalTeam(match.homeName)}</Text>
            <TeamLogo uri={match.homeLogo} size={40} radius={6} />
          </View>

          {/* Score or VS — paddingTop pushes score down to logo level */}
          <View style={rs.scoreBlock}>
            {match.isFinished ? (
              <View style={rs.scoreRow}>
                <Text style={[rs.scoreBig, { color: c.textPrimary }]}>{match.homeScore}</Text>
                <Text style={[rs.scoreSep, { color: textSec }]}>–</Text>
                <Text style={[rs.scoreBig, { color: c.textPrimary }]}>{match.awayScore}</Text>
              </View>
            ) : (
              <Text style={[rs.scoreVS, { color: textSec }]}>VS</Text>
            )}
          </View>

          {/* Away */}
          <View style={[rs.matchTeamBlock, { alignItems: 'flex-start' }]}>
            <Text style={[rs.matchTeamName, { color: c.textPrimary }]} numberOfLines={1}>{translateNationalTeam(match.awayName)}</Text>
            <TeamLogo uri={match.awayLogo} size={40} radius={6} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // ── Mini standings table ─────────────────────────────────────────────────
  // Group-based competitions (Mundial, group-stage cups) → shows the team's
  // group with WC zone semantics (avanza / mejor 3ro / eliminado).
  // Single-table leagues (Liga MX, Premier League, etc.) → shows a 5-row
  // window centered on the team's position, with zone colors and a legend
  // pulled from the league's `zones` config in src/config/leagues.ts.
  // Falls back to top-5 if the team's position isn't found in standings.
  const MiniGroupTable: React.FC = () => {
    // Tappable wrapper that takes the user to the full Tabla tab.
    const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
      <TouchableOpacity activeOpacity={0.7} onPress={onSeeFullTable} disabled={!onSeeFullTable}>
        {children}
      </TouchableOpacity>
    );

    if (isGroupBased) {
      // ── WC / group-stage cup branch ──
      if (groupStandings.length === 0) return null;
      const firstStanding = groupStandings[0];
      const groupName = (firstStanding as any).group_name ?? (firstStanding as any).groupName ?? '';
      const letter = groupName.replace(/[^A-Z]/gi, '').toUpperCase().slice(-1) || '';
      const rows = groupStandings.slice(0, 4);
      const groupSize = groupStandings.length;
      return (
        <Wrapper>
          <View style={[rs.sectionCard, { backgroundColor: cardBg, borderColor: border }]}>
            <View style={rs.sectionHeader}>
              <Text style={[rs.sectionTitle, { color: c.textPrimary }]}>{t('team.groupIn')}</Text>
              {letter ? <Text style={[rs.sectionBadge, { color: c.accent }]}>GRUPO {letter}</Text> : null}
            </View>
            <StandingsHeaderRow />
            {rows.map(s => (
              <StandingsRow
                key={s.team.id}
                s={s}
                zoneColor={getZoneColorForPosition(s.position, groupSize)}
              />
            ))}
            {/* WC zone legend */}
            <View style={[rs.zoneLegend, { borderTopColor: border }]}>
              <LegendItem color={c.accent}  label={t('team.advanceZone')} />
              <LegendItem color='#f59e0b'   label={t('team.bestThirdZone')} />
              <LegendItem color='#ef4444'   label={t('team.eliminatedZone')} />
            </View>
            {/* Tap hint */}
            {onSeeFullTable && (
              <View style={[rs.seeFullRow, { borderTopColor: border }]}>
                <Text style={[rs.seeFullText, { color: c.accent }]}>{t('team.seeFullTable')} ›</Text>
              </View>
            )}
          </View>
        </Wrapper>
      );
    }

    // ── Single-table league branch ──
    if (tableWindow.length === 0) return null;
    const groupSize = data.standings.length; // for relegation detection
    // Only show the zones that touch the visible window OR are relegation
    // (relegation is contextually important even if outside the window when
    // the team is near the bottom). For simplicity show ALL configured zones
    // — the legend educates the user about the rules of THEIR league.
    return (
      <Wrapper>
        <View style={[rs.sectionCard, { backgroundColor: cardBg, borderColor: border }]}>
          <View style={rs.sectionHeader}>
            <Text style={[rs.sectionTitle, { color: c.textPrimary }]}>
              {t('team.tournamentPosition')}
            </Text>
            {teamStanding ? (
              <Text style={[rs.sectionBadge, { color: c.accent }]}>
                #{teamStanding.position}
              </Text>
            ) : null}
          </View>
          <StandingsHeaderRow />
          {tableWindow.map(s => (
            <StandingsRow
              key={s.team.id}
              s={s}
              zoneColor={getZoneColorForPosition(s.position, groupSize)}
            />
          ))}
          {/* League-specific zone legend (if configured) */}
          {leagueZones && leagueZones.length > 0 && (
            <View style={[rs.zoneLegend, { borderTopColor: border }]}>
              {leagueZones.map(z => (
                <LegendItem key={z.label} color={z.color} label={z.label} />
              ))}
            </View>
          )}
          {/* Tap hint */}
          {onSeeFullTable && (
            <View style={[rs.seeFullRow, { borderTopColor: border }]}>
              <Text style={[rs.seeFullText, { color: c.accent }]}>{t('team.seeFullTable')} ›</Text>
            </View>
          )}
        </View>
      </Wrapper>
    );
  };

  // ── Standings row helpers (reused by group + single-table branches) ──────
  const StandingsHeaderRow: React.FC = () => (
    <View style={[rs.tableHeaderRow, { borderBottomColor: border }]}>
      <Text style={[rs.thPos, { color: textSec }]}>#</Text>
      <Text style={[rs.thTeam, { color: textSec }]}>{t('team.squadTab')}</Text>
      <Text style={[rs.thStat, { color: textSec }]}>J</Text>
      <Text style={[rs.thStat, { color: textSec }]}>G</Text>
      <Text style={[rs.thStat, { color: textSec }]}>E</Text>
      <Text style={[rs.thStat, { color: textSec }]}>P</Text>
      <Text style={[rs.thPts, { color: textSec }]}>PTS</Text>
    </View>
  );

  const StandingsRow: React.FC<{ s: LeagueStanding; zoneColor: string }> = ({ s, zoneColor }) => {
    const isCurrentTeam = s.team.id === String(teamId);
    const rowBg = isCurrentTeam ? (c.accent + '18') : 'transparent';
    return (
      <View style={[rs.tableRow, { backgroundColor: rowBg, borderTopColor: border }]}>
        <View style={[rs.zoneBar, { backgroundColor: zoneColor }]} />
        <Text style={[rs.tdPos, { color: c.textPrimary, fontWeight: isCurrentTeam ? '800' : '500' }]}>
          {s.position}
        </Text>
        <View style={rs.tdTeamCell}>
          {isImageUri(s.team.logo)
            ? <Image source={{ uri: s.team.logo }} style={rs.miniLogo} />
            : <View style={[rs.miniLogo, { backgroundColor: 'rgba(255,255,255,0.08)' }]} />
          }
          <Text
            style={[rs.tdTeamName, { color: c.textPrimary, fontWeight: isCurrentTeam ? '700' : '400' }]}
            numberOfLines={1}
          >
            {translateNationalTeam(s.team.name)}
          </Text>
        </View>
        <Text style={[rs.tdStat, { color: textSec }]}>{s.played}</Text>
        <Text style={[rs.tdStat, { color: textSec }]}>{s.won}</Text>
        <Text style={[rs.tdStat, { color: textSec }]}>{s.drawn}</Text>
        <Text style={[rs.tdStat, { color: textSec }]}>{s.lost}</Text>
        <Text style={[rs.tdPts, { color: c.textPrimary, fontWeight: isCurrentTeam ? '800' : '600' }]}>
          {s.points}
        </Text>
      </View>
    );
  };

  const LegendItem: React.FC<{ color: string; label: string }> = ({ color, label }) => (
    <View style={rs.legendItem}>
      <View style={[rs.legendDot, { backgroundColor: color }]} />
      <Text style={[rs.legendText, { color: textSec }]}>{label}</Text>
    </View>
  );

  // ── Coach card ──────────────────────────────────────────────────────────
  const CoachCard: React.FC = () => {
    if (!coach) return null;
    return (
      <View style={[rs.sectionCard, { backgroundColor: cardBg, borderColor: border }]}>
        <View style={rs.sectionHeader}>
          <Text style={[rs.sectionTitle, { color: c.textPrimary }]}>{t('team.coachLabel')}</Text>
        </View>
        <View style={rs.coachRow}>
          {isImageUri(coachImage) ? (
            <Image source={{ uri: coachImage }} style={rs.coachImg} />
          ) : (
            <View style={[rs.coachImg, { backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' }]}>
              <Text style={{ fontSize: 22 }}>👨‍💼</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={[rs.coachName, { color: c.textPrimary }]}>{coach}</Text>
            {coachAge > 0 && (
              <Text style={[rs.coachMeta, { color: textSec }]}>{t('team.coachAge', { age: coachAge })}</Text>
            )}
          </View>
        </View>
      </View>
    );
  };

  // ── Info card ───────────────────────────────────────────────────────────
  const InfoCard: React.FC = () => (
    <View style={[rs.sectionCard, { backgroundColor: cardBg, borderColor: border }]}>
      {/* Stadium photo header */}
      {data.info.venueImage ? (
        <Image
          source={{ uri: data.info.venueImage }}
          style={rs.venueImage}
          contentFit="cover"
        />
      ) : null}
      <View style={rs.sectionHeader}>
        <Text style={[rs.sectionTitle, { color: c.textPrimary }]}>{t('team.info')}</Text>
      </View>
      {data.info.country ? (
        <View style={[rs.infoRow, { borderTopColor: border }]}>
          <Text style={[rs.infoLabel, { color: textSec }]}>{t('team.country')}</Text>
          <Text style={[rs.infoValue, { color: c.textPrimary }]}>{data.info.country}</Text>
        </View>
      ) : null}
      {data.info.founded > 0 && (
        <View style={[rs.infoRow, { borderTopColor: border }]}>
          <Text style={[rs.infoLabel, { color: textSec }]}>{t('team.founded')}</Text>
          <Text style={[rs.infoValue, { color: c.textPrimary }]}>{data.info.founded}</Text>
        </View>
      )}
      {data.info.venueName ? (
        <View style={[rs.infoRow, { borderTopColor: border }]}>
          <Text style={[rs.infoLabel, { color: textSec }]}>{t('team.stadium')}</Text>
          <Text style={[rs.infoValue, { color: c.textPrimary }]}>{data.info.venueName}</Text>
        </View>
      ) : null}
      {data.info.venueCapacity > 0 ? (
        <View style={[rs.infoRow, { borderTopColor: border }]}>
          <Text style={[rs.infoLabel, { color: textSec }]}>{t('team.capacity')}</Text>
          <Text style={[rs.infoValue, { color: c.textPrimary }]}>{data.info.venueCapacity.toLocaleString()}</Text>
        </View>
      ) : null}
      {data.info.leagueName ? (
        <View style={[rs.infoRow, { borderTopColor: border }]}>
          <Text style={[rs.infoLabel, { color: textSec }]}>{t('team.league')}</Text>
          <Text style={[rs.infoValue, { color: c.textPrimary }]}>{data.info.leagueName}</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={rs.container}>
      {/* Last match */}
      {lastMatch && (
        <>
          <Text style={[rs.sectionLabel, { color: textSec }]}>{t('team.lastMatch')}</Text>
          <MatchCard match={lastMatch} />
        </>
      )}

      {/* Next match */}
      {nextUp && (
        <>
          <Text style={[rs.sectionLabel, { color: textSec }]}>{t('team.nextMatch')}</Text>
          <MatchCard match={nextUp} isNext />
        </>
      )}

      {/* Recent form */}
      {data.form.length > 0 && (
        <View style={[rs.sectionCard, { backgroundColor: cardBg, borderColor: border }]}>
          <View style={rs.sectionHeader}>
            <Text style={[rs.sectionTitle, { color: c.textPrimary }]}>{t('team.recentForm')}</Text>
            <Text style={[rs.sectionHint, { color: textSec }]}>últimos {data.form.length}</Text>
          </View>
          <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
            <FormBadges form={data.form} recentMatches={data.recentMatches} />
          </View>
        </View>
      )}

      {/* Mini group table */}
      <MiniGroupTable />

      {/* Coach */}
      <CoachCard />

      {/* Info */}
      <InfoCard />

      <View style={{ height: 24 }} />
    </View>
  );
};

// Resumen styles
const rs = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  sectionLabel: {
    fontSize: 11, fontWeight: '700', letterSpacing: 1,
    textTransform: 'uppercase', marginBottom: -4,
  },
  sectionCard: {
    borderRadius: 14, borderWidth: 1, overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 12,
  },
  sectionTitle: { fontSize: 13, fontWeight: '700', letterSpacing: 0.3 },
  sectionBadge: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  sectionHint: { fontSize: 11 },

  // Match card
  matchCard: {
    borderRadius: 14, borderWidth: 1, overflow: 'hidden',
    paddingHorizontal: 12, paddingVertical: 12,
  },
  matchCardTop: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 10,
  },
  compBadge: {
    borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3,
  },
  compBadgeText: { fontSize: 10, fontWeight: '700' },
  matchDateText: { fontSize: 11 },
  matchTeamsRow: {
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between',
  },
  matchTeamBlock: {
    flex: 1, gap: 6, alignItems: 'center',
  },
  matchTeamName: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  // Bottom-aligned so the score sits visually between the two logos rather
  // than higher up next to the team names.
  scoreBlock: {
    alignItems: 'center', paddingHorizontal: 10, minWidth: 80,
    paddingBottom: 4,
  },
  // Inline row so "3 — 3" reads left-to-right instead of stacking vertically
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scoreBig: { fontSize: 28, fontWeight: '800', lineHeight: 32 },
  scoreSep: { fontSize: 22, fontWeight: '300', lineHeight: 32, marginHorizontal: 2 },
  scoreVS: { fontSize: 18, fontWeight: '800' },
  resultPill: {
    paddingHorizontal: 10, paddingVertical: 2, borderRadius: 8, marginTop: 2,
  },
  resultPillText: { fontSize: 10, fontWeight: '800', color: '#fff' },

  // Mini group table
  tableHeaderRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 6,
    borderBottomWidth: 1,
  },
  tableRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    position: 'relative',
  },
  zoneBar: { width: 3, height: 26, borderRadius: 2, marginRight: 8 },
  thPos:  { width: 20, fontSize: 9, fontWeight: '700', textAlign: 'center' },
  thTeam: { flex: 1, fontSize: 9, fontWeight: '700', paddingLeft: 8 },
  thStat: { width: 22, fontSize: 9, fontWeight: '700', textAlign: 'center' },
  thPts:  { width: 30, fontSize: 9, fontWeight: '700', textAlign: 'center' },
  tdPos:  { width: 20, fontSize: 12, textAlign: 'center' },
  tdTeamCell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7 },
  // Square-with-soft-corners frame. Previously borderRadius:10 → perfect
  // circle, which made some sources (e.g. flag PNGs with full-bleed colour)
  // look like rectangles while others (e.g. round federation crests) looked
  // distinctly circular. A small radius gives every team — flag or crest —
  // the same visual shape: a small rounded square.
  miniLogo: { width: 20, height: 20, borderRadius: 3 },
  tdTeamName: { fontSize: 12, flex: 1 },
  tdStat: { width: 22, fontSize: 11, textAlign: 'center' },
  tdPts:  { width: 30, fontSize: 13, textAlign: 'center' },
  zoneLegend: {
    flexDirection: 'row', gap: 14,
    paddingHorizontal: 14, paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontSize: 10 },
  seeFullRow: {
    paddingHorizontal: 14, paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  seeFullText: { fontSize: 12, fontWeight: '600' },

  // Coach
  coachRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 14, paddingBottom: 14,
  },
  coachImg: { width: 52, height: 52, borderRadius: 26 },
  coachName: { fontSize: 15, fontWeight: '700' },
  coachMeta: { fontSize: 12, marginTop: 2 },

  // Info rows
  venueImage: { width: '100%', height: 160 },
  infoRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  infoLabel: { fontSize: 13 },
  infoValue: { fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right' },
});

// ════════════════════════════════════════════════════════════════════════════
// PARTIDOS TAB
// ════════════════════════════════════════════════════════════════════════════

const PartidosTab: React.FC<{
  data: TeamDetailData;
  teamId: number;
  /** Reporta la Y (dentro del tab) de la sección PRÓXIMOS para que el padre
   *  ancle el scroll en "hoy" — mismo patrón FotMob que el calendario del
   *  Mundial: pasados arriba (scroll hacia arriba), próximos a la vista. */
  onUpcomingLayout?: (y: number) => void;
}> = ({ data, teamId, onUpcomingLayout }) => {
  const { t } = useTranslation();
  const c = useThemeColors();
  const { isDark } = useDarkMode();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const monthsAbbr = t('dates.monthsAbbr', { returnObjects: true }) as string[];

  const textSec = isDark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.45)';
  const cardBg  = c.surface;
  const border  = c.border;
  const today   = localDateOf(Math.floor(Date.now() / 1000));

  // data.recentMatches ya viene CRONOLÓGICO (pasados → temporada completa de
  // próximos, todas las competencias). Sin chips de filtro: cada fila muestra
  // su propia competencia (feedback dueño 11-jul-2026).
  const upcoming = data.recentMatches.filter(m => !m.isFinished && m.date >= today);
  // Results: most recent first.
  const previous = data.recentMatches.filter(m => m.isFinished || m.date < today).reverse();

  const goToMatch = useCallback((m: RecentMatch) => {
    // The calendar row carries the full match (right competition, status,
    // season); the rebuilt stub is only a fallback.
    const match: Match = m.match ?? {
      id: String(m.id),
      homeTeam: { id: String(m.homeId), name: m.homeName, shortName: m.homeShort, logo: m.homeLogo },
      awayTeam: { id: String(m.awayId), name: m.awayName, shortName: m.awayShort, logo: m.awayLogo },
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      status: m.isFinished ? 'finished' : 'scheduled',
      time: m.isFinished ? 'FT' : '',
      league: m.league || data.info.leagueName,
      leagueId: String(data.info.leagueId),
      date: m.date,
    };
    navigation.navigate('MatchDetail', { match });
  }, [navigation, data.info]);

  // ── Match row ─────────────────────────────────────────────────────────
  const MatchRow: React.FC<{ m: RecentMatch }> = ({ m }) => {
    const comp = getCompetitionInfo(m.league);
    const dateStr = formatMatchDate(m.date, monthsAbbr);
    const result = m.result;
    const resultColor = result === 'W' ? '#10b981' : result === 'L' ? '#ef4444' : '#f59e0b';
    const isCurrentHome = m.homeId === teamId;

    return (
      <TouchableOpacity
        onPress={() => goToMatch(m)}
        activeOpacity={0.7}
        style={[pt.matchRow, { borderTopColor: border }]}
      >
        {/* Date + competencia (nombre visible, no solo el punto de color) */}
        <View style={pt.matchDateCol}>
          <Text style={[pt.matchDate, { color: textSec }]}>{dateStr}</Text>
          <View style={pt.compLine}>
            <View style={[pt.compDot, { backgroundColor: comp.color }]} />
            <Text style={[pt.compName, { color: textSec }]} numberOfLines={1}>
              {m.league}
            </Text>
          </View>
        </View>

        {/* Teams */}
        <View style={pt.teamsCol}>
          {/* Home */}
          <View style={pt.teamLine}>
            <TeamLogo uri={m.homeLogo} size={20} />
            <Text
              style={[pt.teamName, { color: c.textPrimary, fontWeight: isCurrentHome ? '700' : '400' }]}
              numberOfLines={1}
            >
              {translateNationalTeam(m.homeName)}
            </Text>
          </View>
          {/* Away */}
          <View style={pt.teamLine}>
            <TeamLogo uri={m.awayLogo} size={20} />
            <Text
              style={[pt.teamName, { color: c.textPrimary, fontWeight: !isCurrentHome ? '700' : '400' }]}
              numberOfLines={1}
            >
              {translateNationalTeam(m.awayName)}
            </Text>
          </View>
        </View>

        {/* Score or time */}
        <View style={pt.scoreCol}>
          {m.isFinished ? (
            <>
              <Text style={[pt.scoreNum, { color: c.textPrimary }]}>{m.homeScore}</Text>
              <Text style={[pt.scoreNum, { color: c.textPrimary }]}>{m.awayScore}</Text>
            </>
          ) : (
            <>
              <Text style={[pt.scoreNum, { color: textSec }]}>–</Text>
              <Text style={[pt.scoreNum, { color: textSec }]}>–</Text>
            </>
          )}
        </View>

        {/* Result badge */}
        <View style={pt.resultCol}>
          {result ? (
            <View style={[pt.resultBadge, { backgroundColor: resultColor }]}>
              <Text style={pt.resultBadgeText}>{t(`team.formLabels.${result}`)}</Text>
            </View>
          ) : (
            <View style={[pt.resultBadge, { backgroundColor: 'transparent' }]} />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={pt.container}>
      {/* Cronológico estilo Mundial: ANTERIORES arriba (scroll hacia arriba
          para verlos), PRÓXIMOS anclados a la vista al abrir el tab. */}
      {previous.length > 0 && (
        <View style={[pt.section, { backgroundColor: cardBg, borderColor: border }]}>
          <Text style={[pt.sectionLabel, { color: textSec }]}>{t('team.previous')}</Text>
          {previous.map(m => <MatchRow key={m.id} m={m} />)}
        </View>
      )}

      {/* Próximos — onLayout reporta la Y para el auto-anclaje del padre */}
      {upcoming.length > 0 && (
        <View
          style={[pt.section, { backgroundColor: cardBg, borderColor: border, marginTop: 10 }]}
          onLayout={e => onUpcomingLayout?.(e.nativeEvent.layout.y)}
        >
          <Text style={[pt.sectionLabel, { color: textSec }]}>{t('team.upcomingSection')}</Text>
          {upcoming.map(m => <MatchRow key={m.id} m={m} />)}
        </View>
      )}

      {upcoming.length === 0 && (
        <View style={[pt.emptyBox, { borderColor: border, marginTop: 10 }]}>
          <Text style={[pt.emptyText, { color: textSec }]}>{t('team.noUpcoming')}</Text>
        </View>
      )}

      {previous.length === 0 && upcoming.length === 0 && (
        <View style={[pt.emptyBox, { borderColor: border, marginTop: 10 }]}>
          <Text style={[pt.emptyText, { color: textSec }]}>{t('team.noRecent')}</Text>
        </View>
      )}

      <View style={{ height: 24 }} />
    </View>
  );
};

const pt = StyleSheet.create({
  container: { paddingTop: 4 },
  section: {
    borderRadius: 14, borderWidth: 1, overflow: 'hidden',
    marginHorizontal: 16,
  },
  sectionLabel: {
    fontSize: 11, fontWeight: '700', letterSpacing: 1,
    paddingHorizontal: 14, paddingVertical: 10,
    textTransform: 'uppercase',
  },
  emptyBox: {
    marginHorizontal: 16, borderRadius: 14, borderWidth: 1,
    paddingVertical: 28, alignItems: 'center',
  },
  emptyText: { fontSize: 13 },
  matchRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  matchDateCol: { width: 74, alignItems: 'flex-start', gap: 3 },
  matchDate: { fontSize: 10, fontWeight: '600' },
  compLine: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: 74 },
  compName: { fontSize: 9, flexShrink: 1 },
  compDot: { width: 6, height: 6, borderRadius: 3 },
  teamsCol: { flex: 1, gap: 4 },
  teamLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  teamName: { fontSize: 13, flex: 1 },
  scoreCol: { width: 24, alignItems: 'center', gap: 3 },
  scoreNum: { fontSize: 13, fontWeight: '700' },
  resultCol: { width: 26, alignItems: 'center' },
  resultBadge: {
    width: 22, height: 22, borderRadius: 6,
    alignItems: 'center', justifyContent: 'center',
  },
  resultBadgeText: { fontSize: 10, fontWeight: '800', color: '#fff' },
});

// ════════════════════════════════════════════════════════════════════════════
// PLANTILLA TAB
// ════════════════════════════════════════════════════════════════════════════

const PlantillaTab: React.FC<{ data: TeamDetailData }> = ({ data }) => {
  const { t } = useTranslation();
  const c = useThemeColors();
  const { isDark } = useDarkMode();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();

  const textSec = isDark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.45)';
  const cardBg  = c.surface;
  const border  = c.border;

  const { squad, info } = data;

  // Average age
  const avgAge = useMemo(() => {
    const ages = squad.filter(p => p.age > 0).map(p => p.age);
    if (ages.length === 0) return 0;
    return Math.round(ages.reduce((a, b) => a + b, 0) / ages.length * 10) / 10;
  }, [squad]);

  // Group by position
  const grouped = useMemo(() => {
    const groups: Record<string, { posId: number; label: string; players: SquadPlayer[] }> = {
      POR: { posId: 24, label: t('team.positions.goalkeepers'), players: [] },
      DEF: { posId: 25, label: t('team.positions.defenders'),   players: [] },
      MED: { posId: 26, label: t('team.positions.midfielders'), players: [] },
      DEL: { posId: 27, label: t('team.positions.forwards'),    players: [] },
      JUG: { posId: 99, label: 'Otros',                          players: [] },
    };
    squad.forEach(p => {
      const key = p.position in groups ? p.position : 'JUG';
      groups[key].players.push(p);
    });
    return Object.entries(groups)
      .filter(([, v]) => v.players.length > 0)
      .sort(([, a], [, b]) => a.posId - b.posId);
  }, [squad, t]);

  const goToPlayer = useCallback((p: SquadPlayer) => {
    navigation.navigate('PlayerDetail', {
      playerId: p.playerId,
      playerName: p.displayName || p.name,
      playerImage: p.image,
    });
  }, [navigation]);

  // ── Player row ──────────────────────────────────────────────────────────
  const PlayerRow: React.FC<{ player: SquadPlayer; borderTop: boolean }> = ({ player, borderTop }) => (
    <TouchableOpacity
      onPress={() => goToPlayer(player)}
      activeOpacity={0.7}
      style={[pl.playerRow, borderTop && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: border }]}
    >
      {/* Jersey number */}
      <View style={[pl.jerseyBadge, { backgroundColor: c.accent + '20' }]}>
        <Text style={[pl.jerseyNum, { color: c.accent }]}>{player.number > 0 ? player.number : '–'}</Text>
      </View>

      {/* Photo */}
      {isImageUri(player.image) ? (
        <Image source={{ uri: player.image }} style={pl.playerImg} />
      ) : (
        <View style={[pl.playerImg, { backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={{ fontSize: 16 }}>👤</Text>
        </View>
      )}

      {/* Name + club */}
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={[pl.playerName, { color: c.textPrimary }]} numberOfLines={1}>
            {player.displayName || player.name}
          </Text>
          {player.isCaptain && (
            <View style={[pl.captainBadge, { backgroundColor: '#C9A227' }]}>
              <Text style={pl.captainText}>C</Text>
            </View>
          )}
        </View>
        {player.clubName ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
            {isImageUri(player.clubLogo) && (
              <Image source={{ uri: player.clubLogo }} style={pl.clubLogo} />
            )}
            <Text style={[pl.clubName, { color: textSec }]} numberOfLines={1}>{player.clubName}</Text>
          </View>
        ) : null}
      </View>

      {/* Age + DOB */}
      {player.age > 0 && (
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[pl.ageText, { color: c.textPrimary }]}>{player.age}</Text>
          {player.dateOfBirth ? (
            <Text style={[pl.dobText, { color: textSec }]}>
              {new Date(player.dateOfBirth).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })}
            </Text>
          ) : null}
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={pl.container}>
      {/* Coach card */}
      {info.coach ? (
        <View style={[pl.coachCard, { backgroundColor: cardBg, borderColor: border }]}>
          <View style={pl.coachInner}>
            {isImageUri(info.coachImage) ? (
              <Image source={{ uri: info.coachImage }} style={pl.coachImg} />
            ) : (
              <View style={[pl.coachImg, { backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' }]}>
                <Text style={{ fontSize: 20 }}>👨‍💼</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={[pl.coachRole, { color: textSec }]}>{t('team.coachLabel').toUpperCase()}</Text>
              <Text style={[pl.coachName, { color: c.textPrimary }]}>{info.coach}</Text>
              {info.coachAge > 0 && (
                <Text style={[pl.coachAge, { color: textSec }]}>{t('team.coachAge', { age: info.coachAge })}</Text>
              )}
            </View>
          </View>
        </View>
      ) : null}

      {/* Squad summary */}
      <Text style={[pl.squadSummary, { color: textSec }]}>
        {t('team.playerCount', { count: squad.length })}
        {avgAge > 0 ? `  ·  ${t('team.avgAge')}: ${avgAge}` : ''}
      </Text>

      {/* Groups */}
      {grouped.map(([key, group]) => (
        <View key={key} style={[pl.positionGroup, { backgroundColor: cardBg, borderColor: border }]}>
          <View style={pl.posHeaderRow}>
            <View style={[pl.posAccent, { backgroundColor: c.accent }]} />
            <Text style={[pl.posHeader, { color: c.textPrimary }]}>{group.label}</Text>
            <Text style={[pl.posCount, { color: textSec }]}>{group.players.length}</Text>
          </View>
          {group.players.map((p, idx) => (
            <PlayerRow key={p.id} player={p} borderTop={idx > 0} />
          ))}
        </View>
      ))}

      <View style={{ height: 24 }} />
    </View>
  );
};

const pl = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  coachCard: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  coachInner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 14,
  },
  coachImg: { width: 52, height: 52, borderRadius: 26 },
  coachRole: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  coachName: { fontSize: 16, fontWeight: '700', marginTop: 1 },
  coachAge: { fontSize: 12, marginTop: 2 },
  squadSummary: { fontSize: 12, paddingHorizontal: 2 },
  positionGroup: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  posHeaderRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14, paddingVertical: 10,
  },
  posAccent: { width: 3, height: 16, borderRadius: 2 },
  posHeader: { flex: 1, fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  posCount: { fontSize: 12 },
  playerRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 9,
    gap: 10,
  },
  jerseyBadge: {
    width: 32, height: 32, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center',
  },
  jerseyNum: { fontSize: 12, fontWeight: '800' },
  playerImg: { width: 38, height: 38, borderRadius: 19 },
  playerName: { fontSize: 14, fontWeight: '600' },
  captainBadge: {
    width: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center',
  },
  captainText: { fontSize: 9, fontWeight: '900', color: '#111' },
  clubLogo: { width: 14, height: 14, borderRadius: 7 },
  clubName: { fontSize: 11 },
  ageText: { fontSize: 13, textAlign: 'right', fontWeight: '600' },
  dobText: { fontSize: 10, textAlign: 'right', marginTop: 1 },
});

// ════════════════════════════════════════════════════════════════════════════
// TABLA TAB
// ════════════════════════════════════════════════════════════════════════════

/**
 * Zone-color resolution. Two flavours:
 *   • group-based (WC, group-stage cups): top 2 advance, 3rd "mejor 3ro",
 *     last position eliminated.
 *   • single-table league: read zones from the league's config in
 *     src/config/leagues.ts (Champions League / Descenso / Liguilla / etc.).
 *     Position outside any zone returns 'transparent'.
 */
function resolveZoneColor(
  position: number,
  groupSize: number,
  opts: { isGroupBased: boolean; zones?: LeagueZone[]; accentColor: string },
): string {
  if (opts.isGroupBased) {
    if (position <= 2)                      return opts.accentColor;
    if (position === 3 && groupSize >= 4)   return '#f59e0b';
    if (position === groupSize)             return '#ef4444';
    return 'transparent';
  }
  if (!opts.zones) return 'transparent';
  for (const z of opts.zones) {
    if (position >= z.from && position <= z.to) return z.color;
  }
  return 'transparent';
}

// Single standings card — used for both WC groups AND single-table leagues.
// Behaviour driven by `isGroupBased` + `zones`.
const GroupCard: React.FC<{
  rows: LeagueStanding[];
  letter: string;
  teamId: number;
  isMyGroup: boolean;
  cardBg: string;
  border: string;
  textSec: string;
  accentColor: string;
  textPrimary: string;
  compact?: boolean;
  shareRef?: React.RefObject<any>;
  /** True for group-based competitions (WC, group-stage cups). */
  isGroupBased: boolean;
  /** League-specific zones from config/leagues.ts. Used only when !isGroupBased. */
  zones?: LeagueZone[];
  /** Optional title override — defaults to "GRUPO X" / "Clasificación". */
  titleOverride?: string;
}> = ({ rows, letter, teamId, isMyGroup, cardBg, border, textSec, accentColor, textPrimary, compact, shareRef, isGroupBased, zones, titleOverride }) => {
  const { t } = useTranslation();
  const rowH = compact ? 7 : 10;
  const groupSize = rows.length;

  // Legend items: WC labels for groups, league zones for single-table leagues.
  const legendItems: Array<{ color: string; label: string }> = isGroupBased
    ? [
        { color: accentColor, label: t('team.advanceZone') },
        { color: '#f59e0b',   label: t('team.bestThirdZone') },
        { color: '#ef4444',   label: t('team.eliminatedZone') },
      ]
    : (zones ?? []).map(z => ({ color: z.color, label: z.label }));

  return (
    <ViewShot ref={shareRef} options={{ format: 'png', quality: 0.95 }}>
      <View style={[tl.tableCard, { backgroundColor: cardBg, borderColor: isMyGroup ? accentColor + '60' : border }]}>
        {/* Header row with group letter + "TU GRUPO" badge (only for group-based) */}
        <View style={[tl.tableCardHeader, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
          <Text style={[tl.tableTitle, { color: textPrimary }]}>
            {titleOverride ?? (letter ? t('team.groupHeader', { letter }) : t('team.standingsTitle'))}
          </Text>
          {isMyGroup && isGroupBased && (
            <View style={[tl.myGroupBadge, { backgroundColor: accentColor }]}>
              <Text style={tl.myGroupBadgeText}>TU GRUPO</Text>
            </View>
          )}
        </View>

        {/* Column headers */}
        <View style={[tl.headerRow, { borderBottomColor: border }]}>
          <Text style={[tl.thPos,  { color: textSec }]}>#</Text>
          <Text style={[tl.thTeam, { color: textSec }]}> </Text>
          <Text style={[tl.thStat, { color: textSec }]}>J</Text>
          <Text style={[tl.thStat, { color: textSec }]}>G</Text>
          <Text style={[tl.thStat, { color: textSec }]}>E</Text>
          <Text style={[tl.thStat, { color: textSec }]}>P</Text>
          <Text style={[tl.thStat, { color: textSec }]}>DIF</Text>
          <Text style={[tl.thPts,  { color: textSec }]}>PTS</Text>
        </View>

        {rows.map(s => {
          const isCurrent = s.team.id === String(teamId);
          const zoneColor = resolveZoneColor(s.position, groupSize, { isGroupBased, zones, accentColor });
          const gd = s.goalDifference ?? (s.goalsFor - s.goalsAgainst);
          const gdStr = gd > 0 ? `+${gd}` : String(gd);
          return (
            <View
              key={s.team.id}
              style={[
                tl.row,
                { paddingVertical: rowH, borderTopColor: border },
                isCurrent && { backgroundColor: accentColor + '18' },
              ]}
            >
              <View style={[tl.zoneBar, { backgroundColor: zoneColor }]} />
              <Text style={[tl.tdPos, { color: textPrimary, fontWeight: isCurrent ? '800' : '500' }]}>
                {s.position}
              </Text>
              <View style={tl.tdTeamCell}>
                {isImageUri(s.team.logo)
                  ? <Image source={{ uri: s.team.logo }} style={compact ? tl.logoSm : tl.logo} />
                  : <View style={[compact ? tl.logoSm : tl.logo, { backgroundColor: 'rgba(255,255,255,0.08)' }]} />
                }
                <Text
                  style={[
                    compact ? tl.tdTeamNameSm : tl.tdTeamName,
                    { color: textPrimary, fontWeight: isCurrent ? '700' : '400' },
                  ]}
                  numberOfLines={1}
                >
                  {translateNationalTeam(s.team.name)}
                </Text>
              </View>
              <Text style={[tl.tdStat, { color: textSec, fontSize: compact ? 10 : 11 }]}>{s.played}</Text>
              <Text style={[tl.tdStat, { color: textSec, fontSize: compact ? 10 : 11 }]}>{s.won}</Text>
              <Text style={[tl.tdStat, { color: textSec, fontSize: compact ? 10 : 11 }]}>{s.drawn}</Text>
              <Text style={[tl.tdStat, { color: textSec, fontSize: compact ? 10 : 11 }]}>{s.lost}</Text>
              <Text style={[tl.tdStat, { color: textSec, fontSize: compact ? 10 : 11 }]}>{gdStr}</Text>
              <Text style={[tl.tdPts,  { color: textPrimary, fontWeight: isCurrent ? '800' : '600', fontSize: compact ? 11 : 13 }]}>
                {s.points}
              </Text>
            </View>
          );
        })}

        {/* Zone legend — only on the main card, only if we have items */}
        {isMyGroup && legendItems.length > 0 && (
          <View style={[tl.zoneLegend, { borderTopColor: border }]}>
            {legendItems.map(it => (
              <View key={it.label} style={tl.legendItem}>
                <View style={[tl.legendDot, { backgroundColor: it.color }]} />
                <Text style={[tl.legendText, { color: textSec }]}>{it.label}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </ViewShot>
  );
};

const TablaTab: React.FC<{ data: TeamDetailData; teamId: number }> = ({ data, teamId }) => {
  const { t } = useTranslation();
  const c = useThemeColors();
  const { isDark } = useDarkMode();
  const [sharing, setSharing] = useState(false);
  const shareRef = useRef<any>(null);

  const textSec = isDark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.45)';
  const cardBg  = c.surface;
  const border  = c.border;

  const teamStanding = data.teamStanding;

  // Detect competition type and pick up the league's zone config (used by
  // single-table leagues — Liga MX, Premier League, etc.). For group-based
  // competitions (WC, group-stage cups) we use the WC zone semantics.
  const isGroupBased = (teamStanding?.groupId ?? null) !== null;
  const leagueConfig = getLeagueConfig(data.info.leagueId);
  const leagueZones  = leagueConfig?.zones;

  // Build all distinct groups sorted by groupId (ascending → A, B, C…).
  // Renumber each group's positions to 1..N — SportMonks returns global
  // positions which are meaningless inside a single group view.
  const allGroups = useMemo(() => {
    if (data.standings.length === 0) return [];
    const map = new Map<string, LeagueStanding[]>();
    for (const s of data.standings) {
      const key = String(s.groupId ?? 'none');
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    return Array.from(map.entries())
      .map(([key, rows]) => ({
        key,
        groupId: rows[0].groupId ?? null,
        rows: rows
          .sort((a, b) => a.position - b.position)
          // Only renumber when this is a real group split (groupId set).
          // For single-table leagues, preserve the global position.
          .map((s, i) => (s.groupId != null ? { ...s, position: i + 1 } : s)),
      }))
      .sort((a, b) => (a.groupId ?? 0) - (b.groupId ?? 0));
  }, [data.standings]);

  // Assign letters (A, B, C…) by sort order
  const getGroupLetter = (idx: number) => String.fromCharCode(65 + idx);

  const myGroupId = teamStanding?.groupId ?? null;
  const myGroupIdx = allGroups.findIndex(g => g.groupId === myGroupId);
  const myGroup = myGroupIdx >= 0 ? allGroups[myGroupIdx] : (allGroups[0] ?? null);
  const myGroupLetter = myGroup ? getGroupLetter(myGroupIdx >= 0 ? myGroupIdx : 0) : '';
  const otherGroups = allGroups.filter((_, i) => i !== (myGroupIdx >= 0 ? myGroupIdx : 0));

  const handleShare = useCallback(async () => {
    if (!shareRef.current) return;
    try {
      setSharing(true);
      const uri = await captureRef(shareRef, { format: 'png', quality: 0.95 });
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) { Alert.alert(t('team.shareUnavailable')); return; }
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('team.shareTablePrompt') });
    } catch (_) {
      // Ignore
    } finally {
      setSharing(false);
    }
  }, [t]);

  if (!myGroup) {
    return (
      <View style={{ alignItems: 'center', paddingTop: 60 }}>
        <Text style={{ fontSize: 36 }}>📊</Text>
        <Text style={{ fontSize: 14, color: textSec, marginTop: 10 }}>{t('team.noStandings')}</Text>
      </View>
    );
  }

  // ── Single-table league render (Liga MX, Premier League, etc.) ────────────
  // No group splitting — show the full table with the team highlighted and
  // the league's own zone colors / legend.
  if (!isGroupBased) {
    return (
      <View style={tl.container}>
        <GroupCard
          rows={myGroup.rows}
          letter=""
          teamId={teamId}
          isMyGroup
          cardBg={cardBg}
          border={border}
          textSec={textSec}
          accentColor={c.accent}
          textPrimary={c.textPrimary}
          shareRef={shareRef}
          isGroupBased={false}
          zones={leagueZones}
          titleOverride={leagueConfig?.name ?? data.info.leagueName}
        />

        <TouchableOpacity
          onPress={handleShare}
          disabled={sharing}
          activeOpacity={0.7}
          style={[tl.shareBtn, { backgroundColor: c.accent }]}
        >
          {sharing ? (
            <ActivityIndicator size="small" color="#111" />
          ) : (
            <>
              <ShareIcon color="#111" size={14} />
              <Text style={tl.shareBtnText}>{t('common.share')}</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={{ height: 24 }} />
      </View>
    );
  }

  return (
    <View style={tl.container}>
      {/* ── Team's own group (full, highlighted) — WC / group-stage cups ── */}
      <GroupCard
        rows={myGroup.rows}
        letter={myGroupLetter}
        teamId={teamId}
        isMyGroup
        cardBg={cardBg}
        border={border}
        textSec={textSec}
        accentColor={c.accent}
        textPrimary={c.textPrimary}
        shareRef={shareRef}
        isGroupBased
      />

      {/* Share button */}
      <TouchableOpacity
        onPress={handleShare}
        disabled={sharing}
        activeOpacity={0.7}
        style={[tl.shareBtn, { backgroundColor: c.accent }]}
      >
        {sharing ? (
          <ActivityIndicator size="small" color="#111" />
        ) : (
          <>
            <ShareIcon color="#111" size={14} />
            <Text style={tl.shareBtnText}>{t('common.share')}</Text>
          </>
        )}
      </TouchableOpacity>

      {/* ── Other groups (compact) ── */}
      {otherGroups.length > 0 && (
        <>
          <Text style={[tl.otherGroupsLabel, { color: textSec }]}>OTROS GRUPOS</Text>
          {otherGroups.map((g) => {
            // Find real index of this group in allGroups for correct letter
            const realIdx = allGroups.findIndex(ag => ag.key === g.key);
            return (
              <GroupCard
                key={g.key}
                rows={g.rows}
                letter={getGroupLetter(realIdx)}
                teamId={teamId}
                isMyGroup={false}
                cardBg={cardBg}
                border={border}
                textSec={textSec}
                accentColor={c.accent}
                textPrimary={c.textPrimary}
                compact
                isGroupBased
              />
            );
          })}
        </>
      )}

      <View style={{ height: 24 }} />
    </View>
  );
};

const tl = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 4, gap: 14 },
  tableCard: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  tableCardHeader: {
    paddingHorizontal: 14, paddingVertical: 12,
  },
  tableTitle: { fontSize: 14, fontWeight: '700', letterSpacing: 0.3 },
  headerRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 6,
    borderBottomWidth: 1,
  },
  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    position: 'relative',
  },
  zoneBar: { width: 3, height: 26, borderRadius: 2, marginRight: 6 },
  thPos:  { width: 20, fontSize: 9, fontWeight: '700', textAlign: 'center' },
  thTeam: { flex: 1, fontSize: 9, fontWeight: '700', paddingLeft: 6 },
  thStat: { width: 24, fontSize: 9, fontWeight: '700', textAlign: 'center' },
  thPts:  { width: 30, fontSize: 9, fontWeight: '700', textAlign: 'center' },
  tdPos:  { width: 20, fontSize: 12, textAlign: 'center' },
  tdTeamCell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7 },
  // Soft-square frame (see comment on rs.miniLogo above) so flags and crests
  // share a consistent rectangular silhouette across the standings table.
  logo:   { width: 22, height: 22, borderRadius: 3 },
  logoSm: { width: 18, height: 18, borderRadius: 3 },
  tdTeamName: { fontSize: 12, flex: 1 },
  tdTeamNameSm: { fontSize: 11, flex: 1 },
  tdStat: { width: 24, fontSize: 11, textAlign: 'center' },
  tdPts:  { width: 30, fontSize: 13, textAlign: 'center' },
  myGroupBadge: {
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6,
  },
  myGroupBadgeText: {
    fontSize: 9, fontWeight: '900', color: '#111', letterSpacing: 0.5,
  },
  otherGroupsLabel: {
    fontSize: 11, fontWeight: '700', letterSpacing: 1,
    textTransform: 'uppercase', paddingHorizontal: 2, marginTop: 4,
  },
  zoneLegend: {
    flexDirection: 'row', gap: 14,
    paddingHorizontal: 14, paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexWrap: 'wrap',
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11 },
  shareBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 13, paddingHorizontal: 28,
    borderRadius: 24, alignSelf: 'center', minWidth: 160,
  },
  shareBtnText: { fontSize: 14, fontWeight: '700', color: '#111' },
});

// ════════════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ════════════════════════════════════════════════════════════════════════════

export const TeamDetailScreen: React.FC<Props> = ({ route }) => {
  const { teamId, teamName, teamLogo, seasonId } = route.params;
  const c = useThemeColors();
  const tabBarScroll = useTabBarScrollProps();
  const { t } = useTranslation();
  const { isDark } = useDarkMode();
  const navigation = useNavigation();
  const { isFollowingTeam, toggleFollowTeam, isRivalTeam, toggleRivalTeam } = useFavorites();
  const [activeTab, setActiveTab] = useState<Tab>('resumen');
  const [showRivalIntro, setShowRivalIntro] = useState(false);

  const handleRivalPress = useCallback(async () => {
    const isCurrentlyRival = isRivalTeam(String(teamId));
    if (!isCurrentlyRival) {
      const seen = await AsyncStorage.getItem('analistas_rival_intro_seen');
      if (!seen) {
        await AsyncStorage.setItem('analistas_rival_intro_seen', '1');
        setShowRivalIntro(true);
      }
    }
    toggleRivalTeam(String(teamId));
  }, [isRivalTeam, toggleRivalTeam, teamId]);
  // ── Swipe entre tabs (Resumen ↔ Partidos ↔ Plantilla ↔ Tabla ↔ Bracket) ──
  // Mismo patrón que MatchDetail/LeagueDetail: PanResponder casero que solo
  // reclama gestos netamente horizontales, con refs espejo para no leer
  // estado stale, y cediendo el gesto a las píldoras de rondas del bracket.
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  // TABS se declara más abajo (depende de isWCTeam); el ref se rellena ahí.
  const tabsSwipeRef = useRef<{ key: Tab; label: string }[]>([]);
  const tabSwipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        !bracketRoundPillsDragging.current &&
        Math.abs(g.dx) > 24 &&
        Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderRelease: (_, g) => {
        if (bracketRoundPillsDragging.current) return;
        const dir = g.dx <= -55 ? 1 : g.dx >= 55 ? -1 : 0;
        if (!dir) return;
        const tabs = tabsSwipeRef.current;
        const cur = tabs.findIndex(tb => tb.key === activeTabRef.current);
        const next = cur + dir;
        if (next >= 0 && next < tabs.length) {
          if (tabs[next].key === 'partidos') partidosAnchorFiredRef.current = false;
          setActiveTab(tabs[next].key);
        }
      },
    }),
  ).current;

  const scrollY = useRef(new Animated.Value(0)).current;
  const heroHeight = useRef(0);
  // ── Ancla FotMob del tab Partidos ──
  // El tab reporta la Y de su sección PRÓXIMOS (relativa al wrapper del tab);
  // sumando la Y del wrapper (relativa al contenido del ScrollView) scrolleamos
  // para que los próximos partidos queden a la vista, con los anteriores
  // disponibles scrolleando hacia arriba — igual que el calendario del Mundial.
  const scrollHostRef = useRef<ScrollView | null>(null);
  const tabContentYRef = useRef(0);
  const partidosAnchorFiredRef = useRef(false);
  const handleUpcomingLayout = useCallback((sectionY: number) => {
    if (partidosAnchorFiredRef.current) return;
    partidosAnchorFiredRef.current = true;
    // Compensa el header sticky (topBar + tabs ≈ 100pt) para que el label
    // PRÓXIMOS no quede oculto debajo.
    const target = Math.max(0, tabContentYRef.current + sectionY - 100);
    if (target > 0) {
      requestAnimationFrame(() => scrollHostRef.current?.scrollTo({ y: target, animated: false }));
    }
  }, []);
  const [showFixedTabs, setShowFixedTabs] = useState(false);

  const { data, loading, error } = useTeamDetail(teamId, seasonId);
  const isFollowing = isFollowingTeam(String(teamId));
  const isRival = isRivalTeam(String(teamId));

  // WC bracket — only fetch for teams whose main competition is the World Cup
  const isWCTeam = data?.info.leagueId === WORLD_CUP_LEAGUE_ID;
  const wcSeasonId = isWCTeam ? (data?.info.currentSeasonId ?? null) : null;
  const { rounds: bracketRoundsAll, loading: bracketLoading } = useCupBracket(wcSeasonId);
  // Filter out Group Stage — already shown in Partidos tab; only knockout in Bracket
  const bracketRounds = bracketRoundsAll.filter(r => {
    const n = r.name.toLowerCase();
    return !n.includes('group') && !n.includes('grupo') && !n.includes('fase de grupos');
  });

  // Navigate to MatchDetail when a bracket tie is tapped
  const handlePressTie = (tie: CupTie) => {
    const leg = tie.legs[0];
    if (!leg) return;
    const match: Match = {
      id: leg.fixtureId,
      homeTeam: {
        id: tie.homeTeam.id,
        name: tie.homeTeam.name,
        shortName: tie.homeTeam.name.slice(0, 3).toUpperCase(),
        logo: tie.homeTeam.logo,
      },
      awayTeam: {
        id: tie.awayTeam.id,
        name: tie.awayTeam.name,
        shortName: tie.awayTeam.name.slice(0, 3).toUpperCase(),
        logo: tie.awayTeam.logo,
      },
      homeScore: leg.homeScore ?? 0,
      awayScore: leg.awayScore ?? 0,
      status: tie.isFinished ? 'finished' : 'scheduled',
      time: tie.isFinished ? 'FT' : '',
      league: data?.info.leagueName ?? '',
      leagueId: String(data?.info.leagueId ?? ''),
      date: leg.date,
    };
    (navigation as any).navigate('MatchDetail', { match });
  };

  // Compact header fades in when hero scrolls past
  const compactOpacity = scrollY.interpolate({
    inputRange: [80, 140],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const headerBg   = c.bg;
  const hText      = isDark ? '#fff' : '#111827';
  const hTextSoft  = isDark ? 'rgba(255,255,255,0.6)' : 'rgba(17,24,39,0.5)';
  const hBtnBg     = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.07)';
  const hBorderCol = isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.2)';
  const hLogoBg    = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)';

  // Tab order: Resumen → Partidos → Plantilla → Tabla [→ Bracket for WC teams]
  const TABS: { key: Tab; label: string }[] = [
    { key: 'resumen',   label: t('team.summaryTab') },
    { key: 'partidos',  label: t('team.matchesTab') },
    { key: 'plantilla', label: t('team.squadTab') },
    { key: 'tabla',     label: t('team.standingsTab') },
    ...(isWCTeam ? [{ key: 'bracket' as Tab, label: 'Bracket' }] : []),
  ];
  tabsSwipeRef.current = TABS;

  const TabBar: React.FC<{ style?: any }> = ({ style }) => (
    <View style={[hs.tabBar, { backgroundColor: c.bg, borderBottomColor: c.border }, style]}>
      {TABS.map(tab => {
        const active = activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            onPress={() => {
              // Re-armar el ancla de PRÓXIMOS cada vez que se entra a Partidos.
              if (tab.key === 'partidos') partidosAnchorFiredRef.current = false;
              setActiveTab(tab.key);
            }}
            style={[hs.tab, active && { borderBottomColor: c.accent }]}
            activeOpacity={0.7}
          >
            <Text style={[hs.tabText, { color: active ? c.textPrimary : c.textTertiary }, active && { fontWeight: '700' }]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* ── Sticky compact header ── */}
      <View style={[hs.stickyHeader, { backgroundColor: headerBg }]}>
        <View style={hs.topBar}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[hs.iconBtn, { backgroundColor: hBtnBg }]}
            activeOpacity={0.7}
          >
            <BackArrow color={hText} />
          </TouchableOpacity>

          <Animated.View style={[hs.compactCenter, { opacity: compactOpacity }]}>
            {isImageUri(teamLogo) ? (
              <Image source={{ uri: teamLogo }} style={hs.compactLogo} />
            ) : null}
            <Text style={[hs.compactName, { color: hText }]} numberOfLines={1}>
              {translateNationalTeam(data?.info.name ?? teamName)}
            </Text>
          </Animated.View>

          <View style={[hs.iconBtn, { backgroundColor: 'transparent' }]} />
        </View>

        {/* Fixed tab bar — appears once hero scrolls away */}
        {showFixedTabs && <TabBar />}
      </View>

      <ScrollView {...tabBarScroll}
        ref={scrollHostRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        onScroll={(e: any) => {
          reportTabBarScroll(e);
          const y = e.nativeEvent.contentOffset.y;
          scrollY.setValue(y);
          const threshold = heroHeight.current > 0 ? heroHeight.current - 48 : 200;
          if (y >= threshold && !showFixedTabs) setShowFixedTabs(true);
          else if (y < threshold && showFixedTabs) setShowFixedTabs(false);
        }}
        scrollEventThrottle={16}
      >
        {/* ── Hero (scrolls with content) ── */}
        <View
          style={[hs.hero, { backgroundColor: headerBg }]}
          onLayout={e => { heroHeight.current = e.nativeEvent.layout.height; }}
        >
          <View style={hs.expanded}>
            {/* League label */}
            <Text style={[hs.leagueLabel, { color: hTextSoft }]}>{data?.info.leagueName ?? ''}</Text>

            {/* Logo */}
            <View style={[hs.logoWrap, { backgroundColor: hLogoBg }]}>
              {isImageUri(teamLogo) ? (
                <Image source={{ uri: teamLogo }} style={hs.logo} />
              ) : (
                <View style={[hs.logo, { backgroundColor: hLogoBg, alignItems: 'center', justifyContent: 'center' }]}>
                  <Text style={{ fontSize: 32 }}>⚽</Text>
                </View>
              )}
            </View>

            {/* Team name */}
            <Text style={[hs.teamName, { color: hText }]}>
              {translateNationalTeam(data?.info.name ?? teamName)}
            </Text>

            {/* City / country */}
            {data?.info.city ? (
              <Text style={[hs.cityText, { color: hTextSoft }]}>{data.info.city}</Text>
            ) : null}

            {/* Follow + Modo Rival buttons */}
            <View style={hs.actionRow}>
              <TouchableOpacity
                style={[hs.followBtn, { borderColor: hBorderCol }, isFollowing && { backgroundColor: hText, borderColor: hText }]}
                onPress={() => toggleFollowTeam(String(teamId))}
                activeOpacity={0.8}
              >
                <Text style={[hs.followText, { color: hText }, isFollowing && { color: isDark ? '#111' : '#fff' }]}>
                  {isFollowing ? t('team.following') : t('team.follow')}
                </Text>
              </TouchableOpacity>

              {MODO_RIVAL_ENABLED && (
                <TouchableOpacity
                  style={[hs.followBtn, { borderColor: hBorderCol }, isRival && { backgroundColor: RIVAL_COLOR, borderColor: RIVAL_COLOR }]}
                  onPress={handleRivalPress}
                  activeOpacity={0.8}
                >
                  <Text style={[hs.followText, { color: hText }, isRival && { color: '#fff' }]}>
                    {isRival ? t('team.rivalOn') : t('team.rival')}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {MODO_RIVAL_ENABLED && isRival && (
              <Text style={[hs.rivalCaption, { color: RIVAL_COLOR }]}>
                {t('team.rivalCaption')}
              </Text>
            )}

            {/* Stats strip: pos, pts, form */}
            {data?.teamStanding && (() => {
              // For group-based competitions (WC, group-stage cups) show the
              // team's rank within its group (1..N), not the global SportMonks
              // position which is meaningless to the user (e.g. Colombia "#44"
              // out of 48 WC teams really means 4th in Group K).
              const ts = data.teamStanding;
              let displayPos = ts.position;
              if (ts.groupId != null) {
                const groupRows = data.standings
                  .filter(s => s.groupId === ts.groupId)
                  .sort((a, b) => a.position - b.position);
                const idx = groupRows.findIndex(s => s.team.id === ts.team.id);
                if (idx >= 0) displayPos = idx + 1;
              }
              return (
              <View style={hs.statsStrip}>
                <View style={hs.statItem}>
                  <Text style={[hs.statValue, { color: hText }]}>#{displayPos}</Text>
                  <Text style={[hs.statLabel, { color: hTextSoft }]}>{t('team.positionLabel')}</Text>
                </View>
                <View style={hs.statItem}>
                  <Text style={[hs.statValue, { color: hText }]}>{data.teamStanding.points}</Text>
                  <Text style={[hs.statLabel, { color: hTextSoft }]}>{t('team.pointsLabel')}</Text>
                </View>
                {data.form.length > 0 && (
                  <View style={hs.statItem}>
                    <FormBadges form={data.form} recentMatches={data.recentMatches} />
                    <Text style={[hs.statLabel, { color: hTextSoft }]}>{t('team.formLabel')}</Text>
                  </View>
                )}
              </View>
              );
            })()}
          </View>
        </View>

        {/* ── In-flow tab bar (scrolls with content, hidden once fixed bar shows) ── */}
        {!showFixedTabs && <TabBar />}

        {/* ── Tab content ── */}
        {loading ? (
          <SkeletonTeamDetail />
        ) : error && !data ? (
          <View style={{ alignItems: 'center', paddingTop: 80, gap: 10, paddingHorizontal: 20 }}>
            <Text style={{ fontSize: 40 }}>⚠️</Text>
            <Text style={{ fontSize: 15, fontWeight: '600', color: c.textSecondary }}>{t('team.errorLoading')}</Text>
            <Text style={{ fontSize: 12, color: c.textTertiary, textAlign: 'center' }}>{error}</Text>
          </View>
        ) : data ? (
          <View
            style={{ paddingTop: 12 }}
            onLayout={e => { tabContentYRef.current = e.nativeEvent.layout.y; }}
            {...tabSwipe.panHandlers}
          >
            {activeTab === 'resumen'   && <ResumenTab   data={data} teamId={teamId} onSeeFullTable={() => setActiveTab('tabla')} />}
            {activeTab === 'partidos'  && <PartidosTab  data={data} teamId={teamId} onUpcomingLayout={handleUpcomingLayout} />}
            {activeTab === 'plantilla' && <PlantillaTab data={data} />}
            {activeTab === 'tabla'     && <TablaTab     data={data} teamId={teamId} />}
            {activeTab === 'bracket'   && (
              bracketLoading ? (
                <View style={{ alignItems: 'center', paddingTop: 60 }}>
                  <ActivityIndicator size="large" color={c.accent} />
                </View>
              ) : bracketRounds.length > 0 ? (
                <CupBracketView
                  rounds={bracketRounds}
                  leagueName={data.info.leagueName}
                  seasonStr="2026"
                  onPressTie={handlePressTie}
                />
              ) : (
                <View style={{ alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 }}>
                  <Text style={{ fontSize: 36 }}>🏆</Text>
                  <Text style={{ fontSize: 14, color: c.textTertiary, marginTop: 12, textAlign: 'center' }}>
                    El bracket estará disponible cuando comience la fase eliminatoria
                  </Text>
                </View>
              )
            )}
          </View>
        ) : null}
      </ScrollView>

      {/* Modo Rival — first-time intro modal */}
      <Modal
        visible={showRivalIntro}
        transparent
        animationType="slide"
        onRequestClose={() => setShowRivalIntro(false)}
      >
        <Pressable style={hs.rivalIntroOverlay} onPress={() => setShowRivalIntro(false)}>
          <Pressable style={[hs.rivalIntroSheet, { backgroundColor: isDark ? '#1C1C1E' : '#fff' }]}>
            <Text style={[hs.rivalIntroTitle, { color: isDark ? '#fff' : '#000' }]}>
              {t('team.rivalIntroTitle')}
            </Text>
            <Text style={[hs.rivalIntroBody, { color: isDark ? '#8E8E93' : '#555' }]}>
              {t('team.rivalIntroBody')}
            </Text>
            <TouchableOpacity
              style={[hs.rivalIntroCta, { backgroundColor: RIVAL_COLOR }]}
              onPress={() => setShowRivalIntro(false)}
              activeOpacity={0.85}
            >
              <Text style={hs.rivalIntroCtaText}>{t('team.rivalIntroCta')}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// HEADER + TAB STYLES
// ════════════════════════════════════════════════════════════════════════════

const hs = StyleSheet.create({
  stickyHeader: { position: 'relative', zIndex: 20 },
  hero: { position: 'relative' },
  topBar: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 8, height: 48, zIndex: 2,
  },
  iconBtn: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
  },
  compactCenter: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 8, paddingHorizontal: 10,
  },
  compactLogo: { width: 24, height: 24, borderRadius: 12 },
  compactName: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  expanded: {
    alignItems: 'center',
    paddingTop: 4, paddingBottom: 16, gap: 6,
  },
  leagueLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.3 },
  logoWrap: {
    width: 72, height: 72, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center', marginBottom: 2,
  },
  logo: { width: 56, height: 56, borderRadius: 6 },
  teamName: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  cityText: { fontSize: 12, marginTop: -2 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  followBtn: {
    paddingHorizontal: 20, paddingVertical: 7, borderRadius: 20,
    borderWidth: 1.5, backgroundColor: 'transparent', marginTop: 2,
  },
  followText: { fontSize: 12, fontWeight: '700' },
  rivalCaption: { fontSize: 11, fontWeight: '600', marginTop: 6 },
  rivalIntroOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  rivalIntroSheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40 },
  rivalIntroTitle: { fontSize: 20, fontWeight: '700', marginBottom: 12 },
  rivalIntroBody: { fontSize: 15, lineHeight: 22, marginBottom: 28 },
  rivalIntroCta: { borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  rivalIntroCtaText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  statsStrip: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 4 },
  statItem: { alignItems: 'center', gap: 2 },
  statValue: { fontSize: 18, fontWeight: '800' },
  statLabel: { fontSize: 9, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },
  tabBar: { flexDirection: 'row', borderBottomWidth: 1 },
  tab: {
    flex: 1, alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2.5, borderBottomColor: 'transparent',
  },
  tabText: { fontSize: 13, fontWeight: '500', letterSpacing: 0.1 },
});
