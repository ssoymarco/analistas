// Un partido anterior entre los dos (`.h2` del prototipo): fecha y competencia
// a la izquierda; a la derecha los dos equipos con su marcador, el ganador en
// negritas.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import type { H2HResult, Team } from '../../../../data/types';

export function H2HRow({
  row,
  home,
  away,
  date,
  first,
}: {
  row: H2HResult;
  /** Local y visitante del partido de hoy, con el nombre ya listo para mostrar. */
  home: Team;
  away: Team;
  /** La fecha ya escrita («26 sep 2026»). */
  date: string;
  first?: boolean;
}) {
  const v = useV2();
  const winner = row.homeScore > row.awayScore ? 0 : row.awayScore > row.homeScore ? 1 : -1;
  const line = (team: Team, score: number, won: boolean) => (
    <View key={team.id} style={s.line}>
      <TeamLogo logo={team.logo} size={16} />
      <Text numberOfLines={1} style={[s.name, { color: won ? v.t1 : v.t3, fontWeight: won ? '700' : '400' }]}>{team.name}</Text>
      <Text style={[s.score, { color: won ? v.t1 : v.t3, fontWeight: won ? '800' : '600' }]}>{score}</Text>
    </View>
  );
  const mine = line(home, row.homeScore, winner === 0);
  const theirs = line(away, row.awayScore, winner === 1);
  return (
    <View style={[s.row, !first && { borderTopWidth: 1, borderTopColor: v.border2 }]}>
      <View style={s.when}>
        <Text style={[s.whenText, { color: v.t3 }]}>{date}</Text>
        {!!row.competition && <Text style={[s.whenText, { color: v.t3 }]}>{row.competition}</Text>}
      </View>
      <View style={s.teams}>
        {/* Arriba va el que fue local en aquel partido. */}
        {row.reversed ? theirs : mine}
        {row.reversed ? mine : theirs}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  when: { width: 74 },
  whenText: { fontSize: 11, fontWeight: '600', lineHeight: 13.75, fontVariant: ['tabular-nums'] },
  teams: { flex: 1, minWidth: 0, gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: { flex: 1, fontSize: 13, lineHeight: lh(13) },
  score: { fontSize: 13, lineHeight: lh(13), fontVariant: ['tabular-nums'] },
});
