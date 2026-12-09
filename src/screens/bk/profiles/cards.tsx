// Más piezas de los perfiles: la tarjeta del último y el próximo partido (`.mcard`),
// el «Ver tabla completa ›» (`.more`), la tabla chica de cifras (`table.qt`) y el
// renglón de jugador de la plantilla (`.prow`).
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import type { BkTeamRef } from '../../../services/basketball/types';
import { Av, Pc, TRow, st, type Col } from './parts';
import type { Item } from './model';
import { useDates } from './util';

/** Tarjeta de un partido: chip de la liga, fecha y los dos equipos con el marcador o «VS». */
export function MatchCard({ item, teams, league, onPress }: {
  item: Item; teams: Record<string, BkTeamRef>; league: string; onPress: () => void;
}) {
  const v = useV2();
  const { date, time } = useDates();
  const sched = item.state === 'sched';
  const side = (k: string) => (
    <View style={s.mt}>
      <TeamLogo logo={teams[k]?.logo ?? ''} size={40} />
      <Text numberOfLines={1} style={[s.mtB, { color: v.t1 }]}>{teams[k]?.shortName || teams[k]?.name || ''}</Text>
    </View>
  );
  return (
    <Pc onPress={onPress} style={s.mcard}>
      <View style={s.mtop}>
        <View style={[s.chip, { backgroundColor: v.accentDim }]}>
          <Text allowFontScaling={false} style={[s.chipText, { color: v.accent }]}>{`🏀 ${league}`}</Text>
        </View>
        <Text style={[s.mtopText, { color: v.t3 }]}>{`${date(item.timestamp)}${sched ? ` · ${time(item.timestamp)}` : ''}`}</Text>
      </View>
      <View style={s.mrow2}>
        {side(item.L)}
        {sched ? (
          <Text allowFontScaling={false} style={[s.vs, { color: v.t1 }]}>VS</Text>
        ) : (
          <View style={s.msc}>
            <Text allowFontScaling={false} style={[s.mscB, { color: v.t1 }]}>{item.ls ?? 0}</Text>
            <Text allowFontScaling={false} style={[s.mscI, { color: v.t3 }]}>–</Text>
            <Text allowFontScaling={false} style={[s.mscB, { color: v.t1 }]}>{item.rs ?? 0}</Text>
          </View>
        )}
        {side(item.R)}
      </View>
    </Pc>
  );
}

/** «Ver tabla completa ›» al pie de una tarjeta. */
export function More({ children }: { children: string }) {
  const v = useV2();
  return (
    <View style={[s.more, { borderTopColor: v.border2 }]}>
      <Text style={[s.moreText, { color: v.accent }]}>{children}</Text>
    </View>
  );
}

/**
 * Tabla chica de cifras (`table.qt`): encabezado y filas; la primera columna es el
 * nombre de la fila. `df` es la fila de diferencias (en negritas, la mejor en verde
 * y la peor en rojo con `tone`).
 */
export function QTable({ head, rows, first = 2, firstW, strong = [] }: {
  head: string[];
  rows: { cells: React.ReactNode[]; df?: boolean; tone?: ('up' | 'dn' | null)[]; onPress?: () => void }[];
  first?: number;
  firstW?: number;
  /** Columnas en negritas (`td.s`). */
  strong?: number[];
}) {
  const v = useV2();
  const cols: Col[] = head.map((_, i) => (i === 0 ? (firstW ? { w: firstW, left: true } : { flex: first, left: true }) : { flex: 1 }));
  return (
    <View>
      <TRow cols={cols} style={s.qth}>
        {head.map((h, i) => <Text key={i} style={[st.th, s.pad, { color: v.t3 }]}>{h}</Text>)}
      </TRow>
      {rows.map((r, n) => (
        <TRow key={n} cols={cols} line style={s.qtd} onPress={r.onPress}>
          {r.cells.map((c, i) => {
            if (typeof c !== 'string' && typeof c !== 'number') return <React.Fragment key={i}>{c}</React.Fragment>;
            const tone = r.tone?.[i];
            const bold = strong.includes(i);
            const color = i === 0 ? v.t3 : tone === 'up' ? v.emerald : tone === 'dn' ? v.live : r.df || bold ? v.t1 : v.t2;
            return (
              <Text
                key={i}
                numberOfLines={1}
                style={[st.td, s.pad, { color }, (r.df || bold) && { fontWeight: i === 0 ? '600' : '800' }]}
              >
                {c}
              </Text>
            );
          })}
        </TRow>
      ))}
    </View>
  );
}

/** Renglón de un jugador de la plantilla: iniciales, nombre, país y cuatro cifras. */
export function PRow({ av, pid, name, sub, cells, onPress }: { av: string; pid?: string; name: string; sub: string; cells: string[]; onPress: () => void }) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[s.prow, { borderTopColor: v.border2 }]}>
      <Av text={av} pid={pid} />
      <View style={s.tx}>
        <Text numberOfLines={1} style={[s.txB, { color: v.t1 }]}>{name}</Text>
        <Text numberOfLines={1} style={[s.txSmall, { color: v.t3 }]}>{sub}</Text>
      </View>
      {cells.map((c, i) => (
        <Text key={i} allowFontScaling={false} style={[st.td, s.c, { color: i === 1 ? v.t1 : v.t2 }, i === 1 && { fontWeight: '800' }]}>{c}</Text>
      ))}
    </Pressable>
  );
}

/** Encabezados de las columnas de la plantilla (`.hc`). */
export function Hc({ children }: { children: string }) {
  const v = useV2();
  return <Text allowFontScaling={false} style={[s.hc, { color: v.t3 }]}>{children}</Text>;
}

/** Texto suelto dentro del cuerpo de una tarjeta («Sin partidos próximos»). */
export function Plain({ children }: { children: string }) {
  const v = useV2();
  return <Text style={[s.plain, { color: v.t1 }]}>{children}</Text>;
}

export function useLeagueChip(leagueId: string) {
  const { t } = useTranslation();
  return t(`bkp.league.${leagueId}`, { defaultValue: 'NBA' });
}

const s = StyleSheet.create({
  mcard: { padding: 12 },
  mtop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mtopText: { fontSize: 11, lineHeight: lh(11) },
  chip: { borderRadius: 6, paddingVertical: 3, paddingHorizontal: 8 },
  chipText: { fontSize: 10, fontWeight: '700', lineHeight: lh(10) },
  mrow2: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  mt: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6 },
  mtB: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  msc: { flexDirection: 'row', alignItems: 'center' },
  mscB: { ...scoreFont(28, '800'), lineHeight: 40.6 },
  mscI: { fontSize: 22, fontWeight: '300', lineHeight: lh(22), marginHorizontal: 6 },
  vs: { ...scoreFont(18, '800'), lineHeight: lh(18) },
  more: { paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: 1 },
  moreText: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  qth: { paddingTop: 4, paddingBottom: 6, paddingHorizontal: 0 },
  qtd: { paddingVertical: 8 },
  pad: { paddingHorizontal: 4 },
  prow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, paddingHorizontal: 14, borderTopWidth: 1 },
  tx: { flex: 1, minWidth: 0 },
  txB: { fontSize: 15, fontWeight: '700', lineHeight: lh(15) },
  txSmall: { fontSize: 12, lineHeight: lh(12) },
  c: { width: 34, textAlign: 'right' },
  hc: { width: 31, textAlign: 'right', fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },
  plain: { fontSize: 14, lineHeight: lh(14) },
});
