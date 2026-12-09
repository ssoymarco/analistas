// Pantalla de un partido de fútbol (v2), copia del prototipo (`game()` de
// `fb.js`): barra de arriba con el título que abre la liga y el marcador
// compacto al desplazar, el encabezado con los dos equipos, los goleadores y
// las pestañas (Previa / En vivo / Resumen, Alineaciones, Estadísticas, Tabla e
// Historial). Cada pestaña vive en su archivo, en `./panes`.
//
// Todo lo que muestra sale de Firestore (ver `useFixtureDetail`): la app no
// consulta al proveedor de datos.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { RoundButton } from '../../../ui/RoundButton';
import { BackIcon, BellIcon, CheckIcon, ClockIcon, ShareIcon } from '../../../ui/icons';
import { TeamLogo } from '../../../ui/TeamLogo';
import { SkeletonPane } from '../../../components/Skeleton';
import { EstadioSheet } from '../../../components/EstadioSheet';
import { useFixtureDetail } from '../../../hooks/useFixtureDetail';
import { useStandings } from '../../../hooks/useStandings';
import { useCountdown } from '../../../hooks/useCountdown';
import { useFeedStalled } from '../../../hooks/useFeedStalled';
import { useLiveTick, computeLiveMinuteSeconds, formatLiveMinute } from '../../../hooks/useLiveTick';
import { useUserStats } from '../../../contexts/UserStatsContext';
import { useNotificationPrefs } from '../../../contexts/NotificationPrefsContext';
import { useFavorites } from '../../../contexts/FavoritesContext';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { logEvent, ANALYTICS_EVENTS } from '../../../services/analytics';
import { reportTabBarScroll, useTabBarSpace } from '../../../navigation/tabBar';
import type { PartidosStackParamList } from '../../../navigation/AppNavigator';
import { getLeagueDisplayName, isFriendliesLeague } from '../../../config/leagues';
import { DOWNLOAD_URL } from '../../../config/site';
import { deadStateLabelKey, isPreKickoffStateId } from '../../../utils/deadState';
import { formatMatchTime } from '../../../utils/formatMatchTime';
import { haptics } from '../../../utils/haptics';
import { fitName } from '../../../utils/fitName';
import { matchColors } from '../../../utils/matchColors';
import { translateNationalTeam } from '../../../utils/nationalTeams';
import { ordinal } from '../../../utils/ordinal';
import { roundDisplayName } from '../../../utils/roundLabel';
import type { MatchEvent, Team } from '../../../data/types';
import type { MatchPaneProps, MatchPhase, MatchTabKey } from './types';
import { PreviaPane } from './panes/PreviaPane';
import { ResumenPane } from './panes/ResumenPane';
import { AlineacionesPane } from './panes/AlineacionesPane';
import { EstadisticasPane } from './panes/EstadisticasPane';
import { TablaPane } from './panes/TablaPane';
import { HistorialPane } from './panes/HistorialPane';
import { PageScrollContext } from '../../../ui/Cuadro';
import { SwipeView } from '../../../ui/SwipeView';
import { EstadioChip, LockPill, ModesRow, WhenChip } from '../../../ui/LockPill';
import { useLockScreen } from '../../../services/lockScreen';
import { useMatchBell } from './useMatchBell';
import { fbLockSpec } from '../../../services/lockScreen/builders';
import { Toast, useToast } from '../../noticias/Parts';

type Props = NativeStackScreenProps<PartidosStackParamList, 'MatchDetail'>;

/** A partir de aquí el título de arriba deja su lugar al marcador compacto (`scrollTop > 118` en el prototipo). */
const COMPACT_AT = 118;

export const MatchScreen: React.FC<Props> = ({ route }) => {
  const { match } = route.params;
  const v = useV2();
  const { t, i18n } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const tabBarSpace = useTabBarSpace();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const { isFollowingTeam, toggleFollowTeam } = useFavorites();

  const { detail, liveMatch, loading } = useFixtureDetail(match.id, match.homeTeam.id, match.awayTeam.id, match.status);
  // El partido recién leído (marcador y minuto reales) manda sobre el que venía de la lista.
  const m = liveMatch ?? match;

  // ── En qué momento está el partido ────────────────────────────────────────
  // Un retraso antes del silbatazo llega como «terminado» (así el reloj no se
  // dispara, ver utils/deadState.ts), pero el balón no ha rodado: es previa.
  const preKickoffDelay = isPreKickoffStateId(m.stateId);
  const rawLive = (m.status === 'live' || m.status === 'interrupted') && !preKickoffDelay;
  const rawFinal = m.status === 'finished' && !preKickoffDelay;
  // Una vez que empezó, no regresa a la previa aunque una lectura diga «programado».
  const startedRef = useRef(false);
  if (rawLive || rawFinal || (typeof m.minute === 'number' && m.minute > 0)) startedRef.current = true;
  const phase: MatchPhase = rawFinal ? 'final' : rawLive || startedRef.current ? 'live' : 'pre';
  const pre = phase === 'pre';
  const live = phase === 'live';
  const final = phase === 'final';
  // Aplazado, cancelado, abandonado: no hay marcador que mostrar.
  const deadKey = final ? deadStateLabelKey(m.stateId) : null;

  // ── Lo que se sigue de este partido ───────────────────────────────────────
  const { incrementMatchesViewed } = useUserStats();
  const { isMatchEstadio, getMatchEstadioDelay, endMatchEstadioLocally } = useNotificationPrefs();
  const [estadioSheet, setEstadioSheet] = useState(false);
  // La campana sigue solo este partido, o lo silencia si ya sigues a un equipo (`gf` de fb.js).
  const bell = useMatchBell(m, final);
  const estadioSession = isMatchEstadio(match.id);
  const estadioOn = estadioSession && !final;
  const estadioDelay = getMatchEstadioDelay(match.id);
  useEffect(() => {
    if (final && estadioSession) endMatchEstadioLocally(match.id);
  }, [final, estadioSession, match.id, endMatchEstadioLocally]);

  useEffect(() => {
    incrementMatchesViewed(match.id);
    logEvent(ANALYTICS_EVENTS.OPEN_MATCH, { match_id: match.id, league: match.league ?? '', status: match.status ?? '' });
  }, [match.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Reloj ─────────────────────────────────────────────────────────────────
  const countdown = useCountdown(pre ? m.startingAtUtc ?? match.startingAtUtc : undefined);
  const feedStalled = useFeedStalled(m) && pre;
  const tickNow = useLiveTick(live);
  const liveDisplay = live ? computeLiveMinuteSeconds(m, tickNow) : null;
  const clock = !live
    ? ''
    : m.status === 'interrupted'
      ? t(m.statusShort === 'SUSP' ? 'matchStatus.suspended' : 'matchStatus.interrupted')
      : m.stateLabel === 'HT'
        ? t('mx.shell.halfTime')
        : m.stateLabel === 'ETB'
          ? t('matchStatus.etBreak')
          // Eliminatoria empatada a los 90: aún no se sabe si hay prórroga (el «Final» en espera).
          : m.stateLabel === 'R90'
          ? t('matchStatus.regulationEnd')
          : m.stateLabel === 'PEN'
            // La tanda en curso lleva su cuenta: «Penales 3–2».
            ? [t('matchStatus.penalties'), typeof m.homePenScore === 'number' && typeof m.awayPenScore === 'number'
                ? `${m.homePenScore}–${m.awayPenScore}` : ''].filter(Boolean).join(' ')
            : (liveDisplay && formatLiveMinute(liveDisplay)) || (typeof m.minute === 'number' ? `${m.minute}'` : '');

  // ── Textos del encabezado ─────────────────────────────────────────────────
  const leagueName = isFriendliesLeague(m.league || match.league)
    ? t('league.friendly')
    : getLeagueDisplayName(m.leagueId ?? match.leagueId, m.league || match.league);
  const roundName = roundDisplayName(m.roundLabel ?? match.roundLabel, t, m.leagueId ?? match.leagueId);
  const title = roundName ? `${leagueName} · ${roundName}` : leagueName;
  const kickoff = formatMatchTime(m.time, timeFormat);
  const { dayLabel, shortDate, isToday } = useMemo(() => {
    const [y, mo, d] = (m.date || '').split('-').map(Number);
    if (!y || !mo || !d) return { dayLabel: '', shortDate: '', isToday: false };
    const dt = new Date(y, mo - 1, d);
    const days = t('dates.daysShort', { returnObjects: true }) as string[];
    const months = t('dates.monthsShort', { returnObjects: true }) as string[];
    const now = new Date();
    return {
      dayLabel: `${days[dt.getDay()].toLowerCase()} ${d} ${months[mo - 1]}`,
      shortDate: `${d} ${months[mo - 1]}`,
      isToday: now.getFullYear() === y && now.getMonth() === mo - 1 && now.getDate() === d,
    };
  }, [m.date, t]);

  const hasPens = typeof m.homePenScore === 'number' && typeof m.awayPenScore === 'number';
  // Quién perdió (su número va atenuado): por penales si los hubo, si no por el marcador.
  const loser: 'home' | 'away' | null = !final
    ? null
    : hasPens
      ? m.homePenScore! > m.awayPenScore! ? 'away' : 'home'
      : m.homeScore > m.awayScore ? 'away' : m.awayScore > m.homeScore ? 'home' : null;
  // Suspendido o interrumpido: el balón no rueda, así que no dice «EN VIVO» ni va en rojo.
  const halted = live && m.status === 'interrupted';
  const statusLine = deadKey
    ? t(deadKey)
    : final
      ? [
          t('mx.shell.final'),
          hasPens
            ? t('mx.shell.pens', { home: m.homePenScore, away: m.awayPenScore })
            : m.statusShort === 'AET' ? t('mx.shell.afterExtra') : '',
          shortDate,
        ].filter(Boolean).join(' · ')
      : halted ? clock : t('mx.shell.liveClock', { clock });
  // El global de una eliminatoria a dos partidos: solo en la vuelta (decisión del dueño, 6-dic-2026).
  // Antes de empezar es el resultado de la ida; después, la ida más el marcador.
  const leg = deadKey ? undefined : m.firstLeg ?? detail?.firstLeg;
  const aggText = leg
    ? `(${t('matches.aggregate')} ${leg.home + (pre ? 0 : m.homeScore)}–${leg.away + (pre ? 0 : m.awayScore)})`
    : '';
  const countdownText = !countdown
    ? ''
    : countdown.isPast
      ? t('mx.shell.aboutToStart')
      : countdown.totalMs > 2 * 86400000
        ? t('mx.shell.inDays', { count: Math.ceil(countdown.totalMs / 86400000) })
        : countdown.days
          ? `${countdown.days} d ${pad(countdown.hours)} h ${pad(countdown.minutes)} min`
          : `${pad(countdown.hours)}:${pad(countdown.minutes)}:${pad(countdown.seconds)}`;

  // ── Lugar de cada equipo en la tabla (para la tarjeta de la pantalla de bloqueo).
  // El dueño quitó la línea «Local · 6.º» de debajo del nombre (6-dic-2026). ──
  const { standings } = useStandings(m.seasonId ?? match.seasonId ?? null);
  const place = (team: Team) => {
    const row = standings.find(r => String(r.team.id) === String(team.id));
    return row ? ordinal(row.position, i18n.language) : '';
  };
  // ── Pantalla de bloqueo (`laRow` del prototipo): encendida si sigues a alguno ──
  const lockSpec = useMemo(
    () => (deadKey ? null : fbLockSpec(m, t, { home: place(m.homeTeam), away: place(m.awayTeam) })),
    [m, deadKey, t, standings], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const lock = useLockScreen(lockSpec, isFollowingTeam(m.homeTeam.id) || isFollowingTeam(m.awayTeam.id));
  const [toast, showToast] = useToast();
  const onBell = useCallback(() => showToast(bell.toggle()), [bell, showToast]);
  const onLock = useCallback(() => { lock.toggle().then(msg => { if (msg) showToast(msg); }).catch(() => {}); }, [lock, showToast]);
  const showLock = lock.show && !final && !deadKey;

  // ── Goleadores bajo el marcador ───────────────────────────────────────────
  const scorers = useMemo(() => (pre ? { home: [], away: [] } : scorerLines(detail?.events ?? [])), [detail?.events, pre]);
  const hasScorers = scorers.home.length > 0 || scorers.away.length > 0;

  // ── Pestañas ──────────────────────────────────────────────────────────────
  const tabs: { key: MatchTabKey; label: string }[] = pre
    ? [
        { key: 'resumen', label: t('matchTabs.preview') },
        { key: 'alin', label: t('mx.shell.tabLineups') },
        { key: 'tabla', label: t('matchTabs.standings') },
        { key: 'h2h', label: t('mx.shell.tabHistory') },
      ]
    : [
        { key: 'resumen', label: live ? t('matchTabs.live') : t('matchTabs.summary') },
        { key: 'alin', label: t('mx.shell.tabLineups') },
        { key: 'stats', label: t('matchTabs.stats') },
        { key: 'tabla', label: t('matchTabs.standings') },
        { key: 'h2h', label: t('mx.shell.tabHistory') },
      ];
  const [tabState, setTab] = useState<MatchTabKey>('resumen');
  const tab = tabs.some(x => x.key === tabState) ? tabState : 'resumen';
  const scrollRef = useRef<ScrollView>(null);
  const headH = useRef(0);
  const scrollY = useRef(0);
  // El cuadro de la pestaña Tabla baja la pantalla hasta la llave del partido si quedó fuera de la vista.
  const pageScroll = useMemo(() => ({
    scrollBy: (dy: number) => scrollRef.current?.scrollTo({ y: Math.max(0, scrollY.current + dy), animated: true }),
  }), []);
  const goTab = useCallback((key: MatchTabKey) => {
    haptics.selection();
    setTab(key);
    // Si las pestañas ya están pegadas arriba, la nueva empieza desde su principio.
    if (scrollY.current > headH.current) scrollRef.current?.scrollTo({ y: headH.current, animated: false });
  }, []);
  const tabKeys = useMemo(() => tabs.map(x => x.key), [tabs]);

  // ── Marcador compacto al desplazar ────────────────────────────────────────
  const [compact, setCompact] = useState(false);
  const compactAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(compactAnim, { toValue: compact ? 1 : 0, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [compact, compactAnim]);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    reportTabBarScroll(e);
    const y = e.nativeEvent.contentOffset.y;
    scrollY.current = y;
    setCompact(y > COMPACT_AT);
  }, []);

  // ── Acciones ──────────────────────────────────────────────────────────────
  const openLeague = () =>
    navigation.push('LeagueDetail', {
      leagueId: Number(m.leagueId ?? match.leagueId) || 0,
      leagueName: m.league || match.league,
      seasonId: m.seasonId ?? match.seasonId,
      leagueLogo: m.leagueLogo ?? match.leagueLogo,
    });
  const openTeam = (team: Team) => {
    const n = Number(team.id);
    if (!isNaN(n) && n > 0) navigation.push('TeamDetail', { teamId: n, teamName: team.name, teamLogo: team.logo, seasonId: m.seasonId });
  };
  const follow = (team: Team) => {
    haptics.selection();
    toggleFollowTeam(team.id);
  };
  const share = useCallback(async () => {
    haptics.light();
    const home = translateNationalTeam(m.homeTeam.name);
    const away = translateNationalTeam(m.awayTeam.name);
    const score = `${home} ${m.homeScore}-${m.awayScore} ${away}`;
    const message = live
      ? t('matchShare.live', { score, league: leagueName, url: DOWNLOAD_URL })
      : final
        ? t('matchShare.finished', { score, league: leagueName, url: DOWNLOAD_URL })
        : t('matchShare.scheduled', { match: `${home} vs ${away}`, league: leagueName, url: DOWNLOAD_URL });
    try {
      await Share.share({ message });
    } catch {
      /* se cerró la hoja de compartir */
    }
  }, [m, live, final, leagueName, t]);

  const colors = useMemo(() => matchColors(m, v.t1), [m.homeTeam.id, m.awayTeam.id, v.t1]); // eslint-disable-line react-hooks/exhaustive-deps
  const paneProps: MatchPaneProps = { match: m, detail, phase, colors, standings, goTab, bellOn: bell.on, onBell };
  const homeName = translateNationalTeam(m.homeTeam.name);
  const awayName = translateNationalTeam(m.awayTeam.name);

  // ── Piezas ────────────────────────────────────────────────────────────────
  const followBtn = (team: Team, name: string, badge: boolean) => {
    const on = isFollowingTeam(team.id);
    return (
      <Pressable
        onPress={() => follow(team)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityLabel={t('mx.shell.followTeam', { name })}
        style={[
          badge ? s.folBadge : s.fol,
          { borderColor: v.isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.6)' },
          badge && { backgroundColor: v.bg },
          on && (badge ? { backgroundColor: v.emerald, borderColor: v.emerald } : { backgroundColor: v.emeraldDim, borderColor: v.emerald }),
        ]}
      >
        {on ? (
          <CheckIcon size={badge ? 12 : 16} color={badge ? '#ffffff' : v.accent} />
        ) : (
          <Text allowFontScaling={false} style={[badge ? s.folBadgeText : s.folText, { color: v.t2 }]}>+</Text>
        )}
      </Pressable>
    );
  };
  const side = (team: Team, name: string, big: boolean) => (
    <Pressable style={s.side} onPress={() => openTeam(team)} accessibilityRole="button" accessibilityLabel={name}>
      <TeamLogo logo={team.logo} size={big ? 62 : 54} />
      <Text {...fitName(name)} style={[big ? s.sideNameBig : s.sideName, { color: v.t1 }]}>{name}</Text>
    </Pressable>
  );
  const scoreNum = (n: number, dim: boolean) => (
    <Text allowFontScaling={false} style={[s.big, { color: dim ? v.t3 : v.t1 }]}>{n}</Text>
  );

  const showScore = !pre && !deadKey;
  const miniMain = showScore ? `${m.homeScore} – ${m.awayScore}` : kickoff;
  const miniSmall = deadKey ? t(deadKey) : final ? t('mx.shell.final') : live ? clock : isToday ? t('dates.today') : dayLabel;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />

      {/* ── Barra de arriba ── */}
      <View style={s.top}>
        <RoundButton size={36} onPress={() => navigation.goBack()} accessibilityLabel={t('mx.shell.back')}>
          {color => <BackIcon size={20} color={color} />}
        </RoundButton>
        <View style={s.tt}>
          <Animated.View
            pointerEvents={compact ? 'none' : 'auto'}
            style={[
              s.ttLayer,
              {
                opacity: compactAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
                transform: [{ translateY: compactAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }) }],
              },
            ]}
          >
            <Pressable style={s.ttl} onPress={openLeague} accessibilityRole="button" accessibilityLabel={title}>
              {!!(m.leagueLogo ?? match.leagueLogo) && <TeamLogo logo={m.leagueLogo ?? match.leagueLogo} size={16} />}
              <Text numberOfLines={1} style={[s.ttlText, { color: v.t2 }]}>{title}</Text>
            </Pressable>
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[
              s.ttLayer,
              s.mini,
              {
                opacity: compactAnim,
                transform: [{ translateY: compactAnim.interpolate({ inputRange: [0, 1], outputRange: [7, 0] }) }],
              },
            ]}
          >
            <TeamLogo logo={m.homeTeam.logo} size={24} />
            <View style={s.ms}>
              <Text allowFontScaling={false} numberOfLines={1} style={[s.msMain, { color: v.t1 }]}>{miniMain}</Text>
              <Text allowFontScaling={false} numberOfLines={1} style={[s.msSmall, { color: live ? v.live : v.t3 }]}>{miniSmall}</Text>
            </View>
            <TeamLogo logo={m.awayTeam.logo} size={24} />
          </Animated.View>
        </View>
        {!final && (
          <>
            <RoundButton size={34} on={bell.on} onPress={onBell} accessibilityLabel={t('mx.shell.followMatch')}>
              {color => <BellIcon size={17} color={color} />}
            </RoundButton>
            <RoundButton size={34} on={estadioOn} onPress={() => { haptics.medium(); setEstadioSheet(true); }} accessibilityLabel={t('mx.shell.estadio')}>
              {() => <Text allowFontScaling={false} style={s.emoji}>🏟️</Text>}
            </RoundButton>
          </>
        )}
        <RoundButton size={34} onPress={share} accessibilityLabel={t('mx.shell.share')}>
          {color => <ShareIcon size={17} color={color} />}
        </RoundButton>
      </View>

      <ScrollView
        ref={scrollRef}
        stickyHeaderIndices={[1]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentContainerStyle={{ paddingBottom: tabBarSpace }}
      >
        {/* 0 · Encabezado (se va con el desplazamiento) */}
        <View onLayout={e => { headH.current = e.nativeEvent.layout.height; }}>
          {showLock ? (
            <ModesRow>
              {pre && <WhenChip text={`${kickoff} · ${dayLabel}`} />}
              <LockPill on={lock.on} onPress={onLock} />
              {estadioOn && <EstadioChip min={estadioDelay} />}
            </ModesRow>
          ) : estadioOn && (
            <View style={[s.estp, { borderColor: v.emerald, backgroundColor: v.emeraldDim }]}>
              <Text style={[s.estpText, { color: v.emerald }]}>{t('mx.shell.estadioOn', { min: estadioDelay })}</Text>
            </View>
          )}
          {pre || deadKey ? (
            <>
              {!deadKey && !showLock && (
                <View style={[s.whenp, { backgroundColor: v.surface }]}>
                  <ClockIcon size={15} color={v.t2} />
                  <Text style={[s.whenpText, { color: v.t2 }]}>{`${kickoff} · ${dayLabel}`}</Text>
                </View>
              )}
              {/* Con `key`: sin ella React reaprovecha las cajas al pasar de «por empezar» a «en vivo» y la
                  columna derecha se queda con el ancho del «VS» de antes (el marcador se va a la izquierda). */}
              <View key="pre" style={s.heroPre}>
                {followBtn(m.homeTeam, homeName, false)}
                {side(m.homeTeam, homeName, true)}
                <View style={s.midPre}>
                  <Text allowFontScaling={false} style={[s.vs, { color: v.t3 }]}>VS</Text>
                  {deadKey ? (
                    <Text style={[s.cd, { color: v.t3 }]}>{t(deadKey)}</Text>
                  ) : feedStalled ? (
                    <Text style={[s.cd, { color: v.amber }]}>{t('matchStatus.noLiveData')}</Text>
                  ) : (
                    <Text allowFontScaling={false} numberOfLines={1} style={[s.cd, { color: v.emerald }]}>{countdownText}</Text>
                  )}
                  {!!aggText && <Text numberOfLines={1} style={[s.st, { color: v.t3, marginTop: 4 }]}>{aggText}</Text>}
                </View>
                {side(m.awayTeam, awayName, true)}
                {followBtn(m.awayTeam, awayName, false)}
              </View>
            </>
          ) : (
            <>
              <View key="live" style={s.hero}>
                <View style={s.sidew}>
                  {side(m.homeTeam, homeName, false)}
                  {followBtn(m.homeTeam, homeName, true)}
                </View>
                <View style={s.mid}>
                  <View style={s.bigRow}>
                    {scoreNum(m.homeScore, loser === 'home')}
                    <Text allowFontScaling={false} style={[s.dash, { color: v.t3 }]}>–</Text>
                    {scoreNum(m.awayScore, loser === 'away')}
                  </View>
                  <Text style={[s.st, { color: halted ? v.amber : live ? v.live : v.t3 }]}>{statusLine}</Text>
                  {!!aggText && <Text style={[s.st, { color: v.t3, marginTop: 2 }]}>{aggText}</Text>}
                </View>
                <View style={s.sidew}>
                  {side(m.awayTeam, awayName, false)}
                  {followBtn(m.awayTeam, awayName, true)}
                </View>
              </View>
              {hasScorers && (
                <View style={s.fbgs}>
                  <View style={s.fbgsCol}>
                    {scorers.home.map(g => (
                      <Text key={g.name + g.mins} style={[s.fbgsText, { color: v.t2, textAlign: 'right' }]}>
                        {g.name}{!!g.name && ' '}<Text style={{ color: v.t3 }}>{g.mins}</Text>
                      </Text>
                    ))}
                  </View>
                  <Text allowFontScaling={false} style={s.fbgsBall}>⚽</Text>
                  <View style={s.fbgsCol}>
                    {scorers.away.map(g => (
                      <Text key={g.name + g.mins} style={[s.fbgsText, { color: v.t2 }]}>
                        {g.name}{!!g.name && ' '}<Text style={{ color: v.t3 }}>{g.mins}</Text>
                      </Text>
                    ))}
                  </View>
                </View>
              )}
            </>
          )}
        </View>

        {/* 1 · Pestañas (se quedan pegadas arriba) */}
        <View style={[s.gtabsWrap, { backgroundColor: v.bg, borderBottomColor: v.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.gtabs} accessibilityRole="tablist">
            {tabs.map(x => {
              const on = x.key === tab;
              return (
                <Pressable
                  key={x.key}
                  onPress={() => goTab(x.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={[s.gt, { borderBottomColor: on ? v.brand : 'transparent' }]}
                >
                  <Text style={[s.gtText, { color: on ? v.t1 : v.t3, fontWeight: on ? '800' : '600' }]}>{x.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* 2 · Contenido de la pestaña */}
        <PageScrollContext.Provider value={pageScroll}>
        <SwipeView style={s.pane} keys={tabKeys} current={tab} onChange={goTab}>
          {loading && !detail ? (
            <SkeletonPane />
          ) : tab === 'resumen' ? (
            pre ? <PreviaPane {...paneProps} /> : <ResumenPane {...paneProps} />
          ) : tab === 'alin' ? (
            <AlineacionesPane {...paneProps} />
          ) : tab === 'stats' ? (
            <EstadisticasPane {...paneProps} />
          ) : tab === 'tabla' ? (
            <TablaPane {...paneProps} />
          ) : (
            <HistorialPane {...paneProps} />
          )}
        </SwipeView>
        </PageScrollContext.Provider>
      </ScrollView>

      <EstadioSheet
        visible={estadioSheet}
        onClose={() => setEstadioSheet(false)}
        match={{ id: match.id, homeTeamId: m.homeTeam.id || match.homeTeam.id, awayTeamId: m.awayTeam.id || match.awayTeam.id }}
        matchLabel={`${homeName} vs ${awayName}`}
        finished={final}
        onChanged={() => setEstadioSheet(false)}
      />
      <Toast message={toast} />
    </SafeAreaView>
  );
};

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Goleadores de cada lado, un renglón por jugador: «Camavinga 51'»,
 * «Rondón 70' (p), 82'», «Pérez 12' (pp)». Igual que `scorers()` del prototipo.
 * El nombre y sus minutos van aparte: los minutos se pintan más tenues (decisión del dueño, 6-dic-2026).
 */
interface ScorerLine { name: string; mins: string }
function scorerLines(events: MatchEvent[]): { home: ScorerLine[]; away: ScorerLine[] } {
  const goals = events
    .filter(e => e.type === 'goal' || e.type === 'own-goal' || e.type === 'penalty-goal')
    .sort((a, b) => a.minute - b.minute || (a.addedTime ?? 0) - (b.addedTime ?? 0));
  const col = (team: 'home' | 'away') => {
    const by = new Map<string, string[]>();
    for (const g of goals) {
      if (g.team !== team) continue;
      const key = `${g.player || ''}${g.type === 'own-goal' ? '|og' : ''}`;
      const minute = (g.addedTime ? `${g.minute}+${g.addedTime}'` : `${g.minute}'`) + (g.type === 'penalty-goal' ? ' (p)' : '');
      by.set(key, [...(by.get(key) ?? []), minute]);
    }
    return [...by.entries()].map(([key, mins]) => {
      const name = key.split('|')[0].replace(/^[A-ZÁÉÍÓÚ]\. /, '');
      return { name, mins: `${mins.join(', ')}${key.endsWith('|og') ? ' (pp)' : ''}` };
    });
  };
  return { home: col('home'), away: col('away') };
}

const s = StyleSheet.create({
  // Barra de arriba (`.top`)
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 8 },
  tt: { flex: 1, height: 36 },
  ttLayer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  ttl: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, maxWidth: '100%', height: 36 },
  ttlText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), flexShrink: 1 },
  mini: { flexDirection: 'row', gap: 10 },
  ms: { alignItems: 'center', flexShrink: 1 },
  msMain: { ...scoreFont(15, '800'), lineHeight: 16.5 },
  msSmall: { fontSize: 9.5, fontWeight: '700', lineHeight: 10.45 },
  emoji: { fontSize: 15, lineHeight: 21.75 },

  // Modo Estadio activo (`.estp`) y hora de inicio (`.whenp`)
  estp: { alignSelf: 'center', maxWidth: '92%', marginTop: 2, marginBottom: 8, borderWidth: 1.5, borderRadius: 20, paddingVertical: 5, paddingHorizontal: 14 },
  estpText: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  whenp: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4, marginBottom: 10, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 14 },
  whenpText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },

  // Encabezado (`.hero`): en vivo y terminado
  hero: { flexDirection: 'row', alignItems: 'flex-start', gap: 4, paddingTop: 8, paddingHorizontal: 14, paddingBottom: 14 },
  sidew: { flex: 1, alignItems: 'center' },
  side: { flex: 1, alignSelf: 'stretch', alignItems: 'center', gap: 7 },
  sideName: { fontSize: 13.5, fontWeight: '700', lineHeight: 16.2, textAlign: 'center' },
  sideNameBig: { fontSize: 14, fontWeight: '700', lineHeight: 16.8, textAlign: 'center' },
  mid: { width: 132, alignItems: 'center', paddingTop: 8 },
  bigRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  big: { ...scoreFont(34, '800'), lineHeight: 37.4, letterSpacing: -0.68 },
  dash: { ...scoreFont(18, '600'), lineHeight: 19.8 },
  st: { marginTop: 4, fontSize: 11, fontWeight: '700', lineHeight: lh(11), textAlign: 'center' },
  folBadge: { position: 'absolute', top: 32, left: '50%', marginLeft: 12, width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  folBadgeText: { fontSize: 13, fontWeight: '800', lineHeight: 15 },

  // Encabezado antes del partido (`.hero.pre`)
  heroPre: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4, paddingHorizontal: 10, paddingBottom: 16 },
  fol: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginBottom: 34 },
  folText: { fontSize: 17, fontWeight: '700', lineHeight: 20 },
  midPre: { width: 112, alignItems: 'center' },
  vs: { fontSize: 26, fontWeight: '900', lineHeight: lh(26), letterSpacing: 0.52 },
  cd: { marginTop: 2, fontSize: 12, fontWeight: '800', lineHeight: lh(12), letterSpacing: 0.12, fontVariant: ['tabular-nums'], textAlign: 'center' },

  // Goleadores (`.fbgs`)
  fbgs: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 16, paddingBottom: 12 },
  fbgsCol: { flex: 1, gap: 2 },
  fbgsText: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  // El balón va centrado a lo alto de la lista de goleadores (decisión del dueño, 6-dic-2026; el prototipo lo deja arriba).
  fbgsBall: { fontSize: 11, lineHeight: lh(11), opacity: 0.7, alignSelf: 'center' },

  // Pestañas (`.gtabs`) y contenido (`.pane`)
  gtabsWrap: { borderBottomWidth: 1 },
  gtabs: { flexGrow: 1, gap: 2, paddingHorizontal: 10 },
  gt: { flexGrow: 1, alignItems: 'center', paddingTop: 11, paddingHorizontal: 8, paddingBottom: 10, borderBottomWidth: 2 },
  gtText: { fontSize: 13, lineHeight: lh(13) },
  pane: { gap: 12, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 30 },
});
