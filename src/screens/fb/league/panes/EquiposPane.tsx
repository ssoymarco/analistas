// Pestaña Equipos del perfil de liga (`.fqtg` del prototipo): los equipos en
// tres columnas, por orden alfabético; los que sigues llevan su palomita.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { useV2 } from '../../../../theme/v2';
import { translateNationalTeam } from '../../../../utils/nationalTeams';
import type { LeagueTeam } from '../../../../hooks/useLeagueDetail';

export function EquiposPane({ teams, isFollowing, onPressTeam }: {
  teams: LeagueTeam[];
  isFollowing: (teamId: number) => boolean;
  onPressTeam: (team: { id: string; name: string; logo: string }) => void;
}) {
  const v = useV2();
  const list = teams
    .map(x => ({ ...x, shown: translateNationalTeam(x.name) }))
    .sort((a, b) => a.shown.localeCompare(b.shown));
  return (
    <View style={s.fqtg}>
      {list.map(team => {
        const on = isFollowing(team.id);
        return (
          <Pressable
            key={team.id}
            onPress={() => onPressTeam({ id: String(team.id), name: team.name, logo: team.logo })}
            accessibilityRole="button"
            accessibilityLabel={team.shown}
            style={[s.cell, { backgroundColor: v.card }]}
          >
            <TeamLogo logo={team.logo} size={40} />
            <Text numberOfLines={1} style={[s.name, { color: v.t1 }]}>{team.shown}</Text>
            {on && (
              <View style={[s.ck, { backgroundColor: v.brand }]}>
                <Text allowFontScaling={false} style={[s.ckText, { color: v.onBrand }]}>✓</Text>
              </View>
            )}
          </Pressable>
        );
      })}
      {/* Relleno para que la última fila conserve las tres columnas. */}
      {Array.from({ length: (3 - (list.length % 3)) % 3 }).map((_, i) => <View key={`f${i}`} style={s.fill} />)}
    </View>
  );
}

const s = StyleSheet.create({
  fqtg: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { flexGrow: 1, flexBasis: '30%', minWidth: 0, alignItems: 'center', gap: 7, paddingTop: 14, paddingHorizontal: 6, paddingBottom: 11, borderRadius: 14 },
  fill: { flexGrow: 1, flexBasis: '30%' },
  name: { maxWidth: '100%', fontSize: 11.5, fontWeight: '700', lineHeight: 16.675 },
  ck: { position: 'absolute', top: 6, right: 6, width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  ckText: { fontSize: 10, fontWeight: '900', lineHeight: 14.5 },
});
