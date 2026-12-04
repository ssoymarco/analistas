// Pestaña Tabla del partido, copiada del prototipo (`paneTabla` y `standRows` en
// docs/prototipos/f1/fb.js): la tabla con su franja de zona, los dos equipos del
// partido resaltados, la leyenda y la nota de las columnas. Con partidos en
// juego, la tabla ya cuenta el marcador de ahora.
//
// De la versión anterior se conserva lo que el prototipo aún no dibuja: el
// cuadro de las copas, los grupos y la liguilla (se elige arriba, con el
// selector del prototipo).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Note, Seg } from '../../../ui/v2/Blk';
import { useStandings } from '../../../hooks/useStandings';
import { useLivescores } from '../../../hooks/useLivescores';
import { useCupBracket } from '../../../hooks/useCupBracket';
import { useCupGroupStandings } from '../../../hooks/useCupGroupStandings';
import { getLeagueConfig, getLeagueConfigByName } from '../../../config/leagues';
import { isCupLeague, parseSeasonId, peekCurrentSeasonId, seasonLabel } from '../../../services/football/catalog';
import { parseRound, type CupTie } from '../../../services/football/rounds';
import type { LeagueStanding, Match, Team } from '../../../data/types';
import type { PartidosStackParamList } from '../../../navigation/AppNavigator';
import { StandTable } from '../tabla/StandTable';
import { ColumnsCap, LiveNote, SubH, ZoneLegend } from '../tabla/Parts';
import { CupBracket, PlayoffsBracket } from '../tabla/Brackets';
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
  const seasonKey = parseSeasonId(seasonId ?? undefined);
  const seasonStr = seasonKey
    ? `Temporada ${seasonLabel(seasonKey.leagueId, seasonKey.season)}`
    : `Temporada ${new Date().getFullYear() - 1}/${String(new Date().getFullYear()).slice(2)}`;

  const own = useStandings(seasonId);
  const standings = own.standings.length ? own.standings : fromScreen;
  const standingsLoading = own.loading && standings.length === 0;

  // Es copa si la liga está marcada así o si, ya cargada, no tiene tabla.
  const cupByConfig = match.leagueId ? isCupLeague(match.leagueId) : leagueConfig?.isCup ?? false;
  const cupByEmptyTable = !standingsLoading && !own.error && standings.length === 0;
  const isCup = cupByConfig || cupByEmptyTable;
  const hasPlayoffs = leagueConfig?.hasPlayoffs ?? false;
  const playoffsLabel = leagueConfig?.playoffsLabel ?? 'Playoffs';

  const { rounds, loading: bracketLoading } = useCupBracket(isCup || hasPlayoffs ? seasonId : null, match.id, hasPlayoffs && !isCup);
  const { result: groupsResult, loading: groupsLoading } = useCupGroupStandings(isCup ? seasonId : null);

  // ── Qué se ve: en las copas, la fase de este partido; lo que el usuario elija se queda ──
  const [cupPhase, setCupPhase] = useState<'table' | 'groups' | 'bracket'>('bracket');
  const [leagueView, setLeagueView] = useState<'table' | 'playoffs'>('table');
  const cupPhasePicked = useRef(false);
  const matchInBracket = rounds.some(r => r.ties.some(tie => tie.isCurrentMatch));
  const cupHasGroups = groupsResult.hasGroups && groupsResult.groups.length > 0;
  const cupHasTable = !standingsLoading && standings.length > 0;
  useEffect(() => {
    if (!isCup || cupPhasePicked.current || bracketLoading || groupsLoading || standingsLoading) return;
    if (matchInBracket) setCupPhase('bracket');
    else if (cupHasGroups) setCupPhase('groups');
    else if (cupHasTable) setCupPhase('table');
  }, [isCup, bracketLoading, groupsLoading, standingsLoading, matchInBracket, cupHasGroups, cupHasTable]);

  // ── Partidos en juego de esta competencia: la tabla ya los cuenta ──────────
  const { matches: liveNow } = useLivescores(true);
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
  // Un cruce del cuadro abre su partido (solo los que ya tienen partido real).
  const openTie = (tie: CupTie) => {
    const leg = tie.legs[0];
    if (!leg?.fixtureId) return;
    navigation.push('MatchDetail', {
      match: {
        id: leg.fixtureId,
        homeTeam: { id: tie.homeTeam.id, name: tie.homeTeam.name, shortName: tie.homeTeam.name.slice(0, 3).toUpperCase(), logo: tie.homeTeam.logo },
        awayTeam: { id: tie.awayTeam.id, name: tie.awayTeam.name, shortName: tie.awayTeam.name.slice(0, 3).toUpperCase(), logo: tie.awayTeam.logo },
        homeScore: leg.homeScore ?? 0,
        awayScore: leg.awayScore ?? 0,
        status: tie.isFinished ? 'finished' : leg.status,
        time: tie.isFinished ? 'FT' : '',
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

  if ((!cupByConfig && standingsLoading) || (isCup && bracketLoading)) return null;

  // ── Copa: tabla de la fase de liga, grupos o cuadro ────────────────────────
  if (isCup) {
    // Sin tabla, sin grupos y sin cuadro: no hay nada que mostrar de esta competencia.
    if (!cupByConfig && !cupHasGroups && !groupsLoading && rounds.length === 0) {
      return <Note strong={t('mx.tabla.noneStrong')}>{t('mx.tabla.none')}</Note>;
    }
    const options = [
      ...(cupHasTable ? [{ key: 'table' as const, label: t('matchTabs.standings') }] : []),
      ...(cupHasGroups ? [{ key: 'groups' as const, label: t('cup.groups') }] : []),
      { key: 'bracket' as const, label: t('cup.bracket') },
    ];
    const phase = options.some(o => o.key === cupPhase) ? cupPhase : 'bracket';
    return (
      <>
        {options.length > 1 && (
          <Seg options={options} value={phase} onChange={k => { cupPhasePicked.current = true; setCupPhase(k); }} style={{ marginBottom: 0 }} />
        )}
        {phase === 'table' && renderTables(groupsOf(standings))}
        {phase === 'groups' && renderTables(groupsResult.groups.map(g => ({ key: String(g.id), name: g.name, rows: g.standings })))}
        {phase === 'bracket' && <CupBracket match={match} rounds={rounds} seasonStr={seasonStr} onPressTie={openTie} />}
      </>
    );
  }

  if (own.error && standings.length === 0) return <Note strong={t('mx.tabla.noneStrong')}>{t('mx.tabla.none')}</Note>;

  // ── Liga: la tabla y, si la liga tiene liguilla, su cuadro ─────────────────
  const groups = groupsOf(standings);
  return (
    <>
      {hasPlayoffs && (
        <Seg
          options={[{ key: 'table' as const, label: t('matchTabs.standings') }, { key: 'playoffs' as const, label: playoffsLabel }]}
          value={leagueView}
          onChange={setLeagueView}
          style={{ marginBottom: 0 }}
        />
      )}
      {hasPlayoffs && leagueView === 'playoffs' ? (
        <PlayoffsBracket
          match={match}
          rounds={rounds}
          loading={bracketLoading}
          standings={tables(groups).flatMap(g => g.rows.map(r => r.standing))}
          seasonStr={seasonStr}
        />
      ) : (
        renderTables(groups)
      )}
    </>
  );
}
