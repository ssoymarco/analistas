// Tabla de posiciones de la NFL (`standRows()` y `.st-t.nft` del prototipo):
// lugar, equipo, ganados, perdidos, empates, porcentaje, diferencia de puntos
// y racha. En la conferencia, las zonas 1–4 (campeones de división) y 5–7
// (comodines) con la raya después del séptimo.
//
// En el prototipo la tabla se reparte sola (`table-layout:auto`): cada columna
// mide lo que su cifra más ancha más 5 px por lado y el equipo se queda con el
// resto. Aquí se calcula igual, con el ancho de cada carácter de Geist.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import type { NflStandingRow } from '../../../../services/nfl/types';
import { pctOf } from '../model';

/** Ancho de una cifra a 12.5 px (números tabulares de Geist). */
const charW = (c: string, bold: boolean) =>
  (/[0-9]/.test(c) ? 7.5 : c === '.' ? 3 : c === '+' ? 8.5 : c === '-' || c === '−' ? 5 : 8) * (bold ? 1.03 : 1);
const textW = (s: string, bold = false) => [...s].reduce((n, c) => n + charW(c, bold), 0);
/** Encabezados a 10 px en negrita. */
const headW = (s: string) => s.length * 4.8;

const pctText = (r: NflStandingRow) => pctOf(r).toFixed(3).replace(/^0/, '');
const difOf = (r: NflStandingRow) => r.pointsFor - r.pointsAgainst;
/** «G7» / «P2» / «E1»: el proveedor ya la da en letras de la app. */
const stkOf = (r: NflStandingRow) => (r.streak && /^[GPE]/.test(r.streak) ? r.streak : null);

export function StandTable({
  rows,
  highlight,
  seeds,
  labels,
  onTeam,
}: {
  rows: NflStandingRow[];
  highlight: string[];
  /** Tabla de la conferencia: zonas y raya del séptimo. */
  seeds: boolean;
  /** Encabezados ya traducidos: #, Equipo, G, P, E, %, DIF y Racha; y la letra de ganado, perdido y empatado de la racha. */
  labels: { pos: string; team: string; cols: string[]; res: { G: string; P: string; E: string } };
  onTeam: (teamId: string) => void;
}) {
  const v = useV2();
  const vals = rows.map(r => {
    const d = difOf(r);
    const k = stkOf(r);
    return [String(r.won), String(r.lost), String(r.ties), pctText(r), `${d > 0 ? '+' : ''}${d}`, k ? `${labels.res[k[0] as 'G' | 'P' | 'E']}${k.slice(1)}` : '—'];
  });
  const widths = labels.cols.map((h, i) =>
    // La última lleva 12 px a la derecha (`td:last-child`).
    Math.ceil(Math.max(headW(h), ...vals.map(x => textW(x[i], i >= 4))) + (i === labels.cols.length - 1 ? 17 : 10)),
  );
  const last = labels.cols.length - 1;
  const posW = Math.ceil(Math.max(headW(labels.pos), ...rows.map((_, n) => textW(String(n + 1), true))) + 13);

  return (
    <View style={[s.st, { backgroundColor: v.card }]}>
      <View style={[s.tr, { borderBottomColor: v.border }]}>
        <Text style={[s.th, { width: posW, paddingLeft: 8, color: v.t3, textAlign: 'center' }]}>{labels.pos}</Text>
        <Text style={[s.th, s.c2, { color: v.t3, textAlign: 'left' }]}>{labels.team}</Text>
        {labels.cols.map((h, i) => (
          <Text key={i} numberOfLines={1} style={[s.th, { width: widths[i], color: v.t3 }, i === last && s.last]}>{h}</Text>
        ))}
      </View>
      {rows.map((r, n) => {
        const me = highlight.includes(r.teamId);
        const z = seeds ? (n < 4 ? v.emerald : n < 7 ? v.accent : null) : null;
        const cut = seeds && n === 6;
        const lastRow = n === rows.length - 1;
        const d = difOf(r);
        const stk = stkOf(r);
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
            <View style={[s.c1, { width: posW }]}>
              {!!z && <View style={[s.zone, { backgroundColor: z }]} />}
              <Text style={[s.td, s.pos, { color: v.t3 }]}>{n + 1}</Text>
            </View>
            <View style={[s.c2, s.tn]}>
              <TeamLogo logo={r.team.logo} size={20} />
              <Text numberOfLines={1} style={[s.tnText, { color: v.t1, fontWeight: me ? '800' : '600' }]}>
                {r.team.shortName || r.team.name}
              </Text>
            </View>
            {vals[n].map((txt, i) => {
              const up = i === 4 ? d >= 0 : i === 5 && !!stk && stk[0] === 'G';
              const dn = i === 4 ? d < 0 : i === 5 && !!stk && stk[0] === 'P';
              return (
                <Text
                  key={i}
                  numberOfLines={1}
                  style={[
                    s.td,
                    { width: widths[i], color: v.t2 },
                    i === last && s.last,
                    up && { color: v.emerald, fontWeight: '700' },
                    dn && { color: v.live, fontWeight: '700' },
                  ]}
                >
                  {txt}
                </Text>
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
  tr: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, paddingRight: 0 },
  c1: { alignSelf: 'stretch', justifyContent: 'center' },
  c2: { flex: 1, minWidth: 0 },
  th: { paddingTop: 9, paddingHorizontal: 5, paddingBottom: 7, fontSize: 10, fontWeight: '700', lineHeight: lh(10), textAlign: 'right' },
  td: { paddingVertical: 9, paddingHorizontal: 5, fontSize: 12.5, lineHeight: lh(12.5), textAlign: 'right', fontVariant: ['tabular-nums'] },
  pos: { textAlign: 'center', fontWeight: '700', paddingLeft: 8 },
  zone: { position: 'absolute', left: 0, top: 4, bottom: 4, width: 3, borderTopRightRadius: 3, borderBottomRightRadius: 3 },
  tn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 5, paddingVertical: 9 },
  last: { paddingRight: 12 },
  tnText: { fontSize: 12.5, lineHeight: lh(12.5), flexShrink: 1 },
});
