// El cuadro de eliminatorias: una sola pieza para todos los deportes, en el
// perfil de liga y en la pestaña Tabla de un partido de eliminatoria (`cuadro()`
// y `cuadroInit()` de docs/prototipos/f1/app.js, estilos `.fqbr` de fbp.css).
//
// Una columna por ronda, que se desliza hacia los lados. Cada llave lleva sus
// dos equipos con su número (global en fútbol, juegos ganados en una serie,
// marcador si es a partido único) y debajo sus partidos. «Por definir» en las
// rondas que faltan y el campeón arriba. La llave del partido abierto va
// resaltada, arriba de su columna, y al entrar el cuadro se desliza solo hasta
// su ronda (y la pantalla baja si quedó fuera de la vista).
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Dimensions, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { Text } from '../Text';
import { lh, useV2 } from '../../theme/v2';

export interface CuadroSide {
  logo: React.ReactNode;
  name: string;
  onPress?: () => void;
}
export interface CuadroLeg {
  text: string;
  /** Abre ese partido (no en el partido que ya estás viendo). */
  onPress?: () => void;
  /** El partido abierto: en negritas. */
  cur?: boolean;
}
export interface CuadroTie {
  key: string;
  /** Los dos equipos (null = por definir). */
  a: string | null;
  b: string | null;
  /** Quién avanzó (0 o 1). */
  w?: 0 | 1 | null;
  /** Los dos números de la llave; null si aún no se juega. */
  v?: [number, number] | null;
  done?: boolean;
  /** La llave del partido abierto. */
  cur?: boolean;
  /** Los juegos de una serie, a dos columnas. */
  g2?: boolean;
  legs: CuadroLeg[];
}
export interface CuadroCol {
  title: string;
  ties: CuadroTie[];
}

/**
 * La pantalla que contiene el cuadro (el partido) deja bajar hasta la llave
 * resaltada si quedó abajo de lo visible.
 */
export const PageScrollContext = createContext<{ scrollBy: (dy: number) => void } | null>(null);

/** Tarjeta dorada del campeón (`.fqcham`). */
export function ChampionCard({ name, logo, style }: { name: string; logo: React.ReactNode; style?: object }) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <View style={[s.cham, { backgroundColor: v.card }, style]}>
      <LinearGradient
        colors={[v.isDark ? '#544316' : '#fcebbd', v.card]}
        locations={[0, 0.75]}
        start={{ x: 0.2065, y: -1.1875 }}
        end={{ x: 0.7935, y: 2.1875 }}
        style={StyleSheet.absoluteFill}
      />
      <Text allowFontScaling={false} style={s.chamCup}>🏆</Text>
      <View style={s.chamTx}>
        <Text style={[s.chamSmall, { color: v.t3 }]}>{t('cq.champion')}</Text>
        <Text numberOfLines={1} style={[s.chamName, { color: v.t1 }]}>{name}</Text>
      </View>
      {logo}
    </View>
  );
}

/** Ordena las columnas como el prototipo (pura; devuelve copias). */
export function arrangeCuadro(input: CuadroCol[], hiList: string[] = []): CuadroCol[] {
  const cols = input.map(c => ({ ...c, ties: c.ties.map(t => ({ ...t })) }));
  if (!cols.length) return cols;
  const hi = new Set(hiList);
  const has = (t: CuadroTie) => ((t.a != null && hi.has(t.a)) || (t.b != null && hi.has(t.b)) ? 1 : 0);
  const rank = (t: CuadroTie) => (t.cur ? 2 : has(t));
  // Si quedó igual, avanzó el que aparece en la ronda siguiente.
  for (let i = 0; i < cols.length - 1; i++) {
    const nxt = new Set(cols[i + 1].ties.flatMap(t => [t.a, t.b]));
    for (const t of cols[i].ties) if (t.w == null && t.done) t.w = nxt.has(t.a) ? 0 : nxt.has(t.b) ? 1 : null;
  }
  const stable = <T,>(list: T[], cmp: (x: T, y: T) => number) =>
    list.map((x, i) => ({ x, i })).sort((p, q) => cmp(p.x, q.x) || p.i - q.i).map(p => p.x);
  const last = cols.length - 1;
  cols[last].ties = stable(cols[last].ties, (x, y) => rank(y) - rank(x));
  // Cada llave queda a la altura de la que le sigue (el camino del partido arriba).
  for (let i = cols.length - 2; i >= 0; i--) {
    const ord = cols[i + 1].ties.flatMap(t => (t.b != null && hi.has(t.b) && !(t.a != null && hi.has(t.a)) ? [t.b, t.a] : [t.a, t.b]));
    const pos = (t: CuadroTie) => Math.min(...[t.a, t.b].map(z => (z == null ? -1 : ord.indexOf(z))).filter(z => z >= 0), 9999);
    cols[i].ties = stable(cols[i].ties, (x, y) => pos(x) - pos(y) || rank(y) - rank(x));
  }
  return cols;
}

const COL_W = 206;
const GAP = 10;
const PAD = 16;

export function Cuadro({
  cols: input,
  side,
  miss = [],
  champ,
  hi = [],
  cap,
}: {
  cols: CuadroCol[];
  side: (id: string) => CuadroSide;
  /** Rondas que todavía no tienen partidos. */
  miss?: string[];
  champ?: { name: string; logo: React.ReactNode } | null;
  /** Los equipos del partido abierto (su camino va arriba). */
  hi?: string[];
  cap?: string;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const page = useContext(PageScrollContext);
  const cols = arrangeCuadro(input, hi);
  const curCol = cols.findIndex(c => c.ties.some(x => x.cur));

  // Al entrar se desliza solo hasta la ronda de la llave resaltada, una vez.
  const scroll = useRef<ScrollView>(null);
  const curTie = useRef<View>(null);
  const [viewW, setViewW] = useState(0);
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !viewW || curCol < 0) return;
    done.current = true;
    const x = Math.max(0, PAD + curCol * (COL_W + GAP) - (viewW - COL_W) / 2);
    requestAnimationFrame(() => scroll.current?.scrollTo({ x, animated: false }));
    // Si la llave quedó abajo de lo visible (una final junto a ocho octavos), la pantalla baja hasta ella.
    setTimeout(() => {
      curTie.current?.measureInWindow((_x, y, _w, h) => {
        const winH = Dimensions.get('window').height;
        if (page && y + h > winH - 100) page.scrollBy(y + h / 2 - winH / 2);
      });
    }, 60);
  }, [viewW, curCol, page]);

  if (!cols.length) return null;

  // Si la última ronda con partidos tiene dos llaves, la siguiente es la final: en vez de «Por definir»
  // va «Toluca o Cruz Azul» (o el que ya avanzó). Con más llaves el cruce depende del sorteo o de la tabla.
  const lastT = cols[cols.length - 1].ties;
  const fut = (i: 0 | 1) => {
    const x = lastT.length === 2 ? lastT[i] : null;
    if (!x || x.a == null || x.b == null) return t('cq.tbd');
    return x.w != null ? side(x.w ? x.b : x.a).name : t('cq.either', { a: side(x.a).name, b: side(x.b).name });
  };

  const sideRow = (tie: CuadroTie, i: 0 | 1) => {
    const id = i ? tie.b : tie.a;
    const border = i === 1 && { borderTopWidth: 1, borderTopColor: v.border2 };
    if (id == null) {
      return (
        <View style={[s.side, border]}>
          <Text numberOfLines={1} style={[s.sideName, { color: v.t3, fontWeight: '600' }]}>{t('cq.tbd')}</Text>
        </View>
      );
    }
    const sd = side(id);
    const won = tie.w === i;
    const lost = tie.w != null && !won;
    const color = won ? v.t1 : lost ? v.t3 : v.t2;
    return (
      <Pressable onPress={sd.onPress} disabled={!sd.onPress} accessibilityRole="button" style={[s.side, border]}>
        {sd.logo}
        <Text numberOfLines={1} style={[s.sideName, { color, fontWeight: won ? '800' : '600' }]}>{sd.name}</Text>
        <Text style={[s.sideTot, { color, fontWeight: won ? '800' : '700' }]}>{tie.v ? tie.v[i] : ''}</Text>
      </Pressable>
    );
  };

  // Como en el prototipo, la tarjeta, el cuadro y la nota son hijos directos de la pestaña (que los separa 12).
  return (
    <>
      {!!champ && <ChampionCard name={champ.name} logo={champ.logo} />}
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.fqbr}
        contentContainerStyle={s.fqbrIn}
        onLayout={e => setViewW(e.nativeEvent.layout.width)}
      >
        {cols.map(col => (
          <View key={col.title} style={s.col}>
            <Text numberOfLines={1} style={[s.h4, { color: v.t3 }]}>{col.title}</Text>
            <View style={s.ts}>
              {col.ties.map(tie => (
                <View key={tie.key} ref={tie.cur ? curTie : undefined} collapsable={false} style={[s.tie, { backgroundColor: v.card }]}>
                  {sideRow(tie, 0)}
                  {sideRow(tie, 1)}
                  <View style={[s.legs, tie.g2 && s.legsG2, { backgroundColor: v.surface, borderTopColor: v.border2 }]}>
                    {tie.legs.map((leg, j) => (
                      <Pressable
                        key={j}
                        onPress={leg.onPress}
                        disabled={!leg.onPress}
                        accessibilityRole="button"
                        style={[s.leg, tie.g2 && s.legG2]}
                      >
                        <Text
                          numberOfLines={1}
                          style={[s.legText, { color: leg.cur ? v.t1 : v.t3 }, leg.cur && { fontWeight: '800' }]}
                        >
                          {leg.text}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  {tie.cur && <View pointerEvents="none" style={[s.curRing, { borderColor: v.brand }]} />}
                </View>
              ))}
            </View>
          </View>
        ))}
        {miss.map((name, n) => (
          <View key={name} style={s.col}>
            <Text numberOfLines={1} style={[s.h4, { color: v.t3 }]}>{name}</Text>
            <View style={s.ts}>
              <View style={[s.tie, { backgroundColor: v.card }]}>
                <Text numberOfLines={1} style={[s.tbd, { color: v.t3 }]}>{n ? t('cq.tbd') : fut(0)}</Text>
                <Text numberOfLines={1} style={[s.tbd, { color: v.t3, borderTopWidth: 1, borderTopColor: v.border2 }]}>{n ? t('cq.tbd') : fut(1)}</Text>
              </View>
            </View>
          </View>
        ))}
      </ScrollView>
      {!!cap && <Text style={[s.cap, { color: v.t3 }]}>{cap}</Text>}
    </>
  );
}

const s = StyleSheet.create({
  cham: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, overflow: 'hidden' },
  chamCup: { fontSize: 24, lineHeight: 34.8 },
  chamTx: { flex: 1, minWidth: 0 },
  chamSmall: { fontSize: 10.5, fontWeight: '800', lineHeight: 15.225, letterSpacing: 0.735, textTransform: 'uppercase' },
  chamName: { fontSize: 17, fontWeight: '800', lineHeight: 24.65 },

  fqbr: { marginHorizontal: -PAD },
  fqbrIn: { gap: GAP, paddingTop: 2, paddingHorizontal: PAD, paddingBottom: 6 },
  col: { width: COL_W, gap: 8 },
  h4: { fontSize: 10.5, fontWeight: '800', lineHeight: 15.225, letterSpacing: 0.735, textTransform: 'uppercase', textAlign: 'center' },
  ts: { flex: 1, justifyContent: 'space-around', gap: 8 },
  tie: { borderRadius: 12, overflow: 'hidden' },
  curRing: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderWidth: 2, borderRadius: 12 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 10 },
  sideName: { flex: 1, minWidth: 0, fontSize: 13, lineHeight: lh(13) },
  sideTot: { fontSize: 14.5, lineHeight: 21.025, fontVariant: ['tabular-nums'] },
  legs: { borderTopWidth: 1 },
  legsG2: { flexDirection: 'row', flexWrap: 'wrap' },
  leg: { paddingVertical: 4, paddingHorizontal: 10 },
  legG2: { width: '50%', paddingRight: 4 },
  legText: { fontSize: 10, fontWeight: '600', lineHeight: 14.5 },
  tbd: { padding: 10, fontSize: 12.5, fontWeight: '600', lineHeight: 18.125 },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8, paddingHorizontal: 4 },
});
