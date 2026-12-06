// Inicio de Motor (Fórmula 1), igual a `home()` del prototipo
// (docs/prototipos/f1/app.js): encabezado «Motor ⌄» con racha y campana; la
// tira de Grandes Premios (abre en el de la semana, que pasa al siguiente 36 h
// después de su carrera) con el calendario a la derecha; y del Gran Premio
// elegido: su tarjeta, las sesiones, las Predicciones y «Lo que está en juego»
// (solo el de la semana), tus pilotos y escuderías, el campeonato, «El año
// pasado aquí» (si aún no termina) y los otros Grandes Premios. Con la
// temporada terminada abre en «FINAL 🏆» (`seasonEnd`). «↩ Hoy» regresa al de
// la semana.
//
// Datos: `f1_season/{año}` y `f1_gp/{gpId}` en vivo (services/f1/read.ts). Lo
// que sigues de Fórmula 1 se guarda en el teléfono: la liga «f1:league:f1»
// (toda la Fórmula 1), «f1:player:<id>» y «f1:team:<id>».
//
// La campana del Gran Premio (en su tarjeta y en el calendario) abre «Avisos ·
// Gran Premio de …» (F1BellSheet); cada sesión por correrse lleva la suya. El
// Modo Estadio no aparece: el servidor de Motor todavía no retrasa avisos.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { SportHeader } from '../../../components/v2/SportHeader';
import { SportMenu } from '../../../components/v2/SportMenu';
import { GoTodayButton } from '../../../components/v2/GoTodayButton';
import { useUserStats } from '../../../contexts/UserStatsContext';
import { SEARCH_IN_TAB_BAR, useTabBarScrollProps } from '../../../navigation/tabBar';
import { setSportStatus } from '../../../navigation/sportSheet';
import type { PartidosStackParamList } from '../../../navigation/AppNavigator';
import { Toast, useToast } from '../../noticias/Parts';
import { currentGP, gpState, rounds, seasonOver, startGP, tableAt } from './f1Model';
import { F1_ALL_KEY, f1DriverKey, f1MenuText, f1TeamKey, useF1Follows, useF1Gp, useF1Season, useNow } from './useF1Home';
import { F1Strip } from './F1Strip';
import { F1Hero } from './F1Hero';
import { F1Sessions } from './F1Sessions';
import { F1Polls } from './F1Polls';
import { F1ChampBlock, F1LastYear, F1Mine, F1OtherGp, F1Stakes } from './F1Blocks';
import { SLabel } from './F1Bits';
import { F1SeasonEnd } from './F1SeasonEnd';
import { F1PickSheet, F1TrackSheet } from './F1Sheets';
import { F1BellSheet } from './F1BellSheet';
import type { F1GpRow } from '../../../services/f1/types';
import { F1Calendar } from './F1Calendar';
import { SwipeView } from '../../../ui/v2/SwipeView';
import { haptics } from '../../../utils/haptics';

export function F1HomeScreen() {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const tabBarScroll = useTabBarScrollProps();
  const { streakDays } = useUserStats();
  const [menuOpen, setMenuOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [cal, setCal] = useState(false);
  const [isD, setD] = useState(true);
  const [sheet, setSheet] = useState<'pick' | 'trk' | null>(null);
  const [bellGp, setBellGp] = useState<F1GpRow | null>(null);
  const [toast, showToast] = useToast();
  const scroll = useRef<ScrollView>(null);

  const now = useNow();
  // La hora de la tabla cambia por minuto (como `table()` del prototipo).
  const minute = Math.floor(now / 60000) * 60000;
  const sd = useF1Season();
  const follows = useF1Follows();

  const start = sd ? startGP(sd, now) : null;
  const sel = picked ?? start;
  const row = sd && sel && sel !== 'final' ? sd.gps.find(g => g.id === sel) ?? null : null;
  const doc = useF1Gp(row?.id ?? null);
  const tb = useMemo(() => (sd ? tableAt(sd, minute) : null), [sd, minute]);

  const goToday = useCallback(() => {
    setPicked(null);
    setCal(false);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, []);

  // Tocar la pestaña estando aquí regresa al Gran Premio de la semana.
  useEffect(() => {
    const parent = navigation.getParent();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unsubscribe = parent?.addListener('tabPress' as any, goToday);
    return unsubscribe ?? undefined;
  }, [navigation, goToday]);

  // Lo que dice el menú de deportes junto a Motor.
  useEffect(() => {
    if (sd) setSportStatus('f1', f1MenuText(sd, t, now));
  }, [sd, t, now]);

  const pick = useCallback((id: string) => {
    setPicked(p => {
      if ((p ?? start) !== id) scroll.current?.scrollTo({ y: 0, animated: false });
      return id;
    });
  }, [start]);

  // Deslizar el dedo a los lados: el Gran Premio de al lado, en el orden de la tira.
  const gpKeys = useMemo(() => {
    if (!sd) return [];
    const ks = rounds(sd).map(g => g.id);
    if (seasonOver(sd, minute)) ks.push('final');
    return ks;
  }, [sd, minute]);
  const swipeGp = useCallback((id: string) => { haptics.selection(); pick(id); }, [pick]);

  const openGp = useCallback((gpId: string, tab?: string) => navigation.navigate('F1Gp', tab ? { gpId, tab } : { gpId }), [navigation]);
  const openDriver = useCallback((driverId: string) => navigation.navigate('F1Driver', { driverId }), [navigation]);
  const openTeam = useCallback((teamId: string) => navigation.navigate('F1Team', { teamId }), [navigation]);
  const openChamp = useCallback((tab?: string) => navigation.navigate('F1Champ', { season: sd?.season, ...(tab ? { tab } : {}) }), [navigation, sd?.season]);

  const isOn = useCallback((kind: 'd' | 't', id: string) => follows.isOn(kind === 'd' ? f1DriverKey(id) : f1TeamKey(id)), [follows]);
  const toggle = useCallback((kind: 'd' | 't', id: string) => {
    if (!sd) return;
    const on = !isOn(kind, id);
    follows.toggle(kind === 'd' ? f1DriverKey(id) : f1TeamKey(id));
    const n = (kind === 'd' ? sd.drivers[id]?.n : sd.teams[id]?.n) ?? '';
    showToast(t(on ? 'f1h.pick.toastOn' : 'f1h.pick.toastOff', { n }));
  }, [sd, isOn, follows, showToast, t]);

  const header = (
    <>
      <SportHeader
        sport="f1"
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen(o => !o)}
        streakDays={streakDays}
        onPressStreak={() => navigation.navigate('Streak')}
        onPressBell={() => navigation.navigate('NotificationSettings', { sport: 'f1' })}
        onPressSearch={SEARCH_IN_TAB_BAR ? undefined : () => navigation.navigate('GlobalSearch')}
      />
      <SportMenu
        visible={menuOpen}
        current="f1"
        onSelect={() => setMenuOpen(false)}
        onChoose={() => setMenuOpen(false)}
        onClose={() => setMenuOpen(false)}
      />
    </>
  );

  if (cal && sd) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
        <StatusBar style={v.isDark ? 'light' : 'dark'} />
        <F1Calendar
          sd={sd}
          now={now}
          onBack={() => setCal(false)}
          onGp={id => { setCal(false); pick(id); }}
          onToast={showToast}
          onBell={setBellGp}
        />
        <F1BellSheet gp={bellGp} now={now} onClose={() => setBellGp(null)} onToast={showToast} />
        <Toast message={toast} />
      </SafeAreaView>
    );
  }

  let body: React.ReactNode = null;
  if (sd && tb && sel === 'final') {
    body = (
      <F1SeasonEnd
        sd={sd}
        tb={tb}
        now={now}
        follows={follows}
        onDriver={openDriver}
        onTeam={openTeam}
        onChamp={openChamp}
        onCalendar={() => setCal(true)}
        onFollowAll={() => follows.toggle(F1_ALL_KEY)}
      />
    );
  } else if (sd && tb && row) {
    const cur = currentGP(sd, now);
    const over = seasonOver(sd, now);
    const st = gpState(sd, row, now);
    const isCur = row.id === cur.id;
    body = (
      <>
        <F1Hero
          sd={sd}
          row={row}
          doc={doc}
          now={now}
          isCur={isCur}
          onOpen={() => openGp(row.id)}
          onDriver={openDriver}
          onTrack={() => setSheet('trk')}
          onBell={() => setBellGp(row)}
        />
        <F1Sessions sd={sd} row={row} doc={doc} now={now} isCur={isCur} onOpen={k => openGp(row.id, k)} onToast={showToast} />
        {isCur && !over && (
          <>
            <F1Polls sd={sd} row={row} now={now} followedDrivers={follows.drivers} />
            <F1Stakes sd={sd} tb={tb} />
          </>
        )}
        <F1Mine
          sd={sd}
          tb={tb}
          row={row}
          doc={doc}
          now={now}
          follows={follows}
          onDriver={openDriver}
          onTeam={openTeam}
          onPick={() => setSheet('pick')}
          labelTop={isCur && !over ? 4 : 6}
        />
        <SLabel>{t(!isCur && st === 'done' ? 'f1h.champ.titleToday' : 'f1h.champ.title')}</SLabel>
        <F1ChampBlock
          sd={sd}
          tb={tb}
          isD={isD}
          setD={setD}
          follows={follows}
          onDriver={openDriver}
          onTeam={openTeam}
          onMore={() => openChamp()}
        />
        {st !== 'done' && <F1LastYear sd={sd} doc={doc} />}
        <F1OtherGp sd={sd} row={row} now={now} onGp={pick} />
      </>
    );
  } else if (sd === null) {
    // Sin temporada guardada (el prototipo no tiene este caso).
    body = (
      <View style={s.empty}>
        <Text style={s.big}>🏁</Text>
        <Text style={[s.emptyT, { color: v.t1 }]}>{t('f1h.noData')}</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      {header}
      {!!sd && !!sel && <F1Strip sd={sd} now={now} selected={sel} onSelect={pick} onCalendar={() => setCal(true)} />}
      <SwipeView style={{ flex: 1 }} keys={gpKeys} current={sel ?? ''} onChange={swipeGp}>
      <ScrollView ref={scroll} {...tabBarScroll} style={{ flex: 1, backgroundColor: v.bg }} showsVerticalScrollIndicator={false}>
        <View style={s.list}>{body}</View>
        <View style={{ height: 80 }} />
      </ScrollView>
      </SwipeView>
      {!!sd && picked != null && picked !== start && <GoTodayButton onPress={goToday} />}
      {!!sd && !!tb && (
        <F1PickSheet visible={sheet === 'pick'} onClose={() => setSheet(null)} sd={sd} tb={tb} isOn={isOn} onToggle={toggle} />
      )}
      {!!row && <F1TrackSheet visible={sheet === 'trk'} onClose={() => setSheet(null)} row={row} />}
      <F1BellSheet gp={bellGp} now={now} onClose={() => setBellGp(null)} onToast={showToast} />
      <Toast message={toast} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  list: { paddingBottom: 26 },
  empty: { paddingTop: 48, paddingHorizontal: 20, paddingBottom: 20, alignItems: 'center' },
  big: { fontSize: 44, lineHeight: lh(44), textAlign: 'center' },
  emptyT: { fontSize: 17, fontWeight: '700', lineHeight: lh(17), marginTop: 8, marginBottom: 4, textAlign: 'center' },
});
