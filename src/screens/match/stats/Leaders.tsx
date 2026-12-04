// «Quién hizo más» (`.fbld` del prototipo): el jugador que más hizo en cada
// rubro, con el escudo de su equipo y su cifra. El rubro sin datos no sale.
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Text } from '../../../ui/Text';
import { Blk } from '../../../ui/v2/Blk';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../theme/v2';
import type { Match, MatchDetail, PlayerRating } from '../../../data/types';
import type { PartidosStackParamList } from '../../../navigation/AppNavigator';

type Key = 'shots' | 'keyPasses' | 'duelsWon' | 'tackles' | 'saves';
interface Row { key: Key; label: string; side: 'home' | 'away'; player: PlayerRating; value: number }

/** El primero de cada rubro entre los dos equipos (a igual cifra, el mejor calificado). */
export function leaderRows(detail: MatchDetail | null, label: (k: Key) => string): Row[] {
  if (!detail) return [];
  const all = [
    ...detail.homePlayerRatings.map(player => ({ side: 'home' as const, player })),
    ...detail.awayPlayerRatings.map(player => ({ side: 'away' as const, player })),
  ];
  if (!all.length) return [];
  const keys: Key[] = ['shots', 'keyPasses', 'duelsWon', 'tackles', 'saves'];
  const out: Row[] = [];
  for (const key of keys) {
    const top = [...all].sort((a, b) => (b.player[key] || 0) - (a.player[key] || 0) || (b.player.rating || 0) - (a.player.rating || 0))[0];
    const value = top?.player[key] || 0;
    if (top && value > 0) out.push({ key, label: label(key), side: top.side, player: top.player, value });
  }
  return out;
}

export function Leaders({ match, detail }: { match: Match; detail: MatchDetail | null }) {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const rows = leaderRows(detail, k => t(`mx.stats.lead.${k}`));
  if (!detail || !rows.length) return null;

  // El jugador se abre si aparece en la alineación (de ahí sale su ficha).
  const open = (r: Row) => {
    const team = r.side === 'home' ? match.homeTeam : match.awayTeam;
    const lineup = r.side === 'home' ? detail.homeLineup : detail.awayLineup;
    const found = [...(lineup?.starters ?? []), ...(lineup?.bench ?? [])].find(p => p.name === r.player.name);
    const id = found ? parseInt(found.id, 10) : NaN;
    if (!found || isNaN(id) || id <= 0) return;
    navigation.push('PlayerDetail', { playerId: id, playerName: found.name, teamName: team.name, teamLogo: team.logo, jerseyNumber: found.number || undefined });
  };

  return (
    <Blk title={t('mx.stats.leaders')}>
      {rows.map((r, i) => (
        <Pressable
          key={r.key}
          onPress={() => open(r)}
          accessibilityRole="button"
          style={[s.fbld, i === 0 ? { paddingTop: 0 } : { borderTopWidth: 1, borderTopColor: v.border2 }]}
        >
          <Text numberOfLines={1} style={[s.k, { color: v.t3 }]}>{r.label}</Text>
          <TeamLogo logo={(r.side === 'home' ? match.homeTeam : match.awayTeam).logo} size={17} />
          <Text numberOfLines={1} style={[s.name, { color: v.t1 }]}>{r.player.name}</Text>
          <Text style={[s.value, { color: v.t1 }]}>{r.value}</Text>
        </Pressable>
      ))}
    </Blk>
  );
}

const s = StyleSheet.create({
  fbld: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9 },
  k: { width: 104, fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  name: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  value: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
});
