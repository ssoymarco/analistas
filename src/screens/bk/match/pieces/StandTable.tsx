// Tabla de posiciones de básquetbol (`standTable()` y `.st-t` del prototipo):
// lugar, equipo, ganados, perdidos, porcentaje, juegos de diferencia, últimos
// 10 y racha. Con zonas: 1–6 playoffs directo y 7–10 Play-In, con su raya.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import type { BkStandingRow } from '../../../../services/basketball/types';

const COLS = [
  { key: 'w', label: 'G', w: 27 },
  { key: 'l', label: 'P', w: 27 },
  { key: 'pct', label: '%', w: 38 },
  { key: 'gb', label: 'JD', w: 27 },
  { key: 'l10', label: 'Ú10', w: 36 },
  // Sin ancho en el prototipo (col.cr no tiene regla): reparte el espacio libre con la columna del equipo.
  { key: 'stk', label: 'Racha', w: 0 },
] as const;
const width = (w: number) => (w ? { width: w } : s.auto);

export function StandTable({
  rows,
  highlight,
  zones,
  labels,
  onTeam,
}: {
  rows: BkStandingRow[];
  highlight: string[];
  zones: boolean;
  /** Encabezados ya traducidos: #, Equipo y los de cada columna. */
  labels: { pos: string; team: string; cols: string[] };
  onTeam: (teamId: string) => void;
}) {
  const v = useV2();
  const val = (r: BkStandingRow, k: (typeof COLS)[number]['key']): string => {
    switch (k) {
      case 'w': return String(r.won);
      case 'l': return String(r.lost);
      case 'pct': return r.pct.toFixed(3).replace(/^0/, '');
      case 'gb': return r.gamesBehind ? String(r.gamesBehind) : '—';
      case 'l10': return r.last10 ? `${r.last10[0]}-${r.last10[1]}` : '—';
      default: return r.streak ?? '—';
    }
  };
  return (
    <View style={[s.st, { backgroundColor: v.card }]}>
      <View style={[s.tr, { borderBottomColor: v.border }]}>
        <Text style={[s.th, s.c1, { color: v.t3, textAlign: 'right' }]}>{labels.pos}</Text>
        <Text style={[s.th, s.c2, { color: v.t3, textAlign: 'left' }]}>{labels.team}</Text>
        {COLS.map((c, i) => (
          <Text key={c.key} style={[s.th, width(c.w), { color: v.t3 }, i === COLS.length - 1 && s.last]}>{labels.cols[i]}</Text>
        ))}
      </View>
      {rows.map((r, n) => {
        const me = highlight.includes(r.teamId);
        const z = zones ? (n < 6 ? v.emerald : n < 10 ? v.accent : null) : null;
        const cut = zones && (n === 5 || n === 9);
        const lastRow = n === rows.length - 1;
        return (
          <Pressable
            key={r.teamId}
            onPress={() => onTeam(r.teamId)}
            accessibilityRole="button"
            style={[
              s.tr,
              cut ? { borderBottomWidth: 1.5, borderStyle: 'dashed', borderBottomColor: v.t3 } : { borderBottomColor: v.border2 },
              lastRow && !cut && { borderBottomWidth: 0 },
              me && { backgroundColor: v.emeraldDim },
            ]}
          >
            <View style={s.c1}>
              {!!z && <View style={[s.zone, { backgroundColor: z }]} />}
              <Text style={[s.td, s.pos, { color: v.t3 }]}>{n + 1}</Text>
            </View>
            <View style={[s.c2, s.tn]}>
              <TeamLogo logo={r.team.logo} size={20} />
              <Text numberOfLines={1} style={[s.tnText, { color: v.t1, fontWeight: me ? '800' : '600' }]}>{r.team.shortName || r.team.name}</Text>
            </View>
            {COLS.map((c, i) => {
              const txt = val(r, c.key);
              const stk = c.key === 'stk' && txt !== '—';
              return (
                // Como en el prototipo, una cifra más ancha que su columna se sale por la derecha en vez de cortarse.
                <View key={c.key} style={[s.cell, width(c.w), i === COLS.length - 1 && s.last]}>
                  <Text
                    style={[
                      s.td,
                      s.inCell,
                      c.w ? { minWidth: c.w - 3 - (i === COLS.length - 1 ? 12 : 3) } : s.auto,
                      { color: v.t2 },
                      stk && { color: txt[0] === 'G' ? v.emerald : v.live, fontWeight: '700' },
                    ]}
                  >
                    {txt}
                  </Text>
                </View>
              );
            })}
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  st: { borderRadius: 14, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  c1: { width: 30, alignSelf: 'stretch', justifyContent: 'center' },
  c2: { flex: 1, minWidth: 0 },
  th: { paddingTop: 9, paddingHorizontal: 4, paddingBottom: 7, fontSize: 10, fontWeight: '700', lineHeight: lh(10), textAlign: 'right' },
  td: { paddingVertical: 9, paddingHorizontal: 3, fontSize: 12.5, lineHeight: lh(12.5), textAlign: 'right', fontVariant: ['tabular-nums'] },
  pos: { textAlign: 'center', fontWeight: '700' },
  zone: { position: 'absolute', left: 0, top: 4, bottom: 4, width: 3, borderTopRightRadius: 3, borderBottomRightRadius: 3 },
  tn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 3, paddingVertical: 9 },
  auto: { flex: 1, minWidth: 0 },
  cell: { flexDirection: 'row', paddingHorizontal: 3, overflow: 'visible' },
  inCell: { paddingHorizontal: 0, flexShrink: 0 },
  tnText: { fontSize: 12.5, lineHeight: lh(12.5), flexShrink: 1 },
  last: { paddingRight: 12 },
});
