// Tablas de posiciones del básquetbol (`standTable()` y `table.mini` del módulo NBA):
// la angosta (# Equipo G P % JD Ú10 Racha), la ancha que se desliza con número y
// equipo fijos (más Casa, Visita, PF, PC y DIF), la mini del Resumen del equipo y
// los renglones de la carrera a playoffs (`.rrow`, `.race`, `.rt`).
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { DashLine } from './parts';
import { f1, pct3, type RaceKind } from './model';

export interface StRow {
  teamId: string;
  logo: string;
  name: string;
  w: number;
  l: number;
  pct: number;
  /** Juegos de diferencia con el líder (0 = «—»). */
  gb: number;
  n: number;
  home?: [number, number];
  away?: [number, number];
  /** Puntos a favor y en contra (totales). */
  pf?: number;
  pa?: number;
  l10?: [number, number] | null;
  streak?: string | null;
}

export type Zone = 'z1' | 'z2' | null;

interface Props {
  rows: StRow[];
  highlight?: string[];
  zone?: (n: number) => Zone;
  cut?: (n: number) => boolean;
  onPressTeam?: (teamId: string) => void;
  /** Etiquetas de las columnas. */
  h: Record<'pos' | 'team' | 'w' | 'l' | 'pct' | 'gb' | 'home' | 'away' | 'pf' | 'pa' | 'dif' | 'l10' | 'streak', string>;
}

const ROW_H = 39;
const HEAD_H = 31;
const gbText = (x: number) => (x ? String(x) : '—');
const rec = (x?: [number, number] | null) => (x ? `${x[0]}-${x[1]}` : '—');

function Streak({ s }: { s?: string | null }) {
  const v = useV2();
  if (!s) return <Text style={[t.td, { color: v.t2 }]}>—</Text>;
  return <Text style={[t.td, { color: s[0] === 'G' ? v.emerald : v.live, fontWeight: '700' }]}>{s}</Text>;
}

/** Celda del número con la rayita de zona. */
function PosCell({ n, zone, width }: { n: number; zone: Zone; width: number }) {
  const v = useV2();
  return (
    <View style={[t.cell, { width, alignItems: 'center' }]}>
      {!!zone && <View style={[t.zone, { backgroundColor: zone === 'z1' ? v.emerald : v.accent }]} />}
      <Text style={[t.td, { color: v.t3, fontWeight: '700' }]}>{n + 1}</Text>
    </View>
  );
}

function TeamCell({ r, me, flex, width, pad }: { r: StRow; me: boolean; flex?: boolean; width?: number; pad?: number }) {
  const v = useV2();
  return (
    <View style={[t.cell, t.tn, flex ? { flex: 1, minWidth: 0 } : { width }, pad != null && { paddingHorizontal: pad }]}>
      <TeamLogo logo={r.logo} size={20} />
      <Text numberOfLines={1} style={[t.td, t.tnText, { color: v.t1, fontWeight: me ? '800' : '600' }]}>{r.name}</Text>
    </View>
  );
}

/** Tabla angosta (la de la pestaña Tabla del equipo). */
export function StandTable({ rows, highlight = [], zone = () => null, cut = () => false, onPressTeam, h }: Props) {
  const v = useV2();
  const cols: [string, number | 'flex'][] = [['w', 27], ['l', 27], ['pct', 38], ['gb', 27], ['l10', 36], ['streak', 'flex']];
  const cell = (r: StRow, k: string) =>
    k === 'w' ? String(r.w) : k === 'l' ? String(r.l) : k === 'pct' ? pct3(r.pct) : k === 'gb' ? gbText(r.gb) : k === 'l10' ? rec(r.l10) : '';
  return (
    <View style={[t.card, { backgroundColor: v.card }]}>
      <View style={[t.row, t.head, { borderBottomColor: v.border }]}>
        <View style={[t.cell, { width: 30, alignItems: 'center' }]}><Text style={[t.th, { color: v.t3 }]}>{h.pos}</Text></View>
        <View style={[t.cell, { flex: 1, paddingHorizontal: 4 }]}><Text style={[t.th, { color: v.t3 }]}>{h.team}</Text></View>
        {cols.map(([k, w]) => (
          <View key={k} style={[t.cell, t.right, w === 'flex' ? { flex: 1, paddingRight: 12 } : { width: w, paddingHorizontal: 4 }]}>
            <Text style={[t.th, { color: v.t3 }]}>{h[k as keyof Props['h']]}</Text>
          </View>
        ))}
      </View>
      {rows.map((r, n) => {
        const me = highlight.includes(r.teamId), last = n === rows.length - 1, isCut = cut(n);
        return (
          <Pressable
            key={r.teamId}
            onPress={() => onPressTeam?.(r.teamId)}
            accessibilityRole="button"
            style={[t.row, { height: ROW_H }, !last && !isCut && { borderBottomWidth: 1, borderBottomColor: v.border2 }, me && { backgroundColor: v.emeraldDim }]}
          >
            <PosCell n={n} zone={zone(n)} width={30} />
            <TeamCell r={r} me={me} flex />
            {cols.map(([k, w]) => (
              <View key={k} style={[t.cell, t.right, w === 'flex' ? { flex: 1, paddingRight: 12 } : { width: w, paddingHorizontal: 3 }]}>
                {k === 'streak' ? <Streak s={r.streak} /> : <Text style={[t.td, { color: v.t2 }]}>{cell(r, k)}</Text>}
              </View>
            ))}
            {isCut && <DashLine color={v.t3} />}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Tabla ancha que se desliza; el número y el equipo se quedan fijos (`.st-t.wd`). */
export function WideTable({ rows, highlight = [], zone = () => null, cut = () => false, onPressTeam, h, short }: Props & {
  /** Sin Ú10 ni racha (temporadas pasadas). */
  short?: boolean;
}) {
  const v = useV2();
  const cols: [string, number][] = [
    ['w', 29.8], ['l', 29.8], ['pct', 40], ['gb', 40], ['home', 42.8], ['away', 43.3], ['pf', 47.7], ['pa', 47.7], ['dif', 49.2],
    ...(short ? [] : ([['l10', 35.1], ['streak', 45.8]] as [string, number][])),
  ];
  const left = 30 + 128.6;
  const minRight = (short ? 540 : 610) - left;
  const per = (x: number, r: StRow) => x / (r.n || 1);
  const cell = (r: StRow, k: string): React.ReactNode => {
    switch (k) {
      case 'w': return String(r.w);
      case 'l': return String(r.l);
      case 'pct': return pct3(r.pct);
      case 'gb': return gbText(r.gb);
      case 'home': return rec(r.home);
      case 'away': return rec(r.away);
      case 'pf': return r.pf != null ? f1(per(r.pf, r)) : '—';
      case 'pa': return r.pa != null ? f1(per(r.pa, r)) : '—';
      case 'l10': return rec(r.l10);
      default: return '';
    }
  };
  const lineStyle = (n: number) => {
    const last = n === rows.length - 1;
    return !last && !cut(n) ? { borderBottomWidth: 1, borderBottomColor: v.border2 } : null;
  };
  return (
    <View style={[t.card, t.wide, { backgroundColor: v.card }]}>
      {/* Número y equipo, fijos */}
      <View style={[t.fixed, { width: left, backgroundColor: v.card, boxShadow: '6px 0px 6px -6px rgba(0,0,0,0.35)' }]}>
        <View style={[t.row, t.head, { borderBottomColor: v.border }]}>
          <View style={[t.cell, { width: 30, alignItems: 'center' }]}><Text style={[t.th, { color: v.t3 }]}>{h.pos}</Text></View>
          <View style={[t.cell, { width: 128.6, paddingHorizontal: 7 }]}><Text style={[t.th, { color: v.t3 }]}>{h.team}</Text></View>
        </View>
        {rows.map((r, n) => {
          const me = highlight.includes(r.teamId);
          return (
            <Pressable key={r.teamId} onPress={() => onPressTeam?.(r.teamId)} accessibilityRole="button" style={[t.row, { height: ROW_H }, lineStyle(n), me && { backgroundColor: v.emeraldDim }]}>
              <PosCell n={n} zone={zone(n)} width={30} />
              <TeamCell r={r} me={me} width={128.6} pad={7} />
              {cut(n) && <DashLine color={v.t3} />}
            </Pressable>
          );
        })}
      </View>
      {/* El resto, deslizable */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ minWidth: minRight, flexGrow: 1 }}>
        <View style={{ flex: 1 }}>
          <View style={[t.row, t.head, { borderBottomColor: v.border }]}>
            {cols.map(([k, w], i) => (
              <View key={k} style={[t.cell, t.right, { minWidth: w, flexGrow: 1, paddingHorizontal: 7 }, i === cols.length - 1 && { paddingRight: 12 }]}>
                <Text style={[t.th, { color: v.t3 }]}>{h[k as keyof Props['h']]}</Text>
              </View>
            ))}
          </View>
          {rows.map((r, n) => {
            const me = highlight.includes(r.teamId);
            const dif = r.pf != null && r.pa != null ? (r.pf - r.pa) / (r.n || 1) : null;
            return (
              <Pressable key={r.teamId} onPress={() => onPressTeam?.(r.teamId)} accessibilityRole="button" style={[t.row, { height: ROW_H }, lineStyle(n), me && { backgroundColor: v.emeraldDim }]}>
                {cols.map(([k, w], i) => (
                  <View key={k} style={[t.cell, t.right, { minWidth: w, flexGrow: 1, paddingHorizontal: 7 }, i === cols.length - 1 && { paddingRight: 12 }]}>
                    {k === 'streak' ? (
                      <Streak s={r.streak} />
                    ) : k === 'dif' ? (
                      <Text style={[t.td, { color: dif == null ? v.t2 : dif >= 0 ? v.emerald : v.live, fontWeight: dif == null ? '400' : '700' }]}>
                        {dif == null ? '—' : `${dif > 0 ? '+' : ''}${f1(dif)}`}
                      </Text>
                    ) : (
                      <Text style={[t.td, { color: v.t2 }]}>{cell(r, k)}</Text>
                    )}
                  </View>
                ))}
                {cut(n) && <DashLine color={v.t3} />}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

/** Tabla mini del Resumen del equipo (`table.mini`): cinco filas alrededor del equipo. */
export function MiniTable({ rows, me, h, onPressTeam }: {
  rows: (StRow & { pos: number })[];
  me: string;
  h: Record<'pos' | 'team' | 'w' | 'l' | 'pct', string>;
  onPressTeam?: (teamId: string) => void;
}) {
  const v = useV2();
  const cols: [keyof typeof h, number][] = [['w', 38], ['l', 26], ['pct', 71]];
  return (
    <View>
      <View style={[t.row, { paddingVertical: 4 }]}>
        <View style={{ width: 34, paddingLeft: 14 }}><Text style={[t.thMini, { color: v.t3 }]}>{h.pos}</Text></View>
        <View style={{ flex: 1, paddingHorizontal: 4 }}><Text style={[t.thMini, { color: v.t3 }]}>{h.team}</Text></View>
        {cols.map(([k, w], i) => (
          <View key={k} style={[t.right, { width: w, paddingHorizontal: 4 }, i === cols.length - 1 && { paddingRight: 14 }]}>
            <Text style={[t.thMini, { color: v.t3 }]}>{h[k]}</Text>
          </View>
        ))}
      </View>
      {rows.map(r => {
        const on = r.teamId === me;
        return (
          <Pressable
            key={r.teamId}
            onPress={() => onPressTeam?.(r.teamId)}
            disabled={!onPressTeam || on}
            style={[t.row, t.miniRow, { borderTopColor: v.border2 }, on && { backgroundColor: v.accentDim }]}
          >
            <View style={{ width: 34, paddingLeft: 14 }}><Text style={[t.td, { color: v.t2 }]}>{r.pos}</Text></View>
            <View style={[t.tn, { flex: 1, minWidth: 0, paddingHorizontal: 4 }]}>
              <TeamLogo logo={r.logo} size={20} />
              <Text numberOfLines={1} style={[t.td, t.tnText, { color: v.t1, fontWeight: '600' }]}>{r.name}</Text>
            </View>
            {cols.map(([k, w], i) => (
              <View key={k} style={[t.right, { width: w, paddingHorizontal: 4 }, i === cols.length - 1 && { paddingRight: 14 }]}>
                <Text style={[t.td, { color: v.t2 }]}>{k === 'w' ? r.w : k === 'l' ? r.l : pct3(r.pct)}</Text>
              </View>
            ))}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Etiqueta de la carrera (`.rt.in / .pi / .out`). */
export function RaceTag({ kind, label }: { kind: RaceKind; label: string }) {
  const v = useV2();
  const bg = kind === 'in' ? v.emeraldDim : kind === 'pi' ? v.accentDim : v.surface;
  const fg = kind === 'in' ? v.emerald : kind === 'pi' ? v.accent : v.t3;
  return (
    <View style={[t.rt, { backgroundColor: bg }]}>
      <Text numberOfLines={1} style={[t.rtText, { color: fg }]}>{label}</Text>
    </View>
  );
}

/** Renglón «etiqueta + texto» debajo de la mini tabla (`.race`). */
export function RaceLineRow({ kind, tag, text }: { kind: RaceKind; tag: string; text: string }) {
  const v = useV2();
  return (
    <View style={[t.race, { borderTopColor: v.border2 }]}>
      <RaceTag kind={kind} label={tag} />
      <Text style={[t.raceText, { color: v.t2 }]}>{text}</Text>
    </View>
  );
}

/** Renglón de la carrera a playoffs (`.rrow`). */
export function RaceRow({ pos, logo, name, text, kind, tag, onPress }: {
  pos: number; logo: string; name: string; text: string; kind: RaceKind; tag: string; onPress: () => void;
}) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[t.rrow, { borderTopColor: v.border2 }]}>
      <Text style={[t.rp, { color: v.t3 }]}>{pos}</Text>
      <TeamLogo logo={logo} size={22} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={[t.rrowB, { color: v.t1 }]}>{name}</Text>
        <Text numberOfLines={1} style={[t.rrowSmall, { color: v.t3 }]}>{text}</Text>
      </View>
      <RaceTag kind={kind} label={tag} />
    </Pressable>
  );
}

const t = StyleSheet.create({
  card: { borderRadius: 14, overflow: 'hidden' },
  wide: { flexDirection: 'row' },
  fixed: { zIndex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  head: { height: HEAD_H, borderBottomWidth: 1 },
  cell: { justifyContent: 'center', alignSelf: 'stretch' },
  right: { alignItems: 'flex-end', justifyContent: 'center' },
  tn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 8, overflow: 'hidden', paddingHorizontal: 3 },
  tnText: { flexShrink: 1 },
  th: { fontSize: 10, fontWeight: '700', lineHeight: lh(10) },
  thMini: { fontSize: 9, fontWeight: '700', lineHeight: lh(9) },
  td: { fontSize: 12.5, lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
  zone: { position: 'absolute', left: 0, top: 4, bottom: 4, width: 3, borderTopRightRadius: 3, borderBottomRightRadius: 3 },
  miniRow: { paddingVertical: 8, borderTopWidth: 1 },

  rt: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8, overflow: 'hidden' },
  rtText: { fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5) },
  race: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: 1 },
  raceText: { flexShrink: 1, fontSize: 12, lineHeight: lh(12) },
  rrow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 14, borderTopWidth: 1 },
  rp: { width: 18, textAlign: 'center', fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },
  rrowB: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  rrowSmall: { fontSize: 11, lineHeight: lh(11) },
});
