// ── Perfil de jugador (v2) ───────────────────────────────────────────────────
// Copia del prototipo (docs/prototipos/f1/fbp.js, `player()`): barra de arriba
// con el nombre, cabecera (foto con el aro del color de su equipo y el dorsal,
// nombre, equipo · posición, «＋ Seguir»), franja de cuatro cifras, pestañas
// que se quedan pegadas (Resumen, Estadísticas, Partidos, Trayectoria) y el
// contenido de la pestaña.
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { RoundButton } from '../../ui/v2/RoundButton';
import { BackIcon, ShareIcon } from '../../ui/v2/icons';
import { TeamLogo } from '../../ui/v2/TeamLogo';
import { usePlayerDetail } from '../../hooks/usePlayerDetail';
import { useFavorites } from '../../contexts/FavoritesContext';
import { reportTabBarScroll, useTabBarSpace } from '../../navigation/tabBar';
import type { PartidosStackParamList } from '../../navigation/AppNavigator';
import { DOWNLOAD_URL } from '../../config/site';
import { haptics } from '../../utils/haptics';
import { buildProfile } from './data';
import { f1, totals, type LogEntry, type PlayerProfile } from './model';
import { PlayerPhoto, useTeamColor } from './parts';
import type { PlayerPaneProps, PlayerTabKey } from './types';
import { ResumenPane } from './panes/ResumenPane';
import { EstadisticasPane } from './panes/EstadisticasPane';
import { PartidosPane } from './panes/PartidosPane';
import { TrayectoriaPane } from './panes/TrayectoriaPane';

type Props = NativeStackScreenProps<PartidosStackParamList, 'PlayerDetail'>;

const TABS: PlayerTabKey[] = ['resumen', 'stats', 'partidos', 'tray'];

export function PlayerScreen({ route }: Props) {
  const { playerId, playerName, playerImage, teamName, teamLogo, jerseyNumber } = route.params;
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const tabBarSpace = useTabBarSpace();
  const { isFollowingPlayer, toggleFollowPlayer } = useFavorites();
  const { data, loading } = usePlayerDetail(playerId, playerName, playerImage, teamName, teamLogo, jerseyNumber);

  // Mientras llega la ficha se pinta con lo que ya traía quien abrió la pantalla.
  const profile: PlayerProfile = useMemo(() => {
    if (data) return buildProfile(data, year => t('px.since', { year }));
    return {
      id: playerId, name: playerName, fullName: playerName, photo: playerImage ?? '', number: jerseyNumber && jerseyNumber > 0 ? jerseyNumber : null,
      pos: null, injured: false, age: null, birthDate: null, country: null, birthPlace: null, heightCm: null, weightKg: null,
      team: teamName ? { id: 0, name: teamName, logo: teamLogo ?? '' } : null,
      color: '', rows: [], log: [], hist: [], career: [], trophies: [], absences: [],
    };
  }, [data, playerId, playerName, playerImage, teamName, teamLogo, jerseyNumber, t]);
  const color = useTeamColor(profile.color);
  const all = useMemo(() => totals(profile.rows, 'all', profile.log), [profile]);
  const gk = profile.pos === 'G';
  const following = isFollowingPlayer(String(playerId));

  // ── Pestañas ──────────────────────────────────────────────────────────────
  const [tab, setTab] = useState<PlayerTabKey>('resumen');
  const scrollRef = useRef<ScrollView>(null);
  const headH = useRef(0);
  const scrollY = useRef(0);
  const goTab = useCallback((key: PlayerTabKey) => {
    haptics.selection();
    setTab(key);
    // Si las pestañas ya están pegadas arriba, la nueva empieza desde su principio.
    if (scrollY.current > headH.current) scrollRef.current?.scrollTo({ y: headH.current, animated: false });
  }, []);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    reportTabBarScroll(e);
    scrollY.current = e.nativeEvent.contentOffset.y;
  }, []);

  // ── Acciones ──────────────────────────────────────────────────────────────
  const openTeam = () => {
    const team = profile.team;
    if (team && team.id > 0) navigation.push('TeamDetail', { teamId: team.id, teamName: team.name, teamLogo: team.logo });
  };
  const openMatch = useCallback((entry: LogEntry) => {
    if (entry.match) navigation.push('MatchDetail', { match: entry.match });
  }, [navigation]);
  const follow = () => {
    haptics.selection();
    toggleFollowPlayer(String(playerId));
  };
  const share = useCallback(async () => {
    try {
      await Share.share({ message: t('px.shareMessage', { name: profile.name, team: profile.team?.name ?? '', url: DOWNLOAD_URL }) });
    } catch { /* el usuario cerró la hoja */ }
  }, [profile, t]);

  const paneProps: PlayerPaneProps = { profile, color, openMatch };
  const strip: [string, string][] = [
    [String(all.ap), t('px.matchesLabel')],
    [String(gk ? all.sv : all.g), gk ? t('px.saves') : t('px.goals')],
    [String(gk ? all.gc : all.a), gk ? t('px.concededLabel') : t('px.assistsLabel')],
    [all.rt ? f1(all.rt) : '—', t('px.rating')],
  ];
  const tabLabel: Record<PlayerTabKey, string> = {
    resumen: t('px.tabSummary'), stats: t('px.tabStats'), partidos: t('px.tabMatches'), tray: t('px.tabCareer'),
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />

      {/* ── Barra de arriba ── */}
      <View style={s.top}>
        <RoundButton size={36} onPress={() => navigation.goBack()} accessibilityLabel={t('mx.shell.back')}>
          {c => <BackIcon size={20} color={c} />}
        </RoundButton>
        <View style={s.tt}>
          <Text numberOfLines={1} style={[s.ttl, { color: v.t2 }]}>{profile.name}</Text>
        </View>
        <RoundButton size={34} onPress={share} accessibilityLabel={t('mx.shell.share')}>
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
        <View style={s.hero} onLayout={e => { headH.current = e.nativeEvent.layout.height; }}>
          <View style={s.pav}>
            <PlayerPhoto uri={profile.photo} name={profile.name} size={84} ring={color} />
            {profile.number != null && (
              <View style={[s.nb, { backgroundColor: v.t1, boxShadow: `0px 0px 0px 2px ${v.bg}` }]}>
                <Text allowFontScaling={false} style={[s.nbText, { color: v.bg }]}>{profile.number}</Text>
              </View>
            )}
          </View>
          <Text style={[s.h2, { color: v.t1 }]}>{profile.name}</Text>
          <View style={s.psub}>
            {!!profile.team && (
              <Pressable style={s.psubTeam} onPress={openTeam} disabled={!(profile.team.id > 0)} accessibilityRole="button" accessibilityLabel={profile.team.name}>
                <TeamLogo logo={profile.team.logo} size={16} />
                <Text numberOfLines={1} style={[s.psubTeamText, { color: v.t1 }]}>{profile.team.name}</Text>
              </Pressable>
            )}
            {!!profile.pos && (
              <Text style={[s.psubText, { color: v.t2 }]}>{`${profile.team ? '· ' : ''}${t(`px.pos.${profile.pos}`)}`}</Text>
            )}
            {profile.injured && (
              <Text style={[s.psubText, { color: v.t2 }]}>
                {'· '}
                <Text style={{ color: v.live, fontWeight: '700' }}>{t('px.injured')}</Text>
              </Text>
            )}
          </View>
          <View style={s.fqfb}>
            <Pressable
              onPress={follow}
              accessibilityRole="button"
              accessibilityState={{ selected: following }}
              style={[
                s.follow,
                following
                  ? { backgroundColor: v.emeraldDim, borderColor: 'transparent' }
                  : { borderColor: v.isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.2)' },
              ]}
            >
              <Text style={[s.followText, { color: following ? v.emerald : v.t1 }]}>{following ? t('px.following') : t('px.follow')}</Text>
            </Pressable>
          </View>
          <View style={[s.fqtl, { backgroundColor: v.card }]}>
            {strip.map(([value, label], i) => (
              <View key={label} style={[s.fqtlCell, i > 0 && { borderLeftWidth: 1, borderLeftColor: v.border2 }]}>
                <Text allowFontScaling={false} style={[s.fqtlValue, { color: v.t1 }]}>{value}</Text>
                <Text allowFontScaling={false} numberOfLines={1} style={[s.fqtlLabel, { color: v.t3 }]}>{label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 1 · Pestañas (se quedan pegadas arriba) */}
        <View style={[s.ptabsWrap, { backgroundColor: v.bg, borderBottomColor: v.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.ptabs} accessibilityRole="tablist">
            {TABS.map(key => {
              const on = key === tab;
              return (
                <Pressable
                  key={key}
                  onPress={() => goTab(key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={[s.pt, { borderBottomColor: on ? v.accent : 'transparent' }]}
                >
                  <Text style={[s.ptText, { color: on ? v.accent : v.t3, fontWeight: on ? '700' : '600' }]}>{tabLabel[key]}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* 2 · Contenido de la pestaña */}
        <View style={s.pane}>
          {loading && !data ? (
            <>
              <View style={[s.skel, { backgroundColor: v.card, height: 150 }]} />
              <View style={[s.skel, { backgroundColor: v.card, height: 210 }]} />
            </>
          ) : tab === 'resumen' ? (
            <ResumenPane {...paneProps} />
          ) : tab === 'stats' ? (
            <EstadisticasPane {...paneProps} />
          ) : tab === 'partidos' ? (
            <PartidosPane {...paneProps} />
          ) : (
            <TrayectoriaPane {...paneProps} />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 8 },
  tt: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center' },
  ttl: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },

  // Cabecera (`.phero.fqh.fqpl`)
  hero: { alignItems: 'center', gap: 7, paddingTop: 2, paddingHorizontal: 16, paddingBottom: 16 },
  pav: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
  nb: { position: 'absolute', right: -4, bottom: -2, minWidth: 26, height: 26, paddingHorizontal: 6, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  nbText: { fontSize: 12.5, fontWeight: '800', lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
  h2: { fontSize: 20, fontWeight: '800', lineHeight: 29, letterSpacing: -0.3, textAlign: 'center' },
  psub: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 4 },
  psubTeam: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  psubTeamText: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5), flexShrink: 1 },
  psubText: { fontSize: 12.5, fontWeight: '500', lineHeight: lh(12.5) },
  fqfb: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 2 },
  follow: { marginTop: 2, paddingVertical: 7, paddingHorizontal: 20, borderRadius: 20, borderWidth: 1 },
  followText: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  fqtl: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 8, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 4 },
  fqtlCell: { flex: 1, alignItems: 'center', gap: 1 },
  fqtlValue: { fontSize: 17, fontWeight: '800', lineHeight: lh(17), fontVariant: ['tabular-nums'] },
  fqtlLabel: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },

  // Pestañas (`.ptabs.fqpt`) y contenido (`.pane`)
  ptabsWrap: { borderBottomWidth: 1 },
  ptabs: { flexGrow: 1, paddingHorizontal: 6 },
  pt: { flexGrow: 1, alignItems: 'center', paddingTop: 12, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: 2 },
  ptText: { fontSize: 13, lineHeight: lh(13) },
  pane: { gap: 12, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 30 },
  skel: { borderRadius: 14, opacity: 0.6 },
});
