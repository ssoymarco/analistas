// Perfil de un equipo de fútbol (v2), copia del prototipo (`teamHdr()` y
// `team()` de docs/prototipos/f1/fbp.js): barra de arriba con el nombre, la
// cabecera con el escudo, su liga y su ciudad, «Seguir» y «Modo Rival», la
// franja de lugar, puntos, balance y últimos cinco, y las pestañas (Resumen,
// Partidos, Plantilla, Estadísticas y Tabla). Cada pestaña vive en `./panes`.
//
// Todo lo que muestra sale de Firestore (ver `useTeamDetail` y `./hooks`): la
// app no consulta al proveedor de datos.
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { RoundButton } from '../../../ui/RoundButton';
import { BackIcon, ShareIcon } from '../../../ui/icons';
import { TeamLogo } from '../../../ui/TeamLogo';
import { Note } from '../../../ui/Blk';
import { SkeletonPane } from '../../../components/Skeleton';
import { useTeamDetail } from '../../../hooks/useTeamDetail';
import { useFavorites } from '../../../contexts/FavoritesContext';
import { reportTabBarScroll, useTabBarSpace } from '../../../navigation/tabBar';
import type { PartidosStackParamList } from '../../../navigation/AppNavigator';
import { getLeagueDisplayName } from '../../../config/leagues';
import { MODO_RIVAL_ENABLED } from '../../../config/features';
import { DOWNLOAD_URL } from '../../../config/site';
import { leagueLogoFor } from '../../../services/football/leagueData';
import { SwipeView } from '../../../ui/SwipeView';
import { haptics } from '../../../utils/haptics';
import { rawMatchColors } from '../../../utils/matchColors';
import { translateNationalTeam } from '../../../utils/nationalTeams';
import { ordinal } from '../../../utils/ordinal';
import type { Team } from '../../../data/types';
import { compKey, resOf, type Res } from './logic';
import { ResBox } from './parts';
import { RivalSheet } from './RivalSheet';
import type { TeamPaneProps, TeamTabKey } from './types';
import { ResumenPane } from './panes/ResumenPane';
import { PartidosPane } from './panes/PartidosPane';
import { PlantillaPane } from './panes/PlantillaPane';
import { EstadisticasPane } from './panes/EstadisticasPane';
import { TablaPane } from './panes/TablaPane';

type Props = NativeStackScreenProps<PartidosStackParamList, 'TeamDetail'>;

export function TeamScreen({ route }: Props) {
  const { teamId, teamName, teamLogo, seasonId } = route.params;
  const v = useV2();
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const tabBarSpace = useTabBarSpace();
  const { isFollowingTeam, toggleFollowTeam, isRivalTeam, toggleRivalTeam } = useFavorites();
  const { data, loading, error } = useTeamDetail(teamId, seasonId);

  const [tab, setTab] = useState<TeamTabKey>('resumen');
  const [rivalSheet, setRivalSheet] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const headH = useRef(0);

  const id = String(teamId);
  const info = data?.info;
  const name = translateNationalTeam(info?.name ?? teamName);
  const logo = info?.logo || teamLogo || '';
  const following = isFollowingTeam(id);
  const rival = isRivalTeam(id);
  const leagueId = info?.leagueId ?? 0;
  const leagueName = info ? getLeagueDisplayName(leagueId, info.leagueName) : '';

  // Color del equipo (`--home`): el principal de su uniforme.
  const color = useMemo(() => {
    const team: Team = { id, name: info?.name ?? teamName, shortName: info?.shortCode ?? '', logo };
    return rawMatchColors({ homeTeam: team, awayTeam: team }).home;
  }, [id, info?.name, info?.shortCode, teamName, logo]);

  // ── Franja: lugar, puntos, balance y sus últimos cinco de liga ─────────────
  const row = data?.teamStanding ?? null;
  const place = useMemo(() => {
    if (!row || !data) return 0;
    // En competencias por grupos, el lugar dentro de su grupo.
    if (row.groupId != null) {
      const group = data.standings.filter(x => x.groupId === row.groupId).sort((a, b) => a.position - b.position);
      const i = group.findIndex(x => x.team.id === row.team.id);
      if (i >= 0) return i + 1;
    }
    return row.position;
  }, [row, data]);
  const last5 = useMemo<Res[]>(
    () =>
      (data?.recentMatches ?? [])
        .filter(m => m.isFinished && !!leagueId && compKey(m) === String(leagueId))
        .slice(-5)
        .map(m => resOf(m))
        .filter((r): r is Res => !!r),
    [data?.recentMatches, leagueId],
  );

  // ── Pestañas: las que tienen algo que mostrar ──────────────────────────────
  const tabs = useMemo(() => {
    const list: { key: TeamTabKey; label: string }[] = [
      { key: 'resumen', label: t('tx.tabs.resumen') },
      { key: 'partidos', label: t('tx.tabs.partidos') },
    ];
    if (data?.squad.length) list.push({ key: 'plantilla', label: t('tx.tabs.plantilla') });
    if (info?.currentSeasonId && !info.national) list.push({ key: 'stats', label: t('tx.tabs.stats') });
    if (data?.standings.length) list.push({ key: 'tabla', label: t('tx.tabs.tabla') });
    return list;
  }, [data?.squad.length, data?.standings.length, info?.currentSeasonId, info?.national, t]);
  const tabKeys = useMemo(() => tabs.map(x => x.key), [tabs]);
  const cur: TeamTabKey = tabs.some(x => x.key === tab) ? tab : 'resumen';

  const goTab = useCallback((key: TeamTabKey) => {
    haptics.selection();
    setTab(key);
    // Si las pestañas ya estaban pegadas arriba, la nueva empieza desde su inicio.
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    reportTabBarScroll(e);
  }, []);

  const openLeague = () => {
    if (!info || !leagueId) return;
    navigation.push('LeagueDetail', {
      leagueId,
      leagueName: info.leagueName,
      leagueLogo: leagueLogoFor(leagueId),
      seasonId: info.currentSeasonId ?? undefined,
    });
  };

  const share = useCallback(async () => {
    try {
      await Share.share({ message: t('tx.shareMessage', { team: name, url: DOWNLOAD_URL }) });
    } catch {
      /* se cerró la hoja de compartir */
    }
  }, [name, t]);

  const onRival = () => {
    haptics.medium();
    // Encendido se quita al tocarlo; apagado, la hoja lo explica antes de activarlo.
    if (rival) toggleRivalTeam(id);
    else setRivalSheet(true);
  };

  const paneProps: TeamPaneProps | null = data ? { teamId, data, color, leagueName } : null;
  const hborder = v.isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.2)';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />

      {/* ── Barra de arriba ── */}
      <View style={s.top}>
        <RoundButton size={36} onPress={() => navigation.goBack()} accessibilityLabel={t('tx.back')}>
          {c => <BackIcon size={20} color={c} />}
        </RoundButton>
        <View style={s.tt}>
          <Text numberOfLines={1} style={[s.ttl, { color: v.t2 }]}>{name}</Text>
        </View>
        <RoundButton size={34} onPress={share} accessibilityLabel={t('tx.share')}>
          {c => <ShareIcon size={17} color={c} />}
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
        {/* 0 · Cabecera (se va con el desplazamiento) */}
        <View style={s.phero} onLayout={e => { headH.current = e.nativeEvent.layout.height; }}>
          <View style={[s.pav, { backgroundColor: v.surface }]}>
            <TeamLogo logo={logo} size={76} />
          </View>
          <Text style={[s.h2, { color: v.t1 }]}>{name}</Text>
          {!!info && (!!leagueName || !!info.city) && (
            <View style={s.psub}>
              {!!leagueName && (
                <Pressable onPress={openLeague} accessibilityRole="button" style={s.psubBtn}>
                  <TeamLogo logo={leagueLogoFor(leagueId)} size={16} />
                  <Text style={[s.psubLeague, { color: v.t1 }]}>{leagueName}</Text>
                </Pressable>
              )}
              {!!info.city && <Text style={[s.psubText, { color: v.t2 }]}>{`${leagueName ? '· ' : ''}${info.city}`}</Text>}
            </View>
          )}
          <View style={s.fqfb}>
            <Pressable
              onPress={() => { haptics.light(); toggleFollowTeam(id); }}
              accessibilityRole="button"
              accessibilityState={{ selected: following }}
              style={[s.follow, { borderColor: hborder }, following && { backgroundColor: v.emeraldDim, borderColor: 'transparent' }]}
            >
              <Text style={[s.followText, { color: following ? v.emerald : v.t1 }]}>
                {following ? t('tx.following') : t('tx.follow')}
              </Text>
            </Pressable>
            {MODO_RIVAL_ENABLED && (
              <Pressable
                onPress={onRival}
                accessibilityRole="button"
                accessibilityState={{ selected: rival }}
                style={[s.follow, s.rvb, { borderColor: hborder }, rival && { backgroundColor: v.emeraldDim, borderColor: 'transparent' }]}
              >
                <Text style={[s.followText, { color: rival ? v.emerald : v.t1 }]}>
                  {rival ? t('tx.rivalOn') : t('tx.rivalOff')}
                </Text>
              </Pressable>
            )}
          </View>
          {!!row && (
            <View style={[s.fqtl, { backgroundColor: v.card }]}>
              <View style={s.cell}>
                <Text allowFontScaling={false} style={[s.cellB, { color: v.t1 }]}>{ordinal(place, i18n.language)}</Text>
                <Text style={[s.cellSpan, { color: v.t3 }]}>{t('tx.place')}</Text>
              </View>
              <View style={[s.cell, s.cellLine, { borderLeftColor: v.border2 }]}>
                <Text allowFontScaling={false} style={[s.cellB, { color: v.t1 }]}>{row.points}</Text>
                <Text style={[s.cellSpan, { color: v.t3 }]}>{t('tx.points')}</Text>
              </View>
              <View style={[s.cell, s.cellLine, { borderLeftColor: v.border2 }]}>
                <Text allowFontScaling={false} style={[s.cellB, { color: v.t1 }]}>{`${row.won}-${row.drawn}-${row.lost}`}</Text>
                <Text style={[s.cellSpan, { color: v.t3 }]}>{t('tx.wdl')}</Text>
              </View>
              <View style={[s.cell, s.cellLine, s.f5, { borderLeftColor: v.border2 }]}>
                <View style={s.f5Row}>
                  {last5.map((r, i) => <ResBox key={i} res={r} label={t(`tx.res.${r}`)} />)}
                </View>
                <Text style={[s.cellSpan, { color: v.t3, marginTop: 3 }]}>{t('tx.last5')}</Text>
              </View>
            </View>
          )}
        </View>

        {/* 1 · Pestañas (se quedan pegadas arriba) */}
        <View style={[s.ptabsWrap, { backgroundColor: v.bg, borderBottomColor: v.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.ptabs} accessibilityRole="tablist">
            {tabs.map(x => {
              const on = x.key === cur;
              return (
                <Pressable
                  key={x.key}
                  onPress={() => goTab(x.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={[s.pt, { borderBottomColor: on ? v.accent : 'transparent' }]}
                >
                  <Text style={[s.ptText, { color: on ? v.accent : v.t3, fontWeight: on ? '700' : '600' }]}>{x.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* 2 · Contenido de la pestaña */}
        <SwipeView style={s.pane} keys={tabKeys} current={cur} onChange={goTab}>
          {!paneProps ? (
            loading ? <SkeletonPane /> : <Note strong={t('tx.errorStrong')}>{error ? t('tx.error') : ''}</Note>
          ) : cur === 'resumen' ? (
            <ResumenPane {...paneProps} />
          ) : cur === 'partidos' ? (
            <PartidosPane {...paneProps} />
          ) : cur === 'plantilla' ? (
            <PlantillaPane {...paneProps} />
          ) : cur === 'stats' ? (
            <EstadisticasPane {...paneProps} />
          ) : (
            <TablaPane {...paneProps} />
          )}
        </SwipeView>
      </ScrollView>

      <RivalSheet
        visible={rivalSheet}
        onClose={() => setRivalSheet(false)}
        onActivate={() => { toggleRivalTeam(id); setRivalSheet(false); }}
        name={name}
        logo={logo}
        following={following}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 8 },
  tt: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center' },
  ttl: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },

  phero: { alignItems: 'center', gap: 7, paddingTop: 2, paddingHorizontal: 16, paddingBottom: 16 },
  pav: { width: 84, height: 84, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  h2: { fontSize: 20, fontWeight: '800', lineHeight: lh(20), letterSpacing: -0.3, textAlign: 'center' },
  psub: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 4 },
  psubBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  psubLeague: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },
  psubText: { fontSize: 12.5, fontWeight: '500', lineHeight: lh(12.5) },
  fqfb: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 4 },
  follow: { borderWidth: 1.5, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 20 },
  rvb: { borderStyle: 'dashed' },
  followText: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },

  fqtl: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 8, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 4 },
  cell: { flex: 1, alignItems: 'center', gap: 1 },
  cellLine: { borderLeftWidth: 1 },
  cellB: { fontSize: 17, fontWeight: '800', lineHeight: lh(17), fontVariant: ['tabular-nums'] },
  cellSpan: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  f5: { justifyContent: 'center', gap: 0 },
  f5Row: { flexDirection: 'row', gap: 2, minHeight: 16 },

  ptabsWrap: { borderBottomWidth: 1 },
  ptabs: { flexGrow: 1, paddingHorizontal: 6 },
  pt: { flexGrow: 1, alignItems: 'center', paddingTop: 12, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: 2.5 },
  ptText: { fontSize: 13, lineHeight: lh(13) },

  pane: { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 30, gap: 12 },
});
