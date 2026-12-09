// Pestaña Tabla del perfil de equipo (`paneTabla(k, [id])` del prototipo): la
// tabla de su liga con el equipo resaltado, la leyenda de zonas y la nota de
// las columnas. Con partidos en juego, la tabla ya cuenta el marcador de ahora.
// Usa las mismas piezas que la pestaña Tabla del partido.
import React, { useMemo } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useLivescores } from '../../../../hooks/useLivescores';
import { parseRound } from '../../../../services/football/rounds';
import type { LeagueStanding, Team } from '../../../../data/types';
import type { PartidosStackParamList } from '../../../../navigation/AppNavigator';
import { StandTable } from '../../match/tabla/StandTable';
import { ColumnsCap, LiveNote, SubH, ZoneLegend } from '../../match/tabla/Parts';
import { plainRows, projectRows, type LiveGame } from '../../match/tabla/project';
import type { TeamPaneProps } from '../types';

interface Group { key: string; name?: string; rows: LeagueStanding[] }

/** Parte la tabla en sus grupos o conferencias (una sola si la liga no tiene). */
function groupsOf(standings: LeagueStanding[]): Group[] {
  const out: Group[] = [];
  for (const r of standings) {
    const key = String(r.groupId ?? '');
    let g = out.find(x => x.key === key);
    if (!g) { g = { key, name: r.groupName, rows: [] }; out.push(g); }
    g.rows.push(r);
  }
  return out;
}

export function TablaPane({ teamId, data }: TeamPaneProps) {
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const { info, standings } = data;

  // Partidos en juego de esta liga: la tabla ya los cuenta (una eliminatoria no la mueve).
  const { matches: liveNow } = useLivescores(info.leagueId);
  const games = useMemo<LiveGame[]>(
    () =>
      liveNow
        .filter(m => m.status === 'live' && String(m.leagueId ?? '') === String(info.leagueId))
        .filter(m => !m.seasonId || !info.currentSeasonId || m.seasonId === info.currentSeasonId)
        .filter(m => !m.roundLabel || parseRound(m.roundLabel).kind === 'league')
        .map(m => ({ homeId: m.homeTeam.id, awayId: m.awayTeam.id, home: m.homeScore ?? 0, away: m.awayScore ?? 0 })),
    [liveNow, info.leagueId, info.currentSeasonId],
  );

  const groups = groupsOf(standings);
  const list = groups.map(g => ({ key: g.key, name: g.name, rows: games.length ? projectRows(g.rows, games) : plainRows(g.rows) }));
  const openTeam = (team: Team) => {
    const id = parseInt(team.id, 10);
    if (!isNaN(id) && id > 0 && id !== teamId) {
      navigation.push('TeamDetail', { teamId: id, teamName: team.name, teamLogo: team.logo, seasonId: info.currentSeasonId ?? undefined });
    }
  };

  return (
    <>
      {list.some(g => g.rows.some(r => r.livePts != null)) && <LiveNote />}
      {list.map(g => (
        <React.Fragment key={g.key}>
          {list.length > 1 && !!g.name && <SubH>{g.name}</SubH>}
          <StandTable rows={g.rows} highlight={[String(teamId)]} onPressTeam={openTeam} />
        </React.Fragment>
      ))}
      <ZoneLegend rows={groups.map(g => g.rows)} />
      <ColumnsCap />
    </>
  );
}
