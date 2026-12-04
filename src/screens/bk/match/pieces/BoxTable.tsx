// Estadísticas por jugador de un equipo (`.bx` de `paneJugadores` del
// prototipo): titulares y banca, o todos ordenados por la columna que se toque;
// doble-doble y triple-doble bajo el nombre y el renglón «Equipo» al final.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import type { BkPlayerLine } from '../../../../services/basketball/types';

export type BoxSort = 'def' | 'sec' | 'pts' | 'reb' | 'ast' | 'fgm' | 'tpm' | 'ftm';

type Col = { key: Exclude<BoxSort, 'def'>; label: string; kind: 'cs' | 'cf' | 'cw' };
const COLS: Col[] = [
  { key: 'sec', label: 'bkm.colMin', kind: 'cs' },
  { key: 'pts', label: 'bkm.colPts', kind: 'cs' },
  { key: 'reb', label: 'bkm.colReb', kind: 'cs' },
  { key: 'ast', label: 'bkm.colAst', kind: 'cs' },
  { key: 'fgm', label: 'bkm.colFg', kind: 'cf' },
  { key: 'tpm', label: 'bkm.col3p', kind: 'cw' },
  { key: 'ftm', label: 'bkm.colFt', kind: 'cw' },
];
/** Anchos de columna del prototipo (.bx col): más ancha la de tiros de campo cuando trae intentados (.wfg). */
const WIDTH = { plain: { cs: 27, cf: 29, cw: 42 }, wfg: { cs: 26, cf: 46, cw: 38 } };

/** Tiros de campo = dobles + triples (el proveedor los da separados). */
const fgm = (p: BkPlayerLine) => (p.fg2m ?? 0) + p.tpm;
const fga = (p: BkPlayerLine) => (p.fg2a ?? 0) + p.tpa;
const sortVal = (p: BkPlayerLine, k: Exclude<BoxSort, 'def'>) => (k === 'fgm' ? fgm(p) : p[k]);

export function BoxTable({
  players,
  starters,
  sort,
  onSort,
  onPlayer,
}: {
  players: BkPlayerLine[];
  /** Hay titulares marcados: el orden de siempre los separa de la banca. */
  starters: boolean;
  sort: BoxSort;
  onSort: (s: BoxSort) => void;
  onPlayer: (id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const W = WIDTH[players.some(p => p.fg2a != null) ? 'wfg' : 'plain'];
  // Como en la tabla del prototipo, una cifra más ancha que su columna no se corta: se sale por la derecha.
  const inner = (c: Col, i: number) => ({ minWidth: W[c.kind] - 4 - (i === COLS.length - 1 ? 12 : 4) });
  const box = (c: Col, i: number, text: string, style: object) => (
    <View key={c.key} style={[s.cell, { width: W[c.kind] }, i === COLS.length - 1 && s.lastCell]}>
      <Text style={[s.td, s.inCell, inner(c, i), style]}>{text}</Text>
    </View>
  );

  const cell = (p: BkPlayerLine, k: Exclude<BoxSort, 'def'>): string =>
    k === 'sec' ? String(Math.round(p.sec / 60))
      : k === 'fgm' ? (p.fg2a == null ? String(fgm(p)) : `${fgm(p)}-${fga(p)}`)
        : k === 'tpm' ? `${p.tpm}-${p.tpa}`
          : k === 'ftm' ? `${p.ftm}-${p.fta}`
            : String(p[k]);

  const row = (p: BkPlayerLine) => {
    const dd = [p.pts, p.reb, p.ast].filter(x => x >= 10).length;
    return (
      <Pressable key={p.id} onPress={() => onPlayer(p.id)} accessibilityRole="button" style={[s.tr, { borderBottomColor: v.border2 }]}>
        <View style={s.nm}>
          <Text numberOfLines={1} style={[s.td, s.first, { color: v.t1, fontWeight: '600' }]}>{p.name}</Text>
          {dd >= 2 && (
            <View style={[s.tag, { backgroundColor: v.emeraldDim }]}>
              <Text style={[s.tagText, { color: v.emerald }]}>{t(dd === 3 ? 'bkm.tripleDouble' : 'bkm.doubleDouble')}</Text>
            </View>
          )}
        </View>
        {COLS.map((c, i) => box(c, i, cell(p, c.key), [
          { color: v.t2 },
          c.key === 'pts' && { color: v.t1, fontWeight: '800' },
          sort === c.key && { color: v.t1, fontWeight: '700' },
        ]))}
      </Pressable>
    );
  };

  const grp = (label: string) => (
    <View key={label} style={[s.grp, { backgroundColor: v.surface, borderBottomColor: v.border2 }]}>
      <Text style={[s.grpText, { color: v.t3 }]}>{label}</Text>
    </View>
  );

  let body: React.ReactNode[];
  if (sort === 'def' && starters) {
    body = [
      grp(t('bkm.starters')),
      ...players.filter(p => p.starter).map(row),
      grp(t('bkm.bench')),
      ...players.filter(p => !p.starter).map(row),
    ];
  } else {
    const k = sort === 'def' ? 'sec' : sort;
    body = [...players].sort((a, b) => sortVal(b, k) - sortVal(a, k)).map(row);
  }

  const tot = (f: (p: BkPlayerLine) => number) => players.reduce((a, p) => a + f(p), 0);
  const fgKnown = players.every(p => p.fg2a != null);
  const totals = ['', String(tot(p => p.pts)), String(tot(p => p.reb)), String(tot(p => p.ast)),
    fgKnown ? `${tot(fgm)}-${tot(fga)}` : String(tot(fgm)), `${tot(p => p.tpm)}-${tot(p => p.tpa)}`, `${tot(p => p.ftm)}-${tot(p => p.fta)}`];

  return (
    <View style={[s.bx, { backgroundColor: v.card }]}>
      <View style={[s.tr, { borderBottomColor: v.border }]}>
        <Pressable style={s.nm} onPress={() => onSort('def')} accessibilityRole="button">
          <Text style={[s.th, s.first, { color: v.t3, textAlign: 'left' }]}>{sort === 'def' ? t('bkm.player') : `${t('bkm.player')} ↺`}</Text>
        </Pressable>
        {COLS.map((c, i) => (
          <Pressable key={c.key} onPress={() => onSort(c.key)} accessibilityRole="button" style={[s.cell, { width: W[c.kind] }, i === COLS.length - 1 && s.lastCell]}>
            <Text style={[s.th, s.inCell, inner(c, i), { color: sort === c.key ? v.emerald : v.t3 }]}>{t(c.label)}</Text>
          </Pressable>
        ))}
      </View>
      {body}
      <View style={[s.tr, s.totr]}>
        <View style={s.nm}>
          <Text style={[s.td, s.first, { color: v.t1, fontWeight: '800' }]}>{t('bkm.team')}</Text>
        </View>
        {COLS.map((c, i) => box(c, i, totals[i], [{ color: v.t1, fontWeight: '800' }, i >= COLS.length - 2 && s.tight]))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bx: { borderRadius: 14, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  totr: { borderBottomWidth: 0 },
  nm: { flex: 1, minWidth: 0, paddingLeft: 14, paddingRight: 4 },
  first: { paddingLeft: 0, paddingRight: 0, textAlign: 'left' },
  th: { paddingTop: 10, paddingHorizontal: 4, paddingBottom: 8, fontSize: 10, fontWeight: '700', lineHeight: lh(10), textAlign: 'right' },
  td: { paddingVertical: 9, paddingHorizontal: 4, fontSize: 12, lineHeight: lh(12), textAlign: 'right', fontVariant: ['tabular-nums'] },
  cell: { flexDirection: 'row', paddingHorizontal: 4, overflow: 'visible' },
  lastCell: { paddingRight: 12 },
  inCell: { paddingHorizontal: 0, flexShrink: 0 },
  tight: { fontSize: 11.5, letterSpacing: -0.23 },
  tag: { alignSelf: 'flex-start', marginTop: -6, marginBottom: 6, paddingVertical: 1, paddingHorizontal: 5, borderRadius: 5 },
  tagText: { fontSize: 8.5, fontWeight: '800', lineHeight: lh(8.5), letterSpacing: 0.43 },
  grp: { paddingVertical: 6, paddingHorizontal: 14, borderBottomWidth: 1 },
  grpText: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), letterSpacing: 0.7, textTransform: 'uppercase' },
});
