// Renglones del partido de básquetbol: un partido entre los dos (`h2row` y
// `.h2` del prototipo) y la comparación de estadísticas de equipo (`.cmp`).
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import type { BkTeamRef } from '../../../../services/basketball/types';

export interface H2HItem {
  id: string;
  ts: number;
  home: BkTeamRef;
  away: BkTeamRef;
  /** null = por jugarse. */
  hs: number | null;
  as: number | null;
}

/** Un partido: fecha (y hora si falta), visitante arriba y local abajo, el ganador en negritas. */
export function H2HLine({
  item,
  first,
  date,
  time,
  onOpen,
}: {
  item: H2HItem;
  first?: boolean;
  date: string;
  time: string;
  /** Solo si el partido se puede abrir. */
  onOpen?: () => void;
}) {
  const v = useV2();
  const np = item.hs == null || item.as == null;
  const hw = !np && item.hs! > item.as!;
  const line = (team: BkTeamRef, score: number | null, w: boolean) => (
    <View style={s.ln}>
      <TeamLogo logo={team.logo} size={16} />
      <Text numberOfLines={1} style={[s.name, { color: w ? v.t1 : v.t3, fontWeight: w ? '700' : '400' }]}>{team.shortName || team.name}</Text>
      <Text style={[s.score, { color: w ? v.t1 : v.t3, fontWeight: w ? '800' : '600' }]}>{np ? '' : score}</Text>
    </View>
  );
  const body = (
    <>
      <View style={s.dd}>
        <Text style={[s.ddText, { color: v.t3 }]}>{date}</Text>
        {np && <Text style={[s.ddText, { color: v.t3 }]}>{time}</Text>}
      </View>
      <View style={s.mm}>
        {line(item.away, item.as, !hw && !np)}
        {line(item.home, item.hs, hw)}
      </View>
      {!!onOpen && <Text style={[s.chv, { color: v.t3 }]}>›</Text>}
    </>
  );
  const style = [s.h2, !first && { borderTopWidth: 1, borderTopColor: v.border2 }];
  return onOpen ? (
    <Pressable onPress={onOpen} accessibilityRole="button" style={style}>{body}</Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}

export interface CmpItem {
  key: string;
  label: string;
  /** Visitante (izquierda) y local. */
  av: string;
  bv: string;
  /** Porcentaje chico junto a la cifra (tiros). */
  as?: string;
  bs?: string;
  an: number;
  bn: number;
  /** Menos es mejor (pérdidas). */
  lowWins?: boolean;
}

/** Comparación de equipo: cifras arriba, la mejor en negritas, y la barra doble. */
export function CmpRows({ rows, colL, colR }: { rows: CmpItem[]; colL: string; colR: string }) {
  const v = useV2();
  return (
    <View style={s.cmp}>
      {rows.map(r => {
        const mx = Math.max(r.an, r.bn, 0.0001);
        const aB = r.lowWins ? r.an <= r.bn : r.an >= r.bn;
        const bB = r.lowWins ? r.bn <= r.an : r.bn >= r.an;
        const num = (on: boolean) => [s.num, on ? { color: v.t1 } : { color: v.t3, fontWeight: '600' as const }];
        return (
          <View key={r.key} style={s.r}>
            <View style={s.h}>
              <Text style={[num(aB), s.side]}>
                {r.av}
                {!!r.as && <Text style={[s.small, { color: v.t3 }]}> {r.as}</Text>}
              </Text>
              <Text style={[s.label, { color: v.t2 }]}>{r.label}</Text>
              <Text style={[num(bB), s.side, { textAlign: 'right' }]}>
                {!!r.bs && <Text style={[s.small, { color: v.t3 }]}>{r.bs} </Text>}
                {r.bv}
              </Text>
            </View>
            <View style={s.t}>
              <View style={[s.track, { backgroundColor: v.border, justifyContent: 'flex-end' }]}>
                <View style={[s.fill, { width: `${(r.an / mx) * 100}%`, backgroundColor: colL }, !aB && s.dim]} />
              </View>
              <View style={[s.track, { backgroundColor: v.border }]}>
                <View style={[s.fill, { width: `${(r.bn / mx) * 100}%`, backgroundColor: colR }, !bB && s.dim]} />
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  h2: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  dd: { width: 74 },
  ddText: { fontSize: 11, fontWeight: '600', lineHeight: 13.75, fontVariant: ['tabular-nums'] },
  mm: { flex: 1, minWidth: 0, gap: 3 },
  ln: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: { flex: 1, fontSize: 13, lineHeight: lh(13) },
  score: { fontSize: 13, lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  chv: { fontSize: 18, lineHeight: 18, marginLeft: 2 },
  cmp: { gap: 14 },
  r: { gap: 5 },
  h: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  side: { flex: 1 },
  num: { fontSize: 14, fontWeight: '800', lineHeight: lh(14), fontVariant: ['tabular-nums'] },
  small: { fontSize: 11, fontWeight: '600', lineHeight: lh(14) },
  label: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), textAlign: 'center' },
  t: { flexDirection: 'row', gap: 4 },
  track: { flex: 1, flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  dim: { opacity: 0.35 },
});
