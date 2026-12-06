// Pantalla de un partido de la NFL (v2), copia del prototipo (`game()` del
// módulo `NF` de docs/prototipos/f1/proto/index.html): barra de arriba con la
// liga y la semana (abre la liga) y el marcador compacto al desplazar; el
// encabezado con el visitante a la izquierda, el marcador y el marcador por
// cuartos; y las pestañas (Previa o Resumen, Alineaciones, Estadísticas,
// Tabla, Historial).
//
// Todo sale de Firestore (colecciones nfl_*, ver docs/NFL_SERVIDOR.md).
//
// El prototipo no tiene todavía el partido en vivo (está pendiente de medir el
// vivo, docs/MULTIDEPORTE_PENDIENTES.md): en vivo se usa el encabezado del
// final con el cuarto y el reloj, como en básquetbol, y las mismas pestañas con
// lo que lleva el partido.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { RoundButton } from '../../../ui/v2/RoundButton';
import { BackIcon, BellIcon, CheckIcon, ClockIcon, ShareIcon } from '../../../ui/v2/icons';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { Note } from '../../../ui/v2/Blk';
import { SkeletonMatch, SkeletonPane, SkeletonTable } from '../../../components/Skeleton';
import { useFavorites, sportFollowKey } from '../../../contexts/FavoritesContext';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { reportTabBarScroll, useTabBarSpace } from '../../../navigation/tabBar';
import { DOWNLOAD_URL } from '../../../config/site';
import { nflPairColors } from '../../../config/nflTeamColors';
import { formatMatchTime } from '../../../utils/formatMatchTime';
import { haptics } from '../../../utils/haptics';
import { fitName } from '../../../utils/fitName';
import { NFL_COL, type NflStandingsDoc, type NflTeamRef, type NflTeamStatsDoc } from '../../../services/nfl/types';
import { mixColor } from '../../match/resumen/calc';
import type { NflPaneProps, NflTabKey } from './ctx';
import { boxOf, indexRows, playerBook, recordOf, timeline, toView, type NflView } from './model';
import { useNflDoc, useNflGame, useNflTeams } from './useNflGame';
import { NflBall } from './pieces/Bits';
import { LineScore } from './pieces/LineScore';
import { ResumenPane } from './panes/ResumenPane';
import { PreviaPane } from './panes/PreviaPane';
import { AlinPane } from './panes/AlinPane';
import { StatsPane } from './panes/StatsPane';
import { TablaPane } from './panes/TablaPane';
import { HistorialPane } from './panes/HistorialPane';
import { useGameBell } from '../../avisos/GameBell';
import { Toast, useToast } from '../../noticias/Parts';
import { PageScrollContext } from '../../../ui/v2/Cuadro';
import { SwipeView } from '../../../ui/v2/SwipeView';
import { EstadioChip, LockPill, ModesRow, WhenChip } from '../../../ui/v2/LockPill';
import { useSportEstadioUi } from '../../../components/SportEstadio';
import { nflLiveLabel } from '../home/nflLabels';
import { useLockScreen } from '../../../services/lockScreen';
import { nflLockSpec } from '../../../services/lockScreen/builders';

/**
 * La campana del partido (mientras no haya terminado) va entre el título y el
 * botón de compartir, y «Seguir solo este partido» al final de la Previa
 * (avisos/GameBell.tsx). El Modo Estadio (🏟️) va junto a la campana
 * (components/SportEstadio.tsx); el retraso lo hace el servidor (sport-estadio.ts).
 */

const pad = (n: number) => String(n).padStart(2, '0');
const hm = (ts: number) => { const d = new Date(ts * 1000); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const followKey = (teamId: string) => sportFollowKey('nfl', 'team', teamId);

export function NflMatchScreen({ route }: { route: { params: { gameId: number | string } } }) {
  const gameId = String(route.params.gameId);
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const tabBarSpace = useTabBarSpace();
  const navigation = useNavigation<any>();
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const { game, detail, loading } = useNflGame(gameId);
  const bell = useGameBell('nfl', game);
  const [toast, showToast] = useToast();
  const onBell = useCallback(() => showToast(bell.toggle()), [bell, showToast]);

  const view = useMemo(() => (game ? toView(game) : null), [game]);
  // Modo Estadio (`nfe:` del prototipo): el botón 🏟️ junto a la campana y la franja arriba.
  const est = useSportEstadioUi('nfl', game ? {
    id: String(game.id), timestamp: game.timestamp, teamIds: [String(game.homeTeam.id), String(game.awayTeam.id)],
    label: `${game.awayTeam.shortName} ${t('estadioMode.at')} ${game.homeTeam.shortName}`,
  } : null, { final: view?.status === 'final', bellOn: bell.on, toast: showToast });
  const season = game?.season;
  const standings = useNflDoc<NflStandingsDoc>(season ? `${NFL_COL.standings}/${season}` : null);
  const teamStats = useNflDoc<NflTeamStatsDoc>(season ? `${NFL_COL.teamStats}/${season}` : null);
  const index = useNflDoc<any>(season ? `${NFL_COL.seasonIndex}/${season}` : null);
  const rows = useMemo(() => indexRows(index), [index]);

  // ── Fechas ──
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  const days = t('dates.daysShort', { returnObjects: true }) as string[];
  const dateShort = useCallback((ts: number) => { const d = new Date(ts * 1000); return `${d.getDate()} ${months[d.getMonth()]}`; }, [months]);
  const dateLong = useCallback((ts: number) => `${dateShort(ts)} ${new Date(ts * 1000).getFullYear()}`, [dateShort]);
  const timeOf = useCallback((ts: number) => formatMatchTime(hm(ts), timeFormat), [timeFormat]);
  const startText = useCallback((ts: number) => `${days[new Date(ts * 1000).getDay()]} ${dateLong(ts)} · ${timeOf(ts)}`, [days, dateLong, timeOf]);

  // ── Reloj de la cuenta regresiva ──
  const [now, setNow] = useState(Date.now());
  const sched = view?.status === 'sched';
  useEffect(() => {
    if (!sched) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [sched]);

  // ── Pestañas ──
  const tabs: { key: NflTabKey; label: string }[] = !view
    ? []
    : sched
      ? [
          { key: 'resumen', label: t('nflm.tabPreview') },
          { key: 'alin', label: t('nflm.tabLineups') },
          { key: 'tabla', label: t('nflm.tabTable') },
          { key: 'h2h', label: t('nflm.tabHistory') },
        ]
      : [
          { key: 'resumen', label: view.status === 'live' ? t('nflm.tabLive') : t('nflm.tabSummary') },
          { key: 'alin', label: t('nflm.tabLineups') },
          { key: 'stats', label: t('nflm.tabStats') },
          { key: 'tabla', label: t('nflm.tabTable') },
          { key: 'h2h', label: t('nflm.tabHistory') },
        ];
  const [tabState, setTab] = useState<NflTabKey>('resumen');
  const tab = tabs.some(x => x.key === tabState) ? tabState : 'resumen';
  const scrollRef = useRef<ScrollView>(null);
  const headH = useRef(0);
  const scrollY = useRef(0);
  // El cuadro de la pestaña Tabla baja la pantalla hasta la llave del partido si quedó fuera de la vista.
  const pageScroll = useMemo(() => ({
    scrollBy: (dy: number) => scrollRef.current?.scrollTo({ y: Math.max(0, scrollY.current + dy), animated: true }),
  }), []);
  const goTab = useCallback((key: NflTabKey) => {
    haptics.selection();
    setTab(key);
    if (scrollY.current > headH.current) scrollRef.current?.scrollTo({ y: headH.current, animated: false });
  }, []);
  const tabKeys = useMemo(() => tabs.map(x => x.key), [tabs]);

  // Plantel y reporte de lesiones: la previa y Alineaciones los usan; el resumen, para el puesto y número de la figura.
  const teams = useNflTeams(view ? [view.L.id, view.R.id] : [], !!view);

  // ── Marcador compacto al desplazar ──
  const compactAt = view?.status === 'final' ? 118 : 150;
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
  const openTeam = useCallback((id: string) => navigation.push('NflTeam', { teamId: Number(id) }), [navigation]);
  const openPlayer = useCallback((id: string) => navigation.push('NflPlayer', { playerId: Number(id) }), [navigation]);
  const openGame = useCallback((id: string) => navigation.push('NflMatch', { gameId: Number(id) }), [navigation]);
  const openLeague = () => game && navigation.push('NflLeague', { season: game.season });

  const share = useCallback(async () => {
    if (!view) return;
    haptics.light();
    const league = `NFL · ${view.game.roundLabel}`;
    const score = `${view.L.shortName} ${view.ls}-${view.rs} ${view.R.shortName}`;
    const message = view.status === 'live'
      ? t('nflm.shareLive', { score, league, url: DOWNLOAD_URL })
      : view.status === 'final'
        ? t('nflm.shareFinal', { score, league, url: DOWNLOAD_URL })
        : t('nflm.shareSched', { match: t('nflm.awayAtHome', { away: view.L.shortName, home: view.R.shortName }), league, url: DOWNLOAD_URL });
    try { await Share.share({ message }); } catch { /* se cerró la hoja */ }
  }, [view, t]);

  const box = useMemo(() => boxOf(detail?.players), [detail]);
  const tl = useMemo(() => (view ? timeline(view, detail?.plays) : null), [view, detail]);
  const info = useMemo(
    () => playerBook([teams?.teams[view?.L.id ?? ''], teams?.teams[view?.R.id ?? '']], detail?.players, [teams?.injuries[view?.L.id ?? ''], teams?.injuries[view?.R.id ?? '']]),
    [teams, detail, view],
  );

  // ── Pantalla de bloqueo (`laRow` del prototipo): encendida si sigues a alguno de los dos ──
  const lockSpec = useMemo(() => {
    if (!view || !game || view.dead) return null;
    return nflLockSpec(view, detail, {
      comp: `NFL · ${game.roundLabel}`,
      colors: nflPairColors(view.L.id, view.R.id),
      recL: recordOf(standings, view.L.id),
      recR: recordOf(standings, view.R.id),
    }, t);
  }, [view, game, detail, standings, t]);
  const lock = useLockScreen(lockSpec, !!view && (isFollowingSport(followKey(view.L.id)) || isFollowingSport(followKey(view.R.id))));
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
    <RoundButton size={36} onPress={() => navigation.goBack()} accessibilityLabel={t('nflm.back')}>
      {color => <BackIcon size={20} color={color} />}
    </RoundButton>
  );

  if (!view || !game || !tl) {
    return safeTop(
      <>
        <View style={s.top}>{back}</View>
        <View style={s.pane}>
          {loading ? <SkeletonMatch /> : <Note strong={t('nflm.notFoundStrong')}>{t('nflm.notFoundBody')}</Note>}
        </View>
      </>,
    );
  }

  // ── Textos del encabezado ──
  const { L, R, status } = view;
  const live = status === 'live';
  const final = status === 'final';
  const comp = `NFL · ${game.roundLabel}`;
  const label = statusLabel(view, t);
  const d = new Date(game.timestamp * 1000);
  const isToday = d.toDateString() === new Date(now).toDateString();
  const dayDate = `${days[d.getDay()]} ${dateShort(game.timestamp)}`;
  const when = `${timeOf(game.timestamp)} · ${dayDate}`;
  const record = (team: NflTeamRef) => recordOf(standings, team.id);
  const cd = (() => {
    if (view.dead) return t(view.dead === 'postponed' ? 'matchStatus.postponed' : 'matchStatus.cancelled');
    const ms = game.timestamp * 1000 - now;
    if (ms <= 0) return t('nflm.aboutToStart');
    const sec = Math.floor(ms / 1000);
    const dd = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
    return dd ? `${dd} d ${pad(h)} h ${pad(m)} min` : `${pad(h)}:${pad(m)}:${pad(sec % 60)}`;
  })();

  const [rawL, rawR] = nflPairColors(L.id, R.id);
  const paneProps: NflPaneProps = {
    view, detail, box, tl, played: !sched, standings, teamStats, rows, teams, info, comp,
    dateLong, dateShort, startText, timeOf, openTeam, openPlayer, openGame, goTab,
    bellOn: bell.on, onBell, rawL, rawR, colL: mixColor(rawL, 86, v.t1), colR: mixColor(rawR, 86, v.t1),
  };

  // ── Piezas ──
  const followed = (team: NflTeamRef) => isFollowingSport(followKey(team.id));
  const follow = (team: NflTeamRef, badge: boolean) => {
    const on = followed(team);
    return (
      <Pressable
        onPress={() => { haptics.selection(); toggleFollowSport(followKey(team.id)); }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityLabel={t('nflm.followTeam', { name: team.shortName })}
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
  const side = (team: NflTeamRef, key: 'away' | 'home') => {
    const word = t(key === 'away' ? 'nflm.away' : 'nflm.home');
    const rec = record(team);
    const small = !rec ? word : sched ? `${word}\n${rec}` : `${word} · ${rec}`;
    return (
      <Pressable style={s.side} onPress={() => openTeam(team.id)} accessibilityRole="button" accessibilityLabel={team.name}>
        <TeamLogo logo={team.logo} size={sched ? 62 : 54} />
        <Text {...fitName(sched ? team.shortName : team.name)} style={[sched ? s.sideNameBig : s.sideName, { color: v.t1 }]}>{sched ? team.shortName : team.name}</Text>
        <Text numberOfLines={2} style={[s.sideSmall, { color: v.t3 }]}>{small}</Text>
      </Pressable>
    );
  };
  const big = (n: number, dim: boolean) => (
    <Text allowFontScaling={false} style={[s.big, { color: dim ? v.t3 : v.t1 }]}>{n}</Text>
  );
  const miniMain = sched ? timeOf(game.timestamp) : `${view.ls} – ${view.rs}`;
  const miniSmall = sched ? (isToday ? t('nflm.today') : dayDate) : final ? t('nflm.final') : label;

  const pane = (() => {
    if (tab === 'resumen') return sched ? <PreviaPane {...paneProps} /> : <ResumenPane {...paneProps} />;
    if (tab === 'stats') return detail === undefined ? <SkeletonPane /> : <StatsPane {...paneProps} />;
    if (tab === 'alin') return teams === undefined || (!sched && detail === undefined) ? <SkeletonPane /> : <AlinPane {...paneProps} />;
    if (tab === 'tabla') return standings === undefined ? <SkeletonTable /> : <TablaPane {...paneProps} />;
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
              <NflBall size={16} />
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
            <TeamLogo logo={L.logo} size={24} />
            <View style={s.ms}>
              <Text allowFontScaling={false} numberOfLines={1} style={[s.msMain, { color: v.t1 }]}>{miniMain}</Text>
              <Text allowFontScaling={false} numberOfLines={1} style={[s.msSmall, { color: live ? v.live : v.t3 }]}>{miniSmall}</Text>
            </View>
            <TeamLogo logo={R.logo} size={24} />
          </Animated.View>
        </View>
        {!final && (
          <RoundButton size={34} on={bell.on} onPress={onBell} accessibilityLabel={t('av5.followGame')}>
            {color => <BellIcon size={17} color={color} />}
          </RoundButton>
        )}
        {est.button}
        <RoundButton size={34} onPress={share} accessibilityLabel={t('nflm.shareGame')}>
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
              {lock.show && !view.dead ? (
                <ModesRow>
                  <WhenChip text={when} />
                  <LockPill on={lock.on} onPress={onLock} />
                  {est.active && <EstadioChip min={est.delayMin} />}
                </ModesRow>
              ) : !view.dead && (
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
                {follow(L, false)}
                {side(L, 'away')}
                <View style={s.midPre}>
                  <Text allowFontScaling={false} style={[s.vs, { color: v.t3 }]}>VS</Text>
                  <Text allowFontScaling={false} numberOfLines={1} style={[s.cd, { color: view.dead ? v.amber : v.emerald }]}>{cd}</Text>
                </View>
                {side(R, 'home')}
                {follow(R, false)}
              </View>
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
                  {side(L, 'away')}
                  {follow(L, true)}
                </View>
                <View style={s.mid}>
                  <View style={s.bigRow}>
                    {big(view.ls, final && view.ls <= view.rs)}
                    <Text allowFontScaling={false} style={[s.dash, { color: v.t3 }]}>–</Text>
                    {big(view.rs, final && view.rs <= view.ls)}
                  </View>
                  <Text style={[s.st, { color: live ? v.live : v.t3 }]}>
                    {live ? `● ${label}` : `${label} · ${dateShort(game.timestamp)}`}
                  </Text>
                </View>
                <View style={s.sidew}>
                  {side(R, 'home')}
                  {follow(R, true)}
                </View>
              </View>
              <LineScore view={view} />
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

/** «Final», «Final · TE», o en vivo solo el cuarto (nflLiveLabel). */
function statusLabel(view: NflView, t: TFunction): string {
  const g = view.game;
  if (view.status === 'final') return view.ot ? t('nflm.finalOT') : t('nflm.final');
  if (g.status === 'interrupted') return t('matchStatus.suspended');
  return nflLiveLabel(g, t);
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
  folBadge: { position: 'absolute', top: 32, left: '50%', marginLeft: 12, width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  folBadgeText: { fontSize: 13, fontWeight: '800', lineHeight: 15 },

  heroPre: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4, paddingHorizontal: 10, paddingBottom: 16 },
  fol: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginBottom: 34 },
  folText: { fontSize: 17, fontWeight: '700', lineHeight: 20 },
  midPre: { width: 112, alignItems: 'center' },
  vs: { fontSize: 26, fontWeight: '900', lineHeight: lh(26), letterSpacing: 0.52 },
  cd: { marginTop: 2, fontSize: 12, fontWeight: '800', lineHeight: lh(12), letterSpacing: 0.12, fontVariant: ['tabular-nums'], textAlign: 'center' },

  gtabsWrap: { borderBottomWidth: 1 },
  gtabs: { flexGrow: 1, gap: 2, paddingHorizontal: 10 },
  gt: { flexGrow: 1, alignItems: 'center', paddingTop: 11, paddingHorizontal: 8, paddingBottom: 10, borderBottomWidth: 2 },
  gtText: { fontSize: 13, lineHeight: lh(13) },
  pane: { gap: 12, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 30 },
});
