// Pantalla de un partido de básquetbol (v2), copia del prototipo (`game()` de
// docs/prototipos/multideporte/app.js, el módulo NBA del prototipo común): barra
// de arriba con la competencia que abre la liga y el marcador compacto al
// desplazar; el encabezado con el visitante a la izquierda, el marcador, el
// cuarto y el reloj, la serie en playoffs y el marcador por cuartos; y las
// pestañas (Previa / En vivo / Resumen, Jugadores, Equipos, Tabla, Historial).
//
// Todo sale de Firestore (colecciones bk_*, ver docs/NBA_SERVIDOR.md).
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
import { SkeletonMatchDetail } from '../../../components/Skeleton';
import { useFavorites, sportFollowKey } from '../../../contexts/FavoritesContext';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { reportTabBarScroll, useTabBarSpace } from '../../../navigation/tabBar';
import { DOWNLOAD_URL } from '../../../config/site';
import { bkPairColors } from '../../../config/bkTeamColors';
import { formatMatchTime } from '../../../utils/formatMatchTime';
import { haptics } from '../../../utils/haptics';
import { bkLocalTime } from '../../../services/basketball/read';
import { minutesLeft, type BkTeamRef } from '../../../services/basketball/types';
import { mixColor } from '../../match/resumen/calc';
import type { BkKo, BkPaneProps, BkTabKey } from './ctx';
import { usePoIndex } from './cuadro';
import { cupRound, indexRows, playoffSeries, shortSeason, standingRow, toView, type BkView } from './model';
import { useBkGame, useBkIndex, useBkStandings } from './useBkGame';
import { LineScore } from './pieces/LineScore';
import { ResumenPane } from './panes/ResumenPane';
import { PreviaPane } from './panes/PreviaPane';
import { JugadoresPane } from './panes/JugadoresPane';
import { EquiposPane } from './panes/EquiposPane';
import { TablaPane } from './panes/TablaPane';
import { HistorialPane } from './panes/HistorialPane';
import { useGameBell } from '../../avisos/GameBell';
import { Toast, useToast } from '../../noticias/Parts';
import { PageScrollContext } from '../../../ui/v2/Cuadro';
import { useSwipeTabs } from '../../../ui/v2/useSwipeTabs';
import { EstadioChip, LockPill, ModesRow, WhenChip } from '../../../ui/v2/LockPill';
import { BK_ESTADIO_LEAGUES, useSportEstadioUi } from '../../../components/SportEstadio';
import { useLockScreen } from '../../../services/lockScreen';
import { bkLockSpec } from '../../../services/lockScreen/builders';

/** A partir de aquí el título deja su lugar al marcador compacto (`scrollTop > 118`). */
const COMPACT_AT = 118;

/**
 * La campana del partido (mientras no haya terminado) va entre el título y el
 * botón de compartir, y «Seguir solo este partido» al final de la Previa
 * (avisos/GameBell.tsx). El Modo Estadio (🏟️) va junto a la campana
 * (components/SportEstadio.tsx); el retraso lo hace el servidor (sport-estadio.ts).
 */

const NBA_ROUNDS = ['bkm.round1', 'bkm.round2', 'bkm.round3', 'bkm.round4'];
const pad = (n: number) => String(n).padStart(2, '0');

export function BkMatchScreen({ route }: { route: { params: { gameId: number | string } } }) {
  const gameId = String(route.params.gameId);
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const tabBarSpace = useTabBarSpace();
  const navigation = useNavigation<any>();
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const { game, detail, loading } = useBkGame(gameId);
  const bell = useGameBell('bk', game);
  const [toast, showToast] = useToast();
  const onBell = useCallback(() => showToast(bell.toggle()), [bell, showToast]);

  const view = useMemo(() => (game ? toView(game) : null), [game]);
  // Modo Estadio (`estg` del prototipo): el botón 🏟️ junto a la campana y la franja arriba.
  // Como el prototipo, solo en la NBA (y su Copa): la LNBP no lo lleva.
  const est = useSportEstadioUi('bk', game && BK_ESTADIO_LEAGUES.has(String(game.leagueId)) ? {
    id: String(game.id), timestamp: game.timestamp, teamIds: [String(game.homeTeam.id), String(game.awayTeam.id)],
    label: `${game.awayTeam.shortName} ${t('estadioMode.at')} ${game.homeTeam.shortName}`,
  } : null, { final: view?.status === 'final', bellOn: bell.on, toast: showToast });

  // La tabla y el calendario: los de la NBA también para la NBA Cup (son los mismos equipos).
  const tableLeague = game?.leagueId === '422' ? '12' : game?.leagueId;
  const tableSeason = !game ? undefined : game.leagueId === '422' ? `${game.season}-${Number(game.season) + 1}` : game.season;
  const standings = useBkStandings(tableLeague, tableSeason);
  const index = useBkIndex(tableLeague, tableSeason);
  const gameIndex = useBkIndex(game?.leagueId, game?.season);
  const rows = useMemo(() => indexRows(index), [index]);
  const gameRows = useMemo(() => (game?.leagueId === tableLeague ? rows : indexRows(gameIndex)), [rows, gameIndex, game?.leagueId, tableLeague]);

  // ── Eliminatoria (`koOf` del prototipo): NBA Cup desde cuartos o playoffs de la NBA ──
  const isCupKo = !!game && game.leagueId === '422' && cupRound(gameRows, game.id) !== null;
  const isPo = !!game && game.leagueId === '12' && game.phase === 'playoffs';
  const poIndex = usePoIndex(game?.leagueId ?? '', game?.season ?? '', gameIndex, isPo);
  const ko = useMemo<BkKo | null>(
    () => (isCupKo ? { kind: 'cup', rows: gameRows, teams: gameIndex?.teams ?? {} } : isPo ? { kind: 'po', index: poIndex } : null),
    [isCupKo, isPo, gameRows, gameIndex, poIndex],
  );

  // ── Fechas ──
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  const days = t('dates.daysShort', { returnObjects: true }) as string[];
  const dateShort = useCallback((ts: number) => { const d = new Date(ts * 1000); return `${d.getDate()} ${months[d.getMonth()]}`; }, [months]);
  const dateLong = useCallback((ts: number) => `${dateShort(ts)} ${new Date(ts * 1000).getFullYear()}`, [dateShort]);
  const timeOf = useCallback((ts: number) => formatMatchTime(bkLocalTime(ts), timeFormat), [timeFormat]);

  // ── Reloj de la cuenta regresiva ──
  const [now, setNow] = useState(Date.now());
  const sched = view?.status === 'sched';
  useEffect(() => {
    if (!sched) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [sched]);

  // ── Pestañas ──
  const tabs: { key: BkTabKey; label: string }[] = !view
    ? []
    : view.past
      ? [
          { key: 'resumen', label: t('bkm.tabSummary') },
          { key: 'jug', label: t('bkm.tabPlayers') },
          { key: 'stats', label: t('bkm.tabTeams') },
          // De otra temporada, la Tabla solo sale en una eliminatoria (y muestra el cuadro).
          ...(ko ? [{ key: 'tabla' as const, label: t('bkm.tabTable') }] : []),
        ]
      : view.status === 'sched'
        ? [{ key: 'resumen', label: t('bkm.tabPreview') }, { key: 'tabla', label: t('bkm.tabTable') }, { key: 'h2h', label: t('bkm.tabHistory') }]
        : [
            { key: 'resumen', label: view.status === 'live' ? t('bkm.tabLive') : t('bkm.tabSummary') },
            { key: 'jug', label: t('bkm.tabPlayers') },
            { key: 'stats', label: t('bkm.tabTeams') },
            { key: 'tabla', label: t('bkm.tabTable') },
            { key: 'h2h', label: t('bkm.tabHistory') },
          ];
  const [tabState, setTab] = useState<BkTabKey>('resumen');
  const tab = tabs.some(x => x.key === tabState) ? tabState : 'resumen';
  const scrollRef = useRef<ScrollView>(null);
  const headH = useRef(0);
  const scrollY = useRef(0);
  // El cuadro de la pestaña Tabla baja la pantalla hasta la llave del partido si quedó fuera de la vista.
  const pageScroll = useMemo(() => ({
    scrollBy: (dy: number) => scrollRef.current?.scrollTo({ y: Math.max(0, scrollY.current + dy), animated: true }),
  }), []);
  const goTab = useCallback((key: BkTabKey) => {
    haptics.selection();
    setTab(key);
    if (scrollY.current > headH.current) scrollRef.current?.scrollTo({ y: headH.current, animated: false });
  }, []);
  const swipe = useSwipeTabs(tabs.map(x => x.key), tab, goTab);

  // ── Marcador compacto al desplazar ──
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

  // ── Acciones ──
  const openTeam = useCallback((id: string) => navigation.push('BkTeam', { teamId: Number(id) }), [navigation]);
  const openPlayer = useCallback((id: string) => navigation.push('BkPlayer', { playerId: Number(id) }), [navigation]);
  const openGame = useCallback((id: string) => navigation.push('BkMatch', { gameId: Number(id) }), [navigation]);
  const openLeague = () => game && navigation.push('BkLeague', { leagueId: Number(game.leagueId), season: game.season });

  const share = useCallback(async () => {
    if (!view) return;
    haptics.light();
    const g = view.game;
    const score = `${view.L.shortName} ${view.ls}-${view.rs} ${view.R.shortName}`;
    const message = view.status === 'live'
      ? t('bkm.shareLive', { score, league: g.league, url: DOWNLOAD_URL })
      : view.status === 'final'
        ? t('bkm.shareFinal', { score, league: g.league, url: DOWNLOAD_URL })
        : t('bkm.shareSched', { match: `${view.L.shortName} vs ${view.R.shortName}`, league: g.league, url: DOWNLOAD_URL });
    try { await Share.share({ message }); } catch { /* se cerró la hoja */ }
  }, [view, t]);

  // ── Pantalla de bloqueo (`laRow` del prototipo): encendida si sigues a alguno de los dos ──
  const lockSpec = useMemo(() => {
    if (!view || !game || view.dead || view.past) return null;
    const rec = (team: BkTeamRef) => { const r = standingRow(standings, team.id); return r ? `${r.won}-${r.lost}` : ''; };
    const comp = compLabel(view, playoffSeries(gameRows, view), gameRows, t);
    return bkLockSpec(view, detail, { comp, colors: bkPairColors(view.L, view.R), recL: rec(view.L), recR: rec(view.R) }, t);
  }, [view, game, detail, gameRows, standings, t]);
  const lock = useLockScreen(
    lockSpec,
    !!view && (isFollowingSport(sportFollowKey('bk', 'team', view.L.id)) || isFollowingSport(sportFollowKey('bk', 'team', view.R.id))),
  );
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
    <RoundButton size={36} onPress={() => navigation.goBack()} accessibilityLabel={t('bkm.back')}>
      {color => <BackIcon size={20} color={color} />}
    </RoundButton>
  );

  if (!view || !game) {
    return safeTop(
      <>
        <View style={s.top}>{back}</View>
        <View style={s.pane}>
          {loading ? <SkeletonMatchDetail /> : <Note strong={t('bkm.notFoundStrong')}>{t('bkm.notFoundBody')}</Note>}
        </View>
      </>,
    );
  }

  // ── Textos del encabezado ──
  const { L, R, status } = view;
  const live = status === 'live';
  const final = status === 'final';
  const series = playoffSeries(gameRows, view);
  const comp = compLabel(view, series, gameRows, t);
  const label = statusLabel(view, t);
  const isToday = new Date(game.timestamp * 1000).toDateString() === new Date(now).toDateString();
  const when = `${timeOf(game.timestamp)} · ${days[new Date(game.timestamp * 1000).getDay()]} ${dateShort(game.timestamp)}`;
  const record = (team: BkTeamRef) => {
    const r = standingRow(standings, team.id);
    return r ? `${r.won}-${r.lost}` : '';
  };
  const seriesText = series && (series.lw || series.rw)
    ? series.lw === series.rw
      ? t('bkm.seriesTied', { a: series.lw, b: series.rw })
      : t(Math.max(series.lw, series.rw) >= 4 ? 'bkm.seriesWon' : 'bkm.seriesLeads', {
          team: (series.lw > series.rw ? L : R).shortName,
          a: Math.max(series.lw, series.rw),
          b: Math.min(series.lw, series.rw),
        })
    : null;
  const cd = (() => {
    if (view.dead) return t(view.dead === 'postponed' ? 'matchStatus.postponed' : 'matchStatus.cancelled');
    const ms = game.timestamp * 1000 - now;
    if (ms <= 0) return t('bkm.aboutToStart');
    const sec = Math.floor(ms / 1000);
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
    return d ? `${d} d ${pad(h)} h ${pad(m)} min` : `${pad(h)}:${pad(m)}:${pad(sec % 60)}`;
  })();

  const [rawL, rawR] = bkPairColors(L, R);
  const paneProps: BkPaneProps = {
    view, detail, standings, index, rows, comp, dateLong, dateShort, timeOf, openTeam, openPlayer, openGame,
    bellOn: bell.on, onBell, rawL, rawR, colL: mixColor(rawL, 82, v.t1), colR: mixColor(rawR, 82, v.t1), ko,
  };

  // ── Piezas ──
  const followed = (team: BkTeamRef) => isFollowingSport(sportFollowKey('bk', 'team', team.id));
  const follow = (team: BkTeamRef, badge: boolean) => {
    const on = followed(team);
    return (
      <Pressable
        onPress={() => { haptics.selection(); toggleFollowSport(sportFollowKey('bk', 'team', team.id)); }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityLabel={t('bkm.followTeam', { name: team.shortName })}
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
  const side = (team: BkTeamRef, key: 'away' | 'home') => {
    const word = t(key === 'away' ? 'bkm.away' : 'bkm.home');
    const rec = view.past ? '' : record(team);
    const small = !rec ? word : sched ? `${word}\n${rec}` : `${word} · ${rec}`;
    return (
      <Pressable style={s.side} onPress={() => openTeam(team.id)} accessibilityRole="button" accessibilityLabel={team.name}>
        <TeamLogo logo={team.logo} size={sched ? 62 : 54} />
        <Text numberOfLines={2} style={[sched ? s.sideNameBig : s.sideName, { color: v.t1 }]}>{sched ? team.shortName : team.name}</Text>
        <Text numberOfLines={2} style={[s.sideSmall, { color: v.t3 }]}>{small}</Text>
      </Pressable>
    );
  };
  const big = (n: number, dim: boolean) => (
    <Text allowFontScaling={false} style={[s.big, { color: dim ? v.t3 : v.t1 }]}>{n}</Text>
  );
  const miniMain = sched ? timeOf(game.timestamp) : `${view.ls} – ${view.rs}`;
  const miniSmall = sched ? (isToday ? t('bkm.today') : dateShort(game.timestamp)) : label;

  const pane = (() => {
    if (tab === 'resumen') return sched ? <PreviaPane {...paneProps} /> : <ResumenPane {...paneProps} />;
    if ((tab === 'jug' || tab === 'stats') && detail === undefined) return <SkeletonMatchDetail />;
    if (tab === 'jug') return <JugadoresPane {...paneProps} />;
    if (tab === 'stats') return <EquiposPane {...paneProps} />;
    if (tab === 'tabla') return standings === undefined && !(ko && view.past) ? <SkeletonMatchDetail /> : <TablaPane {...paneProps} />;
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
              {!!game.leagueLogo && <TeamLogo logo={game.leagueLogo} size={16} />}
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
        {!view.past && (
          <RoundButton size={34} on={bell.on} onPress={onBell} accessibilityLabel={t('av5.followGame')}>
            {color => <BellIcon size={17} color={color} />}
          </RoundButton>
        )}
        {est.button}
        <RoundButton size={34} onPress={share} accessibilityLabel={t('bkm.shareGame')}>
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
                    {live ? `● ${label}` : `${label} · ${dateLong(game.timestamp)}`}
                  </Text>
                  {!!seriesText && <Text style={[s.srs, { color: v.accent }]}>{seriesText}</Text>}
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
          <View style={s.pane} {...swipe}>{pane}</View>
        </PageScrollContext.Provider>
      </ScrollView>
    </>,
  );
}

/** Cuarto y reloj en vivo, o «Final». El prototipo solo trae «Fin 3C»; lo demás sigue esa forma. */
function statusLabel(view: BkView, t: TFunction): string {
  const g = view.game;
  const st = String(g.statusShort);
  if (view.status === 'final') return st === 'AOT' || view.periods > 4 ? t('bkm.finalOT') : t('bkm.final');
  if (g.status === 'interrupted') return t('matchStatus.suspended');
  if (st === 'HT') return t('bkm.halfTime');
  if (st === 'BT') return (g.period ?? 0) > 4 ? t('bkm.endOT') : t('bkm.endQ', { q: g.period ?? view.periods });
  const q = g.period ?? view.periods;
  const min = minutesLeft(g);
  if (q > 4) return min == null ? t('bkm.ot') : t('bkm.liveOT', { min });
  return min == null ? t('bkm.liveQNoClock', { q }) : t('bkm.liveQ', { q, min });
}

/** Línea de competencia: «NBA · Temporada regular», «NBA · Playoffs · Primera ronda · Juego 3», «NBA Cup · Semifinales». */
function compLabel(
  view: BkView,
  series: ReturnType<typeof playoffSeries>,
  rows: ReturnType<typeof indexRows>,
  t: TFunction,
): string {
  const g = view.game;
  if (g.leagueId === '422' || g.phase === 'cup') {
    const r = cupRound(rows, g.id);
    return r ? `${g.league} · ${t(`bkm.cup.${r}`)}` : g.league;
  }
  const endYear = g.season.split('-').pop() ?? g.season;
  const phase = t(`bkh.phase.${g.phase || 'regular'}`);
  if (g.phase === 'playoffs') {
    const parts = [g.league, view.past ? `${phase} ${endYear}` : phase];
    if (series?.round != null && g.leagueId === '12' && NBA_ROUNDS[series.round]) parts.push(t(NBA_ROUNDS[series.round]));
    if (series) parts.push(t('bkm.gameN', { n: series.gameNo }));
    return parts.join(' · ');
  }
  if (!view.past) return `${g.league} · ${phase}`;
  return `${g.league} · ${phase} ${g.phase === 'playin' ? endYear : shortSeason(g.season)}`;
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
  srs: { marginTop: 3, fontSize: 10.5, fontWeight: '700', lineHeight: lh(10.5), textAlign: 'center' },
  folBadge: { position: 'absolute', top: 32, left: '50%', marginLeft: 12, width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  folBadgeText: { fontSize: 13, fontWeight: '800', lineHeight: 15 },

  heroPre: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 4, paddingHorizontal: 10, paddingBottom: 16 },
  fol: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginBottom: 34 },
  folText: { fontSize: 17, fontWeight: '700', lineHeight: 20 },
  midPre: { width: 104, alignItems: 'center' },
  vs: { fontSize: 26, fontWeight: '900', lineHeight: lh(26), letterSpacing: 0.52 },
  cd: { marginTop: 2, fontSize: 15, fontWeight: '800', lineHeight: lh(15), letterSpacing: 0.9, fontVariant: ['tabular-nums'], textAlign: 'center' },

  gtabsWrap: { borderBottomWidth: 1 },
  gtabs: { flexGrow: 1, gap: 2, paddingHorizontal: 10 },
  gt: { flexGrow: 1, alignItems: 'center', paddingTop: 11, paddingHorizontal: 8, paddingBottom: 10, borderBottomWidth: 2 },
  gtText: { fontSize: 13, lineHeight: lh(13) },
  pane: { gap: 12, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 30 },
});
