// Ayudas de los perfiles de básquetbol: cargar datos con su estado, las fechas como
// el prototipo («30 nov», «2 dic · 19:00») y la navegación entre perfiles y partidos.
import { useCallback, useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { formatMatchTime } from '../../../utils/formatMatchTime';
import { bkLocalTime } from '../../../services/basketball/read';
import type { BkStackParams } from '../../../navigation/AppNavigator';

export interface Loaded<T> { data: T | undefined; loading: boolean; error: boolean }

/** Corre `load` cuando cambian `deps`; `enabled` en falso no carga nada. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[], enabled = true): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ data: undefined, loading: enabled, error: false });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setState(s => ({ data: s.data, loading: true, error: false }));
    load()
      .then(data => { if (alive) setState({ data, loading: false, error: false }); })
      .catch(() => { if (alive) setState({ data: undefined, loading: false, error: true }); });
    return () => { alive = false; };
  }, [enabled, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

/** Fecha local corta del prototipo («30 nov»); con `year`, «30 nov 2026». */
export function useDates() {
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const months = t('dates.monthsShort', { returnObjects: true }) as unknown as string[];
  const days = t('dates.daysShort', { returnObjects: true }) as unknown as string[];
  const date = useCallback((ts: number, year?: boolean) => {
    const d = new Date(ts * 1000);
    return `${d.getDate()} ${months[d.getMonth()] ?? ''}${year ? ` ${d.getFullYear()}` : ''}`;
  }, [months]);
  const time = useCallback((ts: number) => formatMatchTime(bkLocalTime(ts), timeFormat), [timeFormat]);
  /** «mar 15 abr» (días de una temporada pasada). */
  const dayLong = useCallback((ts: number) => {
    const d = new Date(ts * 1000);
    return `${(days[d.getDay()] ?? '').toLowerCase()} ${d.getDate()} ${months[d.getMonth()] ?? ''}`;
  }, [days, months]);
  return { date, time, dayLong, months };
}

/** Abrir un partido, un equipo, un jugador o una liga de básquetbol. */
export function useBkNav() {
  const navigation = useNavigation<NativeStackNavigationProp<BkStackParams>>();
  return {
    game: (id: string | number) => navigation.push('BkMatch', { gameId: Number(id) }),
    team: (id: string | number) => navigation.push('BkTeam', { teamId: Number(id) }),
    player: (id: string | number) => navigation.push('BkPlayer', { playerId: Number(id) }),
    league: (id: string | number, season?: string) => navigation.push('BkLeague', { leagueId: Number(id), season }),
  };
}
