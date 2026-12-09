// Pestaña Tabla del partido, copiada del prototipo (`paneTabla`, `standRows` y
// `paneKO` en docs/prototipos/f1/fb.js): la tabla con su franja de zona, los dos
// equipos del partido resaltados, la leyenda y la nota de las columnas. Con
// partidos en juego, la tabla ya cuenta el marcador de ahora.
//
// En un partido de eliminatoria (octavos a la final, y las rondas de 128, 64 y
// dieciseisavos) va el cuadro de la competencia, el mismo del perfil de liga, con
// su llave resaltada. Si la liga también tiene tabla o grupos, un selector deja
// cambiar entre los dos («Liguilla | Clasificación» en la Liga MX).
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { View } from 'react-native';
import { Note } from '../../../../ui/Blk';
import { TSeg } from '../../../bk/match/pieces/TSeg';
import { useStandings } from '../../../../hooks/useStandings';
import { useLivescores } from '../../../../hooks/useLivescores';
import { useCupBracket } from '../../../../hooks/useCupBracket';
import { useCupGroupStandings } from '../../../../hooks/useCupGroupStandings';
import { getLeagueConfig, getLeagueConfigByName } from '../../../../config/leagues';
import { isCupLeague, peekCurrentSeasonId } from '../../../../services/football/catalog';
import { parseRound, translateRoundName, type CupLeg } from '../../../../services/football/rounds';
import type { LeagueStanding, Match, Team } from '../../../../data/types';
import type { PartidosStackParamList } from '../../../../navigation/AppNavigator';
import { StandTable } from '../tabla/StandTable';
import { ColumnsCap, LiveNote, SubH, ZoneLegend } from '../tabla/Parts';
import { FbCuadro, KO, bracketColumns } from '../../league/Bracket';
import { plainRows, projectRows, type LiveGame, type StandRow } from '../tabla/project';
import type { MatchPaneProps } from '../types';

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

/** ¿Cuenta este partido para la tabla? Una eliminatoria (liguilla, final…) no la mueve. */
const countsForTable = (m: Match) => !m.roundLabel || parseRound(m.roundLabel).kind === 'league';

export function TablaPane({ match, standings: fromScreen }: MatchPaneProps) {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();

  // ── Liga y temporada (como en la versión anterior) ─────────────────────────
  const leagueConfig =
    (match.leagueId ? getLeagueConfig(Number(match.leagueId)) : undefined)
    ?? (match.league ? getLeagueConfigByName(match.league) : undefined);
  const seasonId: number | null =
    match.seasonId && match.seasonId > 0 ? match.seasonId : leagueConfig ? peekCurrentSeasonId(leagueConfig.id) : null;

  const own = useStandings(seasonId);
  const standings = own.standings.length ? own.standings : fromScreen;
  const standingsLoading = own.loading && standings.length === 0;

  // Es copa si la liga está marcada así o si, ya cargada, no tiene tabla.
  const cupByConfig = match.leagueId ? isCupLeague(match.leagueId) : leagueConfig?.isCup ?? false;
  const cupByEmptyTable = !standingsLoading && !own.error && standings.length === 0;
  const isCup = cupByConfig || cupByEmptyTable;
  // ¿Es una ronda de eliminatoria? Entonces la pestaña muestra el cuadro (`FBP.isKO`).
  const round = parseRound(match.roundLabel);
  const isKO = round.kind === 'knockout' && KO.includes(translateRoundName(round.base));

  const { rounds, loading: bracketLoading } = useCupBracket(isCup || isKO ? seasonId : null, match.id);
  const { result: groupsResult, loading: groupsLoading } = useCupGroupStandings(isCup ? seasonId : null);
  const columns = useMemo(() => bracketColumns(rounds), [rounds]);

  // Arranca en el cuadro; lo que elija el usuario se queda.
  const [view, setView] = useState<'cuadro' | 'tabla'>('cuadro');
  const cupHasGroups = groupsResult.hasGroups && groupsResult.groups.length > 0;
  const cupHasTable = !standingsLoading && standings.length > 0;

  // ── Partidos en juego de esta competencia: la tabla ya los cuenta ──────────
  const { matches: liveNow } = useLivescores(match.leagueId);
  const games = useMemo<LiveGame[]>(() => {
    const list = match.status === 'live' ? [match, ...liveNow.filter(m => m.id !== match.id)] : liveNow.filter(m => m.id !== match.id);
    return list
      .filter(m => m.status === 'live' && String(m.leagueId ?? '') === String(match.leagueId ?? '') && countsForTable(m))
      .filter(m => m.id === match.id || !m.seasonId || !match.seasonId || m.seasonId === match.seasonId)
      .map(m => ({ homeId: m.homeTeam.id, awayId: m.awayTeam.id, home: m.homeScore ?? 0, away: m.awayScore ?? 0 }));
  }, [liveNow, match]);

  const tables = (groups: Group[]): { key: string; name?: string; rows: StandRow[] }[] =>
    groups.map(g => ({ key: g.key, name: g.name, rows: games.length ? projectRows(g.rows, games) : plainRows(g.rows) }));

  const highlight = [match.homeTeam.id, match.awayTeam.id];
  const openTeam = (team: Team) => {
    const id = parseInt(team.id, 10);
    if (!isNaN(id) && id > 0) navigation.push('TeamDetail', { teamId: id, teamName: team.name, teamLogo: team.logo, seasonId: match.seasonId });
  };
  // Un partido del cuadro abre su pantalla.
  const openLeg = (leg: CupLeg) => {
    if (!leg.fixtureId) return;
    navigation.push('MatchDetail', {
      match: {
        id: leg.fixtureId,
        homeTeam: leg.homeTeam,
        awayTeam: leg.awayTeam,
        homeScore: leg.homeScore ?? 0,
        awayScore: leg.awayScore ?? 0,
        status: leg.status,
        time: leg.status === 'finished' ? 'FT' : '',
        league: match.league,
        leagueId: match.leagueId,
        date: leg.date,
      },
    });
  };

  /** Una o varias tablas con su leyenda y su nota, como `paneTabla` del prototipo. */
  const renderTables = (groups: Group[]) => {
    const list = tables(groups);
    return (
      <>
        {list.some(g => g.rows.some(r => r.livePts != null)) && <LiveNote />}
        {list.map(g => (
          <React.Fragment key={g.key}>
            {list.length > 1 && !!g.name && <SubH>{g.name}</SubH>}
            <StandTable rows={g.rows} highlight={highlight} onPressTeam={openTeam} />
          </React.Fragment>
        ))}
        <ZoneLegend rows={groups.map(g => g.rows)} />
        <ColumnsCap />
      </>
    );
  };

  if ((!cupByConfig && standingsLoading) || ((isCup || isKO) && bracketLoading) || (isCup && groupsLoading)) return null;

  // La tabla de la competencia (`table()` del prototipo): los grupos de una copa o su tabla.
  const tableGroups: Group[] | null = cupHasGroups
    ? groupsResult.groups.map(g => ({ key: String(g.id), name: g.name, rows: g.standings }))
    : cupHasTable ? groupsOf(standings) : null;
  const bracket = (cur: boolean) => (
    <FbCuadro
      columns={columns}
      leagueId={match.leagueId}
      currentId={cur ? match.id : undefined}
      hi={cur ? highlight : []}
      onPressTeam={openTeam}
      onPressLeg={openLeg}
    />
  );

  // ── Partido de eliminatoria: el cuadro con su llave resaltada (`paneKO`) ───
  if (isKO && columns.length) {
    if (!tableGroups) return bracket(true);
    const v = view === 'tabla' ? 'tabla' : 'cuadro';
    return (
      <>
        {/* `.tseg` con 12 de margen abajo, como `paneKO`. */}
        <View style={{ marginBottom: 12 }}>
          <TSeg
            options={[
              { key: 'cuadro' as const, label: String(match.leagueId) === '262' ? t('cq.liguilla') : t('cq.bracket') },
              { key: 'tabla' as const, label: cupByConfig ? t('cq.groups') : t('cq.standings') },
            ]}
            value={v}
            onChange={setView}
          />
        </View>
        {v === 'tabla' ? renderTables(tableGroups) : bracket(true)}
      </>
    );
  }

  // ── La tabla (`paneTabla`); en una copa sin tabla, su cuadro ──────────────
  if (tableGroups) return renderTables(tableGroups);
  if (isCup && columns.length) return bracket(false);
  if (isCup) return <Note strong={t('cq.cupNoTableStrong')}>{t('cq.cupNoTable')}</Note>;
  return <Note strong={t('mx.tabla.noneStrong')}>{t('mx.tabla.none')}</Note>;
}
