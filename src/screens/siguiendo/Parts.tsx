// Piezas de Siguiendo, iguales a las del prototipo (app.js: `sigRow`, `sigBody`,
// `rvRows`; v2.css: `.sec`, `.sgr`, `.sgc`, `.sch`, `.rvr`, `.empty.fe`).
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { SportAvatarBox } from './sportCatalog';
import { CaraJugador } from '../../ui/v2/CaraJugador';
import { SportIcon, type SportId } from '../../ui/v2/icons';
import { haptics } from '../../utils/haptics';
import { isImageUri } from '../../utils/imageUri';
import { initials, type SigItem } from './useSigCatalog';

/** El corazón del encabezado (el mismo trazo que el de la barra, relleno). */
export function HeartIcon({ size = 17, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M12 20.5s-7.5-4.6-7.5-10.3A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.6c0 5.7-7.5 10.3-7.5 10.3z" />
    </Svg>
  );
}

// ── Cuadro del escudo, la foto o la bandera (`.sgi`) ──────────────────────────

export function SigAvatar({ item, big }: { item: SigItem; big?: boolean }) {
  const v = useV2();
  const box = 44;
  const radius = 12;
  const [failed, setFailed] = React.useState(false);
  const hasImage = isImageUri(item.image) && !failed;
  // Otros deportes: su escudo, la cara del piloto o el ícono de la liga, ya armados.
  if (item.icon) return <SportAvatarBox item={item} box={box} radius={radius} />;
  // Jugador: la cara común, en círculo y sin el cuadro (`.sgi:has(.jf)`); sin foto, la silueta.
  if (item.type === 'player') return <CaraJugador uri={hasImage ? item.image : null} size={box} />;
  let inner: React.ReactNode;
  if (item.type === 'league' && hasImage) {
    // El logotipo oficial, sobre blanco en modo oscuro (muchos son oscuros y no se verían).
    return (
      <View style={[s.sgi, { width: box, height: box, borderRadius: radius, backgroundColor: v.isDark ? '#ffffff' : v.surface }]}>
        <Image source={{ uri: item.image }} style={{ width: 30, height: 30 }} contentFit="contain" recyclingKey={item.image} onError={() => setFailed(true)} />
      </View>
    );
  } else if (item.type === 'league') {
    inner = (
      <Text allowFontScaling={false} style={s.em}>
        {item.emoji || '🏆'}
      </Text>
    );
  } else if (hasImage && item.type === 'team') {
    const size = 32;
    inner = (
      <Image
        source={{ uri: item.image }}
        style={{ width: size, height: size }}
        contentFit="contain"
        recyclingKey={item.image}
        onError={() => setFailed(true)}
      />
    );
  } else if (hasImage) {
    inner = (
      <Image
        source={{ uri: item.image }}
        style={{ width: box, height: box }}
        contentFit="cover"
        recyclingKey={item.image}
        onError={() => setFailed(true)}
      />
    );
  } else {
    inner = (
      <Text allowFontScaling={false} style={[s.av, { color: v.t2 }]}>
        {initials(item.name)}
      </Text>
    );
  }
  return <View style={[s.sgi, { width: box, height: box, borderRadius: radius, backgroundColor: v.surface }]}>{inner}</View>;
}

// ── Sección con su encabezado (`.sec` / `.sec-h`) ─────────────────────────────

interface SectionProps {
  title: string;
  /** Ícono del deporte a la izquierda (vista «Todo» y búsqueda). */
  sport?: SportId;
  /** Emoji a la izquierda («Tus rivales»). */
  emoji?: string;
  count?: number | null;
  /** «Ver ›» a la derecha. */
  moreLabel?: string;
  onMore?: () => void;
  children: React.ReactNode;
}

export function SigSection({ title, sport, emoji, count, moreLabel, onMore, children }: SectionProps) {
  const v = useV2();
  return (
    <View style={[s.sec, { backgroundColor: v.card }]}>
      <View style={[s.secH, { backgroundColor: v.surface, borderBottomColor: v.border }]}>
        {sport && <SportIcon sport={sport} size={17.25} color={v.t2} />}
        {emoji && (
          <Text allowFontScaling={false} style={s.secEmoji}>
            {emoji}
          </Text>
        )}
        <Text style={[s.secT, { color: v.t2 }]}>{title}</Text>
        {count != null && (
          <View style={[s.cnt, { backgroundColor: v.card }]}>
            <Text style={[s.cntT, { color: v.t3 }]}>{count}</Text>
          </View>
        )}
        {/* En el prototipo «Ver ›» ocupa el resto del renglón (`button.go{width:100%}`) y su texto queda pegado a la cuenta. */}
        {moreLabel ? (
          <Pressable onPress={onMore} hitSlop={8} accessibilityRole="button" style={s.grow}>
            <Text style={[s.go, { color: v.accent }]}>{moreLabel}</Text>
          </Pressable>
        ) : (
          <View style={s.grow} />
        )}
      </View>
      {children}
    </View>
  );
}

// ── Renglón de algo que sigues o de un resultado (`.sgr`) ─────────────────────

interface RowProps {
  item: SigItem;
  followed: boolean;
  /** Lo dejaste de seguir en esta visita: se queda en su lugar, atenuado. */
  dimmed: boolean;
  last: boolean;
  followingLabel: string;
  followLabel: string;
  pinnedLabel: string;
  /** Avisos apagados con su campana (se sigue, pero no avisa). */
  muted?: boolean;
  bellLabel?: string;
  onOpen: () => void;
  onToggle: () => void;
  /** Sin ella no hay campana (la búsqueda general). */
  onBell?: () => void;
}

export const SigRow = React.memo(function SigRow({
  item,
  followed,
  dimmed,
  last,
  followingLabel,
  followLabel,
  pinnedLabel,
  muted,
  bellLabel,
  onOpen,
  onToggle,
  onBell,
}: RowProps) {
  const v = useV2();
  return (
    <View style={[s.sgr, !last && { borderBottomWidth: 1, borderBottomColor: v.border }]}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={item.name}
        style={({ pressed }) => [s.sgm, dimmed && { opacity: 0.55 }, pressed && { opacity: 0.6 }]}
      >
        <SigAvatar item={item} />
        <View style={s.tx}>
          <Text numberOfLines={1} style={[s.name, { color: v.t1 }]}>
            {item.name}
          </Text>
          <Text numberOfLines={1} style={[s.sub, { color: v.t3 }]}>
            {item.sub}
          </Text>
        </View>
      </Pressable>
      {/* Las ligas no mandan avisos: seguirlas solo las fija arriba en su deporte (`quiet` del prototipo; la F1 sí avisa).
          Lo demás lleva su campana (`.bl`): apagar los avisos sin dejar de seguir. */}
      {followed && (item.type === 'league' && item.sp !== 'f1' ? (
        <View style={s.pin} accessibilityLabel={pinnedLabel}>
          <Text allowFontScaling={false} style={s.pinT}>
            📌
          </Text>
        </View>
      ) : onBell ? (
        <Pressable
          onPress={() => {
            haptics.selection();
            onBell();
          }}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 2 }}
          accessibilityRole="switch"
          accessibilityLabel={bellLabel}
          accessibilityState={{ checked: !muted }}
          style={[s.bl, { backgroundColor: muted ? v.surface : v.emeraldDim }]}
        >
          <Svg width={15} height={15} viewBox="0 0 24 24" fill={muted ? 'none' : v.emerald} stroke={muted ? v.t3 : v.emerald} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
            <Path d="M10.3 21a2 2 0 0 0 3.4 0" />
            {muted && <Path d="M4 4l16 16" />}
          </Svg>
        </Pressable>
      ) : null)}
      <FollowButton followed={followed} label={followed ? followingLabel : followLabel} onPress={onToggle} name={item.name} />
    </View>
  );
});

export function FollowButton({ followed, label, onPress, name }: { followed: boolean; label: string; onPress: () => void; name: string }) {
  const v = useV2();
  return (
    <Pressable
      onPress={() => {
        haptics.medium();
        onPress();
      }}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${name}`}
      accessibilityState={{ selected: followed }}
      style={[
        s.sgf,
        followed
          ? { backgroundColor: 'transparent', borderColor: v.isDark ? 'rgba(52,211,153,0.55)' : 'rgba(5,150,105,0.55)' }
          : { backgroundColor: v.brand, borderColor: v.brand },
      ]}
    >
      <Text numberOfLines={1} style={[s.sgfT, { color: followed ? v.emerald : v.onBrand }]}>
        {label}
      </Text>
    </Pressable>
  );
}

// ── Carrusel de sugeridos (`.slabel.pad` + `.sgs` / `.sgc`) ───────────────────

interface CarouselProps {
  label: string;
  items: SigItem[];
  isFollowed: (item: SigItem) => boolean;
  followingLabel: string;
  followLabel: string;
  onToggle: (item: SigItem) => void;
}

export function SuggestCarousel({ label, items, isFollowed, followingLabel, followLabel, onToggle }: CarouselProps) {
  const v = useV2();
  if (!items.length) return null;
  return (
    <View>
      <Text style={[s.slabel, { color: v.t3 }]}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.sgs}>
        {items.map(item => {
          const on = isFollowed(item);
          return (
            <Pressable
              key={item.key}
              onPress={() => {
                haptics.medium();
                onToggle(item);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${on ? followingLabel : followLabel} ${item.name}`}
              accessibilityState={{ selected: on }}
              style={[
                s.sgc,
                on
                  ? { backgroundColor: v.emeraldDim, borderColor: v.isDark ? 'rgba(52,211,153,0.45)' : 'rgba(5,150,105,0.45)' }
                  : { backgroundColor: v.card, borderColor: v.border },
              ]}
            >
              <SigAvatar item={item} big />
              <Text numberOfLines={1} style={[s.sgcName, { color: v.t1 }]}>
                {item.name}
              </Text>
              <Text numberOfLines={1} style={[s.sgcSub, { color: v.t3 }]}>
                {item.sub}
              </Text>
              <Text numberOfLines={1} style={[s.add, { color: v.emerald }]}>
                {on ? followingLabel : followLabel}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ── «Tus rivales» (`.sec.rvs` / `.rvr`) ──────────────────────────────────────

export interface RivalRowData {
  id: string;
  name: string;
  logo?: string;
  /** Otros deportes: su escudo o la cara del piloto, ya armados (como en los renglones). */
  icon?: (size: number) => React.ReactNode;
  round?: boolean;
}

interface RivalsProps {
  title: string;
  sub: string;
  removeLabel: string;
  rivals: RivalRowData[];
  onRemove: (r: RivalRowData) => void;
}

export function RivalsSection({ title, sub, removeLabel, rivals, onRemove }: RivalsProps) {
  const v = useV2();
  if (!rivals.length) return null;
  return (
    <SigSection title={title} emoji="😈" count={rivals.length}>
      {rivals.map(r => (
        <View key={r.id} style={[s.rvr, { borderTopColor: v.border2 }]}>
          <View style={s.rvm}>
            <View style={s.rvi}>
              {r.icon ? (
                r.icon(r.round ? 40 : 36)
              ) : isImageUri(r.logo) ? (
                <Image source={{ uri: r.logo }} style={s.rviImg} contentFit="contain" recyclingKey={r.logo} />
              ) : (
                <Text allowFontScaling={false} style={[s.av, { color: v.t2 }]}>
                  {initials(r.name)}
                </Text>
              )}
            </View>
            <View style={s.tx}>
              <Text numberOfLines={1} style={[s.name, { color: v.t1 }]}>
                {r.name}
              </Text>
              <Text numberOfLines={1} style={[s.rvSub, { color: v.t3 }]}>
                {sub}
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => {
              haptics.medium();
              onRemove(r);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`${removeLabel} ${r.name}`}
            style={[s.fbtn, { borderColor: v.isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.2)' }]}
          >
            <Text style={[s.fbtnT, { color: v.t1 }]}>{removeLabel}</Text>
          </Pressable>
        </View>
      ))}
    </SigSection>
  );
}

// ── Vacío (`.empty.fe`) ──────────────────────────────────────────────────────

export function SigEmpty({ emoji, sport, title, body }: { emoji?: string; sport?: SportId; title: string; body: string }) {
  const v = useV2();
  return (
    <View style={s.empty}>
      <View style={s.big}>
        {sport ? (
          <SportIcon sport={sport} size={50.6} color={v.t2} />
        ) : (
          <Text allowFontScaling={false} style={s.bigT}>
            {emoji}
          </Text>
        )}
      </View>
      <Text style={[s.emptyT, { color: v.t1 }]}>{title}</Text>
      <Text style={[s.emptyB, { color: v.t2 }]}>{body}</Text>
    </View>
  );
}

// ── Filtros por deporte (`.schs` / `.sch`) ───────────────────────────────────

export interface SportChip {
  key: string;
  label: string;
  sport?: SportId;
  count?: number;
}

interface ChipsProps {
  chips: SportChip[];
  activeKey: string;
  onChange: (key: string) => void;
  /** «＋ Más deportes», la pastilla punteada del final (sin ella, no va). */
  moreLabel?: string;
  /** Relleno de la fila (la bienvenida la pone sin relleno: `.apoc`). */
  contentStyle?: StyleProp<ViewStyle>;
}

export function SportChips({ chips, activeKey, onChange, moreLabel, contentStyle }: ChipsProps) {
  const v = useV2();
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.schs, contentStyle]}>
        {chips.map(c => {
          const on = c.key === activeKey;
          const color = on ? v.onBrand : v.t2;
          return (
            <Pressable
              key={c.key}
              onPress={() => {
                haptics.selection();
                onChange(c.key);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[s.sch, { backgroundColor: on ? v.brand : v.surface, borderColor: on ? v.brand : v.border }]}
            >
              {c.sport && (
                <View style={s.schIc}>
                  <SportIcon sport={c.sport} size={14.4} color={color} />
                </View>
              )}
              <Text numberOfLines={1} style={[s.schT, { color }]}>
                {c.label}
              </Text>
              {!!c.count && <Text style={[s.schN, on ? { color: v.onBrand, opacity: 0.7 } : { color: v.t3 }]}>{c.count}</Text>}
            </Pressable>
          );
        })}
        {!!moreLabel && (
          <View style={[s.sch, s.schDim, { borderColor: v.border }]}>
            <Text numberOfLines={1} style={[s.schT, { color: v.t3 }]}>
              {moreLabel}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  grow: { flex: 1 },

  sgi: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  em: { fontSize: 20, lineHeight: 24 },
  av: { fontSize: 12, fontWeight: '800', lineHeight: lh(12) },

  sec: { marginHorizontal: 16, marginBottom: 8, borderRadius: 12, overflow: 'hidden' },
  secH: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 16, borderBottomWidth: 1 },
  secEmoji: { fontSize: 15, lineHeight: lh(15) },
  secT: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  cnt: { borderRadius: 8, paddingVertical: 1, paddingHorizontal: 6 },
  cntT: { fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5) },
  go: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },

  sgr: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 12 },
  sgm: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, paddingLeft: 14 },
  tx: { flex: 1, minWidth: 0 },
  name: { fontSize: 15, fontWeight: '700', lineHeight: lh(15) },
  sub: { fontSize: 12, lineHeight: lh(12) },
  bl: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pin: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', opacity: 0.8 },
  pinT: { fontSize: 13, lineHeight: lh(13) },
  sgf: { width: 96, alignItems: 'center', paddingVertical: 7, borderRadius: 15, borderWidth: 1.5 },
  sgfT: { fontSize: 12, fontWeight: '800', lineHeight: lh(12) },

  slabel: {
    marginTop: 14,
    marginHorizontal: 18,
    marginBottom: 8,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: lh(11),
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  sgs: { gap: 8, paddingHorizontal: 16, paddingBottom: 4 },
  sgc: {
    width: 104,
    alignItems: 'center',
    gap: 4,
    paddingTop: 12,
    paddingHorizontal: 6,
    paddingBottom: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  sgcName: { maxWidth: '100%', marginTop: 2, fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  sgcSub: { maxWidth: '100%', fontSize: 10, fontWeight: '600', lineHeight: lh(10) },
  add: { marginTop: 4, fontSize: 11, fontWeight: '800', lineHeight: lh(11) },

  rvr: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: 1 },
  rvm: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rvi: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  rviImg: { width: 36, height: 36 },
  rvSub: { fontSize: 11.5, lineHeight: lh(11.5) },
  fbtn: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1.5 },
  fbtnT: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },

  empty: { alignItems: 'center', paddingTop: 44, paddingHorizontal: 28, paddingBottom: 30 },
  big: { height: 63.8, alignItems: 'center', justifyContent: 'center' },
  bigT: { fontSize: 44, lineHeight: 63.8 },
  emptyT: { marginTop: 8, marginBottom: 4, fontSize: 17, fontWeight: '700', lineHeight: lh(17), textAlign: 'center' },
  emptyB: { fontSize: 14, lineHeight: lh(14), textAlign: 'center' },

  schs: { gap: 6, paddingTop: 10, paddingHorizontal: 16, paddingBottom: 2 },
  sch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 16,
    borderWidth: 1,
  },
  schDim: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  schIc: { marginRight: 1 },
  schT: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },
  schN: { fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5) },
});
