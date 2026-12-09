// El perfil del jugador listo para pintar: la ficha que ya lee la app
// (`usePlayerDetail`) pasada al modelo de la pantalla. Mientras llega, se arma
// con lo que ya traía quien abrió la pantalla (nombre, foto, equipo, dorsal).
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { usePlayerDetail } from '../../../hooks/usePlayerDetail';
import { buildProfile } from './data';
import type { PlayerProfile } from './model';

export interface PlayerRouteParams {
  playerId: number;
  playerName: string;
  playerImage?: string;
  teamName?: string;
  teamLogo?: string;
  jerseyNumber?: number;
}

export function usePlayerProfile(params: PlayerRouteParams): { profile: PlayerProfile; loading: boolean; failed: boolean } {
  const { playerId, playerName, playerImage, teamName, teamLogo, jerseyNumber } = params;
  const { t } = useTranslation();
  const { data, loading } = usePlayerDetail(playerId, playerName, playerImage, teamName, teamLogo, jerseyNumber);
  const profile: PlayerProfile = useMemo(() => {
    if (data) return buildProfile(data, year => t('px.since', { year }));
    return {
      id: playerId, name: playerName, fullName: playerName, photo: playerImage ?? '', number: jerseyNumber && jerseyNumber > 0 ? jerseyNumber : null,
      pos: null, injured: false, age: null, birthDate: null, country: null, birthPlace: null, heightCm: null, weightKg: null,
      team: teamName ? { id: 0, name: teamName, logo: teamLogo ?? '' } : null,
      color: '', rows: [], log: [], hist: [], career: [], trophies: [], absences: [],
    };
  }, [data, playerId, playerName, playerImage, teamName, teamLogo, jerseyNumber, t]);
  // Sin ficha y sin carga en curso: no llegó (no son ceros de verdad).
  return { profile, loading: loading && !data, failed: !loading && !data };
}
