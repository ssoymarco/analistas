// El inicio de la primera pestaña: el deporte que se está viendo (Fútbol,
// Básquetbol, NFL, Motor, Béisbol o Favoritos), que se cambia desde el menú del título o
// desde la hoja «Cambiar de deporte». La pestaña toma el nombre y el ícono de
// ese deporte, como `TAB1` en el prototipo: «Partidos» con la pelota (o con el
// balón de básquetbol o el de americano), «Carreras» con el casco en Motor,
// «Favoritos» con la estrella.
import React, { useEffect, useLayoutEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { PartidosScreen } from '../partidos/PartidosScreen';
import { MioScreen } from '../mio/MioScreen';
import { BkHomeScreen } from '../bk/home/BkHomeScreen';
import { NflHomeScreen, nflMenuText } from '../nfl/home/NflHomeScreen';
import { F1HomeScreen } from '../f1/home/F1HomeScreen';
import { BbHomeScreen, bbMenuText } from '../bb/home/BbHomeScreen';
import { f1MenuText } from '../f1/home/useF1Home';
import { View } from 'react-native';
import { useCurrentSport, useStartSport, useStartSportDecided } from '../../navigation/currentSport';
import { useV2 } from '../../theme/v2';
import { setSportStatus, useSportStatus } from '../../navigation/sportSheet';
import { sportEntry } from '../../config/sports';
import { countBkGamesByDay } from '../../services/basketball/read';
import { getNflCurrentIndex } from '../../services/nfl/read';
import { getF1CurrentSeason } from '../../services/f1/read';
import { bbInSeason, getBbLeaguesNow, subscribeBbGamesByDay } from '../../services/baseball/read';

const ICON_MATCHES = require('../../../assets/tabs/partidos.png');
const ICON_FAVORITES = require('../../../assets/tabs/favoritos.png');
const ICON_BASKETBALL = require('../../../assets/tabs/basquetbol.png');
const ICON_NFL = require('../../../assets/tabs/nfl.png');
const ICON_MOTOR = require('../../../assets/tabs/motor.png');
const ICON_BASEBALL = require('../../../assets/tabs/beisbol.png');

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Lo que dice el menú de deportes junto a Básquetbol («11 hoy» / «Sin partidos
 * hoy», como el prototipo) aunque su inicio no se haya abierto: una lectura
 * agregada de los partidos de hoy, sin bajarlos.
 */
function useBkMenuStatus() {
  const { t } = useTranslation();
  const known = !!useSportStatus().bk;
  const built = sportEntry('bk').built;
  useEffect(() => {
    if (!built || known) return;
    let alive = true;
    countBkGamesByDay(todayISO())
      .then(n => {
        if (!alive) return;
        setSportStatus('bk', n > 0 ? { text: t('bkh.todayCount', { count: n }) } : { text: t('sports.noMatchesToday') });
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [built, known, t]);
}

/**
 * Lo que dice el menú de deportes junto a NFL («Semana 13» o «● En vivo», como
 * `NF.menu()` del prototipo) aunque su inicio no se haya abierto: sale del
 * calendario de la temporada (una lectura, guardada 10 minutos).
 */
function useNflMenuStatus() {
  const { t } = useTranslation();
  const known = !!useSportStatus().nfl;
  const built = sportEntry('nfl').built;
  useEffect(() => {
    if (!built || known) return;
    let alive = true;
    getNflCurrentIndex()
      .then(ix => {
        const text = alive && ix ? nflMenuText(ix, t) : null;
        if (text) setSportStatus('nfl', { text });
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [built, known, t]);
}

/**
 * Lo que dice el menú de deportes junto a Motor («Gran Premio esta semana»,
 * «● En vivo»…, como `sportRows` del prototipo) aunque su inicio no se haya
 * abierto: sale de la temporada (una lectura, guardada 10 minutos).
 */
function useF1MenuStatus() {
  const { t } = useTranslation();
  const known = !!useSportStatus().f1;
  const built = sportEntry('f1').built;
  useEffect(() => {
    if (!built || known) return;
    let alive = true;
    getF1CurrentSeason()
      .then(sd => { if (alive && sd) setSportStatus('f1', f1MenuText(sd, t)); })
      .catch(() => {});
    return () => { alive = false; };
  }, [built, known, t]);
}

/**
 * Lo que dice el menú de deportes junto a Béisbol («● En vivo», «5 juegos hoy»,
 * «Sin juegos hoy» o «Fuera de temporada», `BB.menu()` del prototipo) aunque su
 * inicio no se haya abierto: los juegos de hoy y si alguna liga está en temporada.
 */
function useBbMenuStatus() {
  const { t } = useTranslation();
  const known = !!useSportStatus().bb;
  const built = sportEntry('bb').built;
  useEffect(() => {
    if (!built || known) return;
    let alive = true;
    let unsub: (() => void) | null = null;
    getBbLeaguesNow()
      .then(list => {
        if (!alive) return;
        const anyIn = list.some(l => bbInSeason(l.cur) || bbInSeason(l.next));
        unsub = subscribeBbGamesByDay(todayISO(), games => {
          if (alive) setSportStatus('bb', { text: bbMenuText(games, anyIn, t) });
          unsub?.();
          unsub = null;
        });
      })
      .catch(() => {});
    return () => { alive = false; unsub?.(); };
  }, [built, known, t]);
}

export function SportHome() {
  const sport = useCurrentSport();
  const decided = useStartSportDecided();
  const v = useV2();
  const navigation = useNavigation();
  useStartSport();
  const { t } = useTranslation();
  useBkMenuStatus();
  useNflMenuStatus();
  useF1MenuStatus();
  useBbMenuStatus();

  useLayoutEffect(() => {
    const mio = sport === 'mio';
    navigation.getParent()?.setOptions({
      tabBarLabel: mio ? t('sports.favorites') : sport === 'f1' ? t('f1h.tabLabel') : t('nav.matches'),
      tabBarIcon: () => (mio ? ICON_FAVORITES : sport === 'bk' ? ICON_BASKETBALL : sport === 'nfl' ? ICON_NFL : sport === 'f1' ? ICON_MOTOR : sport === 'bb' ? ICON_BASEBALL : ICON_MATCHES),
    });
  }, [navigation, sport, t]);

  // Un instante al abrir: aún no se sabe si abre en Favoritos o en un deporte.
  if (!decided) return <View style={{ flex: 1, backgroundColor: v.bg }} />;
  if (sport === 'mio') return <MioScreen />;
  if (sport === 'bk' && sportEntry('bk').built) return <BkHomeScreen />;
  if (sport === 'nfl' && sportEntry('nfl').built) return <NflHomeScreen />;
  if (sport === 'f1' && sportEntry('f1').built) return <F1HomeScreen />;
  if (sport === 'bb' && sportEntry('bb').built) return <BbHomeScreen />;
  return <PartidosScreen />;
}
