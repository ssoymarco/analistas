// Datos del perfil de equipo que no trae `useTeamDetail`: el calendario de su
// liga (para su camino en la tabla) y sus estadísticas de temporada. Los dos
// salen de Firestore por los servicios de la app; la app no consulta al proveedor.
import { useEffect, useState } from 'react';
import { getSeasonFixtures } from '../../../services/football/leagueData';
import { getTeamStats } from '../../../services/football/teams';
import { parseSeasonId } from '../../../services/football/catalog';
import type { FbTeamStatsDoc } from '../../../../functions/src/shared/football/model';
import type { Match } from '../../../data/types';

/** Todos los partidos de la temporada de una liga (vacío mientras carga o si no hay). */
export function useLeagueFixtures(seasonId: number | null | undefined): Match[] {
  const [rows, setRows] = useState<Match[]>([]);
  useEffect(() => {
    let alive = true;
    setRows([]);
    if (!seasonId) return;
    getSeasonFixtures(seasonId).then(r => { if (alive) setRows(r); }).catch(() => {});
    return () => { alive = false; };
  }, [seasonId]);
  return rows;
}

export interface TeamStatsState { stats: FbTeamStatsDoc | null; loading: boolean }

/**
 * Estadísticas de la temporada del equipo en su liga. Solo se piden cuando
 * `enabled` (al abrir la pestaña), para no gastar una lectura en cada perfil.
 */
export function useTeamStats(teamId: number, seasonId: number | null | undefined, enabled: boolean): TeamStatsState {
  const [state, setState] = useState<TeamStatsState>({ stats: null, loading: true });
  useEffect(() => {
    if (!enabled) return;
    const key = parseSeasonId(seasonId ?? undefined);
    if (!teamId || !key) { setState({ stats: null, loading: false }); return; }
    let alive = true;
    setState({ stats: null, loading: true });
    getTeamStats(teamId, key.leagueId, key.season)
      .then(stats => { if (alive) setState({ stats, loading: false }); })
      .catch(() => { if (alive) setState({ stats: null, loading: false }); });
    return () => { alive = false; };
  }, [teamId, seasonId, enabled]);
  return state;
}
