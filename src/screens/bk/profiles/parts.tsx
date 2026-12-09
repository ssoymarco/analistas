// Piezas de los perfiles de básquetbol, con las medidas del prototipo (estilos
// «v3: profiles» del módulo NBA): encabezado (`.phero`, `.lbox`, `.ava`, `.aff`,
// `.strip`, `.follow`), tarjetas (`.pc`, `.pch`, `.pcb`), renglones (`.grow`,
// `.lrow`, `.prow`, `.rrow`, `.kv`), tarjeta de partido (`.mcard`), forma (`.fb`),
// recuadros (`.tiles`), tablas pequeñas (`table.qt`, `table.mini`, `.glog`) y la
// nota al pie (`.cap`).
import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from '../../../ui/Text';
import { lh, useV2, type V2Tokens } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { CaraJugador } from '../../../ui/v2/CaraJugador';
import { bkPlayerPhoto } from '../../../services/basketball/photos';
import { TeamLogo } from '../../../ui/v2/TeamLogo';

/** `--hbox` y `--hborder` del prototipo. */
export const hbox = (v: V2Tokens) => (v.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.05)');
export const hborder = (v: V2Tokens) => (v.isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.2)');
export const WIN = '#10b981';
export const LOSS = '#ef4444';

// ── Encabezado ──────────────────────────────────────────────────────────────

/** Línea chica de arriba («NBA · Conferencia Oeste») o de abajo («Alero · NBA»). */
export function HeroLine({ children }: { children: React.ReactNode }) {
  const v = useV2();
  return <Text style={[s.heroLg, { color: v.t3 }]}>{children}</Text>;
}

/** Cuadro del escudo o del logotipo de la liga (`.lbox`, `.lbox.xl`). */
export function LBox({ logo, xl }: { logo: string; xl?: boolean }) {
  const v = useV2();
  return (
    <View style={[xl ? s.lboxXl : s.lbox, { backgroundColor: hbox(v) }]}>
      <TeamLogo logo={logo} size={56} />
    </View>
  );
}

/** Iniciales del jugador sobre la cara común, círculo de 96 (`.ava.jf.in`). */
export function Ava({ name, pid }: { name: string; pid?: string }) {
  return <CaraJugador size={96} initials={name} source={bkPlayerPhoto(pid)} />;
}

export function H2({ children, size = 'n' }: { children: React.ReactNode; size?: 'n' | 'big' | 'xl' }) {
  const v = useV2();
  return <Text style={[s.h2, size === 'big' && s.h2Big, size === 'xl' && s.h2Xl, { color: v.t1 }]}>{children}</Text>;
}

/** Botón «+ Seguir» / «✓ Siguiendo»; `rival` es el de Modo Rival (punteado; activo en rojo). */
export function FollowBtn({ label, on, onPress, rival }: { label: string; on: boolean; onPress: () => void; rival?: boolean }) {
  const v = useV2();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[
        s.follow,
        { borderColor: hborder(v) },
        rival && !on && { borderStyle: 'dashed' },
        on && { backgroundColor: rival ? v.liveDim : v.emeraldDim, borderColor: 'transparent' },
      ]}
    >
      <Text style={[s.followText, { color: on ? (rival ? v.live : v.emerald) : v.t1 }]}>{label}</Text>
    </Pressable>
  );
}

/** Franja de cifras (`.strip`): «#3 Posición · 16-5 Récord · Forma». */
export function Strip({ items }: { items: { value: React.ReactNode; label: string }[] }) {
  const v = useV2();
  return (
    <View style={s.strip}>
      {items.map((it, i) => (
        <View key={i} style={s.stripCell}>
          <View style={s.stripB}>
            {typeof it.value === 'string' || typeof it.value === 'number' ? (
              <Text allowFontScaling={false} style={[s.stripBText, { color: v.t1 }]}>{it.value}</Text>
            ) : (
              it.value
            )}
          </View>
          <Text style={[s.stripSpan, { color: v.t3 }]}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Cuadritos de forma G / P (`.fb`). */
export function FormDots({ seq, n = 5, labels }: { seq: boolean[]; n?: number; labels: { w: string; l: string } }) {
  return (
    <View style={s.fb}>
      {seq.slice(-n).map((w, i) => (
        <View key={i} style={[s.fbI, { backgroundColor: w ? WIN : LOSS }]}>
          <Text allowFontScaling={false} style={s.fbText}>{w ? labels.w : labels.l}</Text>
        </View>
      ))}
    </View>
  );
}

// ── Pestañas ────────────────────────────────────────────────────────────────

export function PTabs<K extends string>({ tabs, value, onChange, auto }: {
  tabs: { key: K; label: string }[]; value: K; onChange: (k: K) => void;
  /** Cada pestaña con el ancho de su texto (`.ptabs.bbtabs` de béisbol). */
  auto?: boolean;
}) {
  const v = useV2();
  return (
    <View style={[s.ptabs, auto && s.ptabsAuto, { backgroundColor: v.bg, borderBottomColor: v.border }]} accessibilityRole="tablist">
      {tabs.map(x => {
        const on = x.key === value;
        return (
          <Pressable
            key={x.key}
            onPress={() => onChange(x.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[s.pt, auto && s.ptAuto, { borderBottomColor: on ? v.accent : 'transparent' }]}
          >
            <Text numberOfLines={1} style={[s.ptText, { color: on ? v.accent : v.t3, fontWeight: on ? '700' : '600' }]}>{x.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ── Tarjetas ────────────────────────────────────────────────────────────────

/** Tarjeta (`.pc`); `pad` le da 16 de relleno; con `onPress` es un botón. */
export function Pc({ children, pad, onPress, style }: { children: React.ReactNode; pad?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  const st = [s.pc, pad && s.pcPad, { backgroundColor: v.card, borderColor: v.border }, style];
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={st}>{children}</Pressable>
  ) : (
    <View style={st}>{children}</View>
  );
}

/** Título de una tarjeta con su nota a la derecha (`.pch`); `up` es el de mayúsculas. */
export function Pch({ title, right, em, up, pos, children }: {
  title: string; right?: string; em?: string; up?: boolean; pos?: boolean; children?: React.ReactNode;
}) {
  const v = useV2();
  return (
    <View style={s.pch}>
      {pos && <View style={[s.pchPos, { backgroundColor: v.accent }]} />}
      <Text numberOfLines={1} style={[up ? s.pchUp : s.pchB, { color: up ? v.t2 : v.t1 }, pos && { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' }]}>{title}</Text>
      {!!right && <Text style={[s.pchSpan, { color: v.t3 }, pos && { flex: 1 }]}>{right}</Text>}
      {!!em && <Text style={[s.pchEm, { color: v.accent }]}>{em}</Text>}
      {children}
    </View>
  );
}

/** Cuerpo de una tarjeta con título (`.pcb`). */
export function Pcb({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.pcb, style]}>{children}</View>;
}

export function H4({ children }: { children: React.ReactNode }) {
  const v = useV2();
  return <Text style={[s.h4, { color: v.t1 }]}>{children}</Text>;
}

/** Subtítulo de una tarjeta con relleno (`.pc .sub`). */
export function Sub({ children }: { children: React.ReactNode }) {
  const v = useV2();
  return <Text style={[s.sub, { color: v.t3 }]}>{children}</Text>;
}

/** Rótulo de sección («ÚLTIMO PARTIDO»). */
export function SLabel({ children }: { children: React.ReactNode }) {
  const v = useV2();
  return <Text style={[s.slabel, { color: v.t3 }]}>{children}</Text>;
}

/** Línea suelta arriba de una lista (`.sline`). */
export function SLine({ children }: { children: React.ReactNode }) {
  const v = useV2();
  return <Text style={[s.sline, { color: v.t3 }]}>{children}</Text>;
}

/** Nota al pie (`.cap`). */
export function Cap({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const v = useV2();
  return <Text style={[s.cap, { color: v.t3 }, style]}>{children}</Text>;
}

/** Renglón dato → valor (`.kv`), con su cifra chica opcional. */
export function Kv({ label, value, small, first, last }: { label: string; value: React.ReactNode; small?: string; first?: boolean; last?: boolean }) {
  const v = useV2();
  return (
    <View style={[s.kv, first ? { paddingTop: 0 } : { borderTopWidth: 1, borderTopColor: v.border2 }, last && { paddingBottom: 0 }]}>
      <Text style={[s.kvText, { color: v.t3 }]}>{label}</Text>
      <Text style={[s.kvText, s.kvB, { color: v.t1 }]}>
        {value}
        {!!small && <Text style={[s.kvSmall, { color: v.t3 }]}>{`  ${small}`}</Text>}
      </Text>
    </View>
  );
}

/** Leyenda de las zonas (`.lg`). */
export function Legend({ items }: { items: { color: string; label: string }[] }) {
  const v = useV2();
  return (
    <View style={s.lg}>
      {items.map(it => (
        <View key={it.label} style={s.lgItem}>
          <View style={[s.lgSq, { backgroundColor: it.color }]} />
          <Text style={[s.lgText, { color: v.t3 }]}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Raya punteada de corte de zona (`tr.cut`). */
export function DashLine({ color, width = 1.5 }: { color: string; width?: number }) {
  return (
    <View style={[s.dashWrap, { height: width, pointerEvents: 'none' }]}>
      <View style={[s.dash, { borderColor: color, borderWidth: width }]} />
    </View>
  );
}

// ── Renglones ───────────────────────────────────────────────────────────────

/** Iniciales sobre la cara común (`.av.jf.in`, 44 px). */
export function Av({ text, pid }: { text: string; pid?: string }) {
  return <CaraJugador size={44} initials={text} source={bkPlayerPhoto(pid)} />;
}

/** Renglón de líder (`.lrow`): lugar, iniciales, nombre con su línea y el valor. */
export function LRow({ rank, av, pid, avNode, name, sub, subLogo, value, onPress, inPad }: {
  rank?: number; av?: string; /** Id del jugador, para su foto si la hay. */ pid?: string; avNode?: React.ReactNode; name: string; sub: string; subLogo?: string;
  value: string; onPress?: () => void; inPad?: boolean;
}) {
  const v = useV2();
  const top = rank != null && rank <= 3;
  const rkColor = rank === 1 ? '#f59e0b' : rank === 2 ? '#a3a3a3' : rank === 3 ? '#d97706' : v.t3;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      style={[s.lrow, inPad && s.lrowPad, { borderTopColor: v.border2 }]}
    >
      {rank != null && (
        <Text allowFontScaling={false} style={[s.rk, { color: rkColor }, top && { fontWeight: '900' }]}>{rank}</Text>
      )}
      {avNode ?? <Av text={av ?? ''} pid={pid} />}
      <View style={s.tx}>
        <Text numberOfLines={1} style={[s.txB, { color: v.t1 }]}>{name}</Text>
        <View style={s.txSmall}>
          {!!subLogo && <TeamLogo logo={subLogo} size={13} />}
          <Text numberOfLines={1} style={[s.txSmallText, { color: v.t3 }]}>{sub}</Text>
        </View>
      </View>
      <View style={[s.val, { backgroundColor: top ? v.accentDim : v.surface }]}>
        <Text allowFontScaling={false} style={[s.valText, { color: top ? v.accent : v.t1 }]}>{value}</Text>
      </View>
    </Pressable>
  );
}

/** Cuadrito de resultado G / P (`.res`); `sm` es el del registro del jugador. */
export function Res({ win, label, sm }: { win: boolean | null; label?: string; sm?: boolean }) {
  return (
    <View style={[sm ? s.resSm : s.res, win != null && { backgroundColor: win ? WIN : LOSS }]}>
      {win != null && <Text allowFontScaling={false} style={[s.resText, sm && { fontSize: 9 }]}>{label}</Text>}
    </View>
  );
}

/** Renglón de un partido con los dos equipos uno sobre otro (`.grow`). */
export function GameRow({ top, sub, live, lines, scores, end, onPress }: {
  top: string; sub?: string; live?: boolean;
  lines: { logo: string; name: string; me?: boolean }[];
  scores: [number, number] | null;
  end: React.ReactNode;
  onPress?: () => void;
}) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" style={[s.grow, { borderTopColor: v.border2 }]}>
      <View style={s.dd}>
        <Text style={[s.ddText, { color: live ? v.live : v.t3 }]}>{top}</Text>
        {!!sub && <Text style={[s.ddSmall, { color: v.t3 }]}>{sub}</Text>}
      </View>
      <View style={s.mm}>
        {lines.map((l, i) => (
          <View key={i} style={s.ln}>
            <TeamLogo logo={l.logo} size={18} />
            <Text numberOfLines={1} style={[s.lnText, { color: l.me ? v.t1 : v.t2 }, l.me && { fontWeight: '700' }]}>{l.name}</Text>
          </View>
        ))}
      </View>
      <View style={s.scs}>
        {!!scores && scores.map((x, i) => (
          <Text key={i} allowFontScaling={false} style={[s.scsB, { color: v.t1 }]}>{x}</Text>
        ))}
      </View>
      {end}
    </Pressable>
  );
}

/** Flechita de «abrir» al final de un renglón (`.chv`). */
export function Chv() {
  const v = useV2();
  return <Text style={[s.chv, { color: v.t3 }]}>›</Text>;
}

// ── Segmentos que no recortan su texto ──────────────────────────────────────

/**
 * Segmentos (`.tseg`) como los del prototipo: cada botón reparte el ancho por igual,
 * pero ninguno queda más angosto que su texto («Asistencias» no se corta). El ancho
 * de cada texto se mide una vez en una copia invisible.
 */
export function FitSeg<K extends string>({ options, value, onChange }: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
}) {
  const v = useV2();
  const [mw, setMw] = React.useState<Record<string, number>>({});
  return (
    <View style={[s.fseg, { backgroundColor: v.surface }]} accessibilityRole="tablist">
      <View style={s.fsegMeasure} aria-hidden>
        {options.map(o => (
          <Text
            key={o.key}
            style={s.fsegText}
            onLayout={e => {
              const w = Math.ceil(e.nativeEvent.layout.width) + 17;
              setMw(m => (m[o.key] === w ? m : { ...m, [o.key]: w }));
            }}
          >
            {o.label}
          </Text>
        ))}
      </View>
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[s.fsegBtn, mw[o.key] != null && { minWidth: mw[o.key] }, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}
          >
            <Text numberOfLines={1} style={[s.fsegText, { color: on ? v.t1 : v.t3 }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ── Recuadros ───────────────────────────────────────────────────────────────

export function Tiles({ cols, children }: { cols: 2 | 3 | 4; children: React.ReactNode }) {
  const items = React.Children.toArray(children);
  const rows: React.ReactNode[][] = [];
  items.forEach((c, i) => { if (i % cols === 0) rows.push([]); rows[rows.length - 1].push(c); });
  return (
    <View style={s.tiles}>
      {rows.map((r, i) => (
        <View key={i} style={s.tilesRow}>
          {r}
          {Array.from({ length: cols - r.length }, (_, k) => <View key={`f${k}`} style={s.tileFill} />)}
        </View>
      ))}
    </View>
  );
}

/** Recuadro de cifra (`.tile`): emoji opcional, valor y nombre. `c4` es el chico de cuatro. */
export function Tile({ icon, value, label, c4 }: { icon?: string; value: React.ReactNode; label: string; c4?: boolean }) {
  const v = useV2();
  return (
    <View style={[s.tile, c4 && s.tile4, { backgroundColor: v.surface, borderColor: v.border }]}>
      {!!icon && <Text allowFontScaling={false} style={s.tileI}>{icon}</Text>}
      <Text allowFontScaling={false} numberOfLines={1} style={[c4 ? s.tileB4 : s.tileB, { color: v.t1 }]}>{value}</Text>
      <Text numberOfLines={1} style={[c4 ? s.tileL4 : s.tileL, { color: v.t3 }]}>{label}</Text>
    </View>
  );
}

/** Recuadro de dato a la izquierda (`.tile.l`). */
export function TileL({ label, value }: { label: string; value: string }) {
  const v = useV2();
  return (
    <View style={[s.tile, s.tileLeft, { backgroundColor: v.surface, borderColor: v.border }]}>
      <Text numberOfLines={1} style={[s.tileLl, { color: v.t3 }]}>{label}</Text>
      <Text numberOfLines={1} style={[s.tileLb, { color: v.t1 }]}>
        {value.split(/(\d[\d.,:]*)/).filter(Boolean).map((r, i) => (
          <Text key={i} allowFontScaling={false} style={/^\d/.test(r) ? s.tileLd : null}>{r}</Text>
        ))}
      </Text>
    </View>
  );
}

/** Recuadro de equipo (`.tile.tm3`): escudo, nombre y récord. */
export function TileTeam({ logo, name, sub, onPress }: { logo: string; name: string; sub: string; onPress: () => void }) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[s.tile, s.tm3, { backgroundColor: v.surface, borderColor: v.border }]}>
      <TeamLogo logo={logo} size={40} />
      <Text numberOfLines={1} style={[s.tm3B, { color: v.t1 }]}>{name}</Text>
      <Text numberOfLines={1} style={[s.tileL, s.tm3L, { color: v.t3 }]}>{sub}</Text>
    </Pressable>
  );
}

// ── Tabla pequeña genérica (`table.qt`, `.glog`, `table.mini`) ─────────────

export interface Col {
  /** Ancho fijo; sin ancho, la columna se reparte el espacio (`flex`). */
  w?: number;
  flex?: number;
  left?: boolean;
  center?: boolean;
}

/** Una fila de celdas con las columnas dadas. */
export function TRow({ cols, children, style, line, onPress }: {
  cols: Col[]; children: React.ReactNode[]; style?: StyleProp<ViewStyle>; line?: boolean; onPress?: () => void;
}) {
  const v = useV2();
  const body = cols.map((c, i) => (
    <View
      key={i}
      style={[
        c.w != null ? { width: c.w } : { flex: c.flex ?? 1, minWidth: 0 },
        { alignItems: c.left ? 'flex-start' : c.center ? 'center' : 'flex-end', justifyContent: 'center' },
      ]}
    >
      {children[i]}
    </View>
  ));
  const st = [s.trow, line && { borderTopWidth: 1, borderTopColor: v.border2 }, style];
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={st}>{body}</Pressable>
  ) : (
    <View style={st}>{body}</View>
  );
}

export const st = StyleSheet.create({
  th: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), fontVariant: ['tabular-nums'] },
  td: { fontSize: 12.5, lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
  tdS: { fontSize: 12.5, fontWeight: '800', lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
});

const s = StyleSheet.create({
  heroLg: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), letterSpacing: 0.3, textAlign: 'center' },
  lbox: { width: 72, height: 72, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  lboxXl: { width: 80, height: 80, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  ava: { width: 88, height: 88, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avaText: { fontSize: 30, fontWeight: '800', lineHeight: lh(30), letterSpacing: 0.6 },
  h2: { fontSize: 20, fontWeight: '800', lineHeight: lh(20), letterSpacing: -0.3, textAlign: 'center' },
  h2Big: { fontSize: 22, lineHeight: lh(22) },
  h2Xl: { fontSize: 24, fontWeight: '900', lineHeight: lh(24) },
  follow: { borderWidth: 1, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 20, marginTop: 2 },
  followText: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },

  strip: { flexDirection: 'row', justifyContent: 'center', gap: 22, marginTop: 8 },
  stripCell: { alignItems: 'center', gap: 3 },
  stripB: { minHeight: 24, height: 26.1, flexDirection: 'row', alignItems: 'center' },
  stripBText: { ...scoreFont(18, '800'), lineHeight: 26 },
  stripSpan: { fontSize: 9, fontWeight: '600', lineHeight: lh(9), letterSpacing: 0.5, textTransform: 'uppercase' },

  fb: { flexDirection: 'row', gap: 3 },
  fbI: { minWidth: 19, height: 19, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  fbText: { fontSize: 9.5, fontWeight: '800', lineHeight: 19, color: '#fff', textAlign: 'center' },

  ptabs: { flexDirection: 'row', paddingHorizontal: 6, borderBottomWidth: 1 },
  pt: { flex: 1, alignItems: 'center', paddingTop: 12, paddingHorizontal: 4, paddingBottom: 10, borderBottomWidth: 2.5 },
  ptabsAuto: { paddingHorizontal: 10 },
  ptAuto: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', paddingHorizontal: 8 },
  ptText: { fontSize: 13, lineHeight: lh(13) },

  pc: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  pcPad: { padding: 16 },
  pch: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 14 },
  pchB: { flex: 1, fontSize: 13, fontWeight: '700', lineHeight: lh(13), letterSpacing: 0.3 },
  pchUp: { flex: 1, fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.8, textTransform: 'uppercase' },
  pchSpan: { fontSize: 11, lineHeight: lh(11) },
  pchEm: { fontSize: 11, fontWeight: '700', lineHeight: lh(11) },
  pchPos: { width: 3, height: 16, borderRadius: 2 },
  pcb: { paddingHorizontal: 14, paddingBottom: 12 },
  h4: { fontSize: 16, fontWeight: '800', lineHeight: lh(16), marginBottom: 10 },
  sub: { fontSize: 12, lineHeight: lh(12), marginTop: -6, marginBottom: 4 },
  slabel: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 1, textTransform: 'uppercase', marginTop: 4, marginHorizontal: 2, marginBottom: -4 },
  sline: { fontSize: 12, lineHeight: lh(12), paddingHorizontal: 2 },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },

  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
  kvText: { fontSize: 13, lineHeight: lh(13) },
  kvB: { fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  kvSmall: { fontSize: 11, fontWeight: '600', lineHeight: lh(11) },

  lg: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  lgItem: { flexDirection: 'row', alignItems: 'center' },
  lgSq: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },
  lgText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },

  dashWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  dash: { borderStyle: 'dashed', height: 6, marginHorizontal: -3 },

  av: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  avText: { fontSize: 11, fontWeight: '800', lineHeight: lh(11) },
  lrow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 14, borderTopWidth: 1 },
  lrowPad: { paddingHorizontal: 0 },
  rk: { width: 18, fontSize: 14, lineHeight: lh(14), textAlign: 'center' },
  tx: { flex: 1, minWidth: 0 },
  txB: { fontSize: 15, fontWeight: '700', lineHeight: lh(15) },
  txSmall: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  txSmallText: { flexShrink: 1, fontSize: 12, lineHeight: lh(12) },
  val: { minWidth: 46, height: 32, borderRadius: 10, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  valText: { fontSize: 15, fontWeight: '800', lineHeight: lh(15), fontVariant: ['tabular-nums'] },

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
  scs: { width: 48, gap: 3, alignItems: 'flex-end' },
  scsB: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  chv: { fontSize: 18, lineHeight: 18 },

  tiles: { gap: 8 },
  tilesRow: { flexDirection: 'row', gap: 8 },
  tileFill: { flex: 1 },
  tile: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' },
  tile4: { paddingVertical: 10, paddingHorizontal: 2 },
  tileI: { fontSize: 18, lineHeight: lh(18) },
  tileB: { ...scoreFont(20, '800'), lineHeight: lh(20) },
  tileB4: { ...scoreFont(17, '800'), lineHeight: lh(17) },
  tileL: { fontSize: 11, fontWeight: '600', lineHeight: lh(14) },
  // La etiqueta va suelta dentro del recuadro: su renglón mide lo del cuerpo (14 × 1.45).
  tileL4: { fontSize: 9.5, fontWeight: '600', lineHeight: lh(14) },
  tileLeft: { alignItems: 'flex-start', paddingVertical: 12, paddingHorizontal: 14 },
  tileLl: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(14) },
  // Letras en Geist y cifras en la de marcadores (la del prototipo solo trae números).
  tileLb: { fontSize: 15, fontWeight: '700', lineHeight: lh(15), marginTop: 2 },
  tileLd: { ...scoreFont(15, '700') },
  tm3: { gap: 6 },
  // Aquí el recuadro es flex: el renglón de la etiqueta mide lo de su propia letra.
  tm3L: { lineHeight: lh(11) },
  // Geist: la letra de cifras del prototipo solo trae números.
  tm3B: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  fseg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12 },
  fsegMeasure: { position: 'absolute', opacity: 0, pointerEvents: 'none', flexDirection: 'row', alignItems: 'flex-start', left: 0, top: 0 },
  fsegBtn: { flexGrow: 1, flexShrink: 1, flexBasis: 0, alignItems: 'center', justifyContent: 'center', padding: 8, borderRadius: 9 },
  fsegText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },

  trow: { flexDirection: 'row', alignItems: 'center' },
});
