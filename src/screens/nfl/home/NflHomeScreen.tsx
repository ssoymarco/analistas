// Inicio de la NFL, igual a `NF.home()` del prototipo (docs/prototipos/f1/nfl.js):
// encabezado «NFL ⌄» con racha, campana y búsqueda; la tira de semanas (abre en
// la semana en curso, que pasa a la siguiente 30 h después de su último
// partido); la línea «🏈 NFL · Temporada regular · 3–7 dic  Tabla ›», que abre
// la liga; los partidos de la semana con una tarjeta por día («Jueves 3 de
// diciembre · 1 partido», con «EN VIVO» si hay uno en juego); «Descansan» al
// final en temporada regular; y «↩ Hoy» en cuanto sales de la semana en curso.
//
// Las semanas y su cuenta salen del calendario de la temporada; los partidos
// de la semana elegida se escuchan en vivo (services/nfl/read.ts).
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { SkeletonPartidos } from '../../../components/Skeleton';
import { SportHeader } from '../../../components/v2/SportHeader';
import { SportMenu } from '../../../components/v2/SportMenu';
import { GoTodayButton } from '../../../components/v2/GoTodayButton';
import { useUserStats } from '../../../contexts/UserStatsContext';
import { SEARCH_IN_TAB_BAR, useTabBarScrollProps } from '../../../navigation/tabBar';
import { setSportStatus } from '../../../navigation/sportSheet';
import type { PartidosStackParamList } from '../../../navigation/AppNavigator';
import { nflCurrentWeek, nflLocalDay, nflShortIsLive, type NflSeasonIndex, type NflWeek } from '../../../services/nfl/read';
import type { NflGameDoc } from '../../../services/nfl/types';
import { NflCard, NflLiveBadge } from './NflCard';
import { NflBall } from './NflBall';
import { NflWeekStrip } from './NflWeekStrip';
import { nflDayTitle, nflJoin, nflRangeText, nflStageLabel, nflWeekLabel } from './nflLabels';
import { useNflIndex, useNflWeek } from './useNflHome';
import { SwipeView } from '../../../ui/v2/SwipeView';
import { haptics } from '../../../utils/haptics';

/** Lo que dice el menú de deportes junto a NFL (`NF.menu()`): «● En vivo» o el nombre de la semana en curso. */
export function nflMenuText(
  ix: NflSeasonIndex,
  t: TFunction,
  liveGames?: NflGameDoc[],
): string | null {
  const cw = nflCurrentWeek(ix);
  if (!cw) return null;
  const live = liveGames ? liveGames.some(g => g.status === 'live') : cw.games.some(g => nflShortIsLive(g.statusShort));
  return live ? t('sports.liveNow') : nflWeekLabel(cw.key, cw.label, t);
}

interface Day {
  key: string;
  title: string;
  games: NflGameDoc[];
}

export function NflHomeScreen() {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const tabBarScroll = useTabBarScrollProps();
  const { streakDays } = useUserStats();
  const [menuOpen, setMenuOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  const ix = useNflIndex();
  const current = useMemo(() => (ix ? nflCurrentWeek(ix) : null), [ix]);
  const week: NflWeek | null = useMemo(
    () => (ix ? ix.weeks.find(w => w.key === picked) ?? current : null),
    [ix, picked, current],
  );
  const { games, loading } = useNflWeek(ix?.season, week);
  const goToday = useCallback(() => setPicked(null), []);
  // Deslizar el dedo a los lados: la semana de al lado.
  const weekKeys = useMemo(() => (ix ? ix.weeks.map(w => w.key) : []), [ix]);
  const swipeWeek = useCallback((key: string) => { haptics.selection(); setPicked(key); }, []);
  const away = !!week && !!current && week.key !== current.key;

  // Tocar la pestaña estando aquí regresa a la semana en curso, como en Fútbol.
  useEffect(() => {
    const parent = navigation.getParent();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubscribe = parent?.addListener('tabPress' as any, goToday);
    return unsubscribe ?? undefined;
  }, [navigation, goToday]);

  // Lo que dice el menú de deportes junto a NFL: «● En vivo» o «Semana 13».
  useEffect(() => {
    if (!ix) return;
    const text = nflMenuText(ix, t, !away && !loading ? games : undefined);
    if (text) setSportStatus('nfl', { text });
  }, [ix, away, loading, games, t]);

  // Una tarjeta por día local de la semana.
  const days = useMemo<Day[]>(() => {
    const out: Day[] = [];
    for (const g of games) {
      const key = nflLocalDay(g.timestamp);
      let d = out.find(x => x.key === key);
      if (!d) out.push((d = { key, title: nflDayTitle(g.timestamp, t), games: [] }));
      d.games.push(g);
    }
    return out;
  }, [games, t]);

  // «Descansan»: en temporada regular, los equipos que no juegan esa semana (si son 6 o menos).
  const bye = useMemo(() => {
    if (!ix || !week || week.stage !== 'reg') return [];
    const playing = new Set(week.games.flatMap(g => [g.homeId, g.awayId]));
    return Object.values(ix.teams).filter(tm => !playing.has(String(tm.id))).map(tm => tm.shortName).sort();
  }, [ix, week]);

  const openGame = useCallback((g: NflGameDoc) => navigation.navigate('NflMatch', { gameId: Number(g.id) }), [navigation]);
  const openLeague = useCallback(() => navigation.navigate('NflLeague', { season: ix?.season }), [navigation, ix?.season]);

  const range = week ? nflRangeText(week.games[0].timestamp, week.games[week.games.length - 1].timestamp, t) : '';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      <SportHeader
        sport="nfl"
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen(o => !o)}
        streakDays={streakDays}
        onPressStreak={() => navigation.navigate('Streak')}
        onPressBell={() => navigation.navigate('NotificationSettings', { sport: 'nfl' })}
        onPressSearch={SEARCH_IN_TAB_BAR ? undefined : () => navigation.navigate('GlobalSearch')}
      />
      <SportMenu
        visible={menuOpen}
        current="nfl"
        onSelect={() => setMenuOpen(false)}
        onChoose={() => setMenuOpen(false)}
        onClose={() => setMenuOpen(false)}
      />

      {!!ix && !!week && !!current && (
        <>
          {/* El calendario de la temporada aún no está diseñado (en el prototipo es un aviso). */}
          <NflWeekStrip weeks={ix.weeks} selected={week.key} current={current.key} onSelect={setPicked} />
          <Pressable
            onPress={openLeague}
            accessibilityRole="button"
            style={({ pressed }) => [s.dfull, { borderBottomColor: v.border, backgroundColor: v.bg }, pressed && { opacity: 0.7 }]}
          >
            <NflBall size={16} color={v.emerald} />
            <Text numberOfLines={1} style={[s.dfullText, { color: v.t3 }]}>
              {`NFL · ${nflStageLabel(week.stage, t)} · ${range}`}
            </Text>
            <Text style={[s.go, { color: v.accent }]}>{t('matchTabs.standings')} ›</Text>
          </Pressable>
        </>
      )}

      <SwipeView style={{ flex: 1 }} keys={weekKeys} current={week?.key ?? ''} onChange={swipeWeek}>
      <ScrollView {...tabBarScroll} style={{ flex: 1, backgroundColor: v.bg }} showsVerticalScrollIndicator={false}>
        <View style={s.list}>
          {ix === undefined || (week && loading) ? <SkeletonPartidos /> : days.length ? (
            <>
              {days.map(d => (
                <View key={d.key} style={[s.sec, { backgroundColor: v.card }]}>
                  <View style={[s.secH, { backgroundColor: v.surface, borderBottomColor: v.border }]}>
                    <Text numberOfLines={1} style={[s.secT, { color: v.t2 }]}>{d.title}</Text>
                    {d.games.some(g => g.status === 'live') && <NflLiveBadge />}
                    <View style={s.sp1} />
                    <Text style={[s.small, { color: v.t3 }]}>
                      {t(d.games.length === 1 ? 'dates.matchCountOne' : 'dates.matchCount', { count: d.games.length })}
                    </Text>
                  </View>
                  {d.games.map((g, i) => (
                    <NflCard key={g.id} game={g} last={i === d.games.length - 1} onPress={openGame} />
                  ))}
                </View>
              ))}
              {bye.length > 0 && bye.length <= 6 && (
                <View style={[s.bye, { backgroundColor: v.surface, borderColor: v.border }]}>
                  <Text style={[s.byeT, { color: v.t2 }]}>{t('nflh.bye')}</Text>
                  <Text style={[s.byeL, { color: v.t3 }]}>{nflJoin(bye, t)}</Text>
                </View>
              )}
            </>
          ) : (
            // Sin calendario o sin partidos guardados de la semana (el prototipo no tiene este caso).
            <View style={s.empty}>
              <Text style={s.big}>🏈</Text>
              <Text style={[s.emptyT, { color: v.t1 }]}>{t('nflh.noGames')}</Text>
            </View>
          )}
        </View>
        <View style={{ height: 80 }} />
      </ScrollView>
      </SwipeView>

      {away && <GoTodayButton onPress={goToday} />}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  dfull: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    paddingVertical: 8, paddingHorizontal: 16, borderBottomWidth: 1,
  },
  dfullText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13), flexShrink: 1 },
  go: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), marginLeft: 6 },
  list: { paddingTop: 12, paddingBottom: 26 },
  sec: { marginHorizontal: 16, marginBottom: 8, borderRadius: 12, overflow: 'hidden' },
  secH: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1,
  },
  secT: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), flexShrink: 1 },
  sp1: { flex: 1 },
  small: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), marginRight: 6 },
  bye: {
    marginTop: 2, marginHorizontal: 16, marginBottom: 8, paddingVertical: 10, paddingHorizontal: 14,
    borderRadius: 12, borderWidth: 1, borderStyle: 'dashed',
  },
  byeT: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 2 },
  byeL: { fontSize: 12, lineHeight: lh(12) },
  empty: { paddingTop: 48, paddingHorizontal: 20, paddingBottom: 20, alignItems: 'center' },
  big: { fontSize: 44, lineHeight: lh(44), textAlign: 'center' },
  emptyT: { fontSize: 17, fontWeight: '700', lineHeight: lh(17), marginTop: 8, marginBottom: 4, textAlign: 'center' },
});
