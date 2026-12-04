// Piezas chicas de Motor, iguales a las del prototipo (app.js / f1.css): la
// foto del piloto en su círculo del color de la escudería (`dv`), la rayita
// del color del equipo (`tk`), el logo de la escudería (`tlogo`), la pastilla
// de hora (`.tp`) y la mezcla de colores que usa el CSS (`color-mix`).
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import type { F1SeasonDoc } from '../../../services/f1/types';

const GREY = '#64748b';

function rgb(c: string): [number, number, number, number] {
  const m = /^rgba?\(([^)]+)\)$/.exec(c);
  if (m) {
    const p = m[1].split(',').map(x => Number(x.trim()));
    return [p[0], p[1], p[2], p[3] ?? 1];
  }
  let h = c.replace('#', '');
  if (h.length === 3) h = h.split('').map(x => x + x).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
}

/** `color-mix(in srgb, a p%, b)`. */
export function mix(a: string, p: number, b: string): string {
  const x = rgb(a);
  const y = rgb(b);
  const f = (i: number) => Math.round(x[i] * p + y[i] * (1 - p));
  return `rgb(${f(0)},${f(1)},${f(2)})`;
}
/** `color-mix(in srgb, a p%, transparent)`. */
export function alpha(a: string, p: number): string {
  const x = rgb(a);
  return `rgba(${x[0]},${x[1]},${x[2]},${p * x[3]})`;
}

export const teamColor = (sd: F1SeasonDoc, team: string | null | undefined) => (team && sd.teams[team]?.c) || GREY;

/** Foto del piloto en un círculo del color de su escudería (o sus iniciales) (`dv`). */
export function Dv({ sd, id, team, size = 34, ring = 1.5 }: { sd: F1SeasonDoc; id: string; team: string | null | undefined; size?: number; ring?: number }) {
  const v = useV2();
  const c = teamColor(sd, team);
  const p = sd.drivers[id];
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
        backgroundColor: mix(c, 0.3, v.surface), borderWidth: ring, borderColor: alpha(c, 0.7), flexShrink: 0,
      }}
    >
      {p?.img ? (
        <Image
          source={{ uri: p.img }}
          style={{ position: 'absolute', left: -0.22 * size, top: 0, width: 1.44 * size, height: 1.44 * size }}
          contentFit="cover"
          contentPosition="top"
        />
      ) : (
        <Text style={{ fontSize: size * 0.3, fontWeight: '800', lineHeight: lh(size * 0.3), color: v.t2 }}>
          {(p?.a ?? '?').slice(0, 2)}
        </Text>
      )}
    </View>
  );
}

/** La rayita del color del equipo (`tk`). */
export function Tk({ sd, team, h = 14 }: { sd: F1SeasonDoc; team: string | null | undefined; h?: number }) {
  return <View style={{ width: 3, height: h, borderRadius: 2, backgroundColor: teamColor(sd, team), flexShrink: 0 }} />;
}

/** El logo de la escudería en su caja (`.lg` con `tlogo`). */
export function TeamLogo({ sd, id, box, size, style }: { sd: F1SeasonDoc; id: string; box: number; size: number; style?: StyleProp<ViewStyle> }) {
  const logo = sd.teams[id]?.logo;
  return (
    <View style={[{ width: box, height: box, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }, style]}>
      {!!logo && <Image source={{ uri: logo }} style={{ width: size, height: size }} contentFit="contain" />}
    </View>
  );
}

/** Pastilla de hora o de estado (`.tp`); verde cuando es la sesión que sigue. */
export function TimePill({ text, next }: { text: string; next?: boolean }) {
  const v = useV2();
  return (
    <View style={[s.tp, { backgroundColor: next ? v.emeraldDim : v.surface }]}>
      <Text numberOfLines={1} style={[s.tpT, { color: next ? v.emerald : v.t2 }]}>{text}</Text>
    </View>
  );
}

/**
 * Etiqueta de sección (`.slabel`, margen de 14 arriba). En el prototipo ese
 * margen se junta con los 10 de abajo del bloque anterior (`.blk`, `.pc`), así
 * que aquí lleva 4; `top` lo cambia cuando lo de arriba no deja esos 10.
 */
export function SLabel({ children, top = 4 }: { children: React.ReactNode; top?: number }) {
  const v = useV2();
  return <Text style={[s.slabel, { color: v.t3, marginTop: top }]}>{children}</Text>;
}

/** «›» de los renglones que abren algo (`chevR`). */
export function Chev() {
  const v = useV2();
  return <Text style={[s.chv, { color: v.t3 }]}>›</Text>;
}

const s = StyleSheet.create({
  tp: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, flexShrink: 0 },
  tpT: { fontSize: 13, fontWeight: '600', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  slabel: {
    fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 1, textTransform: 'uppercase',
    marginTop: 14, marginHorizontal: 18, marginBottom: 8,
  },
  chv: { fontSize: 18, fontWeight: '700', lineHeight: 18 },
});
