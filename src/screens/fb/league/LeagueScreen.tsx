// Perfil de una liga o copa (v2), copia del prototipo (`league()` de
// docs/prototipos/f1/fbp.js): barra de arriba con el nombre, el encabezado con el
// logotipo, el país, la temporada (con su hoja para ver las anteriores) y el
// botón de seguir, y las pestañas Clasificación, Cuadro o Liguilla, Grupos,
// Partidos, Líderes y Equipos; cada una aparece solo si la competencia la tiene.
//
// Todo lo que muestra sale de Firestore, con los mismos servicios que ya usaba
// la pantalla anterior: la app no consulta al proveedor de datos.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { useFavorites } from '../../../contexts/FavoritesContext';
import { useLeagueDetail } from '../../../hooks/useLeagueDetail';
import { useStandings } from '../../../hooks/useStandings';
import { useCupBracket } from '../../../hooks/useCupBracket';
import { useCupGroupStandings } from '../../../hooks/useCupGroupStandings';
import { useAvailableSeasons } from '../../../hooks/useAvailableSeasons';
import { useLivescores } from '../../../hooks/useLivescores';
import { reportTabBarScroll, useTabBarSpace } from '../../../navigation/tabBar';
import type { PartidosStackParamList } from '../../../navigation/AppNavigator';
import { getLeagueConfig, getLeagueDisplayName, isCopyrightSensitiveLeague } from '../../../config/leagues';
import { leagueShareUrl } from '../../../config/site';
import { isCupLeague, peekCurrentSeasonId, peekLeagueLogo } from '../../../services/football/catalog';
import { overlayMatches } from '../../../services/football/mappers';
import { SwipeView } from '../../../ui/SwipeView';
import { haptics } from '../../../utils/haptics';
import { isImageUri } from '../../../utils/imageUri';
import { translateLeagueCountry } from '../../../utils/nationalTeams';
import type { LeagueStanding, Match, Team } from '../../../data/types';
import type { CupLeg } from '../../../services/football/rounds';
import { useSeasonMatches } from './useSeasonMatches';
import { SeasonPill, seasonWord } from './SeasonPill';
import { SeasonSheet } from './SeasonSheet';
import { bracketColumns } from './Bracket';
import { TablaPane, type TableGroup } from './panes/TablaPane';
import { CuadroPane } from './panes/CuadroPane';
import { PartidosPane } from './panes/PartidosPane';
import { LideresPane, hasLeaders } from './panes/LideresPane';
import { EquiposPane } from './panes/EquiposPane';

type Props = NativeStackScreenProps<PartidosStackParamList, 'LeagueDetail'>;

export type LeagueTabKey = 'tabla' | 'cuadro' | 'partidos' | 'lideres' | 'equipos';

/** Parte la tabla en sus grupos o conferencias (una sola si la liga no tiene). */
function groupsOf(standings: LeagueStanding[]): TableGroup[] {
  const out: TableGroup[] = [];
  for (const r of standings) {
    const key = String(r.groupId ?? '');
    let g = out.find(x => x.key === key);
    if (!g) { g = { key, name: r.groupName, rows: [] }; out.push(g); }
    g.rows.push(r);
  }
  return out;
}

export const LeagueScreen: React.FC<Props> = ({ route }) => {
  const { leagueId, leagueName, leagueLogo, seasonId: seasonParam } = route.params;
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const tabBarSpace = useTabBarSpace();
  const { isFollowingLeague, toggleFollowLeague, isFollowingTeam } = useFavorites();

  // ── Temporada: la de la pantalla anterior o la actual; la hoja deja elegir otra ──
  const seasons = useAvailableSeasons(leagueId);
  const [picked, setPicked] = useState<number | null>(seasonParam ?? null);
  const [sheet, setSheet] = useState(false);
  const currentSeasonId = seasons.find(x => x.current)?.id ?? peekCurrentSeasonId(leagueId) ?? null;

  const { data, loading: leagueLoading } = useLeagueDetail(leagueId, leagueName, leagueLogo, picked ?? undefined);
  const seasonId = picked ?? data?.seasonId ?? currentSeasonId;
  const past = !!seasonId && !!currentSeasonId && seasonId !== currentSeasonId;

  const cfg = getLeagueConfig(leagueId);
  const isCup = isCupLeague(leagueId);

  const own = useStandings(seasonId || null);
  const season = useSeasonMatches(seasonId || null);
  const { rounds: bracketRounds, loading: bracketLoading } = useCupBracket(seasonId || null);
  const { result: cupGroups, loading: groupsLoading } = useCupGroupStandings(isCup ? seasonId || null : null);

  // Marcadores de ahora sobre el calendario guardado (solo en la temporada en curso).
  const { matches: liveNow } = useLivescores(leagueId, !past);
  const matches = useMemo<Match[]>(
    () => (past ? season.matches : overlayMatches(season.matches, liveNow.filter(m => String(m.leagueId ?? '') === String(leagueId)))),
    [season.matches, liveNow, past, leagueId],
  );

  // ── Nombre, logotipo y país (las competencias con marca registrada usan los nuestros) ──
  const sensitive = isCopyrightSensitiveLeague(leagueId);
  const name = getLeagueDisplayName(leagueId, data?.leagueName || leagueName);
  const remoteLogo = sensitive ? '' : peekLeagueLogo(leagueId) || data?.leagueLogo || leagueLogo || '';
  const logo = isImageUri(remoteLogo) ? remoteLogo : sensitive ? cfg?.flag || '🌍' : '🏆';
  const flag = data?.countryFlag || '';
  const country = translateLeagueCountry(data?.country || '');

  const picker = seasons.length > 1;
  const seasonName = seasons.find(x => x.id === seasonId)?.name || data?.seasonName || '';
  const seasonLabel = seasonName ? seasonWord(seasonName, t) : '';

  const following = isFollowingLeague(String(leagueId));

  // ── Qué pestañas tiene esta competencia (mismo orden que el prototipo) ─────
  const standings = own.standings;
  const cupHasGroups = isCup && cupGroups.hasGroups && cupGroups.groups.length > 0;
  const tableGroups = useMemo<TableGroup[]>(
    () => (cupHasGroups ? cupGroups.groups.map(g => ({ key: String(g.id), name: g.name, rows: g.standings })) : groupsOf(standings)),
    [cupHasGroups, cupGroups, standings],
  );
  const hasTable = tableGroups.some(g => g.rows.length > 0);
  const columns = useMemo(() => bracketColumns(bracketRounds), [bracketRounds]);
  const hasKO = columns.length > 0;
  const leaders = hasLeaders(data);

  const tabs = useMemo(() => {
    const list: { key: LeagueTabKey; label: string }[] = [];
    if (hasTable && !cupHasGroups) list.push({ key: 'tabla', label: t('lx.tabTable') });
    if (hasKO) list.push({ key: 'cuadro', label: !isCup && cfg?.hasPlayoffs && cfg.playoffsLabel ? cfg.playoffsLabel : t('lx.tabBracket') });
    if (hasTable && cupHasGroups) list.push({ key: 'tabla', label: t('lx.tabGroups') });
    list.push({ key: 'partidos', label: t('lx.tabMatches') });
    if (leaders) list.push({ key: 'lideres', label: t('lx.tabLeaders') });
    list.push({ key: 'equipos', label: t('lx.tabTeams') });
    return list;
  }, [hasTable, cupHasGroups, hasKO, leaders, isCup, cfg, t]);

  const [tabKey, setTabKey] = useState<LeagueTabKey | null>(null);
  const tab = tabs.some(x => x.key === tabKey) ? (tabKey as LeagueTabKey) : tabs[0].key;

  const tabKeys = useMemo(() => tabs.map(x => x.key), [tabs]);
  const goTab = useCallback((key: LeagueTabKey) => { haptics.selection(); setTabKey(key); }, []);

  // Al cambiar de temporada se vuelve a la primera pestaña.
  useEffect(() => { setTabKey(null); }, [seasonId]);

  // Mientras llega la temporada se ve la nota «Cargando…», sin pestañas (como en el prototipo).
  const loading =
    !seasonId
      ? leagueLoading
      : (leagueLoading && !data) || !data?.metaLoaded || season.loading || bracketLoading || groupsLoading || (own.loading && standings.length === 0);

  // ── Acciones ──────────────────────────────────────────────────────────────
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => { reportTabBarScroll(e); }, []);
  const share = async () => {
    try { await Share.share({ message: `${name} — Analistas ⚽\n${leagueShareUrl(leagueId)}` }); } catch { /* se cerró la hoja */ }
  };
  const openTeam = useCallback((team: Pick<Team, 'id' | 'name' | 'logo'>) => {
    const id = parseInt(String(team.id), 10);
    if (!isNaN(id) && id > 0) navigation.push('TeamDetail', { teamId: id, teamName: team.name, teamLogo: team.logo, seasonId: seasonId ?? undefined });
  }, [navigation, seasonId]);
  const openMatch = useCallback((m: Match) => navigation.push('MatchDetail', { match: m }), [navigation]);
  const openLeg = useCallback((leg: CupLeg) => {
    const full = matches.find(m => m.id === leg.fixtureId);
    if (full) navigation.push('MatchDetail', { match: full });
  }, [matches, navigation]);
  const openPlayer = useCallback((p: { playerId: number; playerName: string; playerImage: string; teamName: string; teamLogo: string }) => {
    if (p.playerId > 0) navigation.push('PlayerDetail', { playerId: p.playerId, playerName: p.playerName, playerImage: p.playerImage, teamName: p.teamName, teamLogo: p.teamLogo });
  }, [navigation]);

  const pickSeason = (id: number) => {
    setSheet(false);
    if (id !== seasonId) setPicked(id === currentSeasonId ? null : id);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />

      {/* ── Barra de arriba ── */}
      <View style={s.top}>
        <RoundButton size={36} onPress={() => navigation.goBack()} accessibilityLabel={t('mx.shell.back')}>
          {color => <BackIcon size={20} color={color} />}
        </RoundButton>
        <View style={s.ttl}>
          {isImageUri(logo) && <TeamLogo logo={logo} size={16} />}
          <Text numberOfLines={1} style={[s.ttlText, { color: v.t2 }]}>{name}</Text>
        </View>
        <RoundButton size={34} onPress={share} accessibilityLabel={t('mx.shell.share')}>
          {color => <ShareIcon size={17} color={color} />}
        </RoundButton>
      </View>

      <ScrollView
        stickyHeaderIndices={loading ? undefined : [1]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentContainerStyle={{ paddingBottom: tabBarSpace }}
      >
        {/* 0 · Encabezado */}
        <View style={s.phero}>
          <View style={[s.pav, { backgroundColor: v.surface }]}>
            {isImageUri(logo) ? <TeamLogo logo={logo} size={76} /> : <Text allowFontScaling={false} style={s.pavEmoji}>{logo}</Text>}
          </View>
          <Text style={[s.h2, { color: v.t1 }]}>{name}</Text>
          <View style={s.psub}>
            {(!!flag || !!country) && (
              <Text style={[s.psubText, { color: v.t2 }]}>{[flag, country].filter(Boolean).join(' ')}{seasonLabel ? ' ·' : ''}</Text>
            )}
            {picker ? (
              <SeasonPill
                label={seasonLabel}
                onPress={() => { haptics.light(); setSheet(true); }}
                onBack={past ? () => setPicked(null) : undefined}
              />
            ) : !!seasonLabel ? (
              <Text style={[s.psubText, { color: v.t2 }]}>{seasonLabel}</Text>
            ) : null}
          </View>
          <View style={s.fqfb}>
            <Pressable
              onPress={() => { haptics.light(); toggleFollowLeague(String(leagueId)); }}
              accessibilityRole="button"
              accessibilityState={{ selected: following }}
              style={[
                s.follow,
                following
                  ? { backgroundColor: v.emeraldDim, borderColor: 'transparent' }
                  : { borderColor: v.isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.2)' },
              ]}
            >
              <Text style={[s.followText, { color: following ? v.emerald : v.t1 }]}>
                {following ? t('lx.following') : t('lx.follow')}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 1 · Pestañas (se quedan pegadas arriba) */}
        {loading ? (
          <View style={s.pane}>
            <Note>{t('lx.loading', { season: seasonLabel || name })}</Note>
          </View>
        ) : (
          <View style={[s.ptabsWrap, { backgroundColor: v.bg, borderBottomColor: v.border }]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.ptabs} accessibilityRole="tablist">
              {tabs.map(x => {
                const on = x.key === tab;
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
        )}

        {/* 2 · Contenido de la pestaña */}
        {!loading && (
          <SwipeView style={s.pane} keys={tabKeys} current={tab} onChange={goTab}>
            {tab === 'tabla' ? (
              <TablaPane
                leagueId={leagueId}
                groups={tableGroups}
                matches={matches}
                past={past}
                isCup={isCup}
                hasPlayoffs={!!cfg?.hasPlayoffs}
                seasonFinished={!!seasons.find(x => x.id === seasonId)?.finished}
                onPressTeam={openTeam}
              />
            ) : tab === 'cuadro' ? (
              <CuadroPane columns={columns} leagueId={leagueId} onPressTeam={openTeam} onPressLeg={openLeg} />
            ) : tab === 'partidos' ? (
              <PartidosPane leagueId={leagueId} matches={matches} past={past} onPressMatch={openMatch} />
            ) : tab === 'lideres' ? (
              <LideresPane data={data} leagueName={name} seasonLabel={seasonLabel} past={past} onPressPlayer={openPlayer} />
            ) : (
              <EquiposPane teams={data?.teams ?? []} isFollowing={id => isFollowingTeam(String(id))} onPressTeam={openTeam} />
            )}
          </SwipeView>
        )}
      </ScrollView>

      <SeasonSheet
        visible={sheet}
        title={t('lx.seasonsTitle', { league: name })}
        seasons={seasons}
        selectedId={seasonId ?? null}
        onSelect={pickSeason}
        onClose={() => setSheet(false)}
      />
    </SafeAreaView>
  );
};

const s = StyleSheet.create({
  // Barra de arriba (`.top`)
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 8 },
  ttl: { flex: 1, height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  ttlText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), flexShrink: 1 },

  // Encabezado (`.phero.fqh`)
  phero: { alignItems: 'center', gap: 7, paddingTop: 2, paddingHorizontal: 16, paddingBottom: 16 },
  pav: { width: 84, height: 84, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  pavEmoji: { fontSize: 44, lineHeight: 56 },
  h2: { fontSize: 20, fontWeight: '800', lineHeight: 29, letterSpacing: -0.3, textAlign: 'center' },
  psub: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 26 },
  psubText: { fontSize: 12.5, fontWeight: '500', lineHeight: 18.125 },
  fqfb: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 2 },
  follow: { marginTop: 2, borderWidth: 1.5, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 20 },
  followText: { fontSize: 12, fontWeight: '700', lineHeight: 17.4 },

  // Pestañas (`.ptabs.fqpt`) y contenido (`.pane`)
  ptabsWrap: { borderBottomWidth: 1 },
  ptabs: { flexGrow: 1, paddingHorizontal: 6 },
  pt: { flexGrow: 1, alignItems: 'center', paddingTop: 12, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: 2.5 },
  ptText: { fontSize: 13, lineHeight: lh(13) },
  pane: { gap: 12, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 30 },
});
