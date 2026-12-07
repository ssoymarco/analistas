// ── Match Detail Screen ───────────────────────────────────────────────────────
// Redesigned header with dark navy gradient, bell & share icons, time capsule,
// team badges with "VS", collapsible hero, 4 tabs, "Volver arriba" FAB.
import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  ScrollView,
  PanResponder,
  Share,
} from 'react-native';
import { Text } from '../ui/Text';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { haptics } from '../utils/haptics';
import { deadStateLabelKey, isPreKickoffStateId } from '../utils/deadState';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { SkeletonMatchDetail } from '../components/Skeleton';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import AdMobBanner from '../components/AdMobBanner';
import { ADMOB_ENABLED, FIXED_BOTTOM_AD_ENABLED } from '../config/features';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useThemeColors } from '../theme/useTheme';
import { scoreFont } from '../theme/fonts';
import { useTabBarSpace, useTabBarScrollProps, reportTabBarScroll } from '../navigation/tabBar';
import { useUserStats } from '../contexts/UserStatsContext';
import { logEvent, ANALYTICS_EVENTS } from '../services/analytics';
import { useDarkMode } from '../contexts/DarkModeContext';
import { useFixtureDetail } from '../hooks/useFixtureDetail';
import { useCountdown } from '../hooks/useCountdown';
import { useFeedStalled } from '../hooks/useFeedStalled';
import { roundDisplayName } from '../utils/roundLabel';
import { useLiveTick, computeLiveMinuteSeconds, formatLiveClock } from '../hooks/useLiveTick';
import { useNotificationPrefs } from '../contexts/NotificationPrefsContext';
import { useFavorites } from '../contexts/FavoritesContext';
import type { PartidosStackParamList } from '../navigation/AppNavigator';
import { getLeagueConfig, getLeagueDisplayName, isFriendliesLeague }  from '../config/leagues';
import { translateNationalTeam } from '../utils/nationalTeams';
import { EnVivoTab, predictionsCarouselDragging } from './matchDetail/EnVivoTab';
import { PreviewTab }      from './matchDetail/PreviewTab';
import { AlineacionTab }    from './matchDetail/AlineacionTab';
import { TablaTab }         from './matchDetail/TablaTab';
import { NoticiasTab }      from './matchDetail/NoticiasTab';
import { EstadisticasTab }  from './matchDetail/EstadisticasTab';
import { BackArrow, ShareIcon } from '../components/NavIcons';
import { MatchNotificationsSheet } from '../components/MatchNotificationsSheet';
import { EstadioSheet } from '../components/EstadioSheet';
import { useTimeFormat } from '../contexts/TimeFormatContext';
import { formatMatchTime } from '../utils/formatMatchTime';
import { isImageUri } from '../utils/imageUri';
import { DOWNLOAD_URL } from '../config/site';

type Props = NativeStackScreenProps<PartidosStackParamList, 'MatchDetail'>;
type Tab  = 'previa' | 'alineacion' | 'estadisticas' | 'tabla' | 'noticias';

// ── Animation constants ──────────────────────────────────────────────────────
const HERO_EXPANDED  = 205;
const HERO_COMPACT   = 64;
const COLLAPSE_RANGE = 110;
const SCROLL_TOP_THRESHOLD = 400;


// ── Icon: Bell ───────────────────────────────────────────────────────────────
// `state` drives the visual:
//   - 'default'   : green bell (notifications follow global prefs)
//   - 'custom'    : green bell with a small dot (per-match overrides set)
//   - 'muted'     : gray bell with a diagonal slash overlay (match silenced)
function BellIcon({ size = 18, state = 'default' }: {
  size?: number;
  state?: 'default' | 'custom' | 'muted';
}) {
  const s = size;
  const fill = state === 'muted' ? '#6b7280' : '#10b981';
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      {/* Bell body */}
      <View style={{
        width: s * 0.65, height: s * 0.55,
        backgroundColor: fill,
        borderTopLeftRadius: s * 0.32,
        borderTopRightRadius: s * 0.32,
        borderBottomLeftRadius: 2,
        borderBottomRightRadius: 2,
        position: 'absolute', top: s * 0.08,
      }} />
      {/* Bell brim */}
      <View style={{
        width: s * 0.8, height: s * 0.12,
        backgroundColor: fill,
        borderRadius: s * 0.06,
        position: 'absolute', bottom: s * 0.18,
      }} />
      {/* Bell handle */}
      <View style={{
        width: s * 0.18, height: s * 0.18,
        borderRadius: s * 0.09,
        borderWidth: 1.5,
        borderColor: fill,
        position: 'absolute', top: 0,
      }} />
      {/* Clapper */}
      <View style={{
        width: s * 0.14, height: s * 0.14,
        borderRadius: s * 0.07,
        backgroundColor: fill,
        position: 'absolute', bottom: s * 0.06,
      }} />
      {/* Custom-override dot (shown only when overrides exist but not muted) */}
      {state === 'custom' && (
        <View style={{
          width: 6, height: 6, borderRadius: 3,
          backgroundColor: '#00E096',
          borderWidth: 1, borderColor: '#0d1f38',
          position: 'absolute', top: -1, right: -1,
        }} />
      )}
      {/* Diagonal slash for muted state */}
      {state === 'muted' && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: s * 1.05, height: 2,
            backgroundColor: '#ef4444',
            top: s / 2 - 1, left: -s * 0.025,
            transform: [{ rotate: '45deg' }],
            borderRadius: 1,
          }}
        />
      )}
    </View>
  );
}


// ── Icon: Clock ──────────────────────────────────────────────────────────────
function ClockIcon({ color, size = 14 }: { color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <View style={{
        width: size, height: size, borderRadius: size / 2,
        borderWidth: 1.5, borderColor: color,
      }} />
      {/* Hour hand */}
      <View style={{
        position: 'absolute',
        top: size * 0.2, left: size / 2 - 0.75,
        width: 1.5, height: size * 0.3,
        backgroundColor: color, borderRadius: 0.75,
      }} />
      {/* Minute hand */}
      <View style={{
        position: 'absolute',
        top: size / 2 - 0.75, left: size / 2,
        width: size * 0.25, height: 1.5,
        backgroundColor: color, borderRadius: 0.75,
      }} />
    </View>
  );
}

// ── Icon: Up chevron ─────────────────────────────────────────────────────────
function UpChevron({ color }: { color: string }) {
  return (
    <View style={{ width: 14, height: 10, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', left: 0, bottom: 0, width: 8, height: 1.8, backgroundColor: color, borderRadius: 1, transform: [{ rotate: '-45deg' }] }} />
      <View style={{ position: 'absolute', right: 0, bottom: 0, width: 8, height: 1.8, backgroundColor: color, borderRadius: 1, transform: [{ rotate: '45deg' }] }} />
    </View>
  );
}

// ── Team badge (large) ───────────────────────────────────────────────────────
function TeamBadge({ name, logo, size = 80 }: { name: string; logo: string; size?: number }) {
  const isUrl = isImageUri(logo);
  const hue = name.charCodeAt(0) * 37 % 360;
  // Real logo → transparent container (logo is self-contained)
  // Fallback text/emoji → colored pill so the initials are legible
  const bg  = isUrl ? 'transparent' : `hsl(${hue}, 40%, 18%)`;
  const fg  = `hsl(${hue}, 70%, 70%)`;
  const init = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <View style={{
      width: size, height: size, borderRadius: size * 0.22,
      backgroundColor: bg, alignItems: 'center', justifyContent: 'center',
    }}>
      {isUrl
        ? <Image source={{ uri: logo }} style={{ width: size * 0.92, height: size * 0.92 }} contentFit="contain" />
        : logo.length <= 2
          ? <Text style={{ fontSize: size * 0.4 }}>{logo}</Text>
          : <Text style={{ fontWeight: '800', color: fg, fontSize: size * 0.27 }}>{init}</Text>
      }
    </View>
  );
}

// ── Team badge (small — compact header) ──────────────────────────────────────
function TeamBadgeSmall({ name, logo, size = 32 }: { name: string; logo: string; size?: number }) {
  const isUrl = isImageUri(logo);
  const hue = name.charCodeAt(0) * 37 % 360;
  const bg  = isUrl ? 'transparent' : `hsl(${hue}, 40%, 18%)`;
  const fg  = `hsl(${hue}, 70%, 70%)`;
  const init = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <View style={{
      width: size, height: size, borderRadius: size * 0.22,
      backgroundColor: bg, alignItems: 'center', justifyContent: 'center',
    }}>
      {isUrl
        ? <Image source={{ uri: logo }} style={{ width: size * 0.92, height: size * 0.92 }} contentFit="contain" />
        : logo.length <= 2
          ? <Text style={{ fontSize: size * 0.42 }}>{logo}</Text>
          : <Text style={{ fontWeight: '800', color: fg, fontSize: 9 }}>{init}</Text>
      }
    </View>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════════════════

export const MatchDetailScreen: React.FC<Props> = ({ route }) => {
  const tabBarScroll = useTabBarScrollProps();
  const { t } = useTranslation();
  const { match } = route.params;
  const c         = useThemeColors();
  const tabBarSpace = useTabBarSpace();
  const { isDark } = useDarkMode();
  const { timeFormat } = useTimeFormat();
  const { isFollowingTeam, toggleFollowTeam } = useFavorites();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const scrollRef  = useRef<any>(null);

  const { detail, liveMatch, loading } = useFixtureDetail(match.id, match.homeTeam.id, match.awayTeam.id, match.status);
  // Prefer the API-fresh match (real score, correct minute) over the prop (may be time-inferred)
  const displayMatch = liveMatch ?? match;

  // Retraso pre-partido (SM 16 DELAYED / 13 TBA / 26 PENDING): llega como
  // 'finished' — mapeo deliberado del servidor para que el reloj no se dispare
  // (ver utils/deadState.ts) — pero el balón NO ha rodado. Se trata como PREVIA
  // y, crítico, se excluye del latch `startedRef` de abajo: si no, el primer
  // snapshot retrasado dejaba la pantalla clavada en "Finalizado · 0 – 0" para
  // siempre, incluso cuando el partido arrancaba de verdad una hora después.
  const isPreKickoffDelay = isPreKickoffStateId(displayMatch.stateId);

  const rawIsLive        = displayMatch.status === 'live'      && !isPreKickoffDelay;
  const rawIsFinished    = displayMatch.status === 'finished'  && !isPreKickoffDelay;
  const rawIsScheduled   = displayMatch.status === 'scheduled' ||  isPreKickoffDelay;
  const rawIsInterrupted = displayMatch.status === 'interrupted';

  // ── Sticky "match is past kick-off" ─────────────────────────────────────
  // Belt-and-suspenders against the 2H-reset bug: once we've EVER observed
  // status='live' or status='finished' (or a non-zero minute) for this
  // match, never let the UI flip back to the pre-match Previa view, even if
  // a later snapshot re-asserts 'scheduled' (which would normally trigger a
  // status-driven re-render of the wrong tab).
  //
  // The state-id and time-based fixes upstream (mappers.ts + firestoreApi.ts)
  // should prevent this from being needed in practice, but a ref keeps the
  // UX stable for any future regression of the upstream feed.
  const startedRef = useRef(false);
  if (rawIsLive || rawIsFinished || rawIsInterrupted || (typeof displayMatch.minute === 'number' && displayMatch.minute > 0)) {
    startedRef.current = true;
  }

  const isFinished    = rawIsFinished;
  const isInterrupted = rawIsInterrupted;
  // Once started, force "live" treatment even if status briefly flickers to
  // 'scheduled'. This keeps the user on the EnVivo tab and the live
  // indicator visible until the server explicitly reports 'finished'.
  const isLive      = rawIsLive || (startedRef.current && !rawIsFinished && !rawIsInterrupted);
  const isScheduled = rawIsScheduled && !startedRef.current;
  const { incrementMatchesViewed } = useUserStats();
  const {
    isMatchMuted, hasMatchCustomization,
    isMatchEstadio, getMatchEstadioDelay, endMatchEstadioLocally,
  } = useNotificationPrefs();
  // Per-match notifications bottom sheet (opened from the bell in the header).
  const [notifSheetVisible, setNotifSheetVisible] = useState(false);
  // Modo Estadio sheet for THIS match (opened from 🏟️ in the header).
  const [estadioSheetVisible, setEstadioSheetVisible] = useState(false);
  const matchMuted = isMatchMuted(match.id);
  // 'muted' wins; if not muted but the user has any override → 'custom';
  // otherwise plain default.
  const bellState: 'default' | 'custom' | 'muted' =
    matchMuted ? 'muted' : (hasMatchCustomization(match.id) ? 'custom' : 'default');
  // Modo Estadio belongs to this match: its notifications arrive late. The
  // server ends it at full time; here it just stops showing as active.
  const estadioSession = isMatchEstadio(match.id);
  const estadioActive = estadioSession && !isFinished;
  const estadioDelay = getMatchEstadioDelay(match.id);
  useEffect(() => {
    if (isFinished && estadioSession) endMatchEstadioLocally(match.id);
  }, [isFinished, estadioSession, match.id, endMatchEstadioLocally]);
  const countdown = useCountdown(isScheduled ? match.startingAtUtc : undefined);
  // Ronda real del partido ("Jornada 17", "Cuartos de Final"); antes decía "Jornada" fijo.
  const roundName = roundDisplayName(displayMatch.roundLabel ?? match.roundLabel, t);
  // Ya debió empezar y el proveedor sigue en "No iniciado" (ver hooks/useFeedStalled).
  const feedStalled = useFeedStalled(displayMatch) && isScheduled;

  // ── Centralized live clock ─────────────────────────────────────────────────
  // Previously we ran a local `setInterval` here that reset to 0 on every
  // mount AND every time `minute` advanced — that's why seconds restarted from
  // 00 whenever you navigated in/out of a match. Now we derive minute/seconds
  // from the shared `useLiveTick()` + the server anchor (`displayMatch.liveClock`)
  // so the clock stays in sync with the Partidos list and survives navigation.
  const tickNow = useLiveTick(isLive);
  const liveDisplay = isLive ? computeLiveMinuteSeconds(displayMatch, tickNow) : null;
  const liveClock = liveDisplay ? formatLiveClock(liveDisplay) : null;

  // Track match view (once per unique match)
  useEffect(() => {
    incrementMatchesViewed(match.id);
    logEvent(ANALYTICS_EVENTS.OPEN_MATCH, { match_id: match.id, league: match.league ?? '', status: match.status ?? '' });
  }, [match.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Tabs ───────────────────────────────────────────────────────────────────
  // Determine immediately (without waiting for TablaTab to render) whether this
  // league is a knockout cup — so the tab always shows the right label upfront.
  const [bannerKey, setBannerKey] = useState(0);
  useFocusEffect(useCallback(() => { setBannerKey(k => k + 1); }, []));

  const leagueIsCup = getLeagueConfig(Number(match.leagueId))?.isCup ?? false;
  const tablaLabel  = leagueIsCup ? t('matchTabs.bracket') : t('matchTabs.standings');
  // Keep callback for safety (covers leagues not yet tagged as isCup in config)
  const handleCupDetected = useCallback(() => { /* label already correct */ }, []);

  const TABS: { key: Tab; label: string }[] = [
    { key: 'previa',        label: isScheduled ? t('matchTabs.preview') : isLive ? t('matchTabs.live') : t('matchTabs.summary') },
    { key: 'alineacion',   label: t('matchTabs.lineup') },
    { key: 'estadisticas', label: t('matchTabs.stats') },
    { key: 'tabla',        label: tablaLabel },
    { key: 'noticias',     label: t('matchTabs.news') },
  ];
  const [activeTab, setActiveTab] = useState<Tab>('previa');

  // ── Scrollable tab indicator ───────────────────────────────────────────────
  const screenWidth  = Dimensions.get('window').width;
  const screenHeight = Dimensions.get('window').height;
  const INDICATOR_W  = 28;
  const indicatorX   = useRef(new Animated.Value(0)).current;
  const tabScrollRef = useRef<ScrollView>(null);
  // Measured positions for each tab (set via onLayout)
  const tabPositions = useRef<Array<{ x: number; width: number }>>([]);
  // One-time guard: seed the indicator under tab 0 on the FIRST layout only.
  // Re-seeding on every re-layout snapped the underline back to tab 0 whenever
  // the previously-active tab lost its bold weight (and thus re-measured) —
  // which read as the indicator "sticking" until a second tap.
  const indicatorSeeded = useRef(false);

  const handleTabSwitch = useCallback((key: Tab, idx: number) => {
    haptics.selection();
    setActiveTab(key);
    const pos = tabPositions.current[idx];
    if (pos) {
      // Slide indicator to center of this tab
      Animated.spring(indicatorX, {
        toValue: pos.x + (pos.width - INDICATOR_W) / 2,
        useNativeDriver: true,
        speed: 22,
        bounciness: 5,
      }).start();
      // Auto-scroll the tab bar so the active tab is centered
      tabScrollRef.current?.scrollTo({
        x: Math.max(0, pos.x - screenWidth / 2 + pos.width / 2),
        animated: true,
      });
    }
  }, [indicatorX, screenWidth]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Swipe left/right to change tab ─────────────────────────────────────────
  // Same gesture as the Partidos day-switch: swipe ← next tab, → previous tab.
  // Refs keep the once-created PanResponder reading the CURRENT tab list +
  // active tab (no stale closure). Only claims clearly-horizontal swipes, so
  // vertical scrolling — and inner horizontal scrollers like the predictions
  // carousel, which keep their own drag — still work.
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const tabsRef = useRef(TABS);
  tabsRef.current = TABS;
  const handleTabSwitchRef = useRef(handleTabSwitch);
  handleTabSwitchRef.current = handleTabSwitch;
  const tabSwipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        !predictionsCarouselDragging.current &&
        Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderRelease: (_, g) => {
        if (predictionsCarouselDragging.current) return;
        const dir = g.dx <= -55 ? 1 : g.dx >= 55 ? -1 : 0;
        if (!dir) return;
        const tabs = tabsRef.current;
        const cur = tabs.findIndex(tb => tb.key === activeTabRef.current);
        const next = cur + dir;
        if (next >= 0 && next < tabs.length) handleTabSwitchRef.current(tabs[next].key, next);
      },
    }),
  ).current;

  // ── Animated hero ──────────────────────────────────────────────────────────
  const scrollY = useRef(new Animated.Value(0)).current;

  // Dynamic expanded height — measured from actual content via onLayout.
  // Falls back to HERO_EXPANDED until the first layout fires.
  const [heroExpandedH, setHeroExpandedH] = useState(HERO_EXPANDED);

  const heroHeight = scrollY.interpolate({
    inputRange: [0, COLLAPSE_RANGE],
    outputRange: [heroExpandedH, HERO_COMPACT],
    extrapolate: 'clamp',
  });
  const expandedOpacity = scrollY.interpolate({
    inputRange: [0, COLLAPSE_RANGE * 0.5],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const compactOpacity = scrollY.interpolate({
    inputRange: [COLLAPSE_RANGE * 0.45, COLLAPSE_RANGE],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const headerShadowOpacity = scrollY.interpolate({
    inputRange: [COLLAPSE_RANGE - 10, COLLAPSE_RANGE + 10],
    outputRange: [0, 0.15],
    extrapolate: 'clamp',
  });

  // ── Modo Estadio toast ─────────────────────────────────────────────────────
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTimer   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [toastActivating, setToastActivating] = useState(true);
  const [toastDelay, setToastDelay] = useState(0);

  // ── Follow team toast ──────────────────────────────────────────────────────
  const followToastOpacity = useRef(new Animated.Value(0)).current;
  const followToastTimer   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [followToastMsg, setFollowToastMsg] = useState('');
  const [followToastIsFollow, setFollowToastIsFollow] = useState(true);

  const showFollowToast = useCallback((teamName: string, nowFollowing: boolean) => {
    setFollowToastMsg(nowFollowing
      ? t('team.followToast', { name: teamName })
      : t('team.unfollowToast', { name: teamName }));
    setFollowToastIsFollow(nowFollowing);
    if (followToastTimer.current) clearTimeout(followToastTimer.current);
    followToastOpacity.setValue(0);
    Animated.sequence([
      Animated.timing(followToastOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(2500),
      Animated.timing(followToastOpacity, { toValue: 0, duration: 280, useNativeDriver: true }),
    ]).start();
  }, [followToastOpacity, t]);

  const showEstadioToast = useCallback((activating: boolean) => {
    setToastActivating(activating);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    Animated.sequence([
      Animated.timing(toastOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.delay(3000),
      Animated.timing(toastOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start();
    toastTimer.current = setTimeout(() => {}, 3600);
  }, [toastOpacity]);

  // 🏟️ button: open this match's Modo Estadio sheet.
  const handleOpenEstadioSheet = useCallback(() => {
    haptics.medium();
    setEstadioSheetVisible(true);
  }, []);

  // ── Compartir partido ──────────────────────────────────────────────────────
  // Hoja nativa con texto según el estado + link universal get.analistasapp.com
  // (redirige a la tienda correcta por dispositivo — un iPhone puede compartir
  // a un Android sin link roto). El botón existía sin onPress desde el diseño
  // original (reporte del dueño, 4 jul 2026).
  const handleShare = useCallback(async () => {
    haptics.light();
    const home = translateNationalTeam(displayMatch.homeTeam.name);
    const away = translateNationalTeam(displayMatch.awayTeam.name);
    // Liga: singular "Amistoso" para UN partido (mismo criterio que las
    // notificaciones del backend); resto vía display name curado.
    const league = isFriendliesLeague(displayMatch.league)
      ? t('league.friendly')
      : getLeagueDisplayName(displayMatch.leagueId ?? match.leagueId, displayMatch.league || match.league);
    const url = DOWNLOAD_URL;
    const message = isLive
      ? t('matchShare.live', { score: `${home} ${displayMatch.homeScore}-${displayMatch.awayScore} ${away}`, league, url })
      : isFinished
        ? t('matchShare.finished', { score: `${home} ${displayMatch.homeScore}-${displayMatch.awayScore} ${away}`, league, url })
        : t('matchShare.scheduled', { match: `${home} vs ${away}`, league, url });
    try {
      await Share.share({ message });
    } catch { /* usuario canceló la hoja — no-op */ }
  }, [displayMatch, match.leagueId, match.league, isLive, isFinished, t]);

  // The sheet reports a confirmed change: close it and say so.
  const handleEstadioChanged = useCallback((active: boolean, delayMin: number) => {
    setEstadioSheetVisible(false);
    setToastDelay(delayMin);
    showEstadioToast(active);
  }, [showEstadioToast]);

  // ── "Volver arriba" FAB ────────────────────────────────────────────────────
  const [showScrollTop, setShowScrollTop] = useState(false);
  const handleScroll = useCallback((e: any) => {
    reportTabBarScroll(e);
    const y = e.nativeEvent.contentOffset.y;
    setShowScrollTop(y > SCROLL_TOP_THRESHOLD);
  }, []);

  const scrollToTop = useCallback(() => {
    scrollRef.current?.scrollTo?.({ y: 0, animated: true });
    // For Animated.ScrollView, try getNode
    scrollRef.current?.getNode?.()?.scrollTo?.({ y: 0, animated: true });
  }, []);

  // ── Scorers summary (goals only, grouped by player) ───────────────────────
  const scorerLines = useMemo(() => {
    if (isScheduled) return { home: [], away: [] };
    const goals = (detail?.events ?? [])
      .filter(e => e.type === 'goal' || e.type === 'own-goal' || e.type === 'penalty-goal')
      .sort((a, b) => a.minute - b.minute);

    // "Guillermo Martínez Ayala" → "Martínez"
    const firstLastName = (name: string | null | undefined) => {
      if (!name) return '?';
      const parts = name.trim().split(/\s+/);
      return parts.length >= 2 ? parts[1] : parts[0];
    };

    // Format a minute including any added/stoppage time, so an ET goal at
    // SM minute=105 + extra_minute=1 reads as "105+1'" instead of being
    // truncated to "105'" (the form FotMob and 365scores both render).
    // A penalty is marked on its own minute ("Rondón 70' (p)"), like the
    // server's event lines: a player can score from open play and from the spot.
    const formatMinute = (g: typeof goals[number]) =>
      (g.addedTime ? `${g.minute}+${g.addedTime}'` : `${g.minute}'`) +
      (g.type === 'penalty-goal' ? ' (p)' : '');

    const build = (side: 'home' | 'away') => {
      const sideGoals = goals.filter(g => g.team === side);
      const byPlayer = new Map<string, string[]>();
      for (const g of sideGoals) {
        if (!byPlayer.has(g.player)) byPlayer.set(g.player, []);
        byPlayer.get(g.player)!.push(formatMinute(g));
      }
      const seen = new Set<string>();
      return sideGoals.reduce<string[]>((acc, g) => {
        if (seen.has(g.player)) return acc;
        seen.add(g.player);
        const mins = byPlayer.get(g.player)!.join(', ');
        const suffix = g.type === 'own-goal' ? ' (pp)' : '';
        acc.push(`${firstLastName(g.player)}${suffix} ${mins}`);
        return acc;
      }, []);
    };

    return { home: build('home'), away: build('away') };
  }, [detail?.events, isScheduled]);

  const hasScorers = scorerLines.home.length > 0 || scorerLines.away.length > 0;

  // ── Header colors ──────────────────────────────────────────────────────────
  const headerBg       = c.bg;
  const hText          = isDark ? '#fff' : '#111827';
  const hTextSoft      = isDark ? 'rgba(255,255,255,0.6)' : 'rgba(17,24,39,0.5)';
  const hTextMuted     = isDark ? 'rgba(255,255,255,0.35)' : 'rgba(17,24,39,0.25)';
  const hBtnBg         = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.07)';
  const hCapsuleBg     = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)';

  // ── Display values — use liveMatch (API-fresh) when available ─────────────
  const displayTime = formatMatchTime(displayMatch.time, timeFormat);
  const displayDate = (() => {
    // Format "YYYY-MM-DD" → "Jue, 21 abr" using i18n locale arrays
    const [y, m, d] = displayMatch.date.split('-').map(Number);
    if (!y || !m || !d) return displayMatch.date;
    const dt = new Date(y, m - 1, d);
    const daysShort   = t('dates.daysShort',   { returnObjects: true }) as string[];
    const monthsShort = t('dates.monthsShort', { returnObjects: true }) as string[];
    const dayName  = daysShort[dt.getDay()];
    const monthStr = monthsShort[m - 1];
    return `${dayName} ${d} ${monthStr}`;
  })();
  // Compact header score — kickoff time when scheduled, regulation score
  // otherwise. The penalty shootout result is rendered as a SEPARATE, smaller
  // text element next to the main score (see `compactPenText` below) so it
  // doesn't blow up the sticky header's width/height. The main score stays
  // in the large compact font; the "(3-0 pen)" sits beside it at a reduced
  // size, keeping the tight visual rhythm.
  const compactScoreText = isScheduled
    ? displayTime
    : `${displayMatch.homeScore} - ${displayMatch.awayScore}`;
  const compactPenText =
    !isScheduled
    && typeof displayMatch.homePenScore === 'number'
    && typeof displayMatch.awayPenScore === 'number'
      ? `(${displayMatch.homePenScore}-${displayMatch.awayPenScore} pen)`
      : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* ══════════════════════════════════════════════════════════════════
          STICKY HEADER — nav bar + animated hero + tab bar
      ══════════════════════════════════════════════════════════════════ */}
      <Animated.View style={[
        scr.stickyHeader,
        { backgroundColor: headerBg, shadowOpacity: headerShadowOpacity },
      ]}>
        {/* No gradient — solid bg for consistency */}

        {/* ── Nav row ── */}
        <View style={scr.navBar}>
          <TouchableOpacity
            style={[scr.navBtn, { backgroundColor: hBtnBg }]}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <BackArrow color={hText} />
          </TouchableOpacity>

          {/* League + round */}
          <TouchableOpacity
            style={scr.navCenter}
            activeOpacity={0.7}
            onPress={() => navigation.push('LeagueDetail', {
              leagueId: Number(displayMatch.leagueId ?? match.leagueId) || 0,
              leagueName: displayMatch.league || match.league,
              seasonId: displayMatch.seasonId ?? match.seasonId,
              leagueLogo: displayMatch.leagueLogo ?? match.leagueLogo,
            })}
          >
            <Text style={[scr.navLeague, { color: hText }]} numberOfLines={1}>
              {/* displayMatch (hidratado) primero: al entrar por deep link del
                  Live Activity o por tap de notificación, el `match` del route
                  param es un STUB con league vacía — el header quedaba sin
                  torneo hasta re-entrar normal (reporte del dueño, 4 jul). */}
              <Text style={[scr.navLeagueBold, { color: hText }]}>{getLeagueDisplayName(displayMatch.leagueId ?? match.leagueId, displayMatch.league || match.league)}</Text>
              {'  '}
              {!!roundName && (
                <Text style={[scr.navRound, { color: hTextSoft }]}>·  {roundName}</Text>
              )}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[scr.navBtn, { backgroundColor: hBtnBg }]}
            activeOpacity={0.7}
            onPress={() => { haptics.light(); setNotifSheetVisible(true); }}
          >
            <BellIcon size={18} state={bellState} />
          </TouchableOpacity>
          {/* 🏟️ Modo Estadio — opens this match's sheet. Lit = on for this match. */}
          <TouchableOpacity
            style={[
              scr.navBtn,
              estadioActive && { backgroundColor: 'rgba(0,224,150,0.18)', borderWidth: 1, borderColor: 'rgba(0,224,150,0.35)' },
              !estadioActive && { backgroundColor: hBtnBg },
            ]}
            onPress={handleOpenEstadioSheet}
            activeOpacity={0.7}
          >
            <Text style={{ fontSize: 15, opacity: estadioActive ? 1 : 0.5 }}>🏟️</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[scr.navBtn, { backgroundColor: hBtnBg }]} activeOpacity={0.7} onPress={handleShare}>
            <ShareIcon color={hText} size={16} />
          </TouchableOpacity>
        </View>

        {/* ── Animated hero container ── */}
        <Animated.View style={[scr.heroWrap, { height: heroHeight, overflow: 'hidden' }]}>

          {/* ── EXPANDED view ── */}
          <Animated.View
            style={[scr.heroExpanded, { opacity: expandedOpacity }]}
            onLayout={(e) => {
              const h = Math.ceil(e.nativeEvent.layout.height);
              if (h > HERO_COMPACT) setHeroExpandedH(h);
            }}
          >
            {/* Live pill — only renders for actually-live matches. The
                `stateLabel === 'HT'` branch is the "DESCANSO" halftime
                badge. The bug it used to produce on finished penalty
                matches (showing "DESCANSO" on 2022 World Cup games years
                after they ended) is fixed at the data layer: the server
                mapper now clears stateLabel when status='finished'. This
                guard remains belt-and-suspenders so a stale Firestore
                doc still doesn't leak the live pill onto a finished view. */}
            {isLive && (
              <View style={scr.livePill}>
                <View style={scr.liveDot} />
                <Text style={scr.livePillText}>
                  {displayMatch.stateLabel === 'HT'
                    ? t('matchStatus.halfTimeLong')
                    : displayMatch.stateLabel === 'ETB'
                    ? t('matchStatus.etBreak')
                    : displayMatch.stateLabel === 'R90'
                    ? t('matchStatus.regulationEnd')
                    : displayMatch.stateLabel === 'PEN'
                    ? `EN VIVO · ${t('matchStatus.penalties', { defaultValue: 'Penales' })}`
                    : `EN VIVO · ${liveClock ?? `${displayMatch.minute ?? displayMatch.time}'`}`}
                </Text>
              </View>
            )}

            {/* Modo Estadio on for this match */}
            {estadioActive && (
              <View style={{
                paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12,
                backgroundColor: 'rgba(0,224,150,0.12)',
                borderWidth: 1, borderColor: isDark ? 'rgba(0,224,150,0.45)' : '#00B378',
              }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: isDark ? '#00E096' : '#046148' }}>
                  {t('estadioMode.pill', { min: estadioDelay })}
                </Text>
              </View>
            )}

            {isInterrupted && (
              <View style={[scr.livePill, { backgroundColor: 'rgba(245,158,11,0.15)' }]}>
                <View style={[scr.liveDot, { backgroundColor: '#F59E0B' }]} />
                <Text style={[scr.livePillText, { color: '#F59E0B' }]}>
                  {t('matchStatus.interruptedLong')}
                </Text>
              </View>
            )}

            {/* Time capsule (scheduled) */}
            {isScheduled && (
              displayMatch.stateId === 16 ? (
                <View style={[scr.livePill, { backgroundColor: 'rgba(245,158,11,0.15)' }]}>
                  <View style={[scr.liveDot, { backgroundColor: '#F59E0B' }]} />
                  <Text style={[scr.livePillText, { color: '#F59E0B' }]}>
                    {t('matchStatus.delayedLong')}
                  </Text>
                </View>
              ) : (
                <View style={[scr.timeCapsule, { backgroundColor: hCapsuleBg }]}>
                  <ClockIcon color={hTextSoft} size={14} />
                  <Text style={[scr.timeText, { color: isDark ? 'rgba(255,255,255,0.85)' : '#374151' }]}>{displayTime} · {displayDate}</Text>
                </View>
              )
            )}

            {/* El proveedor no está siguiendo el partido: sin esto parece que
                "aún no empieza" cuando en realidad ya se está jugando. */}
            {feedStalled && (
              <View style={scr.noDataWrap}>
                <View style={[scr.livePill, { backgroundColor: 'rgba(245,158,11,0.15)' }]}>
                  <View style={[scr.liveDot, { backgroundColor: '#F59E0B' }]} />
                  <Text style={[scr.livePillText, { color: '#F59E0B' }]}>
                    {t('matchStatus.noLiveDataLong').toUpperCase()}
                  </Text>
                </View>
                <Text style={[scr.noDataHint, { color: hTextSoft }]}>
                  {t('matchStatus.noLiveDataHint')}
                </Text>
              </View>
            )}

            {/* Finished label — "Cancelado"/"Aplazado" si SM lo marcó muerto
                (el status es 'finished' para no disparar el reloj, pero la
                etiqueta debe ser honesta). Ver utils/deadState.ts. */}
            {isFinished && (() => {
              const deadKey = deadStateLabelKey(displayMatch.stateId);
              return (
                <View style={[scr.timeCapsule, { backgroundColor: hCapsuleBg }]}>
                  <Text style={[scr.timeText, { color: hTextSoft }]}>
                    {deadKey ? t(deadKey) : 'Finalizado'}
                  </Text>
                </View>
              );
            })()}

            {/* Badges row */}
            <View style={scr.badgesRow}>

              {/* ── Home follow button ── */}
              {(() => {
                const following = isFollowingTeam(displayMatch.homeTeam.id);
                return (
                  <TouchableOpacity
                    style={[scr.followBtn, {
                      backgroundColor: following
                        ? 'rgba(0,224,150,0.15)'
                        : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.10)',
                      borderColor: following
                        ? 'rgba(0,224,150,0.50)'
                        : isDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.60)',
                    }]}
                    onPress={() => {
                      haptics.selection();
                      const nowFollowing = !isFollowingTeam(displayMatch.homeTeam.id);
                      toggleFollowTeam(displayMatch.homeTeam.id);
                      showFollowToast(displayMatch.homeTeam.name, nowFollowing);
                    }}
                    activeOpacity={0.75}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={{ fontSize: 16, fontWeight: '800', color: following ? c.accent : isDark ? hTextSoft : '#111827' }}>
                      {following ? '✓' : '+'}
                    </Text>
                  </TouchableOpacity>
                );
              })()}

              {/* Home team */}
              <TouchableOpacity
                style={scr.teamCol}
                activeOpacity={0.6}
                onPress={() => {
                  const n = Number(displayMatch.homeTeam.id);
                  if (!isNaN(n) && n > 0) {
                    navigation.push('TeamDetail', {
                      teamId: n,
                      teamName: displayMatch.homeTeam.name,
                      teamLogo: displayMatch.homeTeam.logo,
                      seasonId: displayMatch.seasonId,
                    });
                  }
                }}
              >
                <TeamBadge name={displayMatch.homeTeam.name} logo={displayMatch.homeTeam.logo} size={80} />
                <Text style={[scr.teamName, { color: hText }]} numberOfLines={2}>{translateNationalTeam(displayMatch.homeTeam.name)}</Text>
              </TouchableOpacity>

              {/* Center */}
              <View style={scr.centerCol}>
                {isScheduled ? (
                  <>
                    <Text style={[scr.vsText, { color: hTextMuted }]}>{t('common.vs')}</Text>
                    {/* Compact countdown below VS */}
                    {countdown && !countdown.isPast && (
                      <View style={scr.countdownWrap}>
                        {countdown.isImminent ? (
                          <Text style={[scr.countdownImminent, { color: c.emerald }]}>
                            ¡Por comenzar!
                          </Text>
                        ) : countdown.showCountdown ? (
                          <Text style={[scr.countdownText, { color: c.emerald }]}>
                            {String(countdown.hours).padStart(2,'0')}:{String(countdown.minutes).padStart(2,'0')}:{String(countdown.seconds).padStart(2,'0')}
                          </Text>
                        ) : (
                          <Text style={[scr.countdownDays, { color: hTextSoft }]}>
                            {countdown.days}d {String(countdown.hours).padStart(2,'0')}h
                          </Text>
                        )}
                      </View>
                    )}
                  </>
                ) : (
                  <>
                    <View style={scr.scoreRow}>
                      <Text style={[scr.score, { color: hText }]}>{displayMatch.homeScore}</Text>
                      <Text style={[scr.scoreDash, { color: hTextMuted }]}>–</Text>
                      <Text style={[scr.score, { color: hText }]}>{displayMatch.awayScore}</Text>
                    </View>
                    {detail?.aggregateScore && (
                      <Text style={[scr.aggregateLabel, { color: hTextSoft }]}>
                        ({detail.aggregateScore.home}-{detail.aggregateScore.away} {t('matches.aggregateAbbr')})
                      </Text>
                    )}
                    {/* Penalty shootout caption — matches the 365scores
                        pattern: regulation/ET score on the main row, then a
                        small "Pen 4-2" line directly below. We use both the
                        compact "Pen X-Y" notation and the more descriptive
                        "{Winner} ganó en penales" caption to combine the
                        clarity of FotMob with the friendliness of 365scores. */}
                    {typeof displayMatch.homePenScore === 'number' && typeof displayMatch.awayPenScore === 'number' && (
                      <Text style={[scr.aggregateLabel, { color: hTextSoft, marginTop: 2 }]}>
                        Pen {displayMatch.homePenScore}–{displayMatch.awayPenScore}
                      </Text>
                    )}
                  </>
                )}
              </View>

              {/* Away team */}
              <TouchableOpacity
                style={scr.teamCol}
                activeOpacity={0.6}
                onPress={() => {
                  const n = Number(displayMatch.awayTeam.id);
                  if (!isNaN(n) && n > 0) {
                    navigation.push('TeamDetail', {
                      teamId: n,
                      teamName: displayMatch.awayTeam.name,
                      teamLogo: displayMatch.awayTeam.logo,
                      seasonId: displayMatch.seasonId,
                    });
                  }
                }}
              >
                <TeamBadge name={displayMatch.awayTeam.name} logo={displayMatch.awayTeam.logo} size={80} />
                <Text style={[scr.teamName, { color: hText }]} numberOfLines={2}>{translateNationalTeam(displayMatch.awayTeam.name)}</Text>
              </TouchableOpacity>

              {/* ── Away follow button ── */}
              {(() => {
                const following = isFollowingTeam(displayMatch.awayTeam.id);
                return (
                  <TouchableOpacity
                    style={[scr.followBtn, {
                      backgroundColor: following
                        ? 'rgba(0,224,150,0.15)'
                        : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.10)',
                      borderColor: following
                        ? 'rgba(0,224,150,0.50)'
                        : isDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.60)',
                    }]}
                    onPress={() => {
                      haptics.selection();
                      const nowFollowing = !isFollowingTeam(displayMatch.awayTeam.id);
                      toggleFollowTeam(displayMatch.awayTeam.id);
                      showFollowToast(displayMatch.awayTeam.name, nowFollowing);
                    }}
                    activeOpacity={0.75}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={{ fontSize: 16, fontWeight: '800', color: following ? c.accent : isDark ? hTextSoft : '#111827' }}>
                      {following ? '✓' : '+'}
                    </Text>
                  </TouchableOpacity>
                );
              })()}
            </View>

            {/* ── Scorers summary ── */}
            {hasScorers && (
              <View style={scr.scorersRow}>
                <View style={scr.scorersSide}>
                  {scorerLines.home.map((line, i) => (
                    <Text key={i} style={[scr.scorerLine, { color: hTextSoft, textAlign: 'right' }]} numberOfLines={1}>{line}</Text>
                  ))}
                </View>
                <Text style={scr.scorersBall}>⚽</Text>
                <View style={scr.scorersSide}>
                  {scorerLines.away.map((line, i) => (
                    <Text key={i} style={[scr.scorerLine, { color: hTextSoft, textAlign: 'left' }]} numberOfLines={1}>{line}</Text>
                  ))}
                </View>
              </View>
            )}
          </Animated.View>

          {/* ── COMPACT view ── */}
          {/* pointerEvents="box-none" lets touches pass through the wrapper
              to the expanded view below when scrolled to top, while still
              allowing the small badges to receive their own taps. */}
          <Animated.View style={[scr.heroCompact, { opacity: compactOpacity }]} pointerEvents="box-none">
            <View style={scr.compactInner}>
              <TouchableOpacity
                onPress={() => {
                  const n = Number(displayMatch.homeTeam.id);
                  if (!isNaN(n) && n > 0) {
                    navigation.push('TeamDetail', {
                      teamId: n,
                      teamName: displayMatch.homeTeam.name,
                      teamLogo: displayMatch.homeTeam.logo,
                      seasonId: displayMatch.seasonId,
                    });
                  }
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.6}
              >
                <TeamBadgeSmall name={displayMatch.homeTeam.name} logo={displayMatch.homeTeam.logo} size={32} />
              </TouchableOpacity>
              <View style={scr.compactCenter} pointerEvents="none">
                {isLive && <View style={scr.compactLiveDot} />}
                <Text style={[scr.compactScore, { color: hText }]}>{compactScoreText}</Text>
                {compactPenText && (
                  <Text style={[scr.compactPen, { color: hTextSoft }]}>{compactPenText}</Text>
                )}
              </View>
              <TouchableOpacity
                onPress={() => {
                  const n = Number(displayMatch.awayTeam.id);
                  if (!isNaN(n) && n > 0) {
                    navigation.push('TeamDetail', {
                      teamId: n,
                      teamName: displayMatch.awayTeam.name,
                      teamLogo: displayMatch.awayTeam.logo,
                      seasonId: displayMatch.seasonId,
                    });
                  }
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.6}
              >
                <TeamBadgeSmall name={displayMatch.awayTeam.name} logo={displayMatch.awayTeam.logo} size={32} />
              </TouchableOpacity>
            </View>
            <Text style={[scr.compactDate, { color: hTextSoft }]}>
              {/* Sticky header status line.
                  • Live → minute / halftime label / live clock
                  • Finished + ended in penalties → render NOTHING here, the
                    score line above already says "3 - 3 (4-2 pen)" which
                    implies finished. Stacking another "Finalizado" pill
                    underneath in the compact sticky header was visually
                    crowded (user feedback) — drop it for pens matches.
                  • Finished, regulation → "Finalizado"
                  • Scheduled → kickoff date */}
              {isLive
                ? displayMatch.stateLabel === 'HT'
                  ? t('matchStatus.halfTimeLong')
                  : displayMatch.stateLabel === 'ETB'
                  ? t('matchStatus.etBreak')
                  : displayMatch.stateLabel === 'R90'
                  ? t('matchStatus.regulationEnd')
                  : displayMatch.stateLabel === 'PEN'
                  ? t('matchStatus.penalties', { defaultValue: 'Penales' })
                  : liveClock ?? `${displayMatch.minute ?? displayMatch.time}'`
                : isFinished
                ? (typeof displayMatch.homePenScore === 'number' ? '' : 'Finalizado')
                : displayDate}
            </Text>
          </Animated.View>
        </Animated.View>

        {/* ── Tab bar — horizontal scroll with sliding underline ── */}
        <View style={[scr.tabBarWrap, { backgroundColor: c.bg, borderBottomColor: c.border }]}>
          <ScrollView
            ref={tabScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            bounces={false}
            contentContainerStyle={scr.tabBarContent}
          >
            {TABS.map((t, idx) => {
              const active = activeTab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  style={scr.tabBtn}
                  onPress={() => handleTabSwitch(t.key, idx)}
                  onLayout={(e) => {
                    tabPositions.current[idx] = {
                      x: e.nativeEvent.layout.x,
                      width: e.nativeEvent.layout.width,
                    };
                    // Seed indicator under the default active tab (index 0) ONCE.
                    // Never re-seed, or a tab re-measure snaps the underline back.
                    if (idx === 0 && !indicatorSeeded.current) {
                      indicatorX.setValue(
                        e.nativeEvent.layout.x + (e.nativeEvent.layout.width - INDICATOR_W) / 2,
                      );
                      indicatorSeeded.current = true;
                    }
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={[
                    scr.tabText,
                    { color: active ? c.accent : c.textTertiary },
                    active && { fontWeight: '700' },
                  ]}>{t.label}</Text>
                </TouchableOpacity>
              );
            })}
            {/* Sliding underline — inside ScrollView so it scrolls with tabs */}
            <Animated.View style={[
              scr.tabIndicator,
              { backgroundColor: c.accent, transform: [{ translateX: indicatorX }] },
            ]} />
          </ScrollView>
        </View>
      </Animated.View>

      {/* ══════════════════════════════════════════════════════════════════
          SCROLLABLE CONTENT
      ══════════════════════════════════════════════════════════════════ */}
      <View style={{ flex: 1 }} {...tabSwipe.panHandlers}>
      <Animated.ScrollView {...tabBarScroll}
        ref={scrollRef}
        style={{ flex: 1, backgroundColor: c.bg }}
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 40, minHeight: screenHeight }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false, listener: handleScroll },
        )}
      >
        {loading || !detail ? (
          loading ? (
            <SkeletonMatchDetail />
          ) : (
            <View style={scr.emptyWrap}>
              <Text style={{ fontSize: 36 }}>📋</Text>
              <Text style={[scr.emptyText, { color: c.textSecondary }]}>{t('matches.detailUnavailable')}</Text>
            </View>
          )
        ) : (
          <>
            {activeTab === 'previa' && isScheduled && <PreviewTab    match={displayMatch} detail={detail} />}
            {activeTab === 'previa' && !isScheduled && <EnVivoTab     match={displayMatch} detail={detail} />}
            {activeTab === 'alineacion'   && <AlineacionTab    match={displayMatch} detail={detail} />}
            {activeTab === 'estadisticas' && <EstadisticasTab  match={displayMatch} detail={detail} />}
            {activeTab === 'tabla'        && <TablaTab         match={displayMatch} detail={detail} onCupDetected={handleCupDetected} />}
            {activeTab === 'noticias'     && <NoticiasTab      match={displayMatch} detail={detail} />}
          </>
        )}
      </Animated.ScrollView>
      </View>

      {/* ── Modo Estadio toast ── */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute', bottom: Math.max(tabBarSpace, 24), left: 20, right: 20,
          opacity: toastOpacity,
          backgroundColor: isDark ? 'rgba(20,20,20,0.96)' : 'rgba(30,30,30,0.94)',
          borderRadius: 16,
          paddingVertical: 12, paddingHorizontal: 16,
          flexDirection: 'row', alignItems: 'center', gap: 12,
          borderWidth: 1,
          borderColor: toastActivating ? 'rgba(0,224,150,0.35)' : 'rgba(255,255,255,0.08)',
          shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8,
        }}
      >
        <Text style={{ fontSize: 22 }}>🏟️</Text>
        <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: toastActivating ? '#00E096' : '#fff' }}>
          {toastActivating
            ? t('estadioMode.toastActivatedMatch', { min: toastDelay })
            : t('estadioMode.toastDeactivatedMatch')}
        </Text>
      </Animated.View>

      {/* ── Follow team toast ── */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute', bottom: 64 + Math.max(tabBarSpace, 24), left: 32, right: 32,
          opacity: followToastOpacity,
          backgroundColor: isDark ? 'rgba(18,18,18,0.97)' : 'rgba(22,22,22,0.93)',
          borderRadius: 14,
          paddingVertical: 11, paddingHorizontal: 16,
          flexDirection: 'row', alignItems: 'center', gap: 10,
          borderWidth: 1,
          borderColor: followToastIsFollow ? 'rgba(0,224,150,0.40)' : 'rgba(255,255,255,0.10)',
          shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.28, shadowRadius: 10, elevation: 8,
        }}
      >
        <Text style={{ fontSize: 18 }}>{followToastIsFollow ? '✓' : '—'}</Text>
        <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: followToastIsFollow ? '#00E096' : 'rgba(255,255,255,0.75)' }}>
          {followToastMsg}
        </Text>
      </Animated.View>

      {/* ── "Volver arriba" FAB ── */}
      {showScrollTop && (
        <TouchableOpacity
          style={[scr.scrollTopBtn, { backgroundColor: c.accent, bottom: Math.max(tabBarSpace, 24) }]}
          onPress={scrollToTop}
          activeOpacity={0.85}
        >
          <UpChevron color="#fff" />
          <Text style={scr.scrollTopText}>{t('matches.scrollToTop')}</Text>
        </TouchableOpacity>
      )}

      {/* ── Per-match notifications bottom sheet ── */}
      <MatchNotificationsSheet
        visible={notifSheetVisible}
        onClose={() => setNotifSheetVisible(false)}
        matchId={match.id}
        matchLabel={`${translateNationalTeam(match.homeTeam.name)} · ${translateNationalTeam(match.awayTeam.name)}`}
      />

      {/* ── Modo Estadio (this match) ── */}
      <EstadioSheet
        visible={estadioSheetVisible}
        onClose={() => setEstadioSheetVisible(false)}
        match={{ id: match.id, homeTeamId: displayMatch.homeTeam.id || match.homeTeam.id, awayTeamId: displayMatch.awayTeam.id || match.awayTeam.id }}
        matchLabel={`${translateNationalTeam(match.homeTeam.name)} vs ${translateNationalTeam(match.awayTeam.name)}`}
        finished={isFinished}
        onChanged={handleEstadioChanged}
      />
      {FIXED_BOTTOM_AD_ENABLED && <AdMobBanner pinned key={`${bannerKey}_${activeTab}`} />}
    </SafeAreaView>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────
const scr = StyleSheet.create({
  // Sticky header
  stickyHeader: {
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
    elevation: 8,
  },
  gradient: {
    ...StyleSheet.absoluteFillObject,
  },

  // Nav bar
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 6,
    height: 48,
    zIndex: 2,
    gap: 6,
  },
  navBtn: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
  },
  navCenter: {
    flex: 1,
    alignItems: 'center',
  },
  navLeague: {
    fontSize: 14,
    color: '#fff',
  },
  navLeagueBold: {
    fontWeight: '700',
    color: '#fff',
  },
  navRound: {
    fontWeight: '500',
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
  },

  // Hero container
  heroWrap: { position: 'relative' },

  // ── Expanded hero ──
  heroExpanded: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 10,
  },
  livePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#7f1d1d', paddingHorizontal: 14, paddingVertical: 5,
    borderRadius: 20,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#ef4444' },
  noDataWrap: { alignItems: 'center', gap: 6, maxWidth: 320 },
  noDataHint: { fontSize: 12, lineHeight: 16, textAlign: 'center' },
  livePillText: { fontSize: 11, fontWeight: '800', color: '#fca5a5', letterSpacing: 0.5 },

  timeCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
  },
  timeText: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
    letterSpacing: 0.3,
  },

  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  teamCol: { flex: 1, alignItems: 'center', gap: 8 },
  followBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  teamName: {
    fontSize: 13, fontWeight: '700', color: '#fff',
    textAlign: 'center', lineHeight: 17,
  },
  centerCol: { alignItems: 'center', paddingHorizontal: 4, gap: 2 },
  vsText: {
    fontSize: 24, fontWeight: '800', color: 'rgba(255,255,255,0.35)',
    letterSpacing: 2,
  },
  countdownWrap: { alignItems: 'center', marginTop: 4 },
  countdownText: { fontSize: 15, fontWeight: '700', letterSpacing: 1 },
  countdownImminent: { fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  countdownDays: { fontSize: 12, fontWeight: '600', opacity: 0.7 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  // Marcador en cifras condensadas (versión 2).
  score: { ...scoreFont(36, '800'), color: '#fff', lineHeight: 46 },
  scoreDash: { fontSize: 22, fontWeight: '300', color: 'rgba(255,255,255,0.4)', lineHeight: 46 },
  aggregateLabel: { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.6)', marginTop: 2, letterSpacing: 0.3 },

  // ── Compact hero ──
  heroCompact: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  compactInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  compactCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  compactLiveDot: {
    width: 6, height: 6, borderRadius: 3, backgroundColor: '#ef4444',
  },
  compactScore: {
    ...scoreFont(28, '800'), color: '#fff',
  },
  // Penalty shootout suffix in the sticky compact header — much smaller than
  // the main score so "(3-0 pen)" reads as a secondary annotation instead of
  // dominating the header width. Nudged down to sit on the score's baseline.
  compactPen: {
    fontSize: 12, fontWeight: '700', letterSpacing: -0.2,
    marginBottom: 3,
  },
  compactDate: {
    fontSize: 11, fontWeight: '500', color: 'rgba(255,255,255,0.5)',
    marginTop: 1,
  },

  // Tab bar — scrollable
  tabBarWrap: {
    borderBottomWidth: 1,
  },
  tabBarContent: {
    flexDirection: 'row' as const,
  },
  tabBtn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center' as const,
  },
  tabText: { fontSize: 13, fontWeight: '600' },
  tabIndicator: {
    position: 'absolute' as const,
    bottom: -1,
    width: 28,
    height: 2.5,
    borderRadius: 1.25,
  },

  // Empty / loading
  emptyWrap: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 15, fontWeight: '500' },

  // Scroll-to-top FAB
  scrollTopBtn: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 5,
  },
  scrollTopText: {
    fontSize: 13, fontWeight: '700', color: '#fff',
  },

  // Scorers summary row
  scorersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 8,
    gap: 8,
  },
  scorersSide: {
    flex: 1,
  },
  scorersBall: {
    fontSize: 13,
  },
  scorerLine: {
    fontSize: 10,
    fontWeight: '500',
    lineHeight: 15,
  },
});
