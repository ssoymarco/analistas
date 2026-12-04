// Piezas propias de los perfiles de la NFL, con las medidas del prototipo (estilos
// del módulo NFL): el balón (`SPI.nfl` y `LGI`), la cara del jugador (`.nfa`,
// `.ava.nfava`), la tarjeta de partido con su semana (`.mcard`), la forma con
// empates (`.fb`), el lugar entre los 32 (`.rkm`, `.rkt`), la tabla mini con
// empates, la barra de una cifra (`.sbar`), el aviso de lesión (`.injc`), el
// lugar en el organigrama (`.nfrole`, `.dpt`), el registro de partidos (`.glog`),
// el renglón de partido del calendario de un equipo (`.grow`), el recuadro de
// dato que se parte en dos renglones (`.tile.l`), el enlace al equipo (`.tlink`),
// las pastillas que se deslizan (`.pills`) y los puntos de goles de campo (`.nfp`).
// Lo común con básquetbol se toma de `screens/bk/profiles/parts`.
import React, { useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { Chv, Pc, TRow, hbox, st, type Col } from '../../bk/profiles/parts';
import { initials, type Res } from './model';

export const WIN = '#10b981';
export const LOSS = '#ef4444';
export const TIE = '#94a3b8';
export const resColor = (r: Res) => (r === 'g' ? WIN : r === 'p' ? LOSS : TIE);
/** El empate de los cuadritos de forma: con el negro puro y el claro neutro el prototipo lo pasa a #a3a3a3. */
const formColor = (r: Res) => (r === 'e' ? '#a3a3a3' : resColor(r));

// ── Balones ─────────────────────────────────────────────────────────────────

/** El balón del menú de deportes (`SPI.nfl`): el de la etiqueta de la semana. */
export function SpiNfl({ size = 11.5, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4.5 19.5C3.5 11 11 3.5 19.5 4.5 20.5 13 13 20.5 4.5 19.5z" />
      <Path d="M9.6 14.4l4.8-4.8M10 12.2l1.8 1.8M11.1 11.1l1.8 1.8M12.2 10l1.8 1.8" />
    </Svg>
  );
}

/** El balón de la liga (`LGI`): el proveedor no tiene logotipo de la NFL. */
export function Lgi({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 20c-1-7 5-16 16-16 1 7-5 16-16 16z" />
      <Path d="m9 15 6-6M10.5 11.5l2 2M12.5 9.5l2 2" />
    </Svg>
  );
}

/** Cuadro del balón en el encabezado de la liga (`.lbox.xl`). */
export function LeagueBox() {
  const v = useV2();
  return (
    <View style={[s.lboxXl, { backgroundColor: hbox(v) }]}>
      <Lgi size={44} color={v.emerald} />
    </View>
  );
}

// ── Caras ───────────────────────────────────────────────────────────────────

/** Cara del jugador: su foto o sus iniciales en un círculo (`.nfa`). */
export function Face({ name, photo, size = 34, dim }: { name: string; photo?: string | null; size?: number; dim?: boolean }) {
  const v = useV2();
  const [broken, setBroken] = useState(false);
  return (
    <View style={[s.nfa, { width: size, height: size, borderRadius: size / 2, backgroundColor: v.surface, borderColor: v.border }, dim && { opacity: 0.6 }]}>
      <Text allowFontScaling={false} style={[s.nfaText, { color: v.t2 }]}>{initials(name)}</Text>
      {!!photo && !broken && (
        <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" onError={() => setBroken(true)} />
      )}
    </View>
  );
}

/** Foto grande del encabezado del jugador (`.ava.nfava`). */
export function BigAva({ name, photo }: { name: string; photo?: string | null }) {
  const v = useV2();
  const [broken, setBroken] = useState(false);
  return (
    <View style={[s.ava, { backgroundColor: hbox(v) }]}>
      <Text allowFontScaling={false} style={[s.avaText, { color: v.t2 }]}>{initials(name)}</Text>
      {!!photo && !broken && (
        <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" onError={() => setBroken(true)} />
      )}
    </View>
  );
}

// ── Partidos ────────────────────────────────────────────────────────────────

/** Tarjeta del último y del próximo partido (`matchCard()`): semana, fecha y los dos equipos, el visitante primero. */
export function NflMatchCard({ week, when, away, home, score, onPress }: {
  week: string; when: string;
  away: { logo: string; name: string }; home: { logo: string; name: string };
  score: [number, number] | null;
  onPress: () => void;
}) {
  const v = useV2();
  const side = (x: { logo: string; name: string }) => (
    <View style={s.mt}>
      <TeamLogo logo={x.logo} size={40} />
      <Text numberOfLines={1} style={[s.mtB, { color: v.t1 }]}>{x.name}</Text>
    </View>
  );
  return (
    <Pc onPress={onPress} style={s.mcard}>
      <View style={s.mtop}>
        <View style={[s.chip, { backgroundColor: v.accentDim }]}>
          <SpiNfl color={v.accent} />
          <Text allowFontScaling={false} style={[s.chipText, { color: v.accent }]}>{week}</Text>
        </View>
        <Text style={[s.mtopText, { color: v.t3 }]}>{when}</Text>
      </View>
      <View style={s.mrow2}>
        {side(away)}
        {score ? (
          <View style={s.msc}>
            <Text allowFontScaling={false} style={[s.mscB, { color: v.t1 }]}>{score[0]}</Text>
            <Text allowFontScaling={false} style={[s.mscI, { color: v.t3 }]}>–</Text>
            <Text allowFontScaling={false} style={[s.mscB, { color: v.t1 }]}>{score[1]}</Text>
          </View>
        ) : (
          <Text allowFontScaling={false} style={[s.vs, { color: v.t1 }]}>VS</Text>
        )}
        {side(home)}
      </View>
    </Pc>
  );
}

/** Cuadritos de forma G / P / E (`.fb`). */
export function FormDots({ seq, labels }: { seq: Res[]; labels: Record<Res, string> }) {
  return (
    <View style={s.fb}>
      {seq.map((r, i) => (
        <View key={i} style={[s.fbI, { backgroundColor: formColor(r) }]}>
          <Text allowFontScaling={false} style={s.fbText}>{labels[r]}</Text>
        </View>
      ))}
    </View>
  );
}

/** Cuadrito de resultado (`.res`); `sm` es el del registro del jugador; sin resultado queda el hueco. */
export function ResBox({ r, label, sm }: { r: Res | null; label?: string; sm?: boolean }) {
  return (
    <View style={[sm ? s.resSm : s.res, r && { backgroundColor: resColor(r) }]}>
      {!!r && <Text allowFontScaling={false} style={[s.resText, sm && { fontSize: 9 }]}>{label}</Text>}
    </View>
  );
}

/** Renglón del calendario de un equipo (`gameRow()`): semana y día, «vs Rams» / «en Rams», marcador o hora y resultado. */
export function TeamGameRow({ top, sub, logo, text, score, time, res, resLabel, onPress }: {
  top: string; sub?: string; logo: string; text: string;
  score?: string; time?: string; res: Res | null; resLabel?: string; onPress?: () => void;
}) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" style={[s.grow, { borderTopColor: v.border2 }]}>
      <View style={s.dd}>
        <Text style={[s.ddText, { color: v.t3 }]}>{top}</Text>
        {!!sub && <Text style={[s.ddSmall, { color: v.t3 }]}>{sub}</Text>}
      </View>
      <View style={s.mm}>
        <View style={s.ln}>
          <TeamLogo logo={logo} size={18} />
          <Text numberOfLines={1} style={[s.lnText, { color: v.t1, fontWeight: '700' }]}>{text}</Text>
        </View>
      </View>
      <View style={s.scs}>
        {!!score && <Text allowFontScaling={false} style={[s.scsB, { color: v.t1 }]}>{score}</Text>}
        {!!time && <Text allowFontScaling={false} numberOfLines={1} style={[s.scsB, s.scsHr, { color: v.t3 }]}>{time}</Text>}
      </View>
      <ResBox r={res} label={resLabel} />
      <View style={s.chvBox}>{onPress ? <Chv /> : null}</View>
    </Pressable>
  );
}

/**
 * Equipo en una cuadrícula de cuatro (`.tiles.c4 .tile.tm3`): en el prototipo la regla de `.tiles.c4`
 * gana y el nombre va a 17 px (cortado con «…») y el récord a 9.5 px.
 */
export function TileTeam4({ logo, name, sub, onPress }: { logo: string; name: string; sub: string; onPress: () => void }) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[s.t4, { backgroundColor: v.surface, borderColor: v.border }]}>
      <TeamLogo logo={logo} size={40} />
      <Text numberOfLines={1} style={[s.t4B, { color: v.t1 }]}>{name}</Text>
      <Text numberOfLines={1} style={[s.t4L, { color: v.t3 }]}>{sub}</Text>
    </Pressable>
  );
}

/** Renglón de «Semana de descanso» en el calendario (`.grow.bye`). */
export function ByeRow({ week, text }: { week: string; text: string }) {
  const v = useV2();
  return (
    <View style={[s.grow, { borderTopColor: v.border2 }]}>
      <View style={s.dd}><Text style={[s.ddText, { color: v.t3 }]}>{week}</Text></View>
      <View style={s.mm}><Text style={[s.lnText, s.byeText, { color: v.t3 }]}>{text}</Text></View>
    </View>
  );
}

// ── Cifras ──────────────────────────────────────────────────────────────────

/** Lugar entre los 32 (`.rkt`): verde del 1.º al 10.º, rojo del 23.º en adelante. */
export function RkTag({ n, label }: { n: number; label: string }) {
  const v = useV2();
  const tone = n <= 10 ? 'hi' : n >= 23 ? 'lo' : null;
  return (
    <View style={[s.rkt, { backgroundColor: tone === 'hi' ? v.emeraldDim : tone === 'lo' ? v.liveDim : v.surface }]}>
      <Text allowFontScaling={false} style={[s.rktText, { color: tone === 'hi' ? v.emerald : tone === 'lo' ? v.live : v.t3 }]}>{label}</Text>
    </View>
  );
}

/** Cifra del equipo con su lugar en la NFL y la barra (la llena es el 1.º de 32) (`.rkm`). */
export function Rkm({ label, value, n, ord, first }: { label: string; value: string; n: number | undefined; ord: string; first?: boolean }) {
  const v = useV2();
  const rank = n ?? 32;
  // Con el negro puro y el claro neutro del prototipo, las barras que no son de arriba van en gris (#a3a3a3).
  const tone = rank <= 10 ? v.emerald : '#a3a3a3';
  return (
    <View style={[s.rkm, first ? s.rkmFirst : { borderTopWidth: 1, borderTopColor: v.border2 }]}>
      <View style={s.rkmH}>
        <Text numberOfLines={1} style={[s.rkmSpan, { color: v.t2 }]}>{label}</Text>
        <Text allowFontScaling={false} style={[s.rkmB, { color: v.t1 }]}>{value}</Text>
        {n != null && <RkTag n={n} label={ord} />}
      </View>
      <View style={[s.track, { backgroundColor: v.surface }]}>
        <View style={[s.fill, { width: `${((33 - rank) / 32) * 100}%`, backgroundColor: tone }]} />
      </View>
    </View>
  );
}

/** Barra de una cifra de temporada con su lugar en la NFL (`.sbar`). Sin `pct`, no hay barra (falta el máximo). */
export function SBar({ label, rank, value, pct, color }: { label: string; rank?: string; value: string; pct: number | null; color: string }) {
  const v = useV2();
  return (
    <View style={s.sbar}>
      <View style={[s.sbarH, pct == null && { marginBottom: 0 }]}>
        <Text style={[s.sbarSpan, { color: v.t1 }]}>
          {label}
          {!!rank && <Text style={[s.sbarSmall, { color: v.t3 }]}>{`  ${rank}`}</Text>}
        </Text>
        <Text allowFontScaling={false} style={[s.sbarB, { color: v.t1 }]}>{value}</Text>
      </View>
      {pct != null && (
        <View style={[s.track, { backgroundColor: v.surface }]}>
          <View style={[s.fill, { width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color }]} />
        </View>
      )}
    </View>
  );
}

/** Tabla mini del Resumen del equipo (`table.mini`): su división, con empates. */
export function MiniStand({ rows, me, h, onPressTeam }: {
  rows: { teamId: string; pos: number; logo: string; name: string; w: number; l: number; t: number; pct: string }[];
  me: string;
  h: Record<'pos' | 'team' | 'w' | 'l' | 't' | 'pct', string>;
  onPressTeam?: (id: string) => void;
}) {
  const v = useV2();
  const cols: [keyof typeof h, number][] = [['w', 27.4], ['l', 40.7], ['t', 27.4], ['pct', 76.1]];
  return (
    <View>
      <View style={[s.row, { paddingVertical: 4 }]}>
        <View style={{ width: 34, paddingLeft: 14 }}><Text style={[s.thMini, { color: v.t3 }]}>{h.pos}</Text></View>
        <View style={{ flex: 1, paddingHorizontal: 4 }}><Text style={[s.thMini, { color: v.t3 }]}>{h.team}</Text></View>
        {cols.map(([k, w], i) => (
          <View key={k} style={[s.right, { width: w, paddingHorizontal: 4 }, i === cols.length - 1 && { paddingRight: 14 }]}>
            <Text style={[s.thMini, { color: v.t3 }]}>{h[k]}</Text>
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
            style={[s.row, s.miniRow, { borderTopColor: v.border2 }, on && { backgroundColor: v.accentDim }]}
          >
            <View style={{ width: 34, paddingLeft: 14 }}><Text style={[st.td, { color: v.t2 }]}>{r.pos}</Text></View>
            <View style={[s.tn, { flex: 1, minWidth: 0, paddingHorizontal: 4 }]}>
              <TeamLogo logo={r.logo} size={20} />
              <Text numberOfLines={1} style={[st.td, { color: v.t1, fontWeight: '600', flexShrink: 1 }]}>{r.name}</Text>
            </View>
            {cols.map(([k, w], i) => (
              <View key={k} style={[s.right, { width: w, paddingHorizontal: 4 }, i === cols.length - 1 && { paddingRight: 14 }]}>
                <Text style={[st.td, { color: v.t2 }]}>{k === 'w' ? r.w : k === 'l' ? r.l : k === 't' ? r.t : r.pct}</Text>
              </View>
            ))}
          </Pressable>
        );
      })}
    </View>
  );
}

// ── Jugador ─────────────────────────────────────────────────────────────────

/** Aviso de lesión arriba del Resumen del jugador (`.injc`): ámbar en duda, rojo fuera. */
export function InjCard({ label, text, out }: { label: string; text: string; out: boolean }) {
  const v = useV2();
  const amber = v.amber ?? '#f59e0b';
  return (
    <View
      style={[
        s.injc,
        out
          ? { borderColor: v.isDark ? 'rgba(248,113,113,0.4)' : 'rgba(220,38,38,0.4)', backgroundColor: v.liveDim }
          : { borderColor: 'rgba(245,158,11,0.4)', backgroundColor: 'rgba(245,158,11,0.1)' },
      ]}
    >
      <Text style={[s.injcB, { color: out ? v.live : amber }]}>{label}</Text>
      <Text style={[s.injcSpan, { color: v.t2 }]}>{text}</Text>
    </View>
  );
}

/** Etiqueta del organigrama (`.dpt`): «Titular» en verde, «2.º», y la de duda en ámbar. */
export function Dpt({ label, kind, big }: { label: string; kind?: 'on' | 'q'; big?: boolean }) {
  const v = useV2();
  const amber = v.amber ?? '#f59e0b';
  return (
    <View style={[big ? s.dptBig : s.dpt, { backgroundColor: kind === 'on' ? v.emeraldDim : kind === 'q' ? 'rgba(245,158,11,0.14)' : v.surface }]}>
      <Text allowFontScaling={false} style={[big ? s.dptBigText : s.dptText, { color: kind === 'on' ? v.emerald : kind === 'q' ? amber : v.t3 }]}>{label}</Text>
    </View>
  );
}

/** «Titular · 1.º de 2 en mariscal de campo…» (`.nfrole`). */
export function NfRole({ tag, on, text }: { tag: string; on: boolean; text: string }) {
  const v = useV2();
  return (
    <View style={s.nfrole}>
      <Dpt big label={tag} kind={on ? 'on' : undefined} />
      <Text style={[s.nfroleText, { color: v.t2 }]}>{text}</Text>
    </View>
  );
}

/** Registro partido a partido (`.glog`): fecha, rival, resultado y las cifras de su posición. */
export function GLog({ head, rows, widths }: {
  head: string[];
  rows: { key: string; date: string; vs: string; logo: string; code: string; res: Res; resLabel: string; cells: (string | number)[]; onPress?: () => void }[];
  /** Ancho relativo de cada columna de cifras. */
  widths: number[];
}) {
  const v = useV2();
  const cols: Col[] = [{ flex: 56, left: true }, { flex: 96, left: true }, { flex: 33.5, left: true }, ...widths.map(w => ({ flex: w }))];
  const td = (x: string | number, strong: boolean, k: number) => (
    <Text key={k} allowFontScaling={false} numberOfLines={1} style={[strong ? st.tdS : st.td, s.pad, { color: strong ? v.t1 : v.t2 }]}>{x}</Text>
  );
  return (
    <View style={s.glog}>
      <TRow cols={cols} style={s.glogHead}>
        {head.map((h, i) => <Text key={i} numberOfLines={1} style={[st.th, s.pad, { color: v.t3 }]}>{h}</Text>)}
      </TRow>
      {rows.map(r => (
        <TRow key={r.key} cols={cols} line style={s.glogRow} onPress={r.onPress}>
          {[
            <Text key="d" numberOfLines={1} style={[s.d, s.pad, { color: v.t3 }]}>{r.date}</Text>,
            <View key="o" style={[s.o, s.pad]}>
              <Text style={[st.td, { color: v.t2, fontWeight: '600' }]}>{r.vs}</Text>
              <TeamLogo logo={r.logo} size={16} />
              <Text numberOfLines={1} style={[st.td, { color: v.t2, fontWeight: '600', flexShrink: 1 }]}>{r.code}</Text>
            </View>,
            <View key="r" style={s.pad}><ResBox sm r={r.res} label={r.resLabel} /></View>,
            ...r.cells.map((c, i) => td(c, i === 1, i)),
          ]}
        </TRow>
      ))}
    </View>
  );
}

/** Recuadro de dato a la izquierda (`.tile.l`): el valor se parte en dos renglones si no cabe. */
export function TileL({ label, value }: { label: string; value: string }) {
  const v = useV2();
  return (
    <View style={[s.tileL, { backgroundColor: v.surface, borderColor: v.border }]}>
      <Text numberOfLines={1} style={[s.tileLl, { color: v.t3 }]}>{label}</Text>
      <Text style={[s.tileLb, { color: v.t1 }]}>{value}</Text>
    </View>
  );
}

/** Enlace al equipo al pie del Resumen del jugador (`.tlink`). */
export function TLink({ logo, name, sub, onPress }: { logo: string; name: string; sub: string; onPress: () => void }) {
  const v = useV2();
  return (
    <Pc onPress={onPress} style={s.tlink}>
      <TeamLogo logo={logo} size={44} />
      <View style={s.tx}>
        <Text numberOfLines={1} style={[s.tlinkB, { color: v.t1 }]}>{name}</Text>
        <Text numberOfLines={1} style={[s.tlinkSmall, { color: v.t3 }]}>{sub}</Text>
      </View>
      <Chv />
    </Pc>
  );
}

/** Puntos de los goles de campo por distancia (`.nfp`): cada punto es un intento. */
export function FgdDots({ made, att, color }: { made: number; att: number; color: string }) {
  const v = useV2();
  return (
    <View style={s.nfp}>
      {Array.from({ length: att }, (_, j) => (
        <View key={j} style={[s.nfpI, { backgroundColor: j < made ? color : v.border }]} />
      ))}
    </View>
  );
}

// ── Pastillas ───────────────────────────────────────────────────────────────

/** Pastillas que se deslizan de lado (`.pills`): categorías de líderes o semanas. */
export function Pills<K extends string>({ options, value, onChange, style, flush }: {
  options: { key: K; label: string }[]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle>;
  /** Dentro del panel, sin salirse a los bordes (`.pills` con `padding:0 0 10px` de las semanas de una temporada anterior). */
  flush?: boolean;
}) {
  const v = useV2();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[s.pills, flush && s.pillsFlush, style]} contentContainerStyle={[s.pillsIn, flush && s.pillsInFlush]}>
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[s.pill, { backgroundColor: on ? v.brand : v.surface, borderColor: on ? v.brand : v.border }]}
          >
            <Text numberOfLines={1} style={[s.pillText, { color: on ? v.onBrand : v.t2 }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  lboxXl: { width: 80, height: 80, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  nfa: { borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 },
  nfaText: { fontSize: 11, fontWeight: '800', lineHeight: lh(11) },
  ava: { width: 88, height: 88, borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avaText: { fontSize: 30, fontWeight: '800', lineHeight: lh(30), letterSpacing: 0.6 },

  mcard: { padding: 12 },
  mtop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mtopText: { fontSize: 11, lineHeight: lh(11) },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 6, paddingVertical: 3, paddingHorizontal: 8 },
  chipText: { fontSize: 10, fontWeight: '700', lineHeight: lh(10) },
  mrow2: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  mt: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6 },
  mtB: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  msc: { flexDirection: 'row', alignItems: 'center' },
  mscB: { ...scoreFont(28, '800'), lineHeight: 40.6 },
  mscI: { fontSize: 22, fontWeight: '300', lineHeight: lh(22), marginHorizontal: 6 },
  vs: { ...scoreFont(18, '800'), lineHeight: lh(18) },

  fb: { flexDirection: 'row', gap: 3 },
  fbI: { minWidth: 19, height: 19, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  fbText: { fontSize: 9.5, fontWeight: '800', lineHeight: 19, color: '#fff', textAlign: 'center' },
  res: { width: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginLeft: 4, flexShrink: 0 },
  resSm: { width: 18, height: 18, borderRadius: 5, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  resText: { fontSize: 10, fontWeight: '800', lineHeight: lh(10), color: '#fff' },

  grow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 14, borderTopWidth: 1 },
  dd: { width: 58, flexShrink: 0 },
  ddText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  ddSmall: { fontSize: 10, fontWeight: '600', lineHeight: lh(10) },
  mm: { flex: 1, minWidth: 0, gap: 3 },
  ln: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  lnText: { flexShrink: 1, fontSize: 13, lineHeight: lh(13) },
  scs: { minWidth: 48, gap: 3, alignItems: 'flex-end' },
  scsB: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  t4: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 2, alignItems: 'center', gap: 6 },
  t4B: { maxWidth: '100%', fontSize: 17, fontWeight: '700', lineHeight: lh(17) },
  t4L: { fontSize: 9.5, fontWeight: '600', lineHeight: lh(9.5) },
  scsHr: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  byeText: { fontSize: 12.5, lineHeight: lh(12.5) },
  chvBox: { width: 8, alignItems: 'flex-end' },

  rkt: { borderRadius: 6, paddingVertical: 1, paddingHorizontal: 5 },
  rktText: { fontSize: 9.5, fontWeight: '800', lineHeight: lh(9.5) },
  rkm: { paddingVertical: 8 },
  rkmFirst: { paddingTop: 2 },
  rkmH: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  rkmSpan: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  rkmB: { fontSize: 14, fontWeight: '800', lineHeight: lh(14), fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },

  sbar: { marginTop: 12 },
  sbarH: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 },
  sbarSpan: { flexShrink: 1, fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  sbarSmall: { fontSize: 11, fontWeight: '500', lineHeight: lh(11) },
  sbarB: { fontSize: 14, fontWeight: '800', lineHeight: lh(14), fontVariant: ['tabular-nums'] },

  row: { flexDirection: 'row', alignItems: 'center' },
  right: { alignItems: 'flex-end', justifyContent: 'center' },
  tn: { flexDirection: 'row', alignItems: 'center', gap: 8, overflow: 'hidden' },
  thMini: { fontSize: 9, fontWeight: '700', lineHeight: lh(9) },
  miniRow: { paddingVertical: 8, borderTopWidth: 1 },

  injc: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 14, borderWidth: 1, borderRadius: 14 },
  injcB: { fontSize: 12, fontWeight: '800', lineHeight: lh(12) },
  injcSpan: { flex: 1, fontSize: 12.5, lineHeight: lh(12.5) },
  dpt: { borderRadius: 6, paddingVertical: 1, paddingHorizontal: 6, marginLeft: 7 },
  dptText: { fontSize: 9, fontWeight: '800', lineHeight: lh(9), letterSpacing: 0.36 },
  dptBig: { borderRadius: 6, paddingVertical: 2, paddingHorizontal: 8, flexShrink: 0 },
  dptBigText: { fontSize: 10, fontWeight: '800', lineHeight: lh(10), letterSpacing: 0.4 },
  nfrole: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nfroleText: { flex: 1, fontSize: 12.5, lineHeight: lh(12.5) },

  glog: { marginHorizontal: -4 },
  glogHead: { paddingVertical: 6 },
  glogRow: { paddingVertical: 8 },
  pad: { paddingHorizontal: 4 },
  d: { fontSize: 11.5, lineHeight: lh(11.5) },
  o: { flexDirection: 'row', alignItems: 'center', gap: 5 },

  tileL: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 },
  tileLl: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(14) },
  tileLb: { fontSize: 15, fontWeight: '700', lineHeight: lh(15), marginTop: 2 },

  tlink: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  tx: { flex: 1, minWidth: 0 },
  tlinkB: { fontSize: 16, fontWeight: '700', lineHeight: lh(16) },
  tlinkSmall: { fontSize: 12, lineHeight: lh(12) },

  nfp: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  nfpI: { width: 10, height: 10, borderRadius: 5 },

  pills: { marginHorizontal: -16, flexGrow: 0 },
  pillsIn: { gap: 8, paddingHorizontal: 16, paddingBottom: 2 },
  pillsFlush: { marginHorizontal: 0 },
  pillsInFlush: { paddingHorizontal: 0, paddingBottom: 10 },
  pill: { borderWidth: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 14 },
  pillText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
});
