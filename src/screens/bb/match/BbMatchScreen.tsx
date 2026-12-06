// Pantalla de un juego de béisbol (v2), copia del prototipo (`game()` de bb.js):
// barra de arriba con la liga y la etapa (abre la liga), el marcador compacto al
// desplazar, la campana del juego (mientras no termina) y compartir; el encabezado
// con el visitante a la izquierda; y las pestañas.
//
//  · Por jugar: la hora, «Pantalla de bloqueo», seguir a cada equipo, VS y la cuenta
//    regresiva («en N días» si falta más de dos), cómo llega la serie. Pestañas
//    Previa, Tabla e Historial.
//  · En vivo: el marcador sale de las lecturas guardadas (bb_game_details), con la
//    carrera que acaba de entrar resaltada, «● Alta de la 5.ª», la serie, la tira
//    «Ahora» y la pizarra con la media entrada en curso marcada. Pestañas En vivo,
//    Tabla e Historial.
//  · Final: el perdedor atenuado, «Final · entradas extra / · 7 entradas · 2 dic», la
//    serie y la pizarra. Pestañas Resumen, Estadísticas, Tabla e Historial.
//
// Todo sale de Firestore (colecciones bb_*, docs/BEISBOL_SERVIDOR.md); la tabla, las
// series y los números se calculan con el índice de la temporada, como el prototipo.
//
// El Modo Estadio (🏟️ del prototipo) va junto a la campana (components/SportEstadio.tsx);
// el retraso lo hace el servidor (functions/src/sport-estadio.ts), igual que en NBA y NFL.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { RoundButton } from '../../../ui/v2/RoundButton';
import { BackIcon, BellIcon, CheckIcon, ClockIcon, ShareIcon } from '../../../ui/v2/icons';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { Note } from '../../../ui/v2/Blk';
import { SkeletonMatch } from '../../../components/Skeleton';
import { useFavorites } from '../../../contexts/FavoritesContext';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { reportTabBarScroll, useTabBarSpace } from '../../../navigation/tabBar';
import { DOWNLOAD_URL } from '../../../config/site';
import { formatMatchTime } from '../../../utils/formatMatchTime';
import { haptics } from '../../../utils/haptics';
import { fitName } from '../../../utils/fitName';
import { ordinal } from '../../../utils/ordinal';
import { mixColor } from '../../match/resumen/calc';
import { Toast, useToast } from '../../noticias/Parts';
import { PageScrollContext } from '../../../ui/v2/Cuadro';
import { SwipeView } from '../../../ui/v2/SwipeView';
import { EstadioChip, LockPill, ModesRow, WhenChip } from '../../../ui/v2/LockPill';
import { useSportEstadioUi } from '../../../components/SportEstadio';
import { useLockScreen } from '../../../services/lockScreen';
import { bbLockSpec } from '../../../services/lockScreen/builders';
import { useBbGameBell } from '../../avisos/GameBell';
import { bbFollowKey, useBbFollow } from '../follow';
import { isPastSeason, useBbGame, useBbH2H, useBbOdds, useBbSeason, useBbWinProb } from '../../../services/baseball/game';
import { bbClubOf } from '../../../services/baseball/types';
import type { BbPaneProps, BbTabKey } from './ctx';
import {
  LG_NAME, T, extra, fromDoc, gameNo, lvAt, lvG, miniSeason, mixPct, pairColors, readingOfDoc, rec, serie, serieTxt, stageOf, withGame,
  type BbT, type LiveV,
} from './model';
import { Crest } from './pieces/Bits';
import { FinalLine, LiveLine, NowStrip, segShort, segTxt, usePulse } from './pieces/Live';
import { BbTabla } from './pieces/Tables';
import { PreviaPane } from './panes/PreviaPane';
import { ResumenPane, StatsPane, VivoPane } from './panes/ResumenPane';
import { HistorialPane } from './panes/HistorialPane';

const pad = (n: number) => String(n).padStart(2, '0');
const hm = (ts: number) => { const d = new Date(ts * 1000); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

export function BbMatchScreen({ route }: { route: { params: { gameId: number | string } } }) {
  const gameId = String(route.params.gameId);
  const v = useV2();
  const { t, i18n } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const tabBarSpace = useTabBarSpace();
  const navigation = useNavigation<any>();
  const { isFollowingSport } = useFavorites();
  const { game, detail, loading } = useBbGame(gameId);
  const bell = useBbGameBell(game);
  const [toast, showToast] = useToast();
  const onBell = useCallback(() => showToast(bell.toggle()), [bell, showToast]);

  const season = useBbSeason(game?.leagueId ?? null, game?.season ?? null);
  const { wp, key: wpKey } = useBbWinProb(game ? (game.lg === 'mlbst' ? 'mlb' : game.lg) : null);
  const odds = useBbOdds(game && game.status === 'scheduled' ? gameId : null);

  // ── El juego y su temporada (el documento manda: es lo último del vivo) ──
  // Un juego de una temporada anterior que la app no trae armada: solo el juego, sin récords calculados con él.
  const S0 = useMemo(() => {
    if (!game) return null;
    if (season) return season;
    if (season === undefined) return null;
    const m = miniSeason(game);
    return isPastSeason(game.leagueId, game.season) ? { ...m, official: {} } : m;
  }, [game, season]);
  const g = useMemo(() => {
    if (!game || !S0) return null;
    const prev = S0.by[String(game.id)];
    const x = fromDoc(game, prev?.k ?? -1);
    // En una temporada anterior la fase (Serie Mundial, Serie Final…) y los equipos los dice la serie que trae la app:
    // el proveedor usa otro número para algunos equipos de entonces (Mariachis de Guadalajara).
    return S0.official && prev ? { ...x, kind: prev.kind, a: prev.a, h: prev.h } : x;
  }, [game, S0]);
  const S = useMemo(() => (S0 && g ? withGame(S0, g) : null), [S0, g]);
  const live = g?.st === 'live';
  const final = g?.st === 'final';
  const sched = !!g && !live && !final;
  // Modo Estadio (`bbs:est-` del prototipo): el botón 🏟️ junto a la campana y la franja arriba.
  const est = useSportEstadioUi('bb', game ? {
    id: String(game.id), timestamp: game.timestamp,
    teamIds: [game.home.club ?? bbClubOf(game.home.id), game.away.club ?? bbClubOf(game.away.id)].map(String),
    label: `${game.away.shortName} ${t('estadioMode.at')} ${game.home.shortName}`,
  } : null, { final: final || game?.status === 'finished' || game?.status === 'canceled' || game?.status === 'postponed', bellOn: bell.on, toast: showToast });
  const h2h = useBbH2H(g?.a ?? '', g?.h ?? '', !!g && !!S && !T(S, g.a).as && !T(S, g.h).as);

  // Lecturas del vivo: las guardadas y, si el documento es más nuevo, la suya al final.
  const lv: LiveV | null = useMemo(() => {
    if (!game) return null;
    const rs = detail?.readings ?? [];
    if (game.status === 'live') {
      const last = rs.length ? Number(rs[rs.length - 1].split(',')[0]) : 0;
      const tail = !rs.length || (game.liveAt ?? 0) > last ? [readingOfDoc(game)] : [];
      return lvAt([...rs, ...tail]);
    }
    if (game.status === 'finished' && rs.length) return lvAt(rs);
    return null;
  }, [game, detail]);
  const G = useMemo(() => (g && live && lv ? lvG(g, lv) : g), [g, live, lv]);

  // ── Fechas ──
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  const days = t('dates.daysShort', { returnObjects: true }) as string[];
  const dateShort = useCallback((ts: number) => { const d = new Date(ts * 1000); return `${d.getDate()} ${months[d.getMonth()]}`; }, [months]);
  const dateLong = useCallback((ts: number) => `${dateShort(ts)} ${new Date(ts * 1000).getFullYear()}`, [dateShort]);
  const timeOf = useCallback((ts: number) => formatMatchTime(hm(ts), timeFormat), [timeFormat]);
  const startText = useCallback((ts: number) => `${days[new Date(ts * 1000).getDay()]} ${dateLong(ts)} · ${timeOf(ts)}`, [days, dateLong, timeOf]);
  const ord = useCallback((n: number) => ordinal(n, i18n.language), [i18n.language]);

  // ── Reloj de la cuenta regresiva ──
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!sched) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [sched]);

  // ── La carrera que acaba de entrar (`flashOf`): el número crece y se pinta un momento ──
  const lastRun = useRef<number | undefined>(undefined);
  const [flash, setFlash] = useState<0 | 1 | -1>(-1);
  const flashAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!lv || !live) return;
    const was = lastRun.current;
    lastRun.current = lv.runT ?? 0;
    if (was === undefined || !lv.runT || was === lv.runT || Date.now() / 1000 - lv.runT >= 120) return;
    setFlash(lv.runS ?? -1);
    flashAnim.setValue(1.3);
    Animated.sequence([
      Animated.delay(1100),
      Animated.timing(flashAnim, { toValue: 1, duration: 1700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start(() => setFlash(-1));
  }, [lv, live, flashAnim]);
  const pulse = usePulse(live);

  // ── Pestañas ──
  const tabs: { key: BbTabKey; label: string }[] = !g
    ? []
    : final
      ? [
          { key: 'resumen', label: t('bbm.tabSummary') },
          { key: 'stats', label: t('bbm.tabStats') },
          // Temporada anterior: su tabla, con el formato de ese año, está en el perfil de la liga.
          ...(S?.official ? [] : [{ key: 'tabla' as const, label: t('bbm.tabTable') }]),
          { key: 'h2h', label: t('bbm.tabHistory') },
        ]
      : [
          { key: 'resumen', label: live ? t('bbm.tabLive') : t('bbm.tabPreview') },
          { key: 'tabla', label: t('bbm.tabTable') },
          { key: 'h2h', label: t('bbm.tabHistory') },
        ];
  const [tabState, setTab] = useState<BbTabKey>('resumen');
  const tab = tabs.some(x => x.key === tabState) ? tabState : 'resumen';
  const [feedAll, setFeedAll] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const headH = useRef(0);
  const scrollY = useRef(0);
  const pageScroll = useMemo(() => ({
    scrollBy: (dy: number) => scrollRef.current?.scrollTo({ y: Math.max(0, scrollY.current + dy), animated: true }),
  }), []);
  const goTab = useCallback((key: BbTabKey) => {
    haptics.selection();
    setTab(key);
    if (scrollY.current > headH.current) scrollRef.current?.scrollTo({ y: headH.current, animated: false });
  }, []);
  const tabKeys = useMemo(() => tabs.map(x => x.key), [tabs]);

  // ── Marcador compacto al desplazar ──
  const compactAt = final || live ? 118 : 150;
  const [compact, setCompact] = useState(false);
  const compactAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(compactAnim, { toValue: compact ? 1 : 0, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [compact, compactAnim]);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    reportTabBarScroll(e);
    const y = e.nativeEvent.contentOffset.y;
    scrollY.current = y;
    setCompact(y > compactAt);
  }, [compactAt]);

  // ── Acciones ──
  const openTeam = useCallback((id: string) => navigation.push('BbTeam', { teamId: id }), [navigation]);
  const openGame = useCallback((id: string) => navigation.push('BbMatch', { gameId: id }), [navigation]);
  const openLeague = () => g && navigation.push('BbLeague', { lg: g.lg });

  // ── Textos de la liga y la serie ──
  const sr = S && g ? serie(S, g) : null;
  const comp = S && g ? `${LG_NAME[g.lg]} · ${stageOf(S, g, t)}${sr && sr.post ? ` · ${t('bbm.gameN', { n: gameNo(S, g) })}` : ''}` : '';
  const sx = S && g ? serieTxt(S, g, t) : '';

  const share = useCallback(async () => {
    if (!S || !G) return;
    haptics.light();
    const A = T(S, G.a), H = T(S, G.h);
    const score = `${A.s} ${G.as}-${G.hs} ${H.s}`;
    const message = live
      ? t('bbm.shareLive', { score, league: comp, url: DOWNLOAD_URL })
      : final
        ? t('bbm.shareFinal', { score, league: comp, url: DOWNLOAD_URL })
        : t('bbm.shareSched', { match: t('bbm.awayAtHome', { away: A.s, home: H.s }), league: comp, url: DOWNLOAD_URL });
    try { await Share.share({ message }); } catch { /* se cerró la hoja */ }
  }, [S, G, live, final, comp, t]);

  // ── Colores de cada lado (`--away` / `--home`) ──
  const [rawL, rawR] = S && g ? pairColors(T(S, g.a), T(S, g.h)) : ['#64748b', '#94a3b8'];
  const colL = mixColor(rawL, mixPct(rawL), v.t1);
  const colR = mixColor(rawR, mixPct(rawR), v.t1);

  // ── Pantalla de bloqueo (`laRow`): encendida si sigues a alguno de los dos ──
  const lockSpec = useMemo(() => {
    if (!game || !S || !g || game.status === 'canceled') return null;
    let serieFinal = sx;
    if (sr && sr.post) serieFinal = sx.replace(`${t('bbm.gameN', { n: gameNo(S, g) })} · `, '');
    return bbLockSpec(game, detail, odds, { comp, colors: [rawL, rawR], recL: rec(S, g.a), recR: rec(S, g.h), serie: serieFinal }, t);
  }, [game, detail, odds, S, g, comp, rawL, rawR, sx, sr, t]);
  const teamF = !!g && !!S && (isFollowingSport(bbFollowKey('team', T(S, g.a).club)) || isFollowingSport(bbFollowKey('team', T(S, g.h).club)));
  const lock = useLockScreen(lockSpec, teamF);
  const onLock = useCallback(() => { lock.toggle().then(msg => { if (msg) showToast(msg); }).catch(() => {}); }, [lock, showToast]);

  const safeTop = (children: React.ReactNode) => (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      {children}
      {est.sheet}
      <Toast message={toast} />
    </SafeAreaView>
  );
  const back = (
    <RoundButton size={36} onPress={() => navigation.goBack()} accessibilityLabel={t('bbm.back')}>
      {color => <BackIcon size={20} color={color} />}
    </RoundButton>
  );

  if (!game || !S || !g || !G) {
    return safeTop(
      <>
        <View style={s.top}>{back}</View>
        <View style={s.pane}>
          {loading || (game && season === undefined) ? <SkeletonMatch /> : <Note strong={t('bbm.notFoundStrong')}>{t('bbm.notFoundBody')}</Note>}
        </View>
      </>,
    );
  }

  const A = T(S, g.a), H = T(S, g.h);
  const d = new Date(g.ts * 1000);
  const isToday = d.toDateString() === new Date(now).toDateString();
  const dayDate = `${days[d.getDay()]} ${dateShort(g.ts)}`;
  const when = `${timeOf(g.ts)} · ${dayDate}${d.getFullYear() !== new Date(now).getFullYear() ? ` ${d.getFullYear()}` : ''}`;
  const dead = g.st === 'post' || g.st === 'canc' || g.st === 'abd' || g.st === 'nodata';
  const cd = (() => {
    if (dead) return t(`bbm.chip.${g.st}`);
    const ms = g.ts * 1000 - now;
    if (ms > 2 * 86400e3) return t('bbm.inDays', { count: Math.ceil(ms / 86400e3) });
    if (ms <= 0) return t('bbm.aboutToStart');
    const sec = Math.floor(ms / 1000);
    const dd = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
    return dd ? `${dd} d ${pad(h)} h ${pad(m)} min` : `${pad(h)}:${pad(m)}:${pad(sec % 60)}`;
  })();

  const paneProps: BbPaneProps = {
    S, g, G, v: lv, live, final, wp, wpKey, odds, h2h, colL, colR,
    dateShort, dateLong, timeOf, startText, ord, openTeam, openGame, goTab,
    bellOn: bell.on, onBell, feedAll, setFeedAll,
  };

  // ── Piezas ──
  const side = (team: BbT, key: 'away' | 'home') => {
    const word = t(key === 'away' ? 'bbm.away' : 'bbm.home');
    const r = rec(S, team.id);
    const small = sched ? (r ? `${word}\n${r}` : word) : r ? `${word} · ${r}` : word;
    return (
      <Pressable style={s.side} disabled={team.as} onPress={() => openTeam(team.id)} accessibilityRole="button" accessibilityLabel={team.n}>
        <Crest team={team} size={sched ? 62 : 54} />
        <Text {...fitName(sched ? team.s : team.n)} style={[sched ? s.sideNameBig : s.sideName, { color: v.t1 }]}>{sched ? team.s : team.n}</Text>
        <Text numberOfLines={2} style={[s.sideSmall, { color: v.t3 }]}>{small}</Text>
      </Pressable>
    );
  };
  const big = (n: number, k: 0 | 1, dim: boolean) => (
    <Animated.Text
      allowFontScaling={false}
      style={[s.big, { color: flash === k ? v.live : dim ? v.t3 : v.t1 }, flash === k && { transform: [{ scale: flashAnim }] }]}
    >
      {n}
    </Animated.Text>
  );
  const cur = lv?.cur ?? null;
  const miniMain = sched ? timeOf(g.ts) : `${G.as} – ${G.hs}`;
  const miniSmall = sched ? (isToday ? t('bbm.today') : dayDate) : final ? t('bbm.final') : segShort(cur, t);
  const ext = extra(g), n = g.ai.length;
  const finalLine = `${t('bbm.final')}${ext ? ` · ${t('bbm.extraInnings')}` : n < 9 ? ` · ${t('bbm.nInnings', { n })}` : ''} · ${dateShort(g.ts)}`;
  const serChip = sx ? (final && sr && sr.post ? sx.replace(`${t('bbm.gameN', { n: gameNo(S, g) })} · `, '') : sx) : '';

  const pane = (() => {
    if (tab === 'resumen') return final ? <ResumenPane {...paneProps} /> : live && lv ? <VivoPane {...paneProps} /> : <PreviaPane {...paneProps} />;
    if (tab === 'stats') return <StatsPane {...paneProps} />;
    if (tab === 'tabla') return <BbTabla S={S} hi={[g.a, g.h].filter(x => !T(S, x).as)} onTeam={openTeam} dateShort={dateShort} />;
    return <HistorialPane {...paneProps} />;
  })();

  return safeTop(
    <>
      {/* ── Barra de arriba ── */}
      <View style={s.top}>
        {back}
        <View style={s.tt}>
          <Animated.View
            pointerEvents={compact ? 'none' : 'auto'}
            style={[s.ttLayer, {
              opacity: compactAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
              transform: [{ translateY: compactAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }) }],
            }]}
          >
            <Pressable style={s.ttl} onPress={openLeague} accessibilityRole="button" accessibilityLabel={comp}>
              <TeamLogo logo={`https://media.api-sports.io/baseball/leagues/${S.leagueId}.png`} size={16} />
              <Text numberOfLines={1} style={[s.ttlText, { color: v.t2 }]}>{comp}</Text>
            </Pressable>
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[s.ttLayer, s.mini, {
              opacity: compactAnim,
              transform: [{ translateY: compactAnim.interpolate({ inputRange: [0, 1], outputRange: [7, 0] }) }],
            }]}
          >
            <Crest team={A} size={26} />
            <View style={s.ms}>
              <Text allowFontScaling={false} numberOfLines={1} style={[s.msMain, { color: v.t1 }]}>{miniMain}</Text>
              <Text allowFontScaling={false} numberOfLines={1} style={[s.msSmall, { color: live ? v.live : v.t3 }]}>{miniSmall}</Text>
            </View>
            <Crest team={H} size={26} />
          </Animated.View>
        </View>
        {!final && (
          <RoundButton size={34} on={bell.on} onPress={onBell} accessibilityLabel={t('bbm.followGame')}>
            {color => <BellIcon size={17} color={color} />}
          </RoundButton>
        )}
        {est.button}
        <RoundButton size={34} onPress={share} accessibilityLabel={t('bbm.shareGame')}>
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
        {/* 0 · Encabezado */}
        <View onLayout={e => { headH.current = e.nativeEvent.layout.height; }}>
          {sched ? (
            <>
              {lock.show && !dead ? (
                <ModesRow>
                  <WhenChip text={when} />
                  <LockPill on={lock.on} onPress={onLock} />
                  {est.active && <EstadioChip min={est.delayMin} />}
                </ModesRow>
              ) : (
                <>
                  <View style={[s.whenp, { backgroundColor: v.surface }]}>
                    <ClockIcon size={15} color={v.t2} />
                    <Text style={[s.whenpText, { color: v.t2 }]}>{when}</Text>
                  </View>
                  {est.active && <ModesRow><EstadioChip min={est.delayMin} /></ModesRow>}
                </>
              )}
              {/* Con `key`: sin ella React reaprovecha las cajas al pasar de «por empezar» a «en vivo» y la
                  columna derecha se queda con el ancho del «VS» de antes (el marcador se va a la izquierda). */}
              <View key="pre" style={s.heroPre}>
                <Follow team={A} badge={false} />
                {side(A, 'away')}
                <View style={s.midPre}>
                  <Text allowFontScaling={false} style={[s.vs, { color: v.t3 }]}>VS</Text>
                  <Text allowFontScaling={false} numberOfLines={1} style={[s.cd, { color: dead ? v.amber : v.emerald }]}>{cd}</Text>
                </View>
                {side(H, 'home')}
                <Follow team={H} badge={false} />
              </View>
              {!!serChip && <SerChip text={serChip} pre />}
            </>
          ) : (
            <>
              {((lock.show && live) || est.active) && (
                <ModesRow>
                  {lock.show && live && <LockPill on={lock.on} onPress={onLock} />}
                  {est.active && <EstadioChip min={est.delayMin} />}
                </ModesRow>
              )}
              <View key="live" style={s.hero}>
                <View style={s.sidew}>
                  {side(A, 'away')}
                  <Follow team={A} badge />
                </View>
                <View style={s.mid}>
                  <View style={s.bigRow}>
                    {big(G.as, 0, final && G.as <= G.hs)}
                    <Text allowFontScaling={false} style={[s.dash, { color: v.t3 }]}>–</Text>
                    {big(G.hs, 1, final && G.hs <= G.as)}
                  </View>
                  {live ? (
                    <View style={s.stLive}>
                      <Animated.View style={[s.stDot, { backgroundColor: v.live, opacity: pulse }]} />
                      <Text style={[s.st, s.stLiveT, { color: v.live }]}>{cur ? segTxt(cur, t) : t('bbm.live')}</Text>
                    </View>
                  ) : (
                    <Text style={[s.st, { color: v.t3 }]}>{finalLine}</Text>
                  )}
                </View>
                <View style={s.sidew}>
                  {side(H, 'home')}
                  <Follow team={H} badge />
                </View>
              </View>
              {!!serChip && <SerChip text={serChip} />}
              {live && lv ? (
                <>
                  <NowStrip S={S} g={g} v={lv} />
                  <LiveLine S={S} g={g} v={lv} />
                </>
              ) : (
                <FinalLine S={S} g={g} />
              )}
            </>
          )}
        </View>

        {/* 1 · Pestañas */}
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

        {/* 2 · Contenido */}
        <PageScrollContext.Provider value={pageScroll}>
          <SwipeView style={s.pane} keys={tabKeys} current={tab} onChange={goTab}>{pane}</SwipeView>
        </PageScrollContext.Provider>
      </ScrollView>
    </>,
  );
}

/** Seguir a un equipo desde el encabezado (`fol`): el botón redondo antes del juego y el distintivo después. */
function Follow({ team, badge }: { team: BbT; badge: boolean }) {
  const v = useV2();
  const { t } = useTranslation();
  const f = useBbFollow('team', team.id);
  if (team.as) return null;
  return (
    <Pressable
      onPress={() => { haptics.selection(); f.toggle(); }}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityState={{ selected: f.on }}
      accessibilityLabel={t('bbm.followTeam', { name: team.s })}
      style={[
        badge ? s.folBadge : s.fol,
        { borderColor: v.isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.6)' },
        badge && { backgroundColor: v.bg },
        f.on && (badge ? { backgroundColor: v.emerald, borderColor: v.emerald } : { backgroundColor: v.emeraldDim, borderColor: v.emerald }),
      ]}
    >
      {f.on ? (
        <CheckIcon size={badge ? 12 : 16} color={badge ? '#ffffff' : v.accent} />
      ) : (
        <Text allowFontScaling={false} style={[badge ? s.folBadgeText : s.folText, { color: v.t2 }]}>+</Text>
      )}
    </Pressable>
  );
}

/** La serie bajo el encabezado (`.bbser`). */
function SerChip({ text, pre }: { text: string; pre?: boolean }) {
  const v = useV2();
  return (
    <View style={[s.ser, { backgroundColor: v.surface }, pre && { marginTop: -6 }]}>
      <Text style={[s.serT, { color: v.t2 }]}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 8 },
  tt: { flex: 1, height: 36 },
  ttLayer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  ttl: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, maxWidth: '100%', height: 36 },
  ttlText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), flexShrink: 1 },
  mini: { flexDirection: 'row', gap: 10 },
  ms: { alignItems: 'center', flexShrink: 1 },
  msMain: { ...scoreFont(15, '800'), lineHeight: 16.5 },
  msSmall: { fontSize: 9.5, fontWeight: '700', lineHeight: 10.45 },

  whenp: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4, marginBottom: 10, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 14 },
  whenpText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },

  hero: { flexDirection: 'row', alignItems: 'flex-start', gap: 4, paddingTop: 8, paddingHorizontal: 14, paddingBottom: 14 },
  sidew: { flex: 1, alignItems: 'center' },
  side: { flex: 1, alignSelf: 'stretch', alignItems: 'center', gap: 7 },
  sideName: { fontSize: 13.5, fontWeight: '700', lineHeight: 16.2, textAlign: 'center' },
  sideNameBig: { fontSize: 14, fontWeight: '700', lineHeight: 16.8, textAlign: 'center' },
  sideSmall: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5), textAlign: 'center' },
  mid: { width: 132, alignItems: 'center', paddingTop: 8 },
  bigRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  big: { ...scoreFont(34, '800'), lineHeight: 37.4, letterSpacing: -0.68 },
  dash: { ...scoreFont(18, '600'), lineHeight: 19.8 },
  st: { marginTop: 4, fontSize: 11, fontWeight: '700', lineHeight: lh(11), textAlign: 'center' },
  stLive: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 4 },
  stLiveT: { marginTop: 0 },
  stDot: { width: 6, height: 6, borderRadius: 3 },
  folBadge: { position: 'absolute', top: 32, left: '50%', marginLeft: 12, width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  folBadgeText: { fontSize: 13, fontWeight: '800', lineHeight: 15 },

  heroPre: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4, paddingHorizontal: 10, paddingBottom: 16 },
  fol: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginBottom: 34 },
  folText: { fontSize: 17, fontWeight: '700', lineHeight: 20 },
  midPre: { width: 112, alignItems: 'center' },
  vs: { fontSize: 26, fontWeight: '900', lineHeight: lh(26), letterSpacing: 0.52 },
  cd: { marginTop: 2, fontSize: 12, fontWeight: '800', lineHeight: lh(12), letterSpacing: 0.12, fontVariant: ['tabular-nums'], textAlign: 'center' },

  ser: { alignSelf: 'center', maxWidth: '92%', marginTop: -4, marginBottom: 10, borderRadius: 20, paddingVertical: 5, paddingHorizontal: 14 },
  serT: { fontSize: 12, fontWeight: '700', lineHeight: lh(12), textAlign: 'center' },

  gtabsWrap: { borderBottomWidth: 1 },
  gtabs: { flexGrow: 1, gap: 2, paddingHorizontal: 10 },
  gt: { flexGrow: 1, alignItems: 'center', paddingTop: 11, paddingHorizontal: 8, paddingBottom: 10, borderBottomWidth: 2 },
  gtText: { fontSize: 13, lineHeight: lh(13) },
  pane: { gap: 12, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 30 },
});
