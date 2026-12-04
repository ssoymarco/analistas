// El inicio de la primera pestaña: el deporte que se está viendo (Fútbol o
// Favoritos), que se cambia desde el menú del título o desde la hoja «Cambiar
// de deporte». La pestaña toma el nombre y el ícono de ese deporte, como
// `TAB1` en el prototipo: «Partidos» con la pelota, «Favoritos» con la estrella.
import React, { useLayoutEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { PartidosScreen } from '../PartidosScreen';
import { MioScreen } from '../mio/MioScreen';
import { useCurrentSport } from '../../navigation/currentSport';

const ICON_MATCHES = require('../../../assets/tabs/partidos.png');
const ICON_FAVORITES = require('../../../assets/tabs/favoritos.png');

export function SportHome() {
  const sport = useCurrentSport();
  const navigation = useNavigation();
  const { t } = useTranslation();

  useLayoutEffect(() => {
    const mio = sport === 'mio';
    navigation.getParent()?.setOptions({
      tabBarLabel: mio ? t('sports.favorites') : t('nav.matches'),
      tabBarIcon: () => (mio ? ICON_FAVORITES : ICON_MATCHES),
    });
  }, [navigation, sport, t]);

  return sport === 'mio' ? <MioScreen /> : <PartidosScreen />;
}
