import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { View, ScrollView, TouchableOpacity, RefreshControl, Animated, Platform, PanResponder } from 'react-native';
import { Text } from '../ui/Text';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from '@react-navigation/native';
import AdMobBanner from '../components/AdMobBanner';
import MediumRectangleBannerAd from '../components/MediumRectangleBannerAd';
import { ADMOB_ENABLED, FIXED_BOTTOM_AD_ENABLED } from '../config/features';
import { useUserStats } from '../contexts/UserStatsContext';
import { SkeletonPartidos } from '../components/Skeleton';
import { SportHeader } from '../components/v2/SportHeader';
import { SportMenu } from '../components/v2/SportMenu';
import { setSportStatus } from '../navigation/sportSheet';
import { GoTodayButton, GO_TODAY_MIN_DAYS } from '../components/v2/GoTodayButton';
import { SEARCH_IN_TAB_BAR, useTabBarScrollProps } from '../navigation/tabBar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useThemeColors } from '../theme/useTheme';
import { useDarkMode } from '../contexts/DarkModeContext';
import type { Match, MatchStatus } from '../data/types';
import { DateNavigator, formatFullDate, isToday } from '../components/DateNavigator';
import { Pills, type Pill } from '../components/v2/Pills';
import { EmptyDay, shortDay } from '../components/v2/home/EmptyDay';
import { useHomeJumpDays } from '../hooks/useHomeJumpDays';
import { lh, useV2 } from '../theme/v2';

/** Filter keys for Partidos. Kept exported for callers that still type the
 *  active tab (e.g. analytics, persisted state). */
export type FilterTab = 'todos' | 'vivo' | 'finalizados' | 'proximos';
import { LeagueSection, splitLeagueByRound } from '../components/LeagueSection';
import { PromoBanner } from '../components/PromoBanner';
import { CalendarPicker } from '../components/CalendarPicker';
import { useFixtures } from '../hooks/useFixtures';
import { useDayCounts } from '../hooks/useDayCounts';
import { useTeamsWithFamily } from '../hooks/useTeamsWithFamily';
import type { LeagueWithMatches } from '../services/football/matches';
import type { PartidosStackParamList } from '../navigation/AppNavigator';
import { useFavorites } from '../contexts/FavoritesContext';
import { getLeaguePopularity, isFriendliesLeague, FRIENDLIES_RE, WORLD_CUP_LEAGUE_ID as WORLD_CUP_ID } from '../config/leagues';
import { matchNotability } from '../config/notableClubs';
import { useUserCountry } from '../hooks/useUserCountry';
import AsyncStorage from '@react-native-async-storage/async-storage';

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Shift a "YYYY-MM-DD" date by whole days (handles month/year rollover).
/** Días entre hoy y una fecha (negativo: pasado). */
function daysFromToday(iso: string): number {
  const ms = new Date(iso + 'T12:00:00').getTime() - new Date(todayISO() + 'T12:00:00').getTime();
  return Math.round(ms / 86400000);
}

function shiftISODate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

// (FRIENDLIES_RE / isFriendliesLeague viven en config/leagues — compartidos
// con LeagueSection y getLeagueDisplayName.)

// Mundial: anclado ARRIBA del feed durante el torneo. La sección solo existe
// los días con partidos del Mundial (el filter sobre filteredLeagues lo hace
// no-op el resto de días).
const WORLD_CUP_LEAGUE_ID = String(WORLD_CUP_ID);

// ── Screen ────────────────────────────────────────────────────────────────────
export const PartidosScreen: React.FC = () => {
  const { t } = useTranslation();
  const c = useThemeColors();
  const v = useV2();
  const tabBarScroll = useTabBarScrollProps();
  const { isDark } = useDarkMode();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const { streakDays } = useUserStats();
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [activeTab, setActiveTab] = useState<FilterTab>('todos');
  const [bannerKey, setBannerKey] = useState(0);
  useFocusEffect(useCallback(() => { setBannerKey(k => k + 1); }, []));
  const [showCalendar, setShowCalendar] = useState(false);
  const [sportMenuOpen, setSportMenuOpen] = useState(false);

  // NOTE: App Tracking Transparency (ATT) was removed for v1.0 — the app does
  // not actually track users yet (AdMob is deferred; the Caliente banner is a
  // static image, not a tracking SDK). Apple rejected v1.0 under Guideline 2.1
  // because the ATT prompt couldn't be located, so we dropped the framework
  // entirely and declare "no tracking" in App Privacy. Re-introduce ATT in a
  // future version ONLY when a real tracking SDK (AdMob) ships.

  // ── Real data via hook ──────────────────────────────────────────────────────
  const { followedTeamIds, followedLeagueIds } = useFavorites();
  // Following a national team includes its youth sides (Mexico → Mexico U17).
  const myTeamIds = useTeamsWithFamily(followedTeamIds);
  const {
    matches: allMatches, leagues: allLeagues, loading, refreshing, refresh, isPolling,
    pendingOtherCount, loadAllLeagues,
  } = useFixtures(selectedDate, myTeamIds);
  const { country } = useUserCountry();

  // ── Live polling dot animation ─────────────────────────────────────────────
  const liveDotOpacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!isPolling) {
      liveDotOpacity.setValue(1);
      return;
    }
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(liveDotOpacity, { toValue: 0.2, duration: 700, useNativeDriver: true }),
        Animated.timing(liveDotOpacity, { toValue: 1,   duration: 700, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [isPolling, liveDotOpacity]);

  // Loaded matches + the ones in leagues not downloaded yet (see useFixtures).
  const totalCount    = allMatches.length + pendingOtherCount;
  const liveCount     = useMemo(() => allMatches.filter(m => m.status === 'live').length, [allMatches]);
  const finishedCount = useMemo(() => allMatches.filter(m => m.status === 'finished').length, [allMatches]);

  // Lo que dicen el menú y la hoja «Cambiar de deporte» junto a Fútbol: lo de
  // hoy, como en el prototipo. Se publica al ver hoy y se conserva al ver otro día.
  const viewingToday = isToday(selectedDate);
  useEffect(() => {
    if (!viewingToday || loading) return;
    setSportStatus('fb', liveCount > 0
      ? { text: t('sports.liveNow'), live: true }
      : totalCount > 0
        ? { text: t(totalCount === 1 ? 'sports.matchesTodayOne' : 'sports.matchesTodayMany', { count: totalCount }) }
        : { text: t('sports.noMatchesToday') });
  }, [viewingToday, loading, liveCount, totalCount, t]);

  const dayCounts = useDayCounts(selectedDate);
  const matchCounts = useMemo(() => {
    const counts: Record<string, number> = { ...dayCounts };
    // El día elegido usa la cuenta viva de la lista una vez que cargó.
    if (!loading) counts[selectedDate] = totalCount;
    return counts;
  }, [dayCounts, selectedDate, totalCount, loading]);

  // ── Filtros (versión 2): como en el prototipo, solo salen los que tienen
  //    partidos, cada uno con su cuenta; «Todos» siempre.
  const upcomingCount = useMemo(() => allMatches.filter(m => m.status === 'scheduled').length, [allMatches]);
  const filterPills = useMemo<Pill<FilterTab>[]>(() => {
    const all: Pill<FilterTab>[] = [
      { key: 'todos',       label: t('filters.all'),      count: totalCount },
      { key: 'vivo',        label: t('filters.live'),     count: liveCount, live: true },
      { key: 'finalizados', label: t('filters.finished'), count: finishedCount },
      { key: 'proximos',    label: t('filters.upcoming'), count: upcomingCount },
    ];
    return all.filter(p => p.key === 'todos' || (p.count ?? 0) > 0);
  }, [t, totalCount, liveCount, finishedCount, upcomingCount]);
  // Si el filtro elegido se queda sin partidos, vuelve a «Todos».
  useEffect(() => {
    if (!loading && activeTab !== 'todos' && !filterPills.some(p => p.key === activeTab)) setActiveTab('todos');
  }, [loading, activeTab, filterPills]);

  const filterStatus = useMemo<MatchStatus | null>(() => {
    if (activeTab === 'todos') return null;
    if (activeTab === 'vivo') return 'live';
    if (activeTab === 'finalizados') return 'finished';
    if (activeTab === 'proximos') return 'scheduled';
    return null;
  }, [activeTab]);

  const filteredLeagues = useMemo(() => {
    if (!filterStatus) return allLeagues;
    return allLeagues
      .map(league => ({ ...league, matches: league.matches.filter(m => m.status === filterStatus) }))
      .filter(league => league.matches.length > 0);
  }, [filterStatus, allLeagues]);

  // ── Personalization: partition leagues into tiers ──────────────────────────
  //
  // Strategy:
  //   1. "Mis equipos"  — matches where the user follows homeTeam or awayTeam (cross-league)
  //   2. "Mis ligas"    — full league sections for leagues the user follows (or are
  //                       inferred because the user follows a team in them)
  //   3. Tier 1         — popularity ≥ 75 (top global + country-boosted)
  //   4. Tier 2         — popularity 50-74 (important regional + national cups)
  //   5. Tier 3         — popularity < 50 (niche/women's/lower divisions)
  //
  // Tier definition uses LEAGUE_POPULARITY + LEAGUE_POPULARITY_BY_COUNTRY from
  // config/leagues.ts. The user's country (from expo-localization + Cloudflare
  // /geo) biases the ranking so a Mexican sees Liga MX above Bundesliga, an
  // Argentine sees Liga Profesional above Brasileirão, etc.
  //
  // Within each tier, leagues are sorted by:
  //   1. Live matches first (always — competitive UX)
  //   2. Popularity DESC (country-aware) when no live matches differentiate them

  const {
    myTeamMatches,
    priorityLeagueGroups,
    tier1Groups,
    tier2Groups,
    tier3Groups,
  } = useMemo(() => {
    const teamSet   = new Set(myTeamIds);
    const leagueSet = new Set(followedLeagueIds);

    // ── Fusionar los grupos de amistosos de SM en UNA sección "Amistosos" ────
    // SM parte los amistosos en varias "ligas" internas (Club Friendlies 1-4)
    // — detalle de su modelo de datos que el usuario no debe ver. Se fusionan
    // en una sección sintética ordenada por NOTABILIDAD (Liga MX / gigantes de
    // América y Europa primero — un amistoso del América no puede quedar
    // enterrado bajo 80 partidos de cuarta división). El nombre se deja como
    // "Club Friendlies" a propósito: getLeagueDisplayName lo traduce a
    // "Amistosos" (i18n) en el render. Reporte del dueño, 4 jul 2026.
    const friendlyMatches: Match[] = [];
    const nonFriendly: LeagueWithMatches[] = [];
    for (const lg of filteredLeagues) {
      if (isFriendliesLeague(lg.name)) friendlyMatches.push(...lg.matches);
      else nonFriendly.push(lg);
    }
    const statusRank: Record<string, number> = { live: 0, interrupted: 0, scheduled: 1, finished: 2 };
    const workingLeagues: LeagueWithMatches[] = friendlyMatches.length
      ? [
          ...nonFriendly,
          {
            id: '__friendlies__',
            name: 'Club Friendlies',
            logo: '🤝',
            country: '',
            matches: friendlyMatches.sort((a, b) => {
              const notA = matchNotability(a.homeTeam.name, a.awayTeam.name);
              const notB = matchNotability(b.homeTeam.name, b.awayTeam.name);
              if (notA !== notB) return notB - notA; // notables primero
              const stA = statusRank[a.status] ?? 1;
              const stB = statusRank[b.status] ?? 1;
              if (stA !== stB) return stA - stB;    // en vivo antes que programados
              return (a.startingAtUtc ?? '').localeCompare(b.startingAtUtc ?? '');
            }),
          } as LeagueWithMatches,
        ]
      : nonFriendly;

    // ── My team matches + infer their leagues ─────────────────────────────────
    // For each league: if any match involves a followed team, (a) collect that
    // match in myTeamMatches, and (b) mark that league as "inferred" so we show
    // the full league section as context (Chivas vs Cruz Azul still shows under
    // Liga MX if the user follows América, because they clearly like Liga MX).
    const myTeamMatches: Match[] = [];
    const inferredLeagueIds = new Set<string>();

    workingLeagues.forEach(lg => {
      lg.matches.forEach(m => {
        if (teamSet.has(m.homeTeam.id) || teamSet.has(m.awayTeam.id)) {
          myTeamMatches.push(m);
          // Los AMISTOSOS no infieren liga: que Monterrey juegue un "Club
          // Friendlies" no significa que esa "liga" le importe al usuario —
          // promovía la sección completa de amistosos ARRIBA del Mundial
          // (reporte del 3 jul 2026). El partido del equipo seguido sigue
          // visible en "Mis equipos" (myTeamMatches es independiente).
          if (!FRIENDLIES_RE.test(lg.name)) {
            inferredLeagueIds.add(lg.id); // mark whole league as relevant
          }
        }
      });
    });

    // Sort my team matches: live → scheduled → finished
    const statusOrder: Record<string, number> = { live: 0, interrupted: 0, scheduled: 1, finished: 2 };
    myTeamMatches.sort((a, b) => (statusOrder[a.status] ?? 1) - (statusOrder[b.status] ?? 1));

    // ── Priority leagues = inferred (from teams) ∪ explicitly followed ────────
    const priorityIds = new Set([...inferredLeagueIds, ...leagueSet]);
    // Mundial 2026 SIEMPRE en el bloque prioritario durante el torneo — sin
    // esto quedaba hasta abajo del feed para cualquier usuario que siguiera
    // equipos de liga (sus ligas inferidas iban antes que todo el queue
    // global). No-op los días sin partidos del Mundial.
    priorityIds.add(WORLD_CUP_LEAGUE_ID);
    const myTeamMatchIds = new Set(myTeamMatches.map(m => m.id));
    const priorityLeagueGroups = workingLeagues
      .filter(lg => priorityIds.has(lg.id))
      .map(lg => ({
        ...lg,
        matches: lg.matches.filter(m => !myTeamMatchIds.has(m.id)),
      }))
      .filter(lg => lg.matches.length > 0);

    // ── Remaining leagues — partition by popularity (country-aware) ──────────
    const remaining = workingLeagues.filter(lg => !priorityIds.has(lg.id));
    const tier1Groups: LeagueWithMatches[] = [];
    const tier2Groups: LeagueWithMatches[] = [];
    const tier3Groups: LeagueWithMatches[] = [];
    for (const lg of remaining) {
      const pop = getLeaguePopularity(Number(lg.id), country, { name: lg.name, country: lg.country });
      if (pop >= 75)      tier1Groups.push(lg);
      else if (pop >= 50) tier2Groups.push(lg);
      else                tier3Groups.push(lg);
    }

    // ── Sort each tier: leagues with live matches first, then by popularity ──
    // DESC. Within same live-status they're ordered by the user-biased ranking
    // so Champions League appears above Bundesliga, Liga MX above Brasileirão
    // for a Mexican, etc.
    const compareLeagues = (a: LeagueWithMatches, b: LeagueWithMatches) => {
      const livePriority = (lg: LeagueWithMatches) => {
        if (lg.matches.some(m => m.status === 'live'))     return 0;
        if (lg.matches.some(m => m.status === 'finished')) return 1;
        return 2;
      };
      const pa = livePriority(a);
      const pb = livePriority(b);
      if (pa !== pb) return pa - pb;
      // Tiebreaker: popularity DESC (country-biased)
      return getLeaguePopularity(Number(b.id), country, { name: b.name, country: b.country })
        - getLeaguePopularity(Number(a.id), country, { name: a.name, country: a.country });
    };

    return {
      myTeamMatches,
      priorityLeagueGroups: [...priorityLeagueGroups].sort(compareLeagues),
      tier1Groups:          tier1Groups.sort(compareLeagues),
      tier2Groups:          tier2Groups.sort(compareLeagues),
      tier3Groups:          tier3Groups.sort(compareLeagues),
    };
  }, [filteredLeagues, myTeamIds, followedLeagueIds, country]);

  // Does the user have at least some personalization set up?
  const hasPersonalization = followedTeamIds.length > 0 || followedLeagueIds.length > 0;

  // True when the user has favorites configured but none of their teams/leagues
  // play on the selected date → we still show the global queue below, but with
  // a "Tus favoritos no juegan hoy, pero tenemos:" notice that frames it.
  const nothingPersonalToday =
    hasPersonalization &&
    myTeamMatches.length === 0 &&
    priorityLeagueGroups.length === 0;

  // ── Global league queue + progressive reveal ─────────────────────────────
  //
  // We flatten all non-priority leagues (tier1 → tier2 → tier3, already
  // sorted by country-weighted popularity inside each tier) into ONE ordered
  // queue and reveal them in chunks of `LEAGUES_PER_BLOCK` per tap on
  // "Cargar más partidos".
  //
  // The data is already in memory (fetched by `subscribeFixturesByDate`),
  // so revealing more leagues is a pure UI operation — no extra Firestore
  // reads. We chunk to keep the rendered list manageable and to let the
  // user stop scrolling when leagues stop being interesting (popularity
  // decreases as we go down the queue).
  const LEAGUES_PER_BLOCK = 4;

  const globalQueue = useMemo<LeagueWithMatches[]>(
    () => [...tier1Groups, ...tier2Groups, ...tier3Groups],
    [tier1Groups, tier2Groups, tier3Groups]
  );

  // Number of times the user has tapped "Cargar más partidos" (0 = only the
  // first block of LEAGUES_PER_BLOCK is visible).
  const [loadMoreClicks, setLoadMoreClicks] = useState(0);

  // Reset reveal when the date or active filter tab changes.
  // Also reset the active tab to 'todos' when navigating away from today —
  // filters like "En vivo" or "Finalizados" make no sense for other days.
  useEffect(() => {
    setLoadMoreClicks(0);
    if (!isToday(selectedDate)) setActiveTab('todos');
  }, [selectedDate, activeTab]);

  // Each tap doubles what's revealed (4, 8, 16, 32…): the day can carry a
  // couple hundred leagues and nobody should need fifty taps to reach the end.
  const visibleGlobalCount  = LEAGUES_PER_BLOCK * (2 ** loadMoreClicks);
  const visibleGlobalLeagues = globalQueue.slice(0, visibleGlobalCount);
  const hiddenGlobalCount    = Math.max(0, globalQueue.length - visibleGlobalCount);

  // The leagues outside the curated catalog are only downloaded when needed:
  // the user reached the end of what's loaded, or picked a filter (live /
  // finished / upcoming) that must cover the whole day.
  useEffect(() => {
    if (pendingOtherCount === 0 || loading) return;
    if (activeTab !== 'todos' || allLeagues.length === 0 || visibleGlobalCount >= globalQueue.length && loadMoreClicks > 0) loadAllLeagues();
  }, [pendingOtherCount, loading, activeTab, allLeagues.length, visibleGlobalCount, globalQueue.length, loadMoreClicks, loadAllLeagues]);

  // Día sin partidos (ni en las ligas que faltan por bajar): el último y el
  // próximo día con partidos, para los botones del prototipo.
  const dayIsEmpty = !loading && filteredLeagues.length === 0 && pendingOtherCount === 0;
  const jump = useHomeJumpDays(selectedDate, dayIsEmpty);
  const jumpTo = useCallback((iso: string) => {
    setSelectedDate(iso);
    setActiveTab('todos');
  }, []);

  // Has the user got personal content (followed teams or leagues playing today)?
  // When true, the Caliente banner sits between the personal block and the
  // global block. When false, the banner sits AFTER the first
  // `LEAGUES_PER_BLOCK` global leagues so it's never the first element shown.
  const hasPersonalContent = myTeamMatches.length > 0 || priorityLeagueGroups.length > 0;

  const showDateLabel = !isToday(selectedDate);

  const handleGoToday = useCallback(() => {
    setSelectedDate(todayISO());
    setActiveTab('todos');
  }, []);

  const handleCalendarSelect = useCallback((dateStr: string) => {
    setSelectedDate(dateStr);
    setShowCalendar(false);
    setActiveTab('todos');
  }, []);

  // ── Swipe to change day ────────────────────────────────────────────────────
  // Swipe right (finger →) = previous day; swipe left (finger ←) = next day.
  // Only claims clearly-horizontal gestures so the vertical list still scrolls.
  const changeDay = useCallback((delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedDate(prev => shiftISODate(prev, delta));
    setActiveTab('todos');
  }, []);
  const daySwipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderRelease: (_, g) => {
        if (g.dx <= -55) changeDay(1);       // swipe ← : next day
        else if (g.dx >= 55) changeDay(-1);  // swipe → : previous day
      },
    }),
  ).current;

  // ── Tab press → jump to today ──────────────────────────────────────────────
  // When the user taps the "Partidos" tab while already on it (from any date),
  // snap back to today. Uses the parent tab navigator's tabPress event.
  useEffect(() => {
    const parent = navigation.getParent();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubscribe = parent?.addListener('tabPress' as any, () => {
      setSelectedDate(todayISO());
      setActiveTab('todos');
    });
    return unsubscribe ?? undefined;
  }, []); // navigation ref is stable for the lifetime of this screen

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* ── Encabezado del deporte (versión 2): título con menú, racha y campana ── */}
      <SportHeader
        sport="fb"
        menuOpen={sportMenuOpen}
        onToggleMenu={() => setSportMenuOpen(o => !o)}
        streakDays={streakDays}
        onPressStreak={() => navigation.navigate('Streak')}
        onPressBell={() => navigation.navigate('NotificationSettings', { sport: 'fb' })}
        // En iPhone con iOS 26 la búsqueda vive en la barra inferior.
        onPressSearch={SEARCH_IN_TAB_BAR ? undefined : () => navigation.navigate('GlobalSearch')}
      />
      <SportMenu
        visible={sportMenuOpen}
        current="fb"
        onSelect={() => setSportMenuOpen(false)}
        onChoose={() => setSportMenuOpen(false)}
        onClose={() => setSportMenuOpen(false)}
      />

      <DateNavigator
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onCalendarPress={() => setShowCalendar(true)}
        matchCounts={matchCounts}
      />

      {/* Full date label when not today */}
      {showDateLabel && (
        <View style={{
          alignItems: 'center', paddingVertical: 8,
          borderBottomWidth: 1, borderBottomColor: v.border,
          backgroundColor: v.bg,
        }}>
          <Text style={{ fontSize: 13, fontWeight: '600', lineHeight: lh(13), color: v.t3 }}>
            {formatFullDate(selectedDate)}
          </Text>
        </View>
      )}

      {/* Live auto-refresh indicator removed */}

      <View style={{ flex: 1 }} {...daySwipe.panHandlers}>
      <ScrollView {...tabBarScroll}
        style={{ flex: 1, backgroundColor: c.bg }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.emerald} />
        }
      >
        {/* Los filtros van dentro de la lista y se van con ella al bajar, como
            en el prototipo. Solo al ver hoy y si hay partidos. */}
        {isToday(selectedDate) && !loading && totalCount > 0 && (
          <Pills<FilterTab> pills={filterPills} activeKey={activeTab} onChange={setActiveTab} />
        )}
        <View style={{ height: 12 }} />
        {loading || (filteredLeagues.length === 0 && pendingOtherCount > 0) ? (
          <View style={{ paddingTop: 8 }}>
            <SkeletonPartidos />
          </View>
        ) : filteredLeagues.length === 0 ? (
          <EmptyDay
            today={isToday(selectedDate)}
            prev={jump?.prev ? { iso: jump.prev, label: shortDay(jump.prev) } : null}
            next={jump?.next ? { iso: jump.next, label: shortDay(jump.next) } : null}
            onJump={jumpTo}
          />
        ) : (
          (() => {
            // ── Helper: render one global league section. Inlined to capture
            //   `navigation` cleanly without prop drilling. Previously this
            //   helper also intercalated rotating secondary banner ads
            //   (amazon/corona) every 2nd league, but those mock ads were
            //   removed in the v1.0 ad-cleanup — Caliente is the only paid
            //   sponsor for v1.0 and it has its own fixed slot (see below).
            const renderGlobalLeague = (lg0: LeagueWithMatches, idx: number) => splitLeagueByRound(lg0, t).map(({ league, round, key }) => (
              <LeagueSection
                key={key}
                league={league}
                round={round}
                index={idx}
                onMatchPress={m => navigation.navigate('MatchDetail', { match: m })}
                onLeaguePress={lg => {
                  // Sección sintética (amistosos fusionados) — no hay detalle.
                  if (lg.id.startsWith('__')) return;
                  const seasonId = lg.matches[0]?.seasonId;
                  navigation.navigate('LeagueDetail', {
                    leagueId: Number(lg.id),
                    leagueName: lg.name,
                    leagueLogo: lg.logo,
                    ...(seasonId ? { seasonId } : {}),
                  });
                }}
              />
            ));

            return (
              <>
                {/* ── Banner promocional (interruptor remoto _meta/promoBanner).
                    CTA → búsqueda global para seguir selecciones. ─────────── */}
                <PromoBanner onPress={() => navigation.navigate('GlobalSearch')} />

                {/* ── A. Mis equipos (cross-league highlight) ─────────────── */}
                {hasPersonalization && myTeamMatches.length > 0 && (
                  <LeagueSection
                    league={{
                      id: '__my_teams__',
                      name: t('matches.myTeams'),
                      logo: '⭐',
                      country: '',
                      matches: myTeamMatches,
                    }}
                    index={0}
                    onMatchPress={m => navigation.navigate('MatchDetail', { match: m })}
                    onLeaguePress={() => {/* synthetic — no league detail */ }}
                  />
                )}

                {/* ── B. Ligas prioritarias (seguidas + inferidas) ────────── */}
                {priorityLeagueGroups.flatMap((lg0, idx) => splitLeagueByRound(lg0, t).map(({ league, round, key }) => (
                  <LeagueSection
                    key={key}
                    league={league}
                    round={round}
                    index={(myTeamMatches.length > 0 ? 1 : 0) + idx}
                    onMatchPress={m => navigation.navigate('MatchDetail', { match: m })}
                    onLeaguePress={lg => {
                      const seasonId = lg.matches[0]?.seasonId;
                      navigation.navigate('LeagueDetail', {
                        leagueId: Number(lg.id),
                        leagueName: lg.name,
                        leagueLogo: lg.logo,
                        ...(seasonId ? { seasonId } : {}),
                      });
                    }}
                  />
                )))}

                {/* ── C. Aviso "favoritos no juegan hoy" → introduce lista global ─ */}
                {nothingPersonalToday && (
                  <View style={{
                    marginHorizontal: 16, marginTop: 4, marginBottom: 2,
                    flexDirection: 'row', alignItems: 'center', gap: 6,
                  }}>
                    <Text style={{ fontSize: 11 }}>⭐</Text>
                    <Text style={{ fontSize: 13, color: c.textSecondary, flexShrink: 1 }}>
                      {t('matches.noPersonalizedToday')}
                    </Text>
                  </View>
                )}

                {/* ── D. Global leagues + Caliente banner ──────────────────────
                   Banner placement depends on whether there's personal content
                   above. The rule is: the Caliente banner is NEVER the first
                   element on screen — it always sits below at least one block
                   of league sections.

                     • hasPersonalContent → banner anchors between the personal
                       section (mis equipos + ligas prioritarias) and the
                       global queue. All visible globals follow below.

                     • !hasPersonalContent → banner anchors after the first
                       `LEAGUES_PER_BLOCK` global leagues. Each tap on
                       "Cargar más partidos" reveals 4 more leagues BELOW the
                       banner. The banner stays put as a fixed visual divider.
                   ───────────────────────────────────────────────────────── */}
                {hasPersonalContent ? (
                  <>
                    {ADMOB_ENABLED && <MediumRectangleBannerAd key={selectedDate} />}
                    {visibleGlobalLeagues.map((lg, idx) => renderGlobalLeague(lg, idx))}
                  </>
                ) : (
                  <>
                    {/* First chunk: up to LEAGUES_PER_BLOCK leagues above the banner. */}
                    {visibleGlobalLeagues.slice(0, LEAGUES_PER_BLOCK).map((lg, idx) =>
                      renderGlobalLeague(lg, idx)
                    )}

                    {ADMOB_ENABLED && visibleGlobalLeagues.length > 0 && (
                      <MediumRectangleBannerAd key={`${selectedDate}_2`} />
                    )}

                    {/* Remaining visible leagues (revealed by "Cargar más"). */}
                    {visibleGlobalLeagues.slice(LEAGUES_PER_BLOCK).map((lg, relIdx) =>
                      renderGlobalLeague(lg, relIdx + LEAGUES_PER_BLOCK)
                    )}
                  </>
                )}

                {/* ── E. "Cargar más partidos" — reveals next 4 leagues ───── */}
                {(hiddenGlobalCount > 0 || pendingOtherCount > 0) && (
                  <View style={{ marginHorizontal: 16, marginBottom: 8, marginTop: 4 }}>
                    <Text style={{
                      fontSize: 12, color: c.textTertiary, textAlign: 'center',
                      marginBottom: 10, lineHeight: 18,
                    }}>
                      {t(isToday(selectedDate) ? 'matches.moreToday' : 'matches.moreOnDay')}
                    </Text>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setLoadMoreClicks(n => n + 1)}
                      accessibilityRole="button"
                      accessibilityLabel={t('matches.loadMore')}
                      style={{
                        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
                        backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
                        borderRadius: 14, paddingVertical: 14, paddingHorizontal: 20, gap: 10,
                      }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '700', color: c.textPrimary }}>
                        {t('matches.loadMore')}
                      </Text>
                      {/* Chevron › */}
                      <View>
                        <View style={{ width: 6, height: 1.5, backgroundColor: c.textTertiary, borderRadius: 1,
                          transform: [{ rotate: '45deg' }, { translateY: -2 }] }} />
                        <View style={{ width: 6, height: 1.5, backgroundColor: c.textTertiary, borderRadius: 1,
                          transform: [{ rotate: '-45deg' }, { translateY: 2 }] }} />
                      </View>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            );
          })()
        )}
        <View style={{ height: 80 }} />
      </ScrollView>
      </View>

      <CalendarPicker visible={showCalendar} selectedDate={selectedDate} onSelectDate={handleCalendarSelect} onClose={() => setShowCalendar(false)} onGoToday={() => { handleGoToday(); setShowCalendar(false); }} />

      {FIXED_BOTTOM_AD_ENABLED && <AdMobBanner pinned key={`${bannerKey}_${selectedDate}`} />}

      {/* «↩ Hoy»: al alejarse tres días o más, como en el prototipo. */}
      {Math.abs(daysFromToday(selectedDate)) >= GO_TODAY_MIN_DAYS && <GoTodayButton onPress={handleGoToday} />}

    </SafeAreaView>
  );
};
