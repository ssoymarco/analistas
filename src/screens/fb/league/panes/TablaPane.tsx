// Pestaña Clasificación (o Grupos) del perfil de liga, como `league()` del
// prototipo: la tabla con su franja de zona, la leyenda y la nota de las
// columnas (las mismas piezas que la pestaña Tabla del partido) y, debajo, «La
// carrera por el primer lugar». Con partidos en juego la tabla ya los cuenta.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Note } from '../../../../ui/Blk';
import { useV2 } from '../../../../theme/v2';
import { parseRound } from '../../../../services/football/rounds';
import { translateNationalTeam } from '../../../../utils/nationalTeams';
import type { LeagueStanding, Match, Team } from '../../../../data/types';
import { StandTable } from '../../match/tabla/StandTable';
import { ColumnsCap, LiveNote, SubH, ZoneLegend } from '../../match/tabla/Parts';
import { plainRows, projectRows, type LiveGame } from '../../match/tabla/project';
import { ChampionCard } from '../Bracket';
import { EvoChart } from '../EvoChart';
import { evolution, kitColor } from '../logic';

export interface TableGroup { key: string; name?: string; rows: LeagueStanding[] }

/** Liga de campeones de la UEFA: su tabla es la «fase de liga» y lleva una nota. */
const UEFA_CHAMPIONS = 2;

export function TablaPane({ leagueId, groups, matches, past, isCup, hasPlayoffs, seasonFinished, onPressTeam }: {
  leagueId: number;
  groups: TableGroup[];
  /** Los partidos de la temporada (con el marcador de ahora en los que están en juego). */
  matches: Match[];
  /** Se está viendo una temporada anterior. */
  past: boolean;
  isCup: boolean;
  hasPlayoffs: boolean;
  seasonFinished: boolean;
  onPressTeam: (team: Team) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();

  // Partidos en juego que cuentan para la tabla (una eliminatoria no la mueve).
  const games = useMemo<LiveGame[]>(
    () => (past ? [] : matches
      .filter(m => m.status === 'live' && (!m.roundLabel || ['league', 'group'].includes(parseRound(m.roundLabel).kind)))
      .map(m => ({ homeId: m.homeTeam.id, awayId: m.awayTeam.id, home: m.homeScore ?? 0, away: m.awayScore ?? 0 }))),
    [matches, past],
  );
  const tables = groups.map(g => ({ key: g.key, name: g.name, rows: games.length ? projectRows(g.rows, games) : plainRows(g.rows) }));

  // La carrera por el primer lugar: los cinco primeros de una tabla única.
  const evo = useMemo(() => evolution(matches), [matches]);
  const single = groups.length === 1;
  const top5 = single ? tables[0].rows.slice(0, 5).map(r => r.standing.team) : [];
  const [picked, setPicked] = useState<string | null>(null);
  const hi = top5.some(x => x.id === picked) ? (picked as string) : top5[0]?.id;
  const showRace = single && evo.rounds.length >= 3 && !!hi && top5.some(x => evo.pos[x.id]);
  const colorOf = (id: string) => kitColor(id, top5.find(x => x.id === id)?.shortName);

  // Campeón de una temporada anterior: el primero de la tabla, si la liga no se decide en una fase final.
  const champion = past && seasonFinished && single && !isCup && !hasPlayoffs ? groups[0].rows[0]?.team : null;

  return (
    <>
      {!!champion && <ChampionCard team={champion} style={{ marginBottom: 12 }} />}
      {tables.some(g => g.rows.some(r => r.livePts != null)) && <LiveNote />}
      {tables.map(g => (
        <React.Fragment key={g.key}>
          {tables.length > 1 && !!g.name && <SubH>{g.name}</SubH>}
          <StandTable rows={g.rows} highlight={[]} onPressTeam={onPressTeam} />
        </React.Fragment>
      ))}
      <ZoneLegend rows={groups.map(g => g.rows)} />
      <ColumnsCap />
      {showRace && (
        <Blk title={t('lx.raceTitle')} style={{ marginTop: 12 }}>
          <View style={s.fqhl}>
            {top5.map(team => {
              const on = team.id === hi;
              return (
                <Pressable
                  key={team.id}
                  onPress={() => setPicked(team.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={[s.chip, { backgroundColor: v.surface, borderColor: on ? v.t1 : v.border }]}
                >
                  <View style={[s.dot, { backgroundColor: colorOf(team.id) }]} />
                  <Text numberOfLines={1} style={[s.chipText, { color: on ? v.t1 : v.t2 }]}>{translateNationalTeam(team.name)}</Text>
                </Pressable>
              );
            })}
          </View>
          <EvoChart evo={evo} list={top5.map(x => x.id)} hi={hi} colorOf={colorOf} />
        </Blk>
      )}
      {leagueId === UEFA_CHAMPIONS && !past && single && (
        <Note strong={t('lx.leaguePhaseStrong')}>{t('lx.leaguePhase')}</Note>
      )}
    </>
  );
}

const s = StyleSheet.create({
  // En el prototipo el margen de abajo (6) se junta con el de arriba de la gráfica (26): queda 26.
  fqhl: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontSize: 12, fontWeight: '700', lineHeight: 17.4 },
});
