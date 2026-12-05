// Ayudas de los perfiles de béisbol: abrir un juego, un equipo o una liga, y las
// fechas como el prototipo («26 nov» y la hora local).
import { useCallback } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { formatMatchTime } from '../../../utils/formatMatchTime';
import { bbLocalTime, type BbLeagueKey } from '../../../services/baseball/read';
import type { BbStackParams } from '../../../navigation/AppNavigator';

export function useBbNav() {
  const navigation = useNavigation<NativeStackNavigationProp<BbStackParams>>();
  return {
    game: (id: string) => navigation.push('BbMatch', { gameId: String(id) }),
    team: (id: string) => navigation.push('BbTeam', { teamId: String(id) }),
    league: (lg: BbLeagueKey, tab?: BbStackParams['BbLeague']['tab']) => navigation.push('BbLeague', tab ? { lg, tab } : { lg }),
  };
}

/** «26 nov» y la hora local («19:15» o «7:15 p. m.»). */
export function useBbDates() {
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const months = t('dates.monthsShort', { returnObjects: true }) as unknown as string[];
  const date = useCallback((ts: number) => {
    const d = new Date(ts * 1000);
    return `${d.getDate()} ${months[d.getMonth()] ?? ''}`;
  }, [months]);
  const time = useCallback((ts: number) => formatMatchTime(bbLocalTime(ts), timeFormat), [timeFormat]);
  return { date, time };
}
