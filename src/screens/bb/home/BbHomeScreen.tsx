// Inicio de Béisbol, igual a `home()` de bb.js (prototipo, docs/prototipos/f1/):
// encabezado «Béisbol ⌄» con racha, campana y búsqueda de béisbol; la tira de días
// con «n juegos» y la fecha completa si no es hoy; los juegos del día por liga y
// etapa («LMP · Segunda vuelta» con «EN VIVO», «n juegos» y «Tabla ›»), la liga
// que sigues primero y después MLB, LMB y LMP; «Fuera de temporada» con las ligas
// que descansan (solo hoy); el día sin juegos con saltos al último y al próximo, y
// con las tres ligas fuera, su campeón y lo que sigue; y «↩ Hoy» a 3 días o más.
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
import { GoTodayButton, GO_TODAY_MIN_DAYS } from '../../../components/v2/GoTodayButton';
import { shortDay } from '../../../components/v2/home/EmptyDay';
import { DateNavigator, formatFullDate } from '../../../components/DateNavigator';
import { CalendarPicker } from '../../../components/CalendarPicker';
import { useUserStats } from '../../../contexts/UserStatsContext';
import { useFavorites } from '../../../contexts/FavoritesContext';
import { SEARCH_IN_TAB_BAR, useTabBarScrollProps } from '../../../navigation/tabBar';
import { setSportStatus } from '../../../navigation/sportSheet';
import type { PartidosStackParamList } from '../../../navigation/AppNavigator';
import {
  BB_LEAGUE_ID, BB_LKS, bbInSeason, bbJumpDays, bbLeagueKey, type BbLeagueKey, type BbLeagueNow, type BbSeasonIndex,
} from '../../../services/baseball/read';
import type { BbGameDoc } from '../../../services/baseball/types';
import { Toast, useToast } from '../../noticias/Parts';
import { BkLiveBadge } from '../../bk/home/BkCard';
import { BbLeagueLogo } from '../Crest';
import { bbFollowKey } from '../follow';
import { BB_LEAGUE_SHORT, bbStage } from '../labels';
import { BbCard, bbUnplayedToast } from './BbCard';
import { BbOffRows, BbOffSeason, bbOutLeagues } from './BbOff';
import { useBbCounts, useBbDay, useBbLeagues, useLmpHalf2 } from './useBbHome';
import { SwipeView, shiftIsoDay } from '../../../ui/v2/SwipeView';
import { haptics } from '../../../utils/haptics';

function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daysFromToday(iso: string): number {
  const ms = new Date(iso + 'T12:00:00').getTime() - new Date(isoDay(new Date()) + 'T12:00:00').getTime();
  return Math.round(ms / 86400000);
}

/** Lo que dice el menú de deportes junto a Béisbol (`menu()` del prototipo). */
export function bbMenuText(games: BbGameDoc[], anyInSeason: boolean, t: TFunction): string {
  if (games.some(g => g.status === 'live')) return t('sports.liveNow');
  if (games.length) return t('bb.home.todayCount', { count: games.length });
  return anyInSeason ? t('bb.home.noGamesToday') : t('bb.home.offSeason');
}

/** «1 juego» / «5 juegos» en la tira de días. */
const COUNT_KEYS = { one: 'bb.home.gamesOne', many: 'bb.home.games' };

interface Section {
  key: string;
  lgk: BbLeagueKey;
  stage: string;
  games: BbGameDoc[];
}

/** El calendario de la temporada de un juego (para cómo va su serie). */
function indexOf(list: BbLeagueNow[] | null, g: BbGameDoc): BbSeasonIndex | null {
  const l = list?.find(x => x.k === bbLeagueKey(g.lg));
  if (!l) return null;
  return [l.cur, l.next].find(ix => ix?.season === g.season) ?? null;
}

export function BbHomeScreen() {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const tabBarScroll = useTabBarScrollProps();
  const { streakDays } = useUserStats();
  const { isFollowingSport } = useFavorites();
  const [selectedDate, setSelectedDate] = useState(() => isoDay(new Date()));
  // Deslizar el dedo a los lados: el día de al lado.
  const prevDay = useCallback(() => { haptics.selection(); setSelectedDate(d => shiftIsoDay(d, -1)); }, []);
  const nextDay = useCallback(() => { haptics.selection(); setSelectedDate(d => shiftIsoDay(d, 1)); }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [toast, showToast] = useToast();
  const offset = daysFromToday(selectedDate);
  const goToday = useCallback(() => setSelectedDate(isoDay(new Date())), []);

  const { games, loading } = useBbDay(selectedDate);
  const leagues = useBbLeagues();
  const counts = useBbCounts(leagues, selectedDate, games, loading);
  const { half2From, season: lmpSeason } = useLmpHalf2();

  // Tocar la pestaña estando aquí regresa a hoy, como en Fútbol.
  useEffect(() => {
    const parent = navigation.getParent();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubscribe = parent?.addListener('tabPress' as any, goToday);
    return unsubscribe ?? undefined;
  }, [navigation, goToday]);

  const anyIn = !!leagues && leagues.some(l => bbInSeason(l.cur) || bbInSeason(l.next));
  // Lo que dice el menú de deportes junto a Béisbol: «● En vivo», «5 juegos hoy», «Sin juegos hoy» o «Fuera de temporada».
  useEffect(() => {
    if (offset !== 0 || loading || !leagues) return;
    setSportStatus('bb', { text: bbMenuText(games, anyIn, t) });
  }, [offset, loading, games, leagues, anyIn, t]);

  // Una sección por liga y etapa; la liga que sigues va primero, después MLB, LMB y LMP.
  const sections = useMemo<Section[]>(() => {
    const out: Section[] = [];
    for (const g of games) {
      const lgk = bbLeagueKey(g.lg);
      const stage = bbStage(g, half2From, lmpSeason, t);
      const key = `${lgk}|${stage}`;
      let sec = out.find(x => x.key === key);
      if (!sec) out.push((sec = { key, lgk, stage, games: [] }));
      sec.games.push(g);
    }
    const pin = (k: BbLeagueKey) => (isFollowingSport(bbFollowKey('league', BB_LEAGUE_ID[k])) ? 0 : 1);
    return out.sort((a, b) => pin(a.lgk) - pin(b.lgk) || BB_LKS.indexOf(a.lgk) - BB_LKS.indexOf(b.lgk));
  }, [games, half2From, lmpSeason, t, isFollowingSport]);

  const jump = useMemo(() => (loading || games.length ? null : bbJumpDays(counts, selectedDate)), [loading, games.length, counts, selectedDate]);
  // Ligas fuera de temporada el día elegido (para el día sin juegos).
  const selSec = new Date(selectedDate + 'T12:00:00').getTime() / 1000;
  const outsSel = leagues ? bbOutLeagues(leagues, selSec) : [];
  const allOut = !!leagues && leagues.length > 0 && outsSel.length === leagues.length;

  const openGame = useCallback((g: BbGameDoc) => {
    const msg = bbUnplayedToast(g, t);
    if (msg) { showToast(msg); return; }
    navigation.navigate('BbMatch', { gameId: String(g.id) });
  }, [navigation, showToast, t]);
  const openLeague = useCallback((k: BbLeagueKey, tab?: 'post' | 'tabla' | 'nums') => navigation.navigate('BbLeague', { lg: k, tab }), [navigation]);

  const names = outsSel.map(l => BB_LEAGUE_SHORT[l.k]);
  const outText = allOut ? t('bb.home.allOut', { a: names[0] ?? '', b: names[1] ?? '', c: names[2] ?? '' }) : '';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      <SportHeader
        sport="bb"
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen(o => !o)}
        streakDays={streakDays}
        onPressStreak={() => navigation.navigate('Streak')}
        onPressBell={() => navigation.navigate('NotificationSettings', { sport: 'bb' })}
        onPressSearch={SEARCH_IN_TAB_BAR ? undefined : () => navigation.navigate('BbSearch')}
      />
      <SportMenu
        visible={menuOpen}
        current="bb"
        onSelect={() => setMenuOpen(false)}
        onChoose={() => setMenuOpen(false)}
        onClose={() => setMenuOpen(false)}
      />

      <DateNavigator
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onCalendarPress={() => setShowCalendar(true)}
        matchCounts={counts}
        countKeys={COUNT_KEYS}
      />
      {offset !== 0 && (
        <View style={[s.dfull, { borderBottomColor: v.border, backgroundColor: v.bg }]}>
          <Text style={[s.dfullText, { color: v.t3 }]}>{formatFullDate(selectedDate)}</Text>
        </View>
      )}

      <SwipeView style={{ flex: 1 }} onPrev={prevDay} onNext={nextDay}>
      <ScrollView {...tabBarScroll} style={{ flex: 1, backgroundColor: v.bg }} showsVerticalScrollIndicator={false}>
        <View style={s.list}>
          {loading ? <SkeletonPartidos /> : sections.length ? (
            <>
              {sections.map(sec => {
                const hasLive = sec.games.some(g => g.status === 'live');
                return (
                  <View key={sec.key} style={[s.sec, { backgroundColor: v.card }]}>
                    <Pressable
                      onPress={() => openLeague(sec.lgk)}
                      accessibilityRole="button"
                      style={({ pressed }) => [s.secH, { backgroundColor: v.surface, borderBottomColor: v.border }, pressed && { opacity: 0.7 }]}
                    >
                      <BbLeagueLogo k={sec.lgk} size={18} />
                      <Text numberOfLines={1} style={[s.secT, { color: v.t2 }]}>{`${BB_LEAGUE_SHORT[sec.lgk]} · ${sec.stage}`}</Text>
                      {hasLive && <BkLiveBadge />}
                      <View style={s.sp1} />
                      <Text style={[s.secSmall, { color: v.t3 }]}>{t(sec.games.length === 1 ? 'bb.home.gamesOne' : 'bb.home.games', { count: sec.games.length })}</Text>
                      <Text style={[s.go, { color: v.accent }]}>{`${t('bb.home.table')} ›`}</Text>
                    </Pressable>
                    {sec.games.map((g, i) => (
                      <BbCard key={g.id} game={g} ix={indexOf(leagues, g)} last={i === sec.games.length - 1} onPress={openGame} />
                    ))}
                  </View>
                );
              })}
              {offset === 0 && leagues && <BbOffRows list={leagues} onLeague={k => openLeague(k)} />}
            </>
          ) : (
            <>
              <BbEmptyDay
                today={offset === 0}
                out={allOut}
                outText={outText}
                prev={jump?.prev ? { iso: jump.prev, label: shortDay(jump.prev) } : null}
                next={jump?.next ? { iso: jump.next, label: shortDay(jump.next) } : null}
                onJump={setSelectedDate}
              />
              {offset === 0 && leagues && (allOut ? (
                <BbOffSeason
                  list={leagues}
                  onLeague={openLeague}
                  onGame={id => navigation.navigate('BbMatch', { gameId: id })}
                  onTeam={id => navigation.navigate('BbTeam', { teamId: id })}
                  onDay={setSelectedDate}
                />
              ) : <BbOffRows list={leagues} onLeague={k => openLeague(k)} />)}
            </>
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
      <Toast message={toast} />
    </SafeAreaView>
  );
}

/** Día sin juegos (`.empty.es` de `home()`): ⚾, «Hoy no hay juegos» y los saltos; con las tres fuera, cuáles descansan. */
function BbEmptyDay({ today, out, outText, prev, next, onJump }: {
  today: boolean;
  out: boolean;
  outText: string;
  prev: { iso: string; label: string } | null;
  next: { iso: string; label: string } | null;
  onJump: (iso: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const btn = [e.btn, { backgroundColor: v.card, borderColor: v.border }];
  return (
    <View style={[e.wrap, out && e.wrapOut]}>
      <Text style={e.big}>⚾</Text>
      <Text style={[e.title, { color: v.t1 }]}>{t(today ? 'bb.home.noGamesTodayBig' : 'bb.home.noGamesDay')}</Text>
      {out && !!outText && <Text style={[e.sub, { color: v.t3 }]}>{outText}</Text>}
      {(prev || next) && (
        <View style={e.jmp}>
          {prev ? (
            <Pressable onPress={() => onJump(prev.iso)} accessibilityRole="button" accessibilityLabel={`${t('bb.home.prevDay')}: ${prev.label}`} style={({ pressed }) => [btn, pressed && { opacity: 0.7 }]}>
              <Text style={[e.ar, { color: v.t3 }]}>‹</Text>
              <View style={e.tx}>
                <Text numberOfLines={1} style={[e.small, { color: v.t3 }]}>{t('bb.home.prevDay')}</Text>
                <Text numberOfLines={1} style={[e.b, { color: v.t1 }]}>{prev.label}</Text>
              </View>
            </Pressable>
          ) : <View style={e.slot} />}
          {next ? (
            <Pressable onPress={() => onJump(next.iso)} accessibilityRole="button" accessibilityLabel={`${t('bb.home.nextDay')}: ${next.label}`} style={({ pressed }) => [btn, e.r, pressed && { opacity: 0.7 }]}>
              <View style={e.tx}>
                <Text numberOfLines={1} style={[e.small, e.right, { color: v.t3 }]}>{t('bb.home.nextDay')}</Text>
                <Text numberOfLines={1} style={[e.b, e.right, { color: v.t1 }]}>{next.label}</Text>
              </View>
              <Text style={[e.ar, { color: v.t3 }]}>›</Text>
            </Pressable>
          ) : <View style={e.slot} />}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  dfull: { alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1 },
  dfullText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  list: { paddingTop: 12, paddingBottom: 26 },
  sec: { marginHorizontal: 16, marginBottom: 8, borderRadius: 12, overflow: 'hidden' },
  secH: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  secT: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), flexShrink: 1 },
  sp1: { flex: 1 },
  secSmall: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), marginRight: -2 },
  go: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
});

const e = StyleSheet.create({
  wrap: { paddingTop: 48, paddingHorizontal: 20, paddingBottom: 20, alignItems: 'center' },
  wrapOut: { paddingTop: 30, paddingBottom: 8 },
  big: { fontSize: 44, lineHeight: lh(44), textAlign: 'center' },
  title: { fontSize: 17, fontWeight: '700', lineHeight: lh(17), marginTop: 8, marginBottom: 4, textAlign: 'center' },
  sub: { fontSize: 13, lineHeight: lh(13), textAlign: 'center' },
  jmp: { flexDirection: 'row', gap: 10, marginTop: 22, alignSelf: 'stretch' },
  slot: { flex: 1 },
  btn: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 },
  r: { justifyContent: 'flex-end' },
  tx: { flexShrink: 1, minWidth: 0 },
  right: { textAlign: 'right' },
  ar: { fontSize: 22, lineHeight: 22 },
  small: { fontSize: 10.5, fontWeight: '600', lineHeight: 13.125 },
  b: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5), marginTop: 2 },
});
