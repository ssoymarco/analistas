// Inicio de Básquetbol, igual a `bkHome()` del prototipo (docs/prototipos/f1/app.js):
// encabezado «Básquetbol ⌄» con racha, campana y búsqueda; la tira de días con
// su cuenta y la fecha completa si no es hoy; los partidos del día por
// competencia («NBA · Temporada regular» con «EN VIVO» y «Tabla ›»); el día sin
// partidos con saltos al último y al próximo; y «↩ Hoy» a 3 días o más.
//
// El prototipo solo tiene la NBA en temporada regular. Con los datos reales
// cada competencia del día lleva su propia sección con el mismo encabezado
// (NBA, NBA Cup, LNBP), todas con «Tabla ›»: la LNBP usa el diseño de la NBA
// (decisión del dueño, 6-dic-2026) y la NBA Cup abre la tabla de la NBA.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { SkeletonPartidos } from '../../../components/Skeleton';
import { SportHeader } from '../../../components/v2/SportHeader';
import { SportMenu } from '../../../components/v2/SportMenu';
import { GoTodayButton, GO_TODAY_MIN_DAYS } from '../../../components/v2/GoTodayButton';
import { shortDay } from '../../../components/v2/home/EmptyDay';
import { DateNavigator, formatFullDate } from '../../../components/DateNavigator';
import { CalendarPicker } from '../../../components/CalendarPicker';
import { useUserStats } from '../../../contexts/UserStatsContext';
import { SEARCH_IN_TAB_BAR, useTabBarScrollProps } from '../../../navigation/tabBar';
import { setSportStatus } from '../../../navigation/sportSheet';
import type { PartidosStackParamList } from '../../../navigation/AppNavigator';
import { BK_LEAGUE_ORDER, bkJumpDays } from '../../../services/basketball/read';
import { BK_LEAGUES, type BkGameDoc } from '../../../services/basketball/types';
import { BkCard, BkLiveBadge } from './BkCard';
import { BkEmptyDay } from './BkEmptyDay';
import { bkCompLabel } from './bkLabels';
import { useBkCounts, useBkDay, useBkIndexes } from './useBkDay';
import { SwipeView, shiftIsoDay } from '../../../ui/v2/SwipeView';
import { haptics } from '../../../utils/haptics';

function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daysFromToday(iso: string): number {
  const ms = new Date(iso + 'T12:00:00').getTime() - new Date(isoDay(new Date()) + 'T12:00:00').getTime();
  return Math.round(ms / 86400000);
}

interface Group {
  key: string;
  leagueId: string;
  title: string;
  logo: string;
  games: BkGameDoc[];
}

export function BkHomeScreen() {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const tabBarScroll = useTabBarScrollProps();
  const { streakDays } = useUserStats();
  const [selectedDate, setSelectedDate] = useState(() => isoDay(new Date()));
  // Deslizar el dedo a los lados: el día de al lado.
  const prevDay = useCallback(() => { haptics.selection(); setSelectedDate(d => shiftIsoDay(d, -1)); }, []);
  const nextDay = useCallback(() => { haptics.selection(); setSelectedDate(d => shiftIsoDay(d, 1)); }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const offset = daysFromToday(selectedDate);
  const goToday = useCallback(() => setSelectedDate(isoDay(new Date())), []);

  const { games, loading } = useBkDay(selectedDate);
  const indexes = useBkIndexes();
  const counts = useBkCounts(indexes, selectedDate, games, loading);

  // Tocar la pestaña estando aquí regresa a hoy, como en Fútbol.
  useEffect(() => {
    const parent = navigation.getParent();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubscribe = parent?.addListener('tabPress' as any, goToday);
    return unsubscribe ?? undefined;
  }, [navigation, goToday]);

  // Lo que dice el menú de deportes junto a Básquetbol: «11 hoy» o «Sin partidos hoy».
  useEffect(() => {
    if (offset !== 0 || loading) return;
    setSportStatus('bk', games.length
      ? { text: t('bkh.todayCount', { count: games.length }) }
      : { text: t('sports.noMatchesToday') });
  }, [offset, loading, games.length, t]);

  // Una sección por competencia y fase, en el orden NBA, NBA Cup, LNBP.
  const groups = useMemo<Group[]>(() => {
    const out: Group[] = [];
    for (const g of games) {
      const title = bkCompLabel(g, t);
      const key = `${g.leagueId}|${title}`;
      let grp = out.find(x => x.key === key);
      // La NBA Cup no tiene logo en los datos (la imagen no existe): lleva el de la NBA.
      const logo = String(g.leagueId) === BK_LEAGUES.nbaCup.id
        ? g.leagueLogo.replace(`/${BK_LEAGUES.nbaCup.id}.png`, `/${BK_LEAGUES.nba.id}.png`)
        : g.leagueLogo;
      if (!grp) out.push((grp = { key, leagueId: String(g.leagueId), title, logo, games: [] }));
      grp.games.push(g);
    }
    const rank = (id: string) => { const i = BK_LEAGUE_ORDER.indexOf(id); return i < 0 ? 99 : i; };
    return out.sort((a, b) => rank(a.leagueId) - rank(b.leagueId));
  }, [games, t]);

  const jump = useMemo(() => (loading || games.length ? null : bkJumpDays(counts, selectedDate)), [loading, games.length, counts, selectedDate]);

  const openGame = useCallback((g: BkGameDoc) => navigation.navigate('BkMatch', { gameId: Number(g.id) }), [navigation]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      <SportHeader
        sport="bk"
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen(o => !o)}
        streakDays={streakDays}
        onPressStreak={() => navigation.navigate('Streak')}
        onPressBell={() => navigation.navigate('NotificationSettings', { sport: 'bk' })}
        onPressSearch={SEARCH_IN_TAB_BAR ? undefined : () => navigation.navigate('GlobalSearch')}
      />
      <SportMenu
        visible={menuOpen}
        current="bk"
        onSelect={() => setMenuOpen(false)}
        onChoose={() => setMenuOpen(false)}
        onClose={() => setMenuOpen(false)}
      />

      <DateNavigator
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onCalendarPress={() => setShowCalendar(true)}
        matchCounts={counts}
      />
      {offset !== 0 && (
        <View style={[s.dfull, { borderBottomColor: v.border, backgroundColor: v.bg }]}>
          <Text style={[s.dfullText, { color: v.t3 }]}>{formatFullDate(selectedDate)}</Text>
        </View>
      )}

      <SwipeView style={{ flex: 1 }} onPrev={prevDay} onNext={nextDay}>
      <ScrollView {...tabBarScroll} style={{ flex: 1, backgroundColor: v.bg }} showsVerticalScrollIndicator={false}>
        <View style={s.list}>
          {loading ? <SkeletonPartidos /> : groups.length ? (
            groups.map(grp => {
              const hasTable = grp.leagueId === BK_LEAGUES.nba.id || grp.leagueId === BK_LEAGUES.nbaCup.id || grp.leagueId === BK_LEAGUES.lnbp.id;
              const hasLive = grp.games.some(g => g.status === 'live');
              const head = (
                <>
                  {!!grp.logo && <Image source={{ uri: grp.logo }} style={s.lg} contentFit="contain" />}
                  <Text numberOfLines={1} style={[s.secT, { color: v.t2 }]}>{grp.title}</Text>
                  {hasLive && <BkLiveBadge />}
                  <View style={s.sp1} />
                  {hasTable && <Text style={[s.go, { color: v.accent }]}>{t('matchTabs.standings')} ›</Text>}
                </>
              );
              const headStyle = [s.secH, { backgroundColor: v.surface, borderBottomColor: v.border }];
              return (
                <View key={grp.key} style={[s.sec, { backgroundColor: v.card }]}>
                  {hasTable ? (
                    <Pressable
                      onPress={() => navigation.navigate('BkLeague', { leagueId: Number(grp.leagueId) })}
                      accessibilityRole="button"
                      style={({ pressed }) => [headStyle, pressed && { opacity: 0.7 }]}
                    >
                      {head}
                    </Pressable>
                  ) : (
                    <View style={headStyle}>{head}</View>
                  )}
                  {grp.games.map((g, i) => (
                    <BkCard key={g.id} game={g} last={i === grp.games.length - 1} onPress={openGame} />
                  ))}
                </View>
              );
            })
          ) : (
            <BkEmptyDay
              today={offset === 0}
              prev={jump?.prev ? { iso: jump.prev, label: shortDay(jump.prev) } : null}
              next={jump?.next ? { iso: jump.next, label: shortDay(jump.next) } : null}
              onJump={setSelectedDate}
            />
          )}
        </View>
        <View style={{ height: 80 }} />
      </ScrollView>
      </SwipeView>

      <CalendarPicker
        visible={showCalendar}
        selectedDate={selectedDate}
        matchCounts={counts}
        onSelectDate={d => { setSelectedDate(d); setShowCalendar(false); }}
        onClose={() => setShowCalendar(false)}
        onGoToday={() => { goToday(); setShowCalendar(false); }}
      />

      {Math.abs(offset) >= GO_TODAY_MIN_DAYS && <GoTodayButton onPress={goToday} />}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  dfull: { alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1 },
  dfullText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  list: { paddingTop: 12, paddingBottom: 26 },
  sec: { marginHorizontal: 16, marginBottom: 8, borderRadius: 12, overflow: 'hidden' },
  secH: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1,
  },
  lg: { width: 18, height: 18 },
  secT: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), flexShrink: 1 },
  sp1: { flex: 1 },
  go: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
});
