// Favoritos («mio»): el inicio con tus equipos de todos los deportes, igual a
// `favHome()` del prototipo. Encabezado con el menú de deportes, la tira de
// días y, del día elegido, solo los partidos de lo que sigues —sin
// encabezados de liga: cada tarjeta lleva su competencia—, en vivo, luego por
// jugar y luego terminados. Abajo, «Más de cada deporte», un renglón por
// deporte que lleva a su inicio.
//
// Hoy la app tiene fútbol, básquetbol, NFL y Motor (estos tres solo en la Beta): los
// renglones y las tarjetas de los demás deportes del prototipo aparecerán
// cuando cada uno se construya.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { CalendarStarIcon, SportIcon } from '../../ui/v2/icons';
import { SportHeader } from '../../components/v2/SportHeader';
import { SportMenu } from '../../components/v2/SportMenu';
import { GoTodayButton, GO_TODAY_MIN_DAYS } from '../../components/v2/GoTodayButton';
import { DateNavigator, formatFullDate } from '../../components/DateNavigator';
import { CalendarPicker } from '../../components/CalendarPicker';
import { useUserStats } from '../../contexts/UserStatsContext';
import { SEARCH_IN_TAB_BAR, useTabBarScrollProps } from '../../navigation/tabBar';
import { setSportStatus, useSportStatus } from '../../navigation/sportSheet';
import { setCurrentSport } from '../../navigation/currentSport';
import { SPORTS } from '../../config/sports';
import { countFixturesByDate } from '../../services/football/matches';
import type { PartidosStackParamList } from '../../navigation/AppNavigator';
import type { Match } from '../../data/types';
import { FavCard } from './FavCard';
import { favRank, isoDay, useFavDays } from './useFavDays';
import { BkCard } from '../bk/home/BkCard';
import { bkCompLabel } from '../bk/home/bkLabels';
import { useBkFavDays } from '../bk/home/useBkFav';
import type { BkGameDoc } from '../../services/basketball/types';
import { NflCard } from '../nfl/home/NflCard';
import { nflCompLabel } from '../nfl/home/nflLabels';
import { useNflFavDays } from '../nfl/home/useNflHome';
import type { NflGameDoc } from '../../services/nfl/types';
import { BbCard } from '../bb/home/BbCard';
import { bbCompLabel } from '../bb/labels';
import { useBbFavDays } from '../bb/home/useBbFav';
import type { BbGameDoc } from '../../services/baseball/types';
import { F1FavCard, F1LiveTag, F1NotFollowingNote, useF1FavDays, useF1FavRow, type F1FavItem } from '../f1/home/F1Fav';
import { SwipeView, shiftIsoDay } from '../../ui/v2/SwipeView';
import { haptics } from '../../utils/haptics';

/** Un renglón de Favoritos: un partido de fútbol, de básquetbol, de la NFL o de béisbol, o una sesión de Motor. */
type FavItem =
  | { kind: 'fb'; id: string; t: number; rank: number; m: Match }
  | { kind: 'bk'; id: string; t: number; rank: number; g: BkGameDoc }
  | { kind: 'nfl'; id: string; t: number; rank: number; g: NflGameDoc }
  | { kind: 'bb'; id: string; t: number; rank: number; g: BbGameDoc }
  | { kind: 'f1'; id: string; t: number; rank: number; x: F1FavItem };

/** En vivo, luego por jugar, luego terminados (como `favRank` de fútbol). */
function bkRank(g: BkGameDoc | NflGameDoc | BbGameDoc): number {
  return g.status === 'live' ? 0 : g.status === 'scheduled' ? 1 : 2;
}

function daysFromToday(iso: string): number {
  const ms = new Date(iso + 'T12:00:00').getTime() - new Date(isoDay(new Date()) + 'T12:00:00').getTime();
  return Math.round(ms / 86400000);
}

export function MioScreen() {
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
  const fav = useFavDays(selectedDate);
  const bk = useBkFavDays(selectedDate);
  const nfl = useNflFavDays(selectedDate);
  const bb = useBbFavDays(selectedDate);
  const f1 = useF1FavDays(selectedDate);
  const loading = fav.loading || bk.loading || nfl.loading || bb.loading || f1.loading;
  // Todos los deportes en una sola lista: en vivo, por jugar y terminados; dentro, por hora.
  const list = useMemo<FavItem[]>(() => [
    ...fav.list.map(m => ({ kind: 'fb' as const, id: `fb${m.id}`, t: m.timestamp ?? 0, rank: favRank(m), m })),
    ...bk.list.map(g => ({ kind: 'bk' as const, id: `bk${g.id}`, t: g.timestamp, rank: bkRank(g), g })),
    ...nfl.list.map(g => ({ kind: 'nfl' as const, id: `nfl${g.id}`, t: g.timestamp, rank: bkRank(g), g })),
    ...bb.list.map(g => ({ kind: 'bb' as const, id: `bb${g.id}`, t: g.timestamp, rank: bkRank(g), g })),
    ...f1.list.map(x => ({ kind: 'f1' as const, id: x.id, t: Math.floor(x.t / 1000), rank: x.rank, x })),
  ].sort((a, b) => a.rank - b.rank || a.t - b.t), [fav.list, bk.list, nfl.list, bb.list, f1.list]);
  const counts = useMemo(() => {
    const out: Record<string, number> = { ...fav.counts };
    for (const [k, n] of Object.entries(bk.counts)) out[k] = (out[k] ?? 0) + n;
    for (const [k, n] of Object.entries(nfl.counts)) out[k] = (out[k] ?? 0) + n;
    for (const [k, n] of Object.entries(bb.counts)) out[k] = (out[k] ?? 0) + n;
    for (const [k, n] of Object.entries(f1.counts)) out[k] = (out[k] ?? 0) + n;
    return out;
  }, [fav.counts, bk.counts, nfl.counts, bb.counts, f1.counts]);
  const offset = daysFromToday(selectedDate);
  const goToday = useCallback(() => setSelectedDate(isoDay(new Date())), []);

  // Tocar la pestaña estando aquí regresa a hoy, como en Partidos.
  useEffect(() => {
    const parent = navigation.getParent();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubscribe = parent?.addListener('tabPress' as any, goToday);
    return unsubscribe ?? undefined;
  }, [navigation, goToday]);

  const openMatch = useCallback((m: Match) => navigation.navigate('MatchDetail', { match: m }), [navigation]);
  const openGame = useCallback((g: BkGameDoc) => navigation.navigate('BkMatch', { gameId: Number(g.id) }), [navigation]);
  const openNfl = useCallback((g: NflGameDoc) => navigation.navigate('NflMatch', { gameId: Number(g.id) }), [navigation]);
  const openBb = useCallback((g: BbGameDoc) => navigation.navigate('BbMatch', { gameId: String(g.id) }), [navigation]);
  // Una sesión de Motor abre su Gran Premio en esa sesión.
  const openF1 = useCallback((x: F1FavItem) => navigation.navigate('F1Gp', { gpId: x.g.id, tab: x.s.k }), [navigation]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      <SportHeader
        sport="mio"
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen(o => !o)}
        streakDays={streakDays}
        onPressStreak={() => navigation.navigate('Streak')}
        onPressBell={() => navigation.navigate('NotificationSettings')}
        onPressSearch={SEARCH_IN_TAB_BAR ? undefined : () => navigation.navigate('GlobalSearch')}
      />
      <SportMenu
        visible={menuOpen}
        current="mio"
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
          {loading ? null : list.length ? (
            <View style={[s.sec, { backgroundColor: v.card }]}>
              {list.map((x, i) => (x.kind === 'fb' ? (
                <FavCard key={x.id} match={x.m} last={i === list.length - 1} onPress={openMatch} />
              ) : x.kind === 'bk' ? (
                <BkCard key={x.id} game={x.g} meta={bkCompLabel(x.g, t)} why={bk.only.has(String(x.g.id)) ? t('av5.whyGame') : undefined} last={i === list.length - 1} onPress={openGame} />
              ) : x.kind === 'nfl' ? (
                <NflCard key={x.id} game={x.g} meta={nflCompLabel(x.g, t)} why={nfl.only.has(String(x.g.id)) ? t('av5.whyGame') : undefined} last={i === list.length - 1} onPress={openNfl} />
              ) : x.kind === 'bb' ? (
                <BbCard
                  key={x.id}
                  game={x.g}
                  ix={bb.ixOf(x.g)}
                  meta={bbCompLabel(x.g, bb.half2From, bb.lmpSeason, t)}
                  why={bb.only.has(String(x.g.id)) ? t('bb.card.whyGame') : undefined}
                  last={i === list.length - 1}
                  onPress={openBb}
                />
              ) : f1.sd ? (
                <F1FavCard key={x.id} sd={f1.sd} item={x.x} last={i === list.length - 1} onPress={openF1} />
              ) : null))}
            </View>
          ) : (
            <View style={s.empty}>
              <View style={[s.emptyIc, { backgroundColor: v.surface, borderColor: v.border }]}>
                <CalendarStarIcon size={32} color={v.t2} />
              </View>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[s.emptyTitle, { color: v.t1 }]}>{t(offset ? 'mio.emptyDay' : 'mio.emptyToday')}</Text>
              <Text style={[s.emptyHint, { color: v.t2 }]}>{t('mio.emptyHint')}</Text>
            </View>
          )}

          <MoreSports afterList={!loading && list.length > 0} />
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

/** «Más de cada deporte»: un renglón por deporte construido, con lo de hoy. */
function MoreSports({ afterList }: { afterList: boolean }) {
  const v = useV2();
  const { t } = useTranslation();
  const status = useSportStatus();
  const sports = SPORTS.filter(sp => sp.built && sp.id !== 'mio');
  const f1Row = useF1FavRow();

  // Lo de hoy en fútbol lo publica su inicio. Si todavía no se abrió, basta
  // con la cuenta del día (una lectura agregada, sin bajar los partidos).
  const fbStatus = status.fb;
  useEffect(() => {
    if (fbStatus) return;
    let alive = true;
    countFixturesByDate(isoDay(new Date()))
      .then(n => {
        if (!alive) return;
        setSportStatus('fb', n > 0
          ? { text: t(n === 1 ? 'sports.matchesTodayOne' : 'sports.matchesTodayMany', { count: n }) }
          : { text: t('sports.noMatchesToday') });
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [fbStatus, t]);

  if (!sports.length) return null;
  return (
    <>
      {/* En el prototipo el margen de 14 se junta con los 8 de la tarjeta de arriba. */}
      <Text style={[s.slabel, { color: v.t3, marginTop: afterList ? 6 : 14 }]}>{t('mio.more')}</Text>
      <View style={[s.sec, { backgroundColor: v.card }]}>
        {sports.map((sp, i) => (
          <Pressable
            key={sp.id}
            onPress={() => setCurrentSport(sp.id, { remember: true })}
            accessibilityRole="button"
            style={({ pressed }) => [
              s.mrw,
              i < sports.length - 1 && { borderBottomWidth: 1, borderBottomColor: v.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={s.mrwIcon}>
              <SportIcon sport={sp.id} size={20} color={v.t2} />
            </View>
            <Text style={[s.mrwName, { color: v.t1 }]}>{t(`sports.${sp.nameKey}`)}</Text>
            <Text numberOfLines={1} style={[s.mrwN, { color: v.t3 }]}>
              {/* Básquetbol dice «NBA», como el prototipo; NFL, su semana en curso o «● En vivo» (`NF.menu()`);
                  Motor, su Gran Premio («GP de Abu Dabi · 4–6 dic») o el campeón al terminar. */}
              {sp.id === 'bk' ? t('bkh.favRow') : sp.id === 'f1' ? f1Row.text ?? '' : status[sp.id]?.text || t('mio.allMatches')}
            </Text>
            {sp.id === 'f1' && f1Row.live && <F1LiveTag />}
            <Text style={[s.chv, { color: v.t3 }]}>›</Text>
          </Pressable>
        ))}
      </View>
      {sports.some(sp => sp.id === 'f1') && f1Row.text != null && !f1Row.following && <F1NotFollowingNote />}
    </>
  );
}

const s = StyleSheet.create({
  dfull: { alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1 },
  dfullText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  list: { paddingTop: 12, paddingBottom: 26 },
  sec: { marginHorizontal: 16, marginBottom: 8, borderRadius: 12, overflow: 'hidden' },
  empty: { alignItems: 'center', paddingTop: 44, paddingBottom: 30, paddingHorizontal: 20 },
  emptyIc: { width: 68, height: 68, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  emptyTitle: { fontSize: 17, fontWeight: '700', lineHeight: lh(17), marginTop: 8, marginBottom: 4, textAlign: 'center' },
  emptyHint: { fontSize: 14, lineHeight: lh(14), textAlign: 'center' },
  slabel: {
    fontSize: 11,
    fontWeight: '700',
    lineHeight: lh(11),
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 8,
    marginHorizontal: 18,
  },
  mrw: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, paddingHorizontal: 16 },
  // `.e` lleva letra de 17: el renglón mide lo de esa línea, no lo del dibujo.
  mrwIcon: { height: lh(17), justifyContent: 'center' },
  mrwName: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  mrwN: { flex: 1, fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  chv: { fontSize: 18, lineHeight: 18 },
});
