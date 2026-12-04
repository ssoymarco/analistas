// Piezas del campeonato y de los perfiles de Fórmula 1, con las medidas del
// prototipo (f1.css): la cara del piloto sobre el color de su equipo (`.dv`),
// la rayita de color (`.tk`), el escudo de la escudería (`.lg`), la barra de
// arriba (`.top` con `.ttl`), el selector Pilotos / Constructores (`.tseg`),
// los renglones de la tabla (`.chr`, `.chh`), el reparto de puntos (`.spl`),
// los cuadritos de cada carrera (`.fc`), el «uno contra uno» (`.sides`, `.vs`)
// y los recuadros de líderes (`.ldt`).
import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Text } from '../../../ui/Text';
import { lh, useV2, type V2Tokens } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { RoundButton } from '../../../ui/v2/RoundButton';
import { BackIcon, ShareIcon, SportIcon } from '../../../ui/v2/icons';

// ── Colores ─────────────────────────────────────────────────────────────────

const GREY = '#64748b';
/** Cuadritos de «Carrera por carrera» (`.fc .w/.p/.s/.x`). */
export const CHIP = { w: '#f59e0b', p: '#10b981', s: '#64748b', x: '#ef4444' };
/** `--series-1..5` del prototipo (gráfica de evolución). */
export const series = (v: V2Tokens) => (v.isDark
  ? ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b']
  : ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac']);

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const f = h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6);
  return [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16) || 0) as [number, number, number];
}
/** `color-mix(in srgb, a p%, b)` con dos colores opacos. */
export function mix(a: string, p: number, b: string): string {
  const x = rgb(a), y = rgb(b);
  const c = x.map((n, i) => Math.round(n * p + y[i] * (1 - p)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
/** `color-mix(in srgb, a p%, transparent)`. */
export function alpha(a: string, p: number): string {
  const x = rgb(a);
  return `rgba(${x[0]},${x[1]},${x[2]},${p})`;
}

// ── Piloto, rayita y escudo ─────────────────────────────────────────────────

/** Cara del piloto recortada sobre el color de su equipo; sin foto, sus siglas (`.dv`). */
export function Dv({ img, text, color, size = 34, border = 1.5 }: {
  img?: string | null; text: string; color?: string | null; size?: number; border?: number;
}) {
  const v = useV2();
  const c = color || GREY;
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size / 2, overflow: 'hidden', flexShrink: 0,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: mix(c, 0.3, v.surface), borderWidth: border, borderColor: alpha(c, 0.7),
      }}
    >
      {img ? (
        <Image
          source={{ uri: img }}
          contentFit="cover"
          contentPosition="top"
          style={{ position: 'absolute', left: -(size - 2 * border) * 0.22, top: 0, width: (size - 2 * border) * 1.44, height: (size - 2 * border) * 1.44 }}
        />
      ) : (
        <Text allowFontScaling={false} style={{ fontSize: size * 0.3, fontWeight: '800', lineHeight: size * 0.3 * 1.2, color: v.t2 }}>
          {text.slice(0, 2)}
        </Text>
      )}
    </View>
  );
}

/** Rayita del color de la escudería (`.tk`). */
export function Tk({ color }: { color?: string | null }) {
  return <View style={[s.tk, { backgroundColor: color || GREY }]} />;
}

/** Escudo de la escudería en su caja de 30 (`.lg`). Sin escudo, sus iniciales sobre su color (`.f1hb`). */
export function TLogo({ logo, color, name, size = 28, box = 30 }: { logo?: string | null; color?: string | null; name?: string; size?: number; box?: number }) {
  const v = useV2();
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      {logo ? (
        <Image source={{ uri: logo }} style={{ width: size, height: size }} contentFit="contain" />
      ) : (
        <View style={[s.f1hb, { backgroundColor: mix(color || GREY, 0.2, v.card), boxShadow: `inset 0px 0px 0px 1.5px ${color || GREY}` }]}>
          <Text allowFontScaling={false} style={[s.f1hbText, { color: v.t1 }]}>{initials(name || '')}</Text>
        </View>
      )}
    </View>
  );
}

/** Iniciales de un nombre de escudería («Red Bull» → «RB», «Williams» → «WI»). */
export function initials(n: string): string {
  const w = n.split(/[\s-]+/).filter(Boolean);
  return (w.length > 1 ? w[0][0] + w[1][0] : n.slice(0, 2)).toUpperCase();
}

// ── Barra de arriba ─────────────────────────────────────────────────────────

/** `.top`: volver, el título con la bandera de Motor y, a la derecha, compartir o el hueco. */
export function Top({ title, onBack, onTitle, onShare, backLabel, shareLabel, titleLabel }: {
  title: string; onBack: () => void; onTitle?: () => void; onShare?: () => void;
  backLabel: string; shareLabel?: string; titleLabel?: string;
}) {
  const v = useV2();
  const ttl = (
    <>
      <SportIcon sport="f1" size={14.95} color={v.t2} />
      <Text numberOfLines={1} style={[s.ttlText, { color: v.t2 }]}>{title}</Text>
    </>
  );
  return (
    <View style={s.top}>
      <RoundButton size={36} onPress={onBack} accessibilityLabel={backLabel}>
        {c => <BackIcon size={20} color={c} />}
      </RoundButton>
      {onTitle ? (
        <Pressable onPress={onTitle} accessibilityRole="button" accessibilityLabel={titleLabel} style={s.ttl}>{ttl}</Pressable>
      ) : (
        <View style={s.ttl}>{ttl}</View>
      )}
      {onShare ? (
        <RoundButton size={36} onPress={onShare} accessibilityLabel={shareLabel ?? ''}>
          {c => <ShareIcon size={17} color={c} />}
        </RoundButton>
      ) : (
        <View style={s.ib} />
      )}
    </View>
  );
}

// ── Selector Pilotos / Constructores ────────────────────────────────────────

export function Tseg<K extends string>({ options, value, onChange, style }: {
  options: { key: K; label: string }[]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle>;
}) {
  const v = useV2();
  return (
    <View style={[s.tseg, { backgroundColor: v.surface }, style]} accessibilityRole="tablist">
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[s.tsegBtn, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}
          >
            <Text numberOfLines={1} style={[s.tsegText, { color: on ? v.t1 : v.t3 }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ── Tabla del campeonato ────────────────────────────────────────────────────

/** Encabezado de la tabla (`.chh`): «PTS» y «DIF». */
export function Chh({ cols }: { cols: [string, string] }) {
  const v = useV2();
  return (
    <View style={s.chh}>
      <View style={{ flex: 1 }} />
      <Text style={[s.chhText, s.chhPts, { color: v.t3 }]}>{cols[0]}</Text>
      <Text style={[s.chhText, s.chhDf, { color: v.t3 }]}>{cols[1]}</Text>
    </View>
  );
}

/** Renglón de la tabla (`.chr`): lugar (con su flecha), cara o escudo, nombre, puntos y diferencia. */
export function Chr({ pos, lead, mv, who, name, sub, extra, pts, df, me, first, onPress, f1ht, dfAuto, nameSize, noPs }: {
  pos: string | number; lead?: boolean; mv?: number; who: React.ReactNode; name: string; sub?: React.ReactNode; extra?: React.ReactNode;
  pts?: string | number; df?: string; me?: boolean; first?: boolean; onPress?: () => void; f1ht?: boolean; dfAuto?: boolean; nameSize?: number; noPs?: boolean;
}) {
  const v = useV2();
  const body = (
    <>
      {!noPs && (
        <View style={s.ps}>
          {pos !== '' && <Text allowFontScaling={false} style={[s.psText, { color: lead ? CHIP.w : v.t3 }]}>{pos}</Text>}
          {!!mv && (
            <Text allowFontScaling={false} style={[s.mv, { color: mv > 0 ? v.emerald : v.live }]}>{`${mv > 0 ? '▲' : '▼'}${Math.abs(mv)}`}</Text>
          )}
        </View>
      )}
      {who}
      <View style={s.tx}>
        <Text numberOfLines={1} style={[s.txB, nameSize ? { fontSize: nameSize, lineHeight: lh(nameSize) } : null, { color: v.t1 }]}>{name}</Text>
        {sub != null && <View style={s.txSmall}>{sub}</View>}
        {extra}
      </View>
      {pts != null && <Text allowFontScaling={false} style={[s.pts, { color: v.t1 }]}>{pts}</Text>}
      {df != null && <Text allowFontScaling={false} style={[s.df, dfAuto && { width: 'auto' }, { color: v.t3 }]}>{df}</Text>}
    </>
  );
  const st = [
    s.chr,
    !first && { borderTopWidth: 1, borderTopColor: v.border2 },
    f1ht && s.f1ht,
    me && { backgroundColor: v.emeraldDim },
  ];
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={st}>{body}</Pressable>
  ) : (
    <View style={st}>{body}</View>
  );
}

/** Texto chico de un renglón (`.tx small`). */
export function Small({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const v = useV2();
  return <Text numberOfLines={1} style={[s.small, { color: v.t3 }, style]}>{children}</Text>;
}

/** De dónde salen los puntos de una escudería (`.spl`): un tramo por piloto. `wide` es el del perfil (`.splw`). */
export function Split({ color, parts, wide, text }: { color: string; parts: number[]; wide?: boolean; text?: string }) {
  const v = useV2();
  return (
    <>
      <View style={[s.spl, wide && s.splW]}>
        {parts.map((p, i) => (
          <View key={i} style={{ flexGrow: p, flexShrink: 1, flexBasis: 0, minWidth: 3, backgroundColor: color, opacity: i === 0 ? 1 : i === 1 ? 0.55 : 0.3 }} />
        ))}
      </View>
      {!!wide && !!text && <Text style={[s.splT, { color: v.t2 }]}>{text}</Text>}
    </>
  );
}

// ── Resultados ──────────────────────────────────────────────────────────────

/** Cuadrito del resultado de una carrera (`.fc i`). */
export function PosChip({ p, out }: { p: number | null; out?: boolean }) {
  const v = useV2();
  const kind = p == null ? 'n' : out ? 'x' : p === 1 ? 'w' : p <= 3 ? 'p' : p <= 10 ? 's' : 'n';
  const bg = kind === 'n' ? v.surface : CHIP[kind as 'w'];
  const txt = p == null ? '–' : out ? 'AB' : String(p);
  return (
    <View style={[s.fc, { backgroundColor: bg }]}>
      <Text allowFontScaling={false} style={[s.fcText, { color: kind === 'n' ? v.t3 : '#fff', fontSize: kind === 'x' ? 9 : 11 }]}>{txt}</Text>
    </View>
  );
}

// ── Uno contra uno ──────────────────────────────────────────────────────────

/** Los dos pilotos arriba del duelo (`.sides`). */
export function Sides2({ a, b }: { a: { node: React.ReactNode; name: string }; b: { node: React.ReactNode; name: string } }) {
  const v = useV2();
  return (
    <View style={s.sides}>
      <View style={s.side}>{a.node}<Text numberOfLines={1} style={[s.sideText, { color: v.t1 }]}>{a.name}</Text></View>
      <View style={[s.side, { justifyContent: 'flex-end' }]}><Text numberOfLines={1} style={[s.sideText, { color: v.t1 }]}>{b.name}</Text>{b.node}</View>
    </View>
  );
}

/** Renglón del duelo (`.vs`): la cifra mayor fuerte y la menor apagada. */
export function VsRow({ a, label, b }: { a: number; label: string; b: number }) {
  const v = useV2();
  const n = (x: number, on: boolean) => (
    <Text allowFontScaling={false} style={[s.vsB, { color: on ? v.t1 : v.t3, fontWeight: on ? '800' : '600' }]}>{x}</Text>
  );
  return (
    <View style={[s.vs, { borderTopColor: v.border2 }]}>
      {n(a, a >= b)}
      <Text style={[s.vsSpan, { color: v.t3 }]}>{label}</Text>
      {n(b, b >= a)}
    </View>
  );
}

/** Enlace azul centrado («Ver a … ›», `.more`). */
export function More({ label, onPress }: { label: string; onPress: () => void }) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[s.more, { borderTopColor: v.border2 }]}>
      <Text style={[s.moreText, { color: v.accent }]}>{label}</Text>
    </Pressable>
  );
}

// ── Líderes ─────────────────────────────────────────────────────────────────

/** Recuadro de líderes (`.tile.l.ldt`): rótulo y los tres primeros. */
export function LeaderTile({ label, rows, onPress }: { label: string; rows: { id: string; n: number; name: string }[]; onPress: (id: string) => void }) {
  const v = useV2();
  return (
    <View style={[s.ldt, { backgroundColor: v.surface, borderColor: v.border }]}>
      <Text numberOfLines={1} style={[s.ldtL, { color: v.t3 }]}>{label}</Text>
      {rows.map((r, i) => (
        <Pressable key={r.id} onPress={() => onPress(r.id)} accessibilityRole="button" style={s.ldr}>
          <Text allowFontScaling={false} style={[s.ldrEm, { color: v.t1 }]}>{r.n}</Text>
          <Text numberOfLines={1} style={[s.ldrText, { color: i === 0 ? v.t1 : v.t2, fontWeight: i === 0 ? '800' : '600' }]}>{r.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// ── Cifras ──────────────────────────────────────────────────────────────────

/**
 * Cifra grande: los números en la letra de marcadores y lo demás («.º», «VER»,
 * «Mercedes») en Geist, como el prototipo (su letra de cifras solo trae números).
 */
export function Num({ children, size, style }: { children: React.ReactNode; size: number; style?: StyleProp<TextStyle> }) {
  const txt = typeof children === 'number' ? String(children) : children;
  const base: TextStyle = { fontSize: size, fontWeight: '800', lineHeight: lh(size) };
  if (typeof txt !== 'string') return <Text allowFontScaling={false} style={[base, style]}>{txt}</Text>;
  const runs = txt.split(/(\d[\d.,:]*)/).filter(Boolean);
  const one = (r: string, i?: number) => (
    <Text key={i} allowFontScaling={false} numberOfLines={1} style={[base, style, /^\d/.test(r) ? { ...scoreFont(size, '800'), lineHeight: lh(size) } : null]}>{r}</Text>
  );
  // Cada tramo es su propio texto: anidados, las dos letras agrandan el renglón.
  return runs.length === 1 ? one(runs[0]) : <View style={s.numRow}>{runs.map(one)}</View>;
}

// ── Recuadros ───────────────────────────────────────────────────────────────

/** Recuadro de cifra (`.tile`): `c4` el chico de cuatro por renglón, si no el de tres. */
export function Tile({ value, label, c4 }: { value: React.ReactNode; label: string; c4?: boolean }) {
  const v = useV2();
  return (
    <View style={[s.tile, c4 && s.tile4, { backgroundColor: v.surface, borderColor: v.border }]}>
      <Num size={c4 ? 17 : 20} style={[{ color: v.t1, fontWeight: '900' }]}>{value}</Num>
      <Text numberOfLines={1} style={[c4 ? s.tileL4 : s.tileL, { color: v.t3 }]}>{label}</Text>
    </View>
  );
}

/** Recuadro de piloto (`.tile.tm3`): su cara, nombre y lugar. */
export function TileDriver({ face, name, sub, onPress }: { face: React.ReactNode; name: string; sub: string; onPress: () => void }) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[s.tile, s.tm3, { backgroundColor: v.surface, borderColor: v.border }]}>
      {face}
      <Text numberOfLines={1} style={[s.tm3B, { color: v.t1 }]}>{name}</Text>
      <Text numberOfLines={1} style={[s.tileL, s.tm3L, { color: v.t3 }]}>{sub}</Text>
    </Pressable>
  );
}

// ── Franja de cifras ────────────────────────────────────────────────────────

/** `.strip`; `past` es la de una temporada anterior (`.f1hs`: sin margen arriba y cifras de 17). */
export function Strip({ items, past }: { items: { value: React.ReactNode; label: string }[]; past?: boolean }) {
  const v = useV2();
  return (
    <View style={[s.strip, past && { marginTop: 0 }]}>
      {items.map((it, i) => (
        <View key={i} style={s.stripCell}>
          <Num size={past ? 17 : 18} style={{ color: v.t1 }}>{it.value}</Num>
          <Text style={[s.stripSpan, { color: v.t3 }]}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

// ── Estilos ─────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  strip: { flexDirection: 'row', justifyContent: 'center', gap: 22, marginTop: 8 },
  stripCell: { alignItems: 'center', gap: 3 },
  stripB: { ...scoreFont(18, '800'), lineHeight: lh(18) },
  stripB17: { ...scoreFont(17, '800'), lineHeight: lh(17) },
  stripSpan: { fontSize: 9, fontWeight: '600', lineHeight: lh(9), letterSpacing: 0.5, textTransform: 'uppercase' },

  numRow: { flexDirection: 'row', alignItems: 'center' },
  tile: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' },
  tile4: { paddingVertical: 10, paddingHorizontal: 2 },
  tileB: { ...scoreFont(20, '800'), lineHeight: lh(20) },
  tileB4: { ...scoreFont(17, '800'), lineHeight: lh(17) },
  tileL: { fontSize: 11, fontWeight: '600', lineHeight: lh(14) },
  // El rótulo va suelto en un renglón de 20.3 y su letra queda un poco abajo del centro.
  tileL4: { fontSize: 9.5, fontWeight: '600', lineHeight: 17.5, paddingTop: 2.8 },
  tm3: { gap: 6 },
  tm3B: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  tm3L: { lineHeight: lh(11) },

  tk: { width: 3, height: 14, borderRadius: 2, flexShrink: 0 },
  f1hb: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  f1hbText: { fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.21 },

  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 8 },
  ttl: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 36 },
  ttlText: { flexShrink: 1, fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  ib: { width: 36, height: 36 },

  tseg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12 },
  tsegBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8, borderRadius: 9 },
  tsegText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },

  chh: { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingBottom: 6 },
  chhText: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5), letterSpacing: 0.475, textAlign: 'right' },
  chhPts: { minWidth: 38 },
  chhDf: { width: 40 },
  chr: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 14 },
  f1ht: { paddingTop: 12, paddingBottom: 10 },
  ps: { width: 16, alignItems: 'center' },
  psText: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), textAlign: 'center', fontVariant: ['tabular-nums'] },
  mv: { fontSize: 8.5, fontWeight: '800', lineHeight: 8.5 },
  tx: { flex: 1, minWidth: 0 },
  txB: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  txSmall: { flexDirection: 'row', alignItems: 'center', gap: 4, overflow: 'hidden' },
  small: { flexShrink: 1, fontSize: 11, lineHeight: lh(11) },
  pts: { minWidth: 38, fontSize: 15, fontWeight: '900', lineHeight: lh(15), textAlign: 'right', fontVariant: ['tabular-nums'] },
  df: { width: 40, fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), textAlign: 'right', fontVariant: ['tabular-nums'] },

  spl: { flexDirection: 'row', gap: 2, height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 5, width: '100%' },
  splW: { height: 12, borderRadius: 6, marginTop: 0 },
  splT: { fontSize: 12, lineHeight: lh(12), marginTop: 8 },

  fc: { width: 26, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  fcText: { fontWeight: '800', lineHeight: 14, fontVariant: ['tabular-nums'] },

  sides: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  sideText: { flexShrink: 1, fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  vs: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1 },
  vsB: { minWidth: 30, fontSize: 13.5, lineHeight: lh(13.5), fontVariant: ['tabular-nums'] },
  vsSpan: { flex: 1, fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), textAlign: 'center' },
  more: { alignItems: 'center', paddingTop: 10, paddingHorizontal: 14, marginTop: 8, borderTopWidth: 1 },
  moreText: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },

  ldt: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, gap: 4 },
  ldtL: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  ldr: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  ldrEm: { minWidth: 22, fontSize: 15, fontWeight: '900', lineHeight: lh(15), fontVariant: ['tabular-nums'] },
  ldrText: { flexShrink: 1, fontSize: 13, lineHeight: lh(13) },
});
