// Piezas chicas que comparten los bloques de Resumen / En vivo, con las medidas
// del prototipo: etiqueta «EN VIVO» (`.fblv`), barra de reparto (`.prob`),
// frase (`.story.sm`), pie (`.cap`), enlace (`.more`), calificación (`.fbrt`)
// y el rayado de los remates tapados (`.fbk`).
import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { scoreFont } from '../../../../theme/fonts';
import { f1, mixColor } from './calc';

/** Etiqueta roja junto al título de un bloque que se mueve en vivo. */
export function LiveTag({ label }: { label: string }) {
  const v = useV2();
  return (
    <View style={[s.lv, { backgroundColor: v.liveDim }]}>
      <Text style={[s.lvText, { color: v.live }]}>{label}</Text>
    </View>
  );
}

/** Dos cifras con su rótulo al centro y la barra repartida (dominio, posesión). */
export function Prob({
  home,
  away,
  label,
  colors,
  flex,
  style,
}: {
  home: string;
  away: string;
  label: string;
  colors: { home: string; away: string };
  /** Reparto de la barra (por omisión, las mismas cifras). */
  flex: [number, number];
  style?: StyleProp<ViewStyle>;
}) {
  const v = useV2();
  return (
    <View style={[s.prob, style]}>
      <View style={s.nums}>
        <Text style={[scoreFont(22, '800'), s.num, { color: v.t1 }]}>{home}</Text>
        <Text style={[s.numLabel, { color: v.t3 }]}>{label}</Text>
        <Text style={[scoreFont(22, '800'), s.num, { color: v.t1 }]}>{away}</Text>
      </View>
      <View style={s.trk}>
        <View style={{ flex: Math.max(0, flex[0]), backgroundColor: colors.home }} />
        <View style={{ flex: Math.max(0, flex[1]), backgroundColor: colors.away }} />
      </View>
    </View>
  );
}

/** Frase del bloque. Lo que va entre `[[` y `]]` se resalta en verde. */
export function Story({ text }: { text: string }) {
  const v = useV2();
  const parts = text.split(/\[\[|\]\]/);
  return (
    <Text style={[s.story, { color: v.t1 }]}>
      {parts.map((p, i) => (i % 2 ? <Text key={i} style={{ color: v.emerald, fontWeight: '700' }}>{p}</Text> : p))}
    </Text>
  );
}

/** Pie de un bloque: letra chica y gris. */
export function Cap({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  return (
    <View style={[s.cap, style]}>
      <Text style={[s.capText, { color: v.t3 }]}>{children}</Text>
    </View>
  );
}

/** Enlace al pie del bloque («Todas las estadísticas ›»). */
export function More({ label, onPress }: { label: string; onPress: () => void }) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[s.more, { borderTopColor: v.border2 }]}>
      <Text style={[s.moreText, { color: v.accent }]}>{label}</Text>
    </Pressable>
  );
}

/** Calificación del jugador: verde desde 8, azul desde 7, ámbar desde 6 y roja debajo. */
export function RatingChip({ value, big }: { value: number; big?: boolean }) {
  const bg = value >= 8 ? '#059669' : value >= 7 ? '#2563eb' : value >= 6 ? '#b45309' : '#b91c1c';
  return (
    <View style={[s.rt, big && s.rtBig, { backgroundColor: bg }]}>
      <Text style={[s.rtText, big && s.rtTextBig]}>{f1(value)}</Text>
    </View>
  );
}

/** Rayado diagonal en dos grises (remates tapados por un defensa). */
export function Hatch({ style }: { style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  const a = mixColor(v.t3, 38, v.card);
  const b = mixColor(v.t3, 20, v.card);
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: b }, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={`hatch${id}`} patternUnits="userSpaceOnUse" width={8} height={8} patternTransform="rotate(-45)">
            <Rect x={0} y={0} width={8} height={4} fill={a} />
            <Rect x={0} y={4} width={8} height={4} fill={b} />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#hatch${id})`} />
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  // El título mide un renglón de 11 px; la etiqueta no debe hacerlo más alto.
  lv: { paddingVertical: 2, paddingHorizontal: 6, borderRadius: 6, marginVertical: -2 },
  lvText: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.57, lineHeight: lh(9.5), textTransform: 'uppercase' },
  prob: { gap: 8 },
  nums: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  // Barlow se asienta 2 px más abajo que en el prototipo dentro del mismo renglón: se sube.
  num: { lineHeight: lh(22) - 4, marginBottom: 4 },
  numLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.44, lineHeight: lh(11), textTransform: 'uppercase' },
  trk: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  story: { fontSize: 13.5, fontWeight: '500', lineHeight: lh(13.5), marginTop: 10 },
  cap: { marginTop: 8 },
  capText: { fontSize: 11, lineHeight: lh(11) },
  more: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, alignItems: 'center' },
  moreText: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), textAlign: 'center' },
  rt: { minWidth: 26, height: 17, paddingHorizontal: 4, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  rtBig: { minWidth: 38, height: 24, borderRadius: 7 },
  rtText: { fontSize: 10.5, fontWeight: '800', color: '#fff', fontVariant: ['tabular-nums'] },
  rtTextBig: { fontSize: 14 },
});
