// La banca y las listas de jugadores (`.tseg`, `.fbbns`, `.fbbn` y `.fbth` del
// prototipo): selector de equipo y renglones con número, nombre, minuto en que
// entró o salió y calificación.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import type { Team } from '../../../../data/types';
import { useTranslation } from 'react-i18next';
import { CaraJugador } from '../../../../ui/CaraJugador';
import type { LineupPlayer } from '../../../../data/types';
import { shortPlayerName } from './logic';
import { AssistMark, CardMark, GoalMark, Rt } from './Marks';

/** Selector de equipo: local o visitante, con su escudo. */
export function TeamSeg({ home, away, value, onChange }: { home: Team; away: Team; value: 'home' | 'away'; onChange: (side: 'home' | 'away') => void }) {
  const v = useV2();
  return (
    <View style={[s.seg, { backgroundColor: v.surface }]} accessibilityRole="tablist">
      {(['home', 'away'] as const).map(k => {
        const team = k === 'home' ? home : away;
        const on = k === value;
        return (
          <Pressable
            key={k}
            onPress={() => onChange(k)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[s.segBtn, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}
          >
            <TeamLogo logo={team.logo} size={18} />
            <Text numberOfLines={1} style={[s.segText, { color: on ? v.t1 : v.t3 }]}>{team.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Rótulo de línea («Portero», «En la banca»…), a la izquierda (`.fbth.l`). */
export function LineHeader({ children }: { children: string }) {
  const v = useV2();
  return <Text style={[s.th, { color: v.t3 }]}>{children}</Text>;
}

/** «POR», «DEF»… en el idioma de la app. */
export function usePos() {
  const { t } = useTranslation();
  return (code?: string) => (code && ['POR', 'DEF', 'MED', 'DEL'].includes(code) ? t(`mx.alin.pos${code}`) : '');
}

/** Renglón de la banca (`.fbbn`): foto, dorsal y nombre, debajo cuándo entró o su posición, íconos y calificación. */
export function PlayerRow({
  player,
  strong,
  sub,
  marks,
  rating,
  first,
  onPress,
}: {
  player: LineupPlayer;
  /** Titular o suplente que entró: nombre en negrita. */
  strong?: boolean;
  /** Segunda línea («▲ 58' por Maldini» o la posición). */
  sub?: React.ReactNode;
  /** Gol, asistencia y tarjeta. */
  marks?: boolean;
  rating?: number;
  /** El primero (o el que va tras un rótulo) no lleva raya arriba. */
  first?: boolean;
  onPress?: () => void;
}) {
  const v = useV2();
  const p = player;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      style={[s.bn, !first && { borderTopWidth: 1, borderTopColor: v.border2 }]}
    >
      <CaraJugador uri={p.imageUrl} size={40} />
      <View style={s.tx}>
        <Text numberOfLines={1} style={[s.name, strong ? { fontWeight: '700', color: v.t1 } : { fontWeight: '500', color: v.t2 }]}>
          {!!p.number && <Text style={[s.nu, { color: v.t3 }]}>{p.number}  </Text>}
          {p.name || p.shortName}
        </Text>
        {!!sub && <Text numberOfLines={1} style={[s.small, { color: v.t3 }]}>{sub}</Text>}
      </View>
      {marks && (
        <View style={s.ks}>
          <GoalMark n={p.goals ?? 0} />
          <AssistMark n={p.assists ?? 0} />
          {(p.redCard || p.yellowCard) && <CardMark red={!!p.redCard} w={10} h={14} />}
        </View>
      )}
      {!!rating && <Rt value={rating} size="row" />}
    </Pressable>
  );
}

/** «Sin actividad» y «En la banca»: los suplentes que no jugaron, en dos columnas (`.fbna`). */
export function IdleGrid({ players, onPress }: { players: LineupPlayer[]; onPress?: (p: LineupPlayer) => void }) {
  const v = useV2();
  const pos = usePos();
  return (
    <View style={s.na}>
      {players.map((p, i) => (
        <Pressable key={`${p.id}-${i}`} onPress={onPress ? () => onPress(p) : undefined} disabled={!onPress} style={s.nx}>
          <CaraJugador uri={p.imageUrl} size={34} />
          <View style={s.tx}>
            <Text numberOfLines={1} style={[s.nxName, { color: v.t2 }]}>{shortPlayerName(p.name || p.shortName)}</Text>
            <Text numberOfLines={1} style={[s.nxSmall, { color: v.t3 }]}>{[p.number || null, pos(p.positionShort) || null].filter(Boolean).join(' · ')}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** «Sin suplentes registrados», «Sin bajas». */
export function NoneRow({ children }: { children: string }) {
  const v = useV2();
  return <Text style={[s.none, { color: v.t3 }]}>{children}</Text>;
}

const s = StyleSheet.create({
  seg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12 },
  segBtn: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, padding: 8, borderRadius: 9 },
  segText: { flexShrink: 1, fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  th: { fontSize: 10, fontWeight: '800', letterSpacing: 0.9, textTransform: 'uppercase', lineHeight: lh(10), paddingTop: 12, paddingHorizontal: 2, paddingBottom: 2 },
  bn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, paddingHorizontal: 2 },
  tx: { flex: 1, minWidth: 0, gap: 1 },
  nu: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  name: { fontSize: 15, lineHeight: lh(15) },
  small: { fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
  ks: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  na: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4, marginTop: 8 },
  nx: { width: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, minWidth: 0 },
  nxName: { fontSize: 14, fontWeight: '600', lineHeight: lh(14) },
  nxSmall: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  none: { fontSize: 13.5, lineHeight: lh(13.5), paddingVertical: 5 },
});
