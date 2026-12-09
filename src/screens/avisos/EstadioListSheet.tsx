// Hoja «🏟️ Modo Estadio» que abre «Retrasar mis avisos» en Notificaciones de
// fútbol (`sheet('est:fb')` del prototipo): los próximos tres partidos de tus
// equipos, cada uno con «Cable o antena · 3 minutos» y «Streaming · 5
// minutos». Tocar una opción activa el modo en ese partido; tocar la que ya
// está activa lo apaga. Se usa el mismo Modo Estadio por partido de siempre
// (lo entrega el servidor; ver services/estadio.ts).
//
// Con `sport` es la de básquetbol (NBA), NFL o béisbol (`estList` de nfl.js y bb.js,
// `est:bk` de app.js): los próximos tres partidos de tus equipos de ese deporte, con
// las mismas dos opciones; el modo es el de services/sportEstadio.ts.
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { Glass } from '../../ui/Glass';
import { TeamLogo } from '../../ui/TeamLogo';
import { useNotificationPrefs } from '../../contexts/NotificationPrefsContext';
import { useTimeFormat } from '../../contexts/TimeFormatContext';
import { ESTADIO_DELAYS, EstadioError } from '../../services/estadio';
import { logEvent, ANALYTICS_EVENTS } from '../../services/analytics';
import { getLeagueDisplayName } from '../../config/leagues';
import { roundDisplayName } from '../../utils/roundLabel';
import { translateNationalTeam } from '../../utils/nationalTeams';
import { haptics } from '../../utils/haptics';
import type { Match } from '../../data/types';
import { useEstadioMatches } from './data';
import { useSportEstadioGames, type SportEstadioItem } from './sportEstadioData';
import { startSportEstadio, stopSportEstadio, useSportEstadio, type SpEstadioSport } from '../../services/sportEstadio';
import { useSportTopicsInput } from '../../services/sportTopics';

const IOS = Platform.OS === 'ios';

const OPTION_LABEL: Record<number, string> = { 3: 'estadioMode.optionCable', 5: 'estadioMode.optionStreaming' };

export function EstadioListSheet({ open, onClose, sport }: { open: boolean; onClose: () => void; sport?: SpEstadioSport }) {
  const v = useV2();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const fb = useEstadioMatches(open && !sport);
  const sp = useSportEstadioGames(sport ?? 'bk', open && !!sport);
  const loading = sport ? sp.loading : fb.loading;
  const count = sport ? sp.games.length : fb.matches.length;
  const bb = sport === 'bb';

  // Sube al abrir y baja al cerrar, como la hoja «Cambiar de deporte».
  const [mounted, setMounted] = useState(open);
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (open) setMounted(true);
    Animated.timing(anim, {
      toValue: open ? 1 : 0,
      duration: open ? 320 : 220,
      easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => { if (finished && !open) setMounted(false); });
  }, [open, anim]);
  if (!mounted) return null;

  const body = (
    <>
      <View style={[IOS ? s.grab : s.grabAndroid, { backgroundColor: v.isDark ? 'rgba(255,255,255,0.3)' : 'rgba(17,17,17,0.3)' }]} />
      <View style={s.head}>
        <Text style={[s.title, { color: v.t1 }]}>{t('ax.estTitle')}</Text>
        <Pressable onPress={onClose} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('ax.close')}>
          <Glass radius={18} shadow="0px 2px 10px rgba(0,0,0,0.22)" androidColor={v.surface} style={s.close}>
            <Text style={[s.closeText, { color: IOS ? v.t1 : v.t2 }]}>✕</Text>
          </Glass>
        </Pressable>
      </View>
      {loading && !count ? (
        <View style={s.loading}><ActivityIndicator color={v.t3} /></View>
      ) : count ? (
        <>
          {sport
            ? sp.games.map(g => <SportEstadioGame key={g.id} sport={sport} game={g} />)
            : fb.matches.map(m => <EstadioMatch key={m.id} match={m} />)}
          <Text style={[s.cap, { color: v.t3 }]}>{t(bb ? 'ax.estCapBb' : 'ax.estCap')}</Text>
        </>
      ) : (
        <View style={s.empty}>
          <Text allowFontScaling={false} style={s.emptyBig}>🏟️</Text>
          <Text style={[s.emptyB, { color: v.t1 }]}>{t(bb ? 'ax.estEmptyTitleBb' : 'ax.estEmptyTitle')}</Text>
          <Text style={[s.emptyText, { color: v.t2 }]}>{t('ax.estEmptyBody')}</Text>
        </View>
      )}
    </>
  );

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [560, 0] });
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: anim }]}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: IOS ? v.scrim : 'rgba(0,0,0,0.32)' }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('ax.close')}
        />
      </Animated.View>
      <Animated.View style={[IOS ? s.pos : s.posAndroid, { maxHeight: '85%', transform: [{ translateY }] }]} pointerEvents="box-none">
        {IOS ? (
          <Glass variant="sheet" radius={32} style={s.sheet}>
            <ScrollView bounces={false} showsVerticalScrollIndicator={false}>{body}</ScrollView>
          </Glass>
        ) : (
          <View style={[s.sheetAndroid, { backgroundColor: v.isDark ? v.card : '#f4f4f4', paddingBottom: 26 + insets.bottom }]}>
            <ScrollView bounces={false} showsVerticalScrollIndicator={false}>{body}</ScrollView>
          </View>
        )}
      </Animated.View>
    </Modal>
  );
}

/** Un partido de la hoja (`.estm`): los dos escudos con «Local vs Visitante», su línea y las dos opciones. */
function EstadioMatch({ match }: { match: Match }) {
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const { isMatchEstadio, getMatchEstadioDelay, startMatchEstadio, stopMatchEstadio } = useNotificationPrefs();
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const active = isMatchEstadio(match.id);
  const delay = getMatchEstadioDelay(match.id);
  const ref = { id: match.id, homeTeamId: match.homeTeam.id, awayTeamId: match.awayTeam.id };

  const messageFor = (err: unknown) => {
    const code = err instanceof EstadioError ? err.code : 'failed';
    if (code === 'no-push') return t('estadioMode.errorNoPush');
    if (code === 'match-finished') return t('estadioMode.finishedNote');
    return t('estadioMode.errorGeneric');
  };

  const pick = async (m: number) => {
    if (busy != null) return;
    haptics.medium();
    setBusy(m);
    setError(null);
    try {
      if (active && delay === m) {
        await stopMatchEstadio(match.id);
        logEvent(ANALYTICS_EVENTS.STADIUM_MODE_TOGGLE, { enabled: false, source: 'notifications' });
      } else {
        await startMatchEstadio(ref, m);
        logEvent(ANALYTICS_EVENTS.STADIUM_MODE_TOGGLE, { enabled: true, delay_min: m, source: 'notifications' });
      }
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(null);
    }
  };

  const league = getLeagueDisplayName(match.leagueId, match.league);
  const round = roundDisplayName(match.roundLabel, t, match.leagueId);
  const line = [league, round, whenLabel(match, t, timeFormat)].filter(Boolean).join(' · ');

  return (
    <View style={[s.estm, { borderTopColor: v.border2 }]}>
      <View style={s.estt}>
        <TeamLogo logo={match.homeTeam.logo} size={22} />
        <Text numberOfLines={1} style={[s.esttB, { color: v.t1 }]}>
          {t('ax.estVs', { home: translateNationalTeam(match.homeTeam.name), away: translateNationalTeam(match.awayTeam.name) })}
        </Text>
        <TeamLogo logo={match.awayTeam.logo} size={22} />
      </View>
      <Text numberOfLines={1} style={[s.estSmall, { color: v.t3 }]}>{line}</Text>
      <View style={s.estw}>
        {(ESTADIO_DELAYS as readonly number[]).map(m => {
          const on = active && delay === m;
          return (
            <Pressable
              key={m}
              onPress={() => pick(m)}
              accessibilityRole="button"
              accessibilityState={{ selected: on, busy: busy === m }}
              style={[
                s.esto,
                on
                  ? { borderColor: v.brand, backgroundColor: v.emeraldDim }
                  : { borderColor: v.border, backgroundColor: v.surface },
              ]}
            >
              <Text style={[s.estoB, { color: v.t1 }]}>{t(OPTION_LABEL[m] ?? 'estadioMode.optionCable')}</Text>
              <View style={s.estoRow}>
                <Text style={[s.estoSpan, { color: on ? v.emerald : v.t3 }]}>{t('estadioMode.minutes', { min: m })}</Text>
                {busy === m && <ActivityIndicator size="small" color={v.t3} style={s.spin} />}
              </View>
            </Pressable>
          );
        })}
      </View>
      {!!error && <Text style={[s.err, { color: v.live }]}>{error}</Text>}
    </View>
  );
}

/** Un partido de básquetbol, NFL o béisbol (`.estm` de `estList`): «Visitante en Local», su línea y las dos opciones. */
function SportEstadioGame({ sport, game }: { sport: SpEstadioSport; game: SportEstadioItem }) {
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const { on: active, delayMin: delay } = useSportEstadio(sport, game.id);
  const topicsInput = useSportTopicsInput();
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = async (m: number) => {
    if (busy != null) return;
    haptics.medium();
    setBusy(m);
    setError(null);
    try {
      if (active && delay === m) await stopSportEstadio(sport, game.id);
      else await startSportEstadio(sport, game.id, game.timestamp, m, topicsInput());
      logEvent(ANALYTICS_EVENTS.STADIUM_MODE_TOGGLE, active && delay === m
        ? { enabled: false, source: 'notifications' }
        : { enabled: true, delay_min: m, source: 'notifications' });
    } catch (err) {
      const code = err instanceof EstadioError ? err.code : 'failed';
      setError(t(code === 'no-push' ? 'estadioMode.errorNoPush' : code === 'match-finished' ? 'estadioMode.finishedNote' : 'estadioMode.errorGeneric'));
    } finally {
      setBusy(null);
    }
  };

  const line = [game.league, whenLabel({ timestamp: game.timestamp } as Match, t, timeFormat)].filter(Boolean).join(' · ');
  return (
    <View style={[s.estm, { borderTopColor: v.border2 }]}>
      <View style={s.estt}>
        <TeamLogo logo={game.L.logo} size={22} />
        <Text numberOfLines={1} style={[s.esttB, { color: v.t1 }]}>{`${game.L.name} ${t('estadioMode.at')} ${game.R.name}`}</Text>
        <TeamLogo logo={game.R.logo} size={22} />
      </View>
      <Text numberOfLines={1} style={[s.estSmall, { color: v.t3 }]}>{line}</Text>
      <View style={s.estw}>
        {(ESTADIO_DELAYS as readonly number[]).map(m => {
          const on = active && delay === m;
          return (
            <Pressable
              key={m}
              onPress={() => pick(m)}
              accessibilityRole="button"
              accessibilityState={{ selected: on, busy: busy === m }}
              style={[s.esto, on ? { borderColor: v.brand, backgroundColor: v.emeraldDim } : { borderColor: v.border, backgroundColor: v.surface }]}
            >
              <Text style={[s.estoB, { color: v.t1 }]}>{t(OPTION_LABEL[m] ?? 'estadioMode.optionCable')}</Text>
              <View style={s.estoRow}>
                <Text style={[s.estoSpan, { color: on ? v.emerald : v.t3 }]}>{t('estadioMode.minutes', { min: m })}</Text>
                {busy === m && <ActivityIndicator size="small" color={v.t3} style={s.spin} />}
              </View>
            </Pressable>
          );
        })}
      </View>
      {!!error && <Text style={[s.err, { color: v.live }]}>{error}</Text>}
    </View>
  );
}

/** «hoy 12:00», «mañana 09:15» o «dom 6 dic 09:15», a la hora del teléfono. */
function whenLabel(match: Match, t: TFunction, timeFormat: '12h' | '24h'): string {
  const ts = match.timestamp;
  if (!ts) return '';
  const d = new Date(ts * 1000);
  const now = new Date();
  const dayKey = (x: Date) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const h = d.getHours();
  const min = String(d.getMinutes()).padStart(2, '0');
  const hm = timeFormat === '12h' ? `${h % 12 || 12}:${min} ${h >= 12 ? 'PM' : 'AM'}` : `${String(h).padStart(2, '0')}:${min}`;
  let day: string;
  if (dayKey(d) === dayKey(now)) day = String(t('ax.today'));
  else if (dayKey(d) === dayKey(tomorrow)) day = String(t('ax.tomorrow'));
  else {
    const days = t('dates.daysShort', { returnObjects: true }) as string[];
    const months = t('dates.monthsShort', { returnObjects: true }) as string[];
    day = `${String(days[d.getDay()] ?? '').toLowerCase()} ${d.getDate()} ${months[d.getMonth()] ?? ''}`;
  }
  return `${day} ${hm}`;
}

const s = StyleSheet.create({
  pos: { position: 'absolute', left: 8, right: 8, bottom: 8 },
  sheet: { paddingTop: 8, paddingHorizontal: 16, paddingBottom: 26 },
  grab: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, marginBottom: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  title: { fontSize: 16, fontWeight: '800', lineHeight: lh(16), letterSpacing: -0.16 },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 14, lineHeight: lh(14) },

  posAndroid: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheetAndroid: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16 },
  grabAndroid: { alignSelf: 'center', width: 32, height: 4, borderRadius: 2, marginTop: 14, marginBottom: 12 },

  loading: { paddingVertical: 40, alignItems: 'center' },

  estm: { paddingVertical: 12, borderTopWidth: 1 },
  estt: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  esttB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14), flexShrink: 1 },
  estSmall: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), marginTop: 2 },
  estw: { flexDirection: 'row', gap: 8, marginTop: 6 },
  esto: { flex: 1, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1.5 },
  estoB: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  estoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, height: lh(14) },
  estoSpan: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  spin: { transform: [{ scale: 0.7 }] },
  err: { fontSize: 11.5, lineHeight: lh(11.5), marginTop: 6 },

  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 6 },

  empty: { alignItems: 'center', paddingTop: 44, paddingHorizontal: 28, paddingBottom: 30 },
  emptyBig: { fontSize: 44, lineHeight: lh(44) },
  emptyB: { fontSize: 17, fontWeight: '700', lineHeight: lh(17), marginTop: 8, marginBottom: 4, textAlign: 'center' },
  emptyText: { fontSize: 14, lineHeight: lh(14), textAlign: 'center' },
});
