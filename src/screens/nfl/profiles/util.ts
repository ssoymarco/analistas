// Ayudas de los perfiles de la NFL: las fechas como el
// prototipo («26 nov», «jue 26 nov», «19:15») y la navegación entre perfiles y
// partidos.
import { useCallback } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { formatMatchTime } from '../../../utils/formatMatchTime';
import { nflLocalTime } from '../../../services/nfl/read';
import type { NflStackParams } from '../../../navigation/AppNavigator';

/** Fechas locales del prototipo: «26 nov», «jue 26 nov» y la hora. */
export function useDates() {
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const months = t('dates.monthsShort', { returnObjects: true }) as unknown as string[];
  const days = t('dates.daysShort', { returnObjects: true }) as unknown as string[];
  const date = useCallback((ts: number) => {
    const d = new Date(ts * 1000);
    return `${d.getDate()} ${months[d.getMonth()] ?? ''}`;
  }, [months]);
  const dow = useCallback((ts: number) => (days[new Date(ts * 1000).getDay()] ?? '').toLowerCase(), [days]);
  /** «jue 26 nov». */
  const dayLong = useCallback((ts: number) => `${dow(ts)} ${date(ts)}`, [dow, date]);
  const time = useCallback((ts: number) => formatMatchTime(nflLocalTime(ts), timeFormat), [timeFormat]);
  return { date, dow, dayLong, time, months };
}

/** Abrir un partido, un equipo, un jugador o la liga. */
export function useNflNav() {
  const navigation = useNavigation<NativeStackNavigationProp<NflStackParams>>();
  return {
    game: (id: string | number) => navigation.push('NflMatch', { gameId: Number(id) }),
    team: (id: string | number) => navigation.push('NflTeam', { teamId: Number(id) }),
    player: (id: string | number) => navigation.push('NflPlayer', { playerId: Number(id) }),
    league: (season?: string) => navigation.push('NflLeague', season ? { season } : undefined),
  };
}
