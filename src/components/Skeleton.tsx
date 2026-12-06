// Esqueletos de carga de la versión 2.
//
// El prototipo no los tiene (sus datos ya están en la página), así que no hay
// de dónde copiarlos: cada uno calca las medidas de la pieza real que
// reemplaza, para que al llegar los datos nada salte de sitio, y toma sus
// colores de la paleta neutra de la versión 2 (`useV2`). Los de la versión 1
// eran azulados (#252840) y con las formas de las pantallas viejas.
//
//  · `SkeletonPartidos`  la lista de un día o de una semana (tarjetas de liga con sus partidos).
//  · `SkeletonPane`      el contenido de una pestaña de detalle (bloques `.blk`).
//  · `SkeletonMatch`     un partido del que aún no se sabe nada (encabezado y pestaña).
//  · `SkeletonTable`     una tabla de posiciones.
//  · `SkeletonNoticias`  Noticias: portada y lista.
//
// Todos van dentro del contenedor de la pantalla, que ya trae sus márgenes.
import React, { useEffect } from 'react';
import { Animated, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { lh, useV2 } from '../theme/v2';

// ── Pieza base ───────────────────────────────────────────────────────────────

/** Un solo latido para todos los esqueletos en pantalla. */
const pulse = new Animated.Value(1);
let loop: Animated.CompositeAnimation | null = null;
let mounted = 0;

function usePulse(): Animated.Value {
  useEffect(() => {
    mounted++;
    if (!loop) {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 0.45, duration: 800, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
        ]),
      );
      loop.start();
    }
    return () => {
      mounted--;
      if (mounted <= 0) {
        mounted = 0;
        loop?.stop();
        loop = null;
        pulse.setValue(1);
      }
    };
  }, []);
  return pulse;
}

interface SkeletonBoxProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

/** Una barra o un círculo gris que late. Gris translúcido: sirve sobre la tarjeta y sobre el fondo. */
export function SkeletonBox({ width = '100%', height = 12, borderRadius = 5, style }: SkeletonBoxProps) {
  const v = useV2();
  const opacity = usePulse();
  const backgroundColor = v.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';
  return <Animated.View style={[{ width, height, borderRadius, backgroundColor, opacity }, style]} />;
}

/** Una barra con el alto de un renglón de texto de ese tamaño (la barra, centrada en el renglón). */
function Line({ size, width, style }: { size: number; width: DimensionValue; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ height: lh(size), justifyContent: 'center', width }, style]}>
      <SkeletonBox height={Math.round(size * 0.82)} />
    </View>
  );
}

// ── Lista de partidos (inicio de cada deporte) ───────────────────────────────

/** Anchos de los nombres: los de un renglón de partido caben junto al escudo; los de un bloque van más sueltos. */
const TEAM_W = [58, 82, 48, 72, 54, 84];
const NAME_W = [78, 104, 64, 92, 70, 110];

/** Un partido: escudo y nombre a cada lado, y la pastilla de la hora en medio (`MatchCard`). */
function MatchRow({ i, last }: { i: number; last: boolean }) {
  const v = useV2();
  return (
    <View style={[sk.row, { borderBottomColor: v.border }, last && sk.rowLast]}>
      <View style={sk.team}>
        <SkeletonBox width={24} height={24} borderRadius={12} />
        <SkeletonBox width={TEAM_W[i % TEAM_W.length]} height={11} style={sk.shrink} />
      </View>
      <View style={sk.center}>
        <SkeletonBox width={62} height={8 + lh(13)} borderRadius={8} />
      </View>
      <View style={[sk.team, sk.teamRight]}>
        <SkeletonBox width={TEAM_W[(i + 3) % TEAM_W.length]} height={11} style={sk.shrink} />
        <SkeletonBox width={24} height={24} borderRadius={12} />
      </View>
    </View>
  );
}

/** Una tarjeta de liga: su encabezado y sus partidos (`LeagueSection`). */
function LeagueCard({ rows, seed }: { rows: number; seed: number }) {
  const v = useV2();
  return (
    <View style={[sk.card, { backgroundColor: v.card }]}>
      <View style={[sk.head, { backgroundColor: v.surface, borderBottomColor: v.border }]}>
        <SkeletonBox width={18} height={18} borderRadius={4} />
        <Line size={12} width={120 + (seed % 3) * 26} />
        <View style={sk.flex} />
        <Line size={12} width={42} />
      </View>
      {Array.from({ length: rows }, (_, i) => (
        <MatchRow key={i} i={seed + i} last={i === rows - 1} />
      ))}
    </View>
  );
}

/** La lista de un día (o de una semana) mientras llegan los partidos. */
export function SkeletonPartidos() {
  return (
    <View>
      <LeagueCard rows={1} seed={0} />
      <LeagueCard rows={3} seed={1} />
      <LeagueCard rows={2} seed={4} />
      <LeagueCard rows={2} seed={2} />
    </View>
  );
}

// ── Pestaña de una pantalla de detalle ───────────────────────────────────────

/** Un bloque (`Blk`): título en mayúsculas y renglones dato → valor. */
function Block({ rows, seed, faces }: { rows: number; seed: number; faces?: boolean }) {
  const v = useV2();
  return (
    <View style={[sk.blk, { backgroundColor: v.card }]}>
      <Line size={11} width={96 + (seed % 3) * 22} style={sk.blkTitle} />
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[sk.kv, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: v.border2 }]}>
          {faces && <SkeletonBox width={26} height={26} borderRadius={13} />}
          <Line size={13} width={NAME_W[(seed + i) % NAME_W.length] + 34} />
          <View style={sk.flex} />
          <Line size={13} width={i % 2 ? 34 : 52} />
        </View>
      ))}
    </View>
  );
}

/** El contenido de una pestaña (partido, equipo, jugador, liga) mientras carga. */
export function SkeletonPane() {
  return (
    <View style={sk.pane}>
      <Block rows={3} seed={0} faces />
      <Block rows={4} seed={2} />
      <Block rows={3} seed={4} />
    </View>
  );
}

/** Un partido entero mientras carga (aún sin encabezado): los dos escudos con su nombre, el marcador y la pestaña. */
export function SkeletonMatch() {
  const side = (w: number) => (
    <View style={sk.mSide}>
      <SkeletonBox width={54} height={54} borderRadius={27} />
      <Line size={13} width={w} />
    </View>
  );
  return (
    <View style={sk.pane}>
      <View style={sk.mHead}>
        {side(76)}
        <SkeletonBox width={92} height={40} borderRadius={10} />
        {side(64)}
      </View>
      <SkeletonPane />
    </View>
  );
}

/** Una tabla de posiciones mientras carga. */
export function SkeletonTable({ rows = 10 }: { rows?: number }) {
  const v = useV2();
  return (
    <View style={[sk.blk, sk.table, { backgroundColor: v.card }]}>
      <View style={[sk.tr, { borderBottomColor: v.border }]}>
        <Line size={10.5} width={14} />
        <Line size={10.5} width={62} style={sk.trName} />
        <View style={sk.flex} />
        {[18, 18, 18, 24].map((w, i) => <Line key={i} size={10.5} width={w} />)}
      </View>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[sk.tr, { borderBottomColor: v.border2 }, i === rows - 1 && sk.rowLast]}>
          <Line size={13} width={14} />
          <SkeletonBox width={20} height={20} borderRadius={10} style={sk.trCrest} />
          <Line size={13} width={NAME_W[i % NAME_W.length] + 10} />
          <View style={sk.flex} />
          {[18, 18, 18, 24].map((w, j) => <Line key={j} size={13} width={w} />)}
        </View>
      ))}
    </View>
  );
}

// ── Noticias ─────────────────────────────────────────────────────────────────

/** Noticias: la portada (`NewsHero`), el título de sección y la lista (`NewsList`). */
export function SkeletonNoticias() {
  const v = useV2();
  return (
    <View>
      <View style={[sk.hero, { backgroundColor: v.card }]}>
        <View style={sk.heroCover}><SkeletonBox height="100%" borderRadius={0} /></View>
        <View style={sk.heroTx}>
          <Line size={10.5} width={110} />
          <Line size={19} width="94%" />
          <Line size={19} width="62%" />
          <Line size={11.5} width={130} />
        </View>
      </View>
      <View style={sk.secHead}>
        <Line size={15.5} width={120} />
      </View>
      <View style={[sk.newsList, { backgroundColor: v.card }]}>
        {[0, 1, 2, 3].map(i => (
          <View key={i} style={[sk.newsRow, i > 0 && { borderTopWidth: 1, borderTopColor: v.border }]}>
            <View style={sk.newsTx}>
              <Line size={10.5} width={90} />
              <Line size={14.5} width="96%" />
              <Line size={14.5} width={i % 2 ? '48%' : '70%'} />
              <Line size={11.5} width={96} />
            </View>
            <SkeletonBox width={84} height={84} borderRadius={10} />
          </View>
        ))}
      </View>
    </View>
  );
}

// ── Nombres de la versión 1 ──────────────────────────────────────────────────
// Los usan las pantallas viejas, que ya no se montan pero siguen en el repositorio.

export const SkeletonMatchDetail = SkeletonPane;
export const SkeletonTeamDetail = SkeletonPane;
export const SkeletonPlayerDetail = SkeletonPane;
export const SkeletonPerfil = SkeletonPane;
export const SkeletonFavoritos = SkeletonPane;
export const SkeletonSearch = SkeletonPane;
export const SkeletonLeagueDetail = () => <SkeletonTable />;

// ── Estilos ──────────────────────────────────────────────────────────────────

const sk = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },

  // Tarjeta de liga: las medidas de `LeagueSection` y `MatchCard`.
  card: { marginHorizontal: 16, marginBottom: 8, borderRadius: 12, overflow: 'hidden' },
  head: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1,
  },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1,
  },
  rowLast: { borderBottomWidth: 0 },
  team: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  teamRight: { justifyContent: 'flex-end' },
  center: { width: 76, alignItems: 'center' },

  // Bloque de detalle: las medidas de `Blk`.
  pane: { gap: 12 },
  blk: { padding: 14, borderRadius: 14 },
  blkTitle: { marginBottom: 10 },
  kv: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },

  mHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 6, paddingBottom: 10 },
  mSide: { alignItems: 'center', gap: 8, width: 104 },

  table: { paddingVertical: 6 },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  trName: { marginLeft: 30 },
  trCrest: { marginRight: -2 },

  // Noticias: las medidas de `noticias/Parts.tsx`.
  hero: { marginHorizontal: 16, borderRadius: 16, overflow: 'hidden' },
  heroCover: { width: '100%', aspectRatio: 16 / 9 },
  heroTx: { gap: 7, paddingTop: 12, paddingHorizontal: 14, paddingBottom: 14 },
  secHead: { marginTop: 18, marginHorizontal: 18, marginBottom: 8 },
  newsList: { marginHorizontal: 16, borderRadius: 12, overflow: 'hidden' },
  newsRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  newsTx: { flex: 1, minWidth: 0, gap: 5 },
});
