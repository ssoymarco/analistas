// Piezas chicas de las pestañas del partido de la NFL, con las medidas del
// prototipo: el balón de la liga (`LGI`), la cara del jugador (`.nfa`), la
// fila de equipos (`.sides`), la barra de reparto (`.prob`), las cifras en
// recuadro (`.tiles`), la tarjeta con encabezado (`.pc` / `.pch`), el rótulo de
// grupo (`.nfgh`), el lugar en la liga (`.rkt`) y la nota al pie (`.cap`).
import React, { useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Text } from '../../../../ui/Text';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import type { NflTeamRef } from '../../../../services/nfl/types';
import { initials, type NflPlayerInfo } from '../model';

/** El balón dibujado de la liga (el proveedor no tiene logotipo de la NFL). */
export function NflBall({ size = 16, color }: { size?: number; color?: string }) {
  const v = useV2();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color ?? v.emerald} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 20c-1-7 5-16 16-16 1 7-5 16-16 16z" />
      <Path d="m9 15 6-6M10.5 11.5l2 2M12.5 9.5l2 2" />
    </Svg>
  );
}

/** Cara del jugador: su foto o sus iniciales en un círculo (`.nfa`). */
export function Face({ info, size = 38, dim }: { info: NflPlayerInfo; size?: number; dim?: boolean }) {
  const v = useV2();
  const [broken, setBroken] = useState(false);
  const font = size >= 60 ? 17 : size <= 32 ? 10 : 11;
  return (
    <View style={[s.nfa, { width: size, height: size, borderRadius: size / 2, backgroundColor: v.surface, borderColor: v.border }, dim && { opacity: 0.6 }]}>
      <Text allowFontScaling={false} style={{ fontSize: font, fontWeight: '800', lineHeight: font * 1.2, color: v.t2 }}>{initials(info.name)}</Text>
      {!!info.photo && !broken && (
        <Image source={{ uri: info.photo }} style={StyleSheet.absoluteFill} contentFit="cover" onError={() => setBroken(true)} />
      )}
    </View>
  );
}

/** Visitante a la izquierda y local a la derecha, con su escudo (`.sides`). Con `dots`, el cuadrito de color por fuera. */
export function TeamSides({
  L,
  R,
  dots,
  size = 12,
  prefix,
  style,
}: {
  L: NflTeamRef;
  R: NflTeamRef;
  dots?: [string, string];
  size?: number;
  /** «Ofensiva de» / «Defensiva de» (Ataque contra defensa). */
  prefix?: [string, string];
  style?: StyleProp<ViewStyle>;
}) {
  const v = useV2();
  const name = { fontSize: size, fontWeight: '700' as const, lineHeight: lh(size), color: v.t1, flexShrink: 1 };
  return (
    <View style={[s.sides, style]}>
      <View style={s.side}>
        {!!dots && <View style={[s.dot, { backgroundColor: dots[0] }]} />}
        <TeamLogo logo={L.logo} size={18} />
        <Text numberOfLines={1} style={name}>{prefix ? prefix[0] : L.shortName}</Text>
      </View>
      <View style={[s.side, { justifyContent: 'flex-end' }]}>
        <Text numberOfLines={1} style={name}>{prefix ? prefix[1] : R.shortName}</Text>
        <TeamLogo logo={R.logo} size={18} />
        {!!dots && <View style={[s.dot, { backgroundColor: dots[1] }]} />}
      </View>
    </View>
  );
}

/** Barra de reparto entre los dos (`.prob`): cifra grande arriba de cada lado. */
export function Prob({ a, b, aSub, bSub, colL, colR, fa, fb }: {
  a: string; b: string; aSub: string; bSub: string; colL: string; colR: string;
  /** Proporción de cada lado (flex). */
  fa: number; fb: number;
}) {
  const v = useV2();
  return (
    <View style={s.prob}>
      <View style={s.nums}>
        <View>
          <Text style={[s.num, { color: v.t1 }]}>{a}</Text>
          <Text style={[s.numSub, { color: v.t3 }]}>{aSub}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[s.num, { color: v.t1, textAlign: 'right' }]}>{b}</Text>
          <Text style={[s.numSub, { color: v.t3, textAlign: 'right' }]}>{bSub}</Text>
        </View>
      </View>
      <View style={s.trk}>
        <View style={{ flex: fa, backgroundColor: colL }} />
        <View style={{ flex: fb, backgroundColor: colR }} />
      </View>
    </View>
  );
}

/** Cifras en recuadro (`.tiles`), dos, tres o cuatro por fila. */
export function Tiles({ items, cols, style }: { items: { b: string | number; label: string }[]; cols: 2 | 3 | 4; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  const c4 = cols === 4;
  return (
    <View style={[s.tiles, style]}>
      {items.map((x, i) => (
        <View key={i} style={[s.tile, c4 && s.tile4, { backgroundColor: v.surface, borderColor: v.border }]}>
          <Text style={[s.tileB, c4 && { fontSize: 17, lineHeight: lh(17) }, { color: v.t1 }]}>{x.b}</Text>
          <Text style={[s.tileS, c4 && { fontSize: 9.5 }, { color: v.t3 }]}>{x.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Nota al pie de un bloque (`.cap`). */
export function Cap({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  return (
    <View style={style}>
      <Text style={[s.cap, { color: v.t3 }]}>{children}</Text>
    </View>
  );
}

/** Tarjeta con encabezado en mayúsculas (`.pc` + `.pch.up`). */
export function Pc({ title, logo, sub, go, children }: {
  title: string;
  logo?: string;
  sub?: string;
  /** Botón junto al título («Reporte completo ›»): en el prototipo el botón ocupa el resto de la fila y su texto va a la izquierda. */
  go?: { label: string; onPress: () => void };
  children?: React.ReactNode;
}) {
  const v = useV2();
  return (
    <View style={[s.pc, { backgroundColor: v.card, borderColor: v.border }]}>
      <View style={s.pch}>
        <View style={[s.pchB, !!go && s.pchBGo, !!logo && s.pchBLogo]}>
          {!!logo && <View style={s.pchLogo}><TeamLogo logo={logo} size={16} /></View>}
          <Text numberOfLines={1} style={[s.pchText, { color: v.t2 }]}>{title}</Text>
        </View>
        {!!sub && <Text style={[s.pchSub, { color: v.t3 }]}>{sub}</Text>}
        {!!go && (
          <Pressable onPress={go.onPress} hitSlop={8} accessibilityRole="button" style={s.goBox}>
            <Text style={[s.go, { color: v.accent }]}>{go.label}</Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

/** Rótulo de grupo dentro de una tarjeta (`.nfgh`). */
export function GroupHead({ label, logo }: { label: string; logo?: string }) {
  const v = useV2();
  return (
    <View style={[s.nfgh, { backgroundColor: v.surface, borderTopColor: v.border2 }]}>
      {!!logo && <TeamLogo logo={logo} size={15} />}
      <Text style={[s.nfghText, { color: v.t3 }]}>{label}</Text>
    </View>
  );
}

/** Lugar entre los 32 (`.rkt`): verde entre los 10 mejores, rojo entre los 10 peores. */
export function Rank({ n, ord }: { n: number | undefined; ord: string }) {
  const v = useV2();
  if (!n) return null;
  const hi = n <= 10, lo = n >= 23;
  return (
    <View style={[s.rkt, { backgroundColor: hi ? v.emeraldDim : lo ? v.liveDim : v.surface }]}>
      <Text allowFontScaling={false} style={[s.rktText, { color: hi ? v.emerald : lo ? v.live : v.t3 }]}>{ord}</Text>
    </View>
  );
}

/** Pastilla de rótulo de un jugador del organigrama (`.dpt`). */
export function Dpt({ label, kind }: { label: string; kind?: 'on' | 'q' }) {
  const v = useV2();
  const bg = kind === 'on' ? v.emeraldDim : kind === 'q' ? 'rgba(245,158,11,0.14)' : v.surface;
  const fg = kind === 'on' ? v.emerald : kind === 'q' ? v.amber : v.t3;
  return (
    <View style={[s.dpt, { backgroundColor: bg }]}>
      <Text allowFontScaling={false} style={[s.dptText, { color: fg }]}>{label}</Text>
    </View>
  );
}

/** Motivo de una baja (`.rsn`): rojo, ámbar si está en duda o gris si fue decisión del entrenador. */
export function Reason({ text, kind }: { text: string; kind?: 'dbt' | 'dec' }) {
  const v = useV2();
  const bg = kind === 'dbt' ? 'rgba(245,158,11,0.14)' : kind === 'dec' ? v.surface : v.liveDim;
  const fg = kind === 'dbt' ? v.amber : kind === 'dec' ? v.t3 : v.live;
  return (
    <View style={[s.rsn, { backgroundColor: bg }]}>
      <Text style={[s.rsnText, { color: fg }]}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  nfa: { borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 },
  sides: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 2 },
  prob: { gap: 8 },
  nums: { flexDirection: 'row', justifyContent: 'space-between' },
  num: { fontSize: 22, fontWeight: '800', lineHeight: lh(22), fontVariant: ['tabular-nums'] },
  numSub: { fontSize: 11, fontWeight: '600', lineHeight: lh(11) },
  trk: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' },
  tile4: { paddingVertical: 10, paddingHorizontal: 2 },
  tileB: { fontSize: 20, fontWeight: '900', lineHeight: lh(20), fontVariant: ['tabular-nums'], textAlign: 'center' },
  tileS: { fontSize: 11, fontWeight: '600', lineHeight: lh(14), textAlign: 'center' },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
  pc: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  pch: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 14 },
  pchB: { flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0 },
  pchBGo: { flex: 0, flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
  /** El escudo (16 px, `vertical-align: -3px`) alarga la línea del título a 17.9 px. */
  pchBLogo: { minHeight: 17.9 },
  goBox: { flex: 1 },
  pchLogo: { marginRight: 4 },
  pchText: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.8, textTransform: 'uppercase', flexShrink: 1 },
  pchSub: { fontSize: 11, lineHeight: lh(11) },
  go: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  nfgh: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 7, paddingHorizontal: 14, paddingBottom: 6, borderTopWidth: 1 },
  nfghText: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), letterSpacing: 0.7, textTransform: 'uppercase' },
  rkt: { paddingVertical: 1, paddingHorizontal: 5, borderRadius: 6 },
  rktText: { fontSize: 9.5, fontWeight: '800', lineHeight: lh(9.5) },
  dpt: { marginLeft: 7, paddingVertical: 1, paddingHorizontal: 6, borderRadius: 6 },
  dptText: { fontSize: 9, fontWeight: '800', lineHeight: lh(9), letterSpacing: 0.36 },
  rsn: { maxWidth: '56%', borderRadius: 8, paddingVertical: 3, paddingHorizontal: 8 },
  rsnText: { fontSize: 10.5, fontWeight: '700', lineHeight: 13.1, textAlign: 'right' },
});
