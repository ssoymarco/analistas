// Marcador por cuartos bajo el encabezado (`lineScore()` y `.ls` del
// prototipo): una columna por cuarto (al menos cuatro; el tiempo extra va
// junto en «TE»), el total y, al terminar, el perdedor atenuado.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import type { NflView } from '../model';

export function LineScore({ view }: { view: NflView }) {
  const v = useV2();
  const { t } = useTranslation();
  const cols = Math.max(4, view.lq.length, view.rq.length);
  const final = view.status === 'final';
  const sum = (q: number[]) => q.slice(0, view.periods).reduce((a, b) => a + (b || 0), 0);
  const head = Array.from({ length: cols }, (_, c) => (c < 4 ? String(c + 1) : t('nflm.ot')));
  const row = (team: NflView['L'], q: number[], oq: number[], win: boolean) => (
    <View style={s.tr}>
      <View style={s.tn}>
        <TeamLogo logo={team.logo} size={17} />
        <Text numberOfLines={1} style={[s.tnText, { color: v.t2 }]}>{team.code}</Text>
      </View>
      {Array.from({ length: cols }, (_, c) => {
        const played = c < view.periods && q[c] != null;
        const hi = played && q[c] > (oq[c] ?? 0);
        return (
          <Text key={c} style={[s.td, { color: hi ? v.t1 : v.t3 }, hi && { fontWeight: '700' }]}>
            {played ? q[c] : '–'}
          </Text>
        );
      })}
      <Text style={[s.td, s.tot, { color: final && !win ? v.t3 : v.t1 }]}>{sum(q)}</Text>
    </View>
  );
  return (
    <View style={[s.ls, { backgroundColor: v.card }]}>
      <View style={s.tr}>
        <View style={s.tn} />
        {head.map((h, c) => (
          <Text key={c} style={[s.th, { color: v.t3 }]}>{h}</Text>
        ))}
        <Text style={[s.th, s.totW, { color: v.t3 }]}>{t('nflm.total')}</Text>
      </View>
      {row(view.L, view.lq, view.rq, view.ls > view.rs)}
      {row(view.R, view.rq, view.lq, view.rs > view.ls)}
    </View>
  );
}

const s = StyleSheet.create({
  ls: { marginHorizontal: 16, marginBottom: 12, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  tr: { flexDirection: 'row', alignItems: 'center' },
  tn: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 5 },
  tnText: { fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
  th: { width: 34, paddingVertical: 3, fontSize: 10, fontWeight: '700', lineHeight: lh(10), textAlign: 'center' },
  td: { width: 34, paddingVertical: 5, fontSize: 12.5, lineHeight: lh(12.5), textAlign: 'center', fontVariant: ['tabular-nums'] },
  tot: { width: 42, fontSize: 13.5, lineHeight: lh(13.5), fontWeight: '800' },
  totW: { width: 42 },
});
