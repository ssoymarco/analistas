// El inicio de la primera pestaña: el deporte que se está viendo (Fútbol,
// Básquetbol, NFL o Favoritos), que se cambia desde el menú del título o desde
// la hoja «Cambiar de deporte». La pestaña toma el nombre y el ícono de ese
// deporte, como `TAB1` en el prototipo: «Partidos» con la pelota (o con el
// balón de básquetbol o el de americano), «Favoritos» con la estrella.
import React, { useEffect, useLayoutEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { PartidosScreen } from '../PartidosScreen';
import { MioScreen } from '../mio/MioScreen';
import { BkHomeScreen } from '../bk/home/BkHomeScreen';
import { NflHomeScreen, nflMenuText } from '../nfl/home/NflHomeScreen';
import { useCurrentSport } from '../../navigation/currentSport';
import { setSportStatus, useSportStatus } from '../../navigation/sportSheet';
import { sportEntry } from '../../config/sports';
import { countBkGamesByDay } from '../../services/basketball/read';
import { getNflCurrentIndex } from '../../services/nfl/read';

const ICON_MATCHES = require('../../../assets/tabs/partidos.png');
const ICON_FAVORITES = require('../../../assets/tabs/favoritos.png');
const ICON_BASKETBALL = require('../../../assets/tabs/basquetbol.png');
const ICON_NFL = require('../../../assets/tabs/nfl.png');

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

export function SportHome() {
  const sport = useCurrentSport();
  const navigation = useNavigation();
  const { t } = useTranslation();
  useBkMenuStatus();
  useNflMenuStatus();

  useLayoutEffect(() => {
    const mio = sport === 'mio';
    navigation.getParent()?.setOptions({
      tabBarLabel: mio ? t('sports.favorites') : t('nav.matches'),
      tabBarIcon: () => (mio ? ICON_FAVORITES : sport === 'bk' ? ICON_BASKETBALL : sport === 'nfl' ? ICON_NFL : ICON_MATCHES),
    });
  }, [navigation, sport, t]);

  if (sport === 'mio') return <MioScreen />;
  if (sport === 'bk' && sportEntry('bk').built) return <BkHomeScreen />;
  if (sport === 'nfl' && sportEntry('nfl').built) return <NflHomeScreen />;
  return <PartidosScreen />;
}
