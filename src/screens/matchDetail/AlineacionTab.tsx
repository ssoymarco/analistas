// ── Alineación Tab ────────────────────────────────────────────────────────────
// Rediseño aprobado por el dueño sobre maqueta (1-dic-2026):
// https://claude.ai/artifact/6fMDkt1r75DSMLtztMeDLW
//  • Cancha negra en modo oscuro, verde en modo claro.
//  • Encabezado por equipo (escudo, formación, calificación promedio).
//  • Fotos de 46 px, "22 Cárdenas" legible (la letra se ajusta, no se corta),
//    calificación con color (en vivo / terminado), estrella al mejor del
//    partido, ⚽ por gol, 👟 por asistencia, tarjetas, capitán y "↓77'".
//  • Alineación PROBABLE nuestra (el XI del último partido de cada equipo,
//    fb_match_previews.probable) hasta que llega la confirmada.
//  • Banca completa: primero los que entraron ("↑ 45' por González").
//  • Tocar un jugador abre su tarjeta del partido con "Seguir jugador".
//  • DT: bandera, nacionalidad, edad y trayectoria completa. Sin estadísticas
//    de DT (API-Sports no las tiene).
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  Animated,
  Alert,
  type LayoutChangeEvent,
} from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { useThemeColors } from '../../theme/useTheme';
import { useDarkMode } from '../../contexts/DarkModeContext';
import { useFavorites } from '../../contexts/FavoritesContext';
import type { Match, MatchDetail, LineupPlayer, MatchLineup, MissingPlayer, PlayerRating, Team } from '../../data/types';
import { getCoachProfile, type CoachProfile } from '../../services/football/teams';
import { displayTeam } from '../../services/football/base';
import { nationalityDisplay } from '../../hooks/usePlayerDetail';
import { translateNationalTeam } from '../../utils/nationalTeams';
import { translateAbsenceReason } from '../../utils/absenceReasons';
import { isFriendliesLeague } from '../../config/leagues';
import { isImageUri } from '../../utils/imageUri';
import AdMobBanner from '../../components/AdMobBanner';
import { ADMOB_ENABLED } from '../../config/features';

// ── Optional packages (graceful degradation if missing) ──────────────────────
let ViewShot: any = null;
let Sharing: any   = null;
let MediaLibrary: any = null;
try { ViewShot = require('react-native-view-shot').default; } catch {}
try { Sharing   = require('expo-sharing'); } catch {}
// Guardado directo a galería — módulo nativo del build 1.4.0+; en binarios
// sin él, el botón Guardar cae al share sheet (mismo patrón que Wallpapers).
try { MediaLibrary = require('expo-media-library'); } catch {}

// ── Constants ─────────────────────────────────────────────────────────────────
const HOME_COLOR   = '#3b82f6';
const AWAY_COLOR   = '#f97316';
const SCREEN_WIDTH = Dimensions.get('window').width;
const PITCH_MARGIN = 16;
const PITCH_HEIGHT = 520;   // skeleton (empty state) only
const DOT_SIZE     = 32;    // skeleton ghosts only
const STRIPE_COUNT = 8;

// New pitch
const PHOTO      = 46;
const PHOTO_SM   = 40;      // rows of 5+ players
const ROW_H      = 84;
const NODE_H     = 74;      // photo + gap + name chip

// ── Pitch theme palettes ─────────────────────────────────────────────────────
interface PitchTheme {
  grassA: string;
  grassB: string;
  lineColor: string;
  lineWidth: number;
  goalFrame: string;
  shadow: string;
  dotGlow: string;
  chip: string;
}

const DARK_PITCH: PitchTheme = {
  grassA: '#1a1a1a', grassB: '#262626',
  lineColor: 'rgba(255,255,255,0.85)', lineWidth: 2,
  goalFrame: '#FFFFFF', shadow: 'rgba(0,0,0,0.4)',
  dotGlow: 'rgba(0,0,0,0.5)', chip: 'rgba(0,0,0,0.62)',
};

const LIGHT_PITCH: PitchTheme = {
  grassA: '#2D5F3E', grassB: '#3A7A4F',
  lineColor: 'rgba(255,255,255,0.85)', lineWidth: 2,
  goalFrame: '#FFFFFF', shadow: 'rgba(0,0,0,0.08)',
  dotGlow: 'rgba(0,0,0,0.15)', chip: 'rgba(0,0,0,0.5)',
};

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Group starters into formation rows (row 1 = goalkeeper). */
function groupIntoRows(starters: LineupPlayer[]): LineupPlayer[][] {
  const hasRows = starters.some(p => p.formationRow != null);
  if (hasRows) {
    const rowMap = new Map<number, LineupPlayer[]>();
    for (const p of starters) {
      const r = p.formationRow ?? 99;
      if (!rowMap.has(r)) rowMap.set(r, []);
      rowMap.get(r)!.push(p);
    }
    return Array.from(rowMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([, ps]) => [...ps].sort((a, b) => (a.formationCol ?? 0) - (b.formationCol ?? 0)));
  }
  const sorted = [...starters].sort((a, b) => a.y - b.y);
  const rows: LineupPlayer[][] = [];
  let bucket: LineupPlayer[] = [];
  let lastY = -999;
  for (const p of sorted) {
    if (Math.abs(p.y - lastY) > 14 && bucket.length > 0) {
      rows.push([...bucket].sort((a, b) => a.x - b.x));
      bucket = [];
    }
    bucket.push(p);
    lastY = p.y;
  }
  if (bucket.length > 0) rows.push([...bucket].sort((a, b) => a.x - b.x));
  return rows;
}

/** Sofascore-like scale: red <6 · orange 6–6.4 · yellow 6.5–6.9 · green 7–7.9 · teal 8–8.9 · blue 9+. */
export function ratingColors(r: number): { bg: string; fg: string } {
  if (r < 6)   return { bg: '#dc3a3a', fg: '#fff' };
  if (r < 6.5) return { bg: '#ef7d2d', fg: '#fff' };
  if (r < 7)   return { bg: '#e0b000', fg: '#161616' };
  if (r < 8)   return { bg: '#1aa35a', fg: '#fff' };
  if (r < 9)   return { bg: '#0d8f8f', fg: '#fff' };
  return { bg: '#3b5bfd', fg: '#fff' };
}

const RatingPill: React.FC<{ value: number; star?: boolean; size?: 'sm' | 'md' }> = ({ value, star, size = 'sm' }) => {
  const { bg, fg } = ratingColors(value);
  return (
    <View style={[pill.wrap, { backgroundColor: bg }, size === 'md' && pill.md]}>
      <Text style={[pill.text, { color: fg }, size === 'md' && pill.textMd]}>
        {value.toFixed(1)}{star ? ' ★' : ''}
      </Text>
    </View>
  );
};

const pill = StyleSheet.create({
  wrap: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 6 },
  md: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  text: { fontSize: 11.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  textMd: { fontSize: 15 },
});

/** 77 / 90+3 → "77'" / "90+3'". */
const minuteLabel = (m?: number, added?: number) => (m == null ? '' : `${m}${added ? `+${added}` : ''}'`);

/** ⚽ ⚽ (up to 3, then "⚽×4"). */
const repeatIcon = (icon: string, n: number) => (n > 3 ? `${icon}×${n}` : icon.repeat(n));

/** "28 nov" in the app's language, local time. */
function dayMonth(tsSec: number, monthsShort: string[]): string {
  const d = new Date(tsSec * 1000);
  return `${d.getDate()} ${monthsShort[d.getMonth()] ?? ''}`.trim();
}

function computeAge(dob?: string): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

const teamLabel = (t: Team) => translateNationalTeam(t.name);

// ── Grass & markings ─────────────────────────────────────────────────────────
const GrassStripes: React.FC<{ theme: PitchTheme; height?: number; count?: number }> = ({ theme, height = PITCH_HEIGHT, count = STRIPE_COUNT }) => {
  const stripeH = height / count;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={{ height: stripeH, backgroundColor: i % 2 === 0 ? theme.grassA : theme.grassB }} />
      ))}
    </View>
  );
};

const PitchMarkings: React.FC<{ theme: PitchTheme; height?: number }> = ({ theme, height = PITCH_HEIGHT }) => {
  const lc = theme.lineColor;
  const lw = theme.lineWidth;
  const k = height / PITCH_HEIGHT;
  const PAD = 10; const PEN_W = 56; const PEN_H = Math.round(70 * Math.min(k, 1.4));
  const GOAL_W = 26; const GOAL_H = Math.round(PEN_H * 0.4); const CIRCLE = 84; const ARC_SIZE = 14;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={{ position: 'absolute', top: PAD, left: PAD, right: PAD, bottom: PAD, borderWidth: lw, borderColor: lc, borderRadius: 2 }} />
      <View style={{ position: 'absolute', top: '50%', left: PAD, right: PAD, height: lw, backgroundColor: lc }} />
      <View style={{ position: 'absolute', width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, borderWidth: lw, borderColor: lc, left: '50%', top: '50%', marginLeft: -CIRCLE / 2, marginTop: -CIRCLE / 2 }} />
      <View style={{ position: 'absolute', width: 5, height: 5, borderRadius: 2.5, backgroundColor: lc, left: '50%', top: '50%', marginLeft: -2.5, marginTop: -2.5 }} />
      {/* Top penalty area */}
      <View style={{ position: 'absolute', top: PAD, left: `${(100 - PEN_W) / 2}%`, right: `${(100 - PEN_W) / 2}%`, height: PEN_H, borderWidth: lw, borderColor: lc, borderTopWidth: 0 }} />
      <View style={{ position: 'absolute', top: PAD, left: `${(100 - GOAL_W) / 2}%`, right: `${(100 - GOAL_W) / 2}%`, height: GOAL_H, borderWidth: lw, borderColor: lc, borderTopWidth: 0 }} />
      {/* Bottom penalty area */}
      <View style={{ position: 'absolute', bottom: PAD, left: `${(100 - PEN_W) / 2}%`, right: `${(100 - PEN_W) / 2}%`, height: PEN_H, borderWidth: lw, borderColor: lc, borderBottomWidth: 0 }} />
      <View style={{ position: 'absolute', bottom: PAD, left: `${(100 - GOAL_W) / 2}%`, right: `${(100 - GOAL_W) / 2}%`, height: GOAL_H, borderWidth: lw, borderColor: lc, borderBottomWidth: 0 }} />
      {/* Corners */}
      <View style={{ position: 'absolute', top: PAD - ARC_SIZE / 2, left: PAD - ARC_SIZE / 2, width: ARC_SIZE, height: ARC_SIZE, borderRadius: ARC_SIZE / 2, borderWidth: lw, borderColor: lc }} />
      <View style={{ position: 'absolute', top: PAD - ARC_SIZE / 2, right: PAD - ARC_SIZE / 2, width: ARC_SIZE, height: ARC_SIZE, borderRadius: ARC_SIZE / 2, borderWidth: lw, borderColor: lc }} />
      <View style={{ position: 'absolute', bottom: PAD - ARC_SIZE / 2, left: PAD - ARC_SIZE / 2, width: ARC_SIZE, height: ARC_SIZE, borderRadius: ARC_SIZE / 2, borderWidth: lw, borderColor: lc }} />
      <View style={{ position: 'absolute', bottom: PAD - ARC_SIZE / 2, right: PAD - ARC_SIZE / 2, width: ARC_SIZE, height: ARC_SIZE, borderRadius: ARC_SIZE / 2, borderWidth: lw, borderColor: lc }} />
    </View>
  );
};

// ── Player on the pitch ──────────────────────────────────────────────────────
interface NodeOpts {
  showRating: boolean;
  bestId?: string;
  theme: PitchTheme;
}

const PlayerNode: React.FC<{
  player: LineupPlayer;
  left: number;
  top: number;
  width: number;
  compact: boolean;
  opts: NodeOpts;
  onPress: () => void;
}> = ({ player: p, left, top, width, compact, opts, onPress }) => {
  const size = compact ? PHOTO_SM : PHOTO;
  const out = !!p.unavailable;
  const ev = `${p.goals ? repeatIcon('⚽', p.goals) : ''}${p.assists ? repeatIcon('👟', p.assists) : ''}`;
  // Shrink the name to fit instead of cutting it ("15 Venegas" in a row of 5):
  // ~0.62 em per character of this bold system font (wide letters included), 12 px down to 10 px.
  // adjustsFontSizeToFit stays as a safety net where the platform has it.
  const label = `${p.number} ${p.shortName}`;
  const fontSize = Math.max(10, Math.min(12, Math.floor(((width - 10) / (label.length * 0.62)) * 2) / 2));
  return (
    <TouchableOpacity
      style={[nd.wrap, { left, top, width }]}
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityLabel={`${p.number} ${p.name || p.shortName}`}
    >
      <View style={{ width: size, height: size }}>
        <View style={[nd.photo, { width: size, height: size, borderRadius: size / 2 }, out && { opacity: 0.45 }]}>
          {p.imageUrl && isImageUri(p.imageUrl) ? (
            <Image source={{ uri: p.imageUrl }} style={{ width: size - 4, height: size - 4, borderRadius: (size - 4) / 2 }} contentFit="cover" />
          ) : (
            <Text style={nd.number}>{p.number}</Text>
          )}
        </View>
        {/* top-left: card (or captain) */}
        {p.redCard ? <View style={[nd.card, { backgroundColor: '#ef4444' }]} />
          : p.yellowCard ? <View style={[nd.card, { backgroundColor: '#facc15' }]} />
          : p.isCaptain ? <View style={nd.captain}><Text style={nd.captainText}>C</Text></View>
          : null}
        {/* top-right: rating, or the "unavailable" mark on probable XIs */}
        {out ? (
          p.unavailable!.source === 'redCard'
            ? <View style={[nd.card, nd.cardRight, { backgroundColor: '#ef4444' }]} />
            : <View style={nd.injury}><Text style={nd.injuryText}>+</Text></View>
        ) : opts.showRating && p.rating ? (
          <View style={nd.rating}><RatingPill value={p.rating} star={opts.bestId === p.id} /></View>
        ) : null}
        {/* bottom-left: goals / assists */}
        {ev ? <Text style={nd.events}>{ev}</Text> : null}
        {/* bottom-right: minute taken off */}
        {p.isSubstituted && p.substituteMinute != null ? (
          <View style={nd.off}><Text style={nd.offText}>↓{minuteLabel(p.substituteMinute, p.substituteAddedTime)}</Text></View>
        ) : null}
      </View>
      <View style={[nd.chip, { backgroundColor: opts.theme.chip, maxWidth: width }]}>
        <Text
          style={[nd.name, { fontSize }, out && nd.nameOut]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.83}
        >
          <Text style={nd.num}>{p.number} </Text>{p.shortName}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const nd = StyleSheet.create({
  wrap: { position: 'absolute', height: NODE_H, alignItems: 'center' },
  photo: {
    backgroundColor: '#d9dde3', borderWidth: 2, borderColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  number: { fontSize: 14, fontWeight: '900', color: '#334155' },
  card: {
    position: 'absolute', left: -3, top: -3, width: 11, height: 15, borderRadius: 2,
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.3)', transform: [{ rotate: '-8deg' }],
  },
  cardRight: { left: undefined, right: -4 },
  captain: {
    position: 'absolute', left: -4, top: -4, width: 16, height: 16, borderRadius: 8,
    backgroundColor: '#fbbf24', alignItems: 'center', justifyContent: 'center',
  },
  captainText: { fontSize: 10, fontWeight: '900', color: '#111' },
  injury: {
    position: 'absolute', right: -6, top: -4, width: 18, height: 18, borderRadius: 9,
    backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff',
  },
  injuryText: { color: '#fff', fontSize: 12, fontWeight: '900', lineHeight: 14 },
  rating: { position: 'absolute', right: -14, top: -6 },
  events: {
    position: 'absolute', left: -10, bottom: -5, fontSize: 13,
    textShadowColor: 'rgba(0,0,0,0.9)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 2,
  },
  off: {
    position: 'absolute', right: -14, bottom: -5, backgroundColor: '#fff', borderRadius: 6,
    paddingHorizontal: 3, borderWidth: 1, borderColor: 'rgba(0,0,0,0.2)',
  },
  offText: { fontSize: 10.5, fontWeight: '800', color: '#d23b3b', lineHeight: 14 },
  chip: { marginTop: 7, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 7 },
  name: { fontSize: 12, fontWeight: '600', color: '#fff', textAlign: 'center' },
  nameOut: { textDecorationLine: 'line-through', opacity: 0.8 },
  num: { fontWeight: '800', opacity: 0.75 },
});

/** Faded placeholder for a side with no lineup (probable XI missing for one team). */
const GhostNode: React.FC<{ left: number; top: number; width: number }> = ({ left, top, width }) => (
  <View style={[nd.wrap, { left, top, width, opacity: 0.35 }]} pointerEvents="none">
    <View style={{ width: PHOTO, height: PHOTO, borderRadius: PHOTO / 2, backgroundColor: 'rgba(255,255,255,0.3)' }} />
    <View style={{ marginTop: 9, width: 44, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.3)' }} />
  </View>
);

const GHOST_ROWS = [1, 4, 3, 3];

/** The whole pitch: home on top (keeper at the top edge), away below. */
const Pitch: React.FC<{
  home: MatchLineup | null;
  away: MatchLineup | null;
  theme: PitchTheme;
  opts: NodeOpts;
  onPlayer: (p: LineupPlayer, side: 'home' | 'away') => void;
}> = ({ home, away, theme, opts, onPlayer }) => {
  const [w, setW] = useState(SCREEN_WIDTH - PITCH_MARGIN * 2 - 2);
  const onLayout = (e: LayoutChangeEvent) => {
    const nw = Math.round(e.nativeEvent.layout.width);
    if (nw > 0 && Math.abs(nw - w) > 1) setW(nw);
  };
  const homeRows = home ? groupIntoRows(home.starters) : GHOST_ROWS.map(n => Array.from({ length: n }) as LineupPlayer[]);
  const awayRows = (away ? groupIntoRows(away.starters) : GHOST_ROWS.map(n => Array.from({ length: n }) as LineupPlayer[])).reverse();
  const half = Math.max(homeRows.length, awayRows.length) * ROW_H + 20;
  const H = half * 2;
  const inner = w - 8;  // keep the outer players off the touchline

  const place = (rows: LineupPlayer[][], top0: number, side: 'home' | 'away', real: boolean) =>
    rows.flatMap((row, i) => {
      const n = row.length;
      const nodeW = Math.min(104, Math.floor(inner / n) - 3);
      const cy = top0 + (i + 0.5) * ((half - 30) / rows.length) + 8;
      return row.map((p, j) => {
        const cx = 4 + (j + 0.5) * (inner / n);
        const left = cx - nodeW / 2;
        const top = cy - NODE_H / 2 + (n >= 5 ? 3 : 0);
        return real
          ? <PlayerNode key={`${side}-${p.id}`} player={p} left={left} top={top} width={nodeW} compact={n >= 5} opts={opts} onPress={() => onPlayer(p, side)} />
          : <GhostNode key={`${side}-g${i}-${j}`} left={left} top={top} width={nodeW} />;
      });
    });

  return (
    <View style={{ height: H, backgroundColor: theme.grassA }} onLayout={onLayout}>
      <GrassStripes theme={theme} height={H} count={12} />
      <PitchMarkings theme={theme} height={H} />
      {place(homeRows, 18, 'home', !!home)}
      {place(awayRows, half + 4, 'away', !!away)}
    </View>
  );
};

// ── Advertising banner — shown above and below the pitch ─────────────────────
const MatchBanner: React.FC = () => (
  <View style={{
    height: 40, backgroundColor: '#3b82f6',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  }}>
    {/* Logo mark */}
    <View style={{
      width: 24, height: 24, borderRadius: 6,
      backgroundColor: 'rgba(255,255,255,0.18)',
      alignItems: 'center', justifyContent: 'center',
    }}>
      <Text style={{ fontSize: 13, fontWeight: '900', color: '#fff', includeFontPadding: false }}>A</Text>
    </View>
    {/* Text */}
    <View>
      <Text style={{ fontSize: 13, fontWeight: '800', color: '#fff', letterSpacing: 0.6, lineHeight: 16 }}>
        ANALISTAS APP
      </Text>
      <Text style={{ fontSize: 9, fontWeight: '600', color: 'rgba(255,255,255,0.78)', letterSpacing: 0.4, lineHeight: 12 }}>
        analistasapp.com · DESCARGA YA
      </Text>
    </View>
  </View>
);

// ── Lineup Skeleton (pre-match empty state) ──────────────────────────────────
//
// Renders a full pitch with 11 ghost players per side in a 4-3-3 formation so
// the user sees what's coming instead of a barren empty state. Pulses softly
// to signal "loading / arriving". Used when neither real nor expected lineups
// have been published yet by SportMonks (typically >72h before kick-off).

/** A single placeholder player dot — circle + thin name bar underneath. */
const GhostPlayerDot: React.FC<{ theme: PitchTheme; pulse: Animated.Value }> = ({ theme, pulse }) => {
  const isDarkTheme = theme.grassA.startsWith('#1') || theme.grassA.startsWith('#2d');
  // Soft, mostly-transparent fill that reads on both grass palettes
  const fill   = isDarkTheme ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.35)';
  const ring   = isDarkTheme ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.25)';
  const barBg  = isDarkTheme ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.28)';
  return (
    <Animated.View style={{ alignItems: 'center', gap: 6, opacity: pulse }}>
      <View style={{
        width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2,
        backgroundColor: fill, borderWidth: 2, borderColor: ring,
      }} />
      <View style={{ width: DOT_SIZE * 1.4, height: 6, borderRadius: 3, backgroundColor: barBg }} />
    </Animated.View>
  );
};

/** Empty-state skeleton — pitch + 4-3-3 ghosts per side + notice banner.
 *
 * `limited` = the match already kicked off (or ended) and the lineup never
 * arrived — the "1 hour before" promise is broken, so we stop promising and
 * say honestly that the provider has limited coverage for this match
 * (typical of pre-season friendlies). No pulse either: pulsing = "arriving". */
const LineupSkeleton: React.FC<{ theme: PitchTheme; limited?: boolean; friendly?: boolean }> = ({ theme, limited, friendly }) => {
  const c = useThemeColors();
  const { t } = useTranslation();
  const pulse = useRef(new Animated.Value(limited ? 0.4 : 0.6)).current;

  useEffect(() => {
    if (limited) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.55, duration: 1100, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, limited]);

  // 4-3-3 — visible row order from each goal line forward.
  // Home: GK is closest to top edge; Away: GK is closest to bottom edge.
  const HOME_ROWS = [1, 4, 3, 3];
  const AWAY_ROWS = [3, 3, 4, 1];

  return (
    <View>
      {/* Notice banner — sets expectations about when lineups arrive.
          `limited` variant: neutral colors, no promise of arrival. */}
      <View style={[
        lsk.notice,
        limited
          ? { backgroundColor: 'rgba(142,142,147,0.10)', borderColor: c.border }
          : { backgroundColor: c.accent + '14', borderColor: c.accent + '30' },
      ]}>
        <Text style={lsk.noticeIcon}>{limited ? '📡' : '🏟️'}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[lsk.noticeTitle, { color: c.textPrimary }]}>
            {limited
              ? t(friendly ? 'dataCoverage.limitedFriendly' : 'dataCoverage.limitedGeneric')
              : t('lineup.noLineup')}
          </Text>
          <Text style={[lsk.noticeBody, { color: c.textSecondary }]}>
            {limited ? t('dataCoverage.lineupBody') : t('lineup.availableSoon')}
          </Text>
        </View>
      </View>

      {/* Pitch — same visual treatment as the real one */}
      <View style={[ms.pitchContainer, { backgroundColor: theme.grassA, borderRadius: 0 }]}>
        <View style={[ms.pitchShadow, { borderColor: theme.shadow }]} />
        <View style={ms.pitch}>
          <GrassStripes theme={theme} />
          <PitchMarkings theme={theme} />
          <View style={ms.topHalf}>
            {HOME_ROWS.map((count, ri) => (
              <View key={`h-${ri}`} style={ms.playerRow}>
                {Array.from({ length: count }).map((_, i) => (
                  <GhostPlayerDot key={i} theme={theme} pulse={pulse} />
                ))}
              </View>
            ))}
          </View>
          <View style={ms.bottomHalf}>
            {AWAY_ROWS.map((count, ri) => (
              <View key={`a-${ri}`} style={ms.playerRow}>
                {Array.from({ length: count }).map((_, i) => (
                  <GhostPlayerDot key={i} theme={theme} pulse={pulse} />
                ))}
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
};

const lsk = StyleSheet.create({
  notice: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 16, marginTop: 16, marginBottom: 14,
    borderRadius: 12, borderWidth: 1,
    paddingHorizontal: 14, paddingVertical: 12,
  },
  noticeIcon:  { fontSize: 22 },
  noticeTitle: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  noticeBody:  { fontSize: 12, lineHeight: 17 },
});


// ── Coach helpers ─────────────────────────────────────────────────────────────
const coachInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

// CoachAvatar — photo if available, otherwise colored initials
const CoachAvatar: React.FC<{ name: string; imageUrl?: string; size: number; color: string }> = ({ name, imageUrl, size, color }) => {
  if (imageUrl && isImageUri(imageUrl)) {
    return <Image source={{ uri: imageUrl }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#d9dde3' }} contentFit="cover" />;
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.36, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.5 }}>{coachInitials(name)}</Text>
    </View>
  );
};

/** "Argentina · 56 años" pieces for a coach (only what the provider gave). */
function coachMeta(profile: CoachProfile | null, t: (k: string, o?: any) => string): { flag: string; text: string } | null {
  const nat = nationalityDisplay(profile?.nationality);
  const age = computeAge(profile?.dateOfBirth);
  const parts = [nat?.name, age != null ? t('lineup.age', { count: age }) : null].filter(Boolean) as string[];
  if (!parts.length) return null;
  return { flag: nat?.flag ?? '', text: parts.join(' · ') };
}

interface CoachSheetData {
  lineup: MatchLineup;
  profile: CoachProfile | null;
  teamColor: string;
}

const CoachSheet: React.FC<{ data: CoachSheetData | null; onClose: () => void }> = ({ data, onClose }) => {
  const c = useThemeColors();
  const { t } = useTranslation();
  const { isDark } = useDarkMode();
  if (!data) return null;
  const { lineup, profile, teamColor } = data;
  const name = profile?.name || lineup.coach || 'DT';
  const meta = coachMeta(profile, t);
  const stints = profile?.teams ?? [];
  const year = (s?: string) => (s ? s.slice(0, 4) : '?');
  const period = (s: typeof stints[number]) => {
    const a = year(s.start);
    const z = s.active || !s.end ? (s.active ? t('lineup.present') : '?') : year(s.end);
    return a === z ? a : `${a} – ${z}`;
  };
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[sh.overlay, { backgroundColor: isDark ? 'rgba(0,0,0,0.75)' : 'rgba(0,0,0,0.55)' }]} onPress={onClose} />
      <View style={[sh.sheet, { backgroundColor: isDark ? '#1c1c1e' : '#f2f2f7' }]}>
        <ScrollView contentContainerStyle={sh.content} showsVerticalScrollIndicator={false}>
          <View style={[sh.handle, { backgroundColor: c.border }]} />
          <View style={sh.hero}>
            <CoachAvatar name={name} imageUrl={profile?.photo || lineup.coachImageUrl} size={68} color={teamColor} />
            <View style={{ flex: 1 }}>
              <Text style={[sh.title, { color: c.textPrimary }]} numberOfLines={2}>{name}</Text>
              {meta ? <Text style={[sh.sub, { color: c.textSecondary }]}>{meta.flag ? `${meta.flag} ` : ''}{meta.text}</Text> : null}
            </View>
          </View>
          {stints.length > 0 ? (
            <>
              <Text style={[sh.section, { color: c.textTertiary }]}>
                {t('lineup.career').toUpperCase()} · {t('lineup.stints', { count: stints.length }).toUpperCase()}
              </Text>
              <View style={[sh.list, { backgroundColor: c.card, borderColor: c.border }]}>
                {stints.map((s, i) => (
                  <View key={`${s.id}-${s.start ?? i}`} style={[sh.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                    {s.logo ? <Image source={{ uri: s.logo }} style={sh.rowLogo} contentFit="contain" /> : <View style={sh.rowLogo} />}
                    <Text style={[sh.rowName, { color: c.textPrimary }, s.active && { fontWeight: '800' }]} numberOfLines={1}>
                      {translateNationalTeam(displayTeam(s.id, s.name).name)}
                    </Text>
                    <Text style={[sh.rowRight, { color: s.active ? teamColor : c.textSecondary }]}>{period(s)}</Text>
                  </View>
                ))}
              </View>
            </>
          ) : (
            <Text style={[sh.hint, { color: c.textTertiary }]}>{profile ? t('lineup.noCareer') : t('common.loading')}</Text>
          )}
          <TouchableOpacity style={[sh.close, { backgroundColor: c.surface, borderColor: c.border }]} onPress={onClose} activeOpacity={0.7}>
            <Text style={[sh.closeText, { color: c.textPrimary }]}>{t('common.close')}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
};

// ── Player sheet (tap on a player) ───────────────────────────────────────────
interface PlayerSheetData {
  player: LineupPlayer;
  team: Team;
  teamColor: string;
  starter: boolean;
  rating?: PlayerRating;
  probableSource?: MatchLineup['probableSource'];
}

const PlayerSheet: React.FC<{
  data: PlayerSheetData | null;
  match: Match;
  bestId?: string;
  onClose: () => void;
  onProfile: (p: LineupPlayer, team: Team) => void;
}> = ({ data, match, bestId, onClose, onProfile }) => {
  const c = useThemeColors();
  const { t } = useTranslation();
  const { isDark } = useDarkMode();
  const { isFollowingPlayer, toggleFollowPlayer } = useFavorites();
  if (!data) return null;
  const { player: p, team, starter, rating: r, probableSource } = data;
  const following = isFollowingPlayer(p.id);
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  const played = match.status !== 'scheduled';

  let status = '';
  let statusColor = c.textSecondary;
  if (probableSource) {
    status = t('lineup.probableStarter', { opponent: translateNationalTeam(probableSource.opponent.name), date: dayMonth(probableSource.timestamp, months) });
  } else if (!starter && p.subInMinute != null) {
    status = p.replacedName
      ? t('lineup.cameOnFor', { minute: minuteLabel(p.subInMinute, p.subInAddedTime), name: p.replacedName })
      : t('lineup.cameOn', { minute: minuteLabel(p.subInMinute, p.subInAddedTime) });
    statusColor = '#16a34a';
  } else if (starter && p.isSubstituted && p.substituteMinute != null) {
    status = p.replacedByName
      ? t('lineup.wentOffFor', { minute: minuteLabel(p.substituteMinute, p.substituteAddedTime), name: p.replacedByName })
      : t('lineup.wentOff', { minute: minuteLabel(p.substituteMinute, p.substituteAddedTime) });
    statusColor = '#d23b3b';
  } else if (starter) {
    status = match.status === 'finished' ? t('lineup.fullMatch') : t('lineup.starter');
  } else {
    status = match.status === 'finished' ? t('lineup.didNotPlay') : t('lineup.onBench');
  }

  let unavailable = '';
  if (p.unavailable) {
    unavailable = p.unavailable.source === 'redCard' && probableSource
      ? t('lineup.suspendedRedCard', { opponent: translateNationalTeam(probableSource.opponent.name) })
      : translateAbsenceReason(p.unavailable.reason) || p.unavailable.reason;
  }

  const cells: Array<{ v: string; l: string }> = [];
  if (played && r) {
    const add = (v: number | string | undefined, l: string) => { if (v != null && v !== 0 && v !== '') cells.push({ v: String(v), l }); };
    add(r.minutes ? `${r.minutes}'` : undefined, t('lineup.statMinutes'));
    add(r.goals, t('lineup.statGoals'));
    add(r.assists, t('lineup.statAssists'));
    add(r.shots, t('lineup.statShots'));
    add(r.keyPasses, t('lineup.statKeyPasses'));
    if (r.passes) add(`${r.passesAccurate ?? 0}/${r.passes}`, `${t('lineup.statPasses')} (${r.passAccuracy}%)`);
    add(r.duelsWon, t('lineup.statDuels'));
    add(r.tackles, t('lineup.statTackles'));
    add(r.saves, t('lineup.statSaves'));
  }
  const showRating = played && !!p.rating;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[sh.overlay, { backgroundColor: isDark ? 'rgba(0,0,0,0.75)' : 'rgba(0,0,0,0.55)' }]} onPress={onClose} />
      <View style={[sh.sheet, { backgroundColor: isDark ? '#1c1c1e' : '#f2f2f7' }]}>
        <ScrollView contentContainerStyle={sh.content} showsVerticalScrollIndicator={false}>
          <View style={[sh.handle, { backgroundColor: c.border }]} />
          <View style={sh.hero}>
            {p.imageUrl && isImageUri(p.imageUrl) ? (
              <Image source={{ uri: p.imageUrl }} style={sh.photo} contentFit="cover" />
            ) : (
              <View style={[sh.photo, { backgroundColor: data.teamColor, alignItems: 'center', justifyContent: 'center' }]}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900' }}>{p.number}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={[sh.title, { color: c.textPrimary }]} numberOfLines={2}>{p.number} · {p.shortName}</Text>
              <Text style={[sh.sub, { color: c.textSecondary }]} numberOfLines={1}>
                {[p.position, teamLabel(team)].filter(Boolean).join(' · ')}
              </Text>
              <Text style={[sh.sub, { color: statusColor, fontWeight: '600' }]}>{status}</Text>
              {unavailable ? <Text style={[sh.sub, { color: '#ef4444', fontWeight: '700' }]}>{unavailable}</Text> : null}
            </View>
            {showRating ? (
              <View style={{ alignItems: 'center' }}>
                <RatingPill value={p.rating!} star={bestId === p.id} size="md" />
                <Text style={[sh.tiny, { color: c.textTertiary }]}>{t('lineup.ratingShort')}</Text>
              </View>
            ) : null}
          </View>

          {cells.length > 0 ? (
            <View style={sh.grid}>
              {cells.map(cell => (
                <View key={cell.l} style={[sh.cell, { backgroundColor: c.card }]}>
                  <Text style={[sh.cellV, { color: c.textPrimary }]}>{cell.v}</Text>
                  <Text style={[sh.cellL, { color: c.textSecondary }]} numberOfLines={2}>{cell.l}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <View style={sh.actions}>
            <TouchableOpacity
              style={[sh.btn, following ? { borderColor: c.accent, borderWidth: 1.5 } : { backgroundColor: c.accent }]}
              onPress={() => toggleFollowPlayer(p.id)}
              activeOpacity={0.8}
            >
              <Text style={[sh.btnText, { color: following ? c.accent : '#fff' }]}>
                {following ? `✓ ${t('lineup.following')}` : `+ ${t('lineup.followPlayer')}`}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[sh.btn, { backgroundColor: c.surface, borderColor: c.border, borderWidth: 1 }]}
              onPress={() => onProfile(p, team)}
              activeOpacity={0.8}
            >
              <Text style={[sh.btnText, { color: c.textPrimary }]}>{t('lineup.viewProfile')} ›</Text>
            </TouchableOpacity>
          </View>
          <Text style={[sh.hint, { color: c.textTertiary }]}>{following ? t('lineup.followingHint') : t('lineup.followHint')}</Text>

          <TouchableOpacity style={[sh.close, { backgroundColor: c.surface, borderColor: c.border }]} onPress={onClose} activeOpacity={0.7}>
            <Text style={[sh.closeText, { color: c.textPrimary }]}>{t('common.close')}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
};

const sh = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject },
  sheet: { position: 'absolute', bottom: 0, left: 0, right: 0, maxHeight: '85%', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  content: { paddingHorizontal: 18, paddingBottom: 34, paddingTop: 10 },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  photo: { width: 68, height: 68, borderRadius: 34, backgroundColor: '#d9dde3' },
  title: { fontSize: 20, fontWeight: '800', lineHeight: 24 },
  sub: { fontSize: 13, marginTop: 2, lineHeight: 18 },
  tiny: { fontSize: 11, marginTop: 3 },
  section: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: 8, marginTop: 4 },
  list: { borderRadius: 14, borderWidth: 1, overflow: 'hidden', marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 11 },
  rowLogo: { width: 24, height: 24 },
  rowName: { flex: 1, fontSize: 14, fontWeight: '600' },
  rowRight: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  cell: { width: '31.9%', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 4, alignItems: 'center' },
  cellV: { fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  cellL: { fontSize: 11, textAlign: 'center', marginTop: 1 },
  actions: { flexDirection: 'row', gap: 8 },
  btn: { flex: 1, borderRadius: 12, paddingVertical: 13, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 14.5, fontWeight: '800' },
  hint: { fontSize: 12.5, lineHeight: 17, marginTop: 8, marginBottom: 4 },
  close: { borderRadius: 12, borderWidth: 1, paddingVertical: 13, alignItems: 'center', marginTop: 12 },
  closeText: { fontSize: 15, fontWeight: '700' },
});

// ── Bajas / Sidelined section ─────────────────────────────────────────────────
const reasonIcon = (reason: MissingPlayer['reason']) => {
  switch (reason) {
    case 'injury':       return '🤕';
    case 'suspension':   return '🟨';
    case 'international': return '🌍';
    default:             return '❓';
  }
};

const SidelinedSection: React.FC<{
  home: MissingPlayer[];
  away: MissingPlayer[];
  homeTeamName: string;
  awayTeamName: string;
}> = ({ home, away, homeTeamName, awayTeamName }) => {
  const c = useThemeColors();
  const { t } = useTranslation();

  if (home.length === 0 && away.length === 0) return null;

  const renderList = (players: MissingPlayer[], color: string) => {
    if (players.length === 0) {
      return (
        <Text style={[sls.noSidelined, { color: c.textTertiary }]}>{t('lineup.noSidelined')}</Text>
      );
    }
    return players.map((p, i) => (
      <View key={i} style={sls.playerRow}>
        <Text style={sls.icon}>{reasonIcon(p.reason)}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[sls.playerName, { color: c.textPrimary }]} numberOfLines={1}>{p.name}</Text>
          <Text style={[sls.playerDetail, { color: c.textTertiary }]}>{p.detail}</Text>
        </View>
        <View style={[sls.reasonBadge, { backgroundColor: color + '20' }]}>
          <Text style={[sls.reasonText, { color }]}>
            {p.reason === 'injury'        ? t('lineup.sidelinedInjury')
              : p.reason === 'suspension' ? t('lineup.sidelinedSuspension')
              : p.reason === 'international' ? t('lineup.sidelinedInternational')
              : t('lineup.sidelinedOther')}
          </Text>
        </View>
      </View>
    ));
  };

  return (
    <View style={{ marginTop: 4 }}>
      <Text style={[sls.sectionTitle, { color: c.textTertiary }]}>
        {t('lineup.sidelinedTitle').toUpperCase()}
      </Text>

      {/* Home team */}
      <View style={[sls.card, { backgroundColor: c.card, borderColor: HOME_COLOR + '30' }]}>
        <View style={[sls.teamHeader, { borderBottomColor: c.border }]}>
          <View style={[sls.teamDot, { backgroundColor: HOME_COLOR }]} />
          <Text style={[sls.teamLabel, { color: c.textPrimary }]} numberOfLines={1}>{homeTeamName}</Text>
        </View>
        <View style={sls.listBody}>
          {renderList(home, HOME_COLOR)}
        </View>
      </View>

      {/* Away team */}
      <View style={[sls.card, { backgroundColor: c.card, borderColor: AWAY_COLOR + '30', marginTop: 10 }]}>
        <View style={[sls.teamHeader, { borderBottomColor: c.border }]}>
          <View style={[sls.teamDot, { backgroundColor: AWAY_COLOR }]} />
          <Text style={[sls.teamLabel, { color: c.textPrimary }]} numberOfLines={1}>{awayTeamName}</Text>
        </View>
        <View style={sls.listBody}>
          {renderList(away, AWAY_COLOR)}
        </View>
      </View>
    </View>
  );
};

const sls = StyleSheet.create({
  sectionTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: 10, marginTop: 6 },
  card: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  teamHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1,
  },
  teamDot: { width: 8, height: 8, borderRadius: 4 },
  teamLabel: { fontSize: 13, fontWeight: '800' },
  listBody: { paddingHorizontal: 14, paddingVertical: 8, gap: 10 },
  playerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 },
  icon: { fontSize: 16, width: 22, textAlign: 'center' },
  playerName: { fontSize: 13, fontWeight: '700', lineHeight: 17 },
  playerDetail: { fontSize: 11, fontWeight: '400', marginTop: 1 },
  reasonBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  reasonText: { fontSize: 10, fontWeight: '700' },
  noSidelined: { fontSize: 12, fontStyle: 'italic', paddingVertical: 6 },
});


// ══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════════════════

/** Average rating of everybody who played (starters + subs with a rating). */
function teamAverage(l: MatchLineup): number | null {
  const rs = [...l.starters, ...l.bench].map(p => p.rating).filter((r): r is number => typeof r === 'number' && r > 0);
  return rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null;
}

export const AlineacionTab: React.FC<{ match: Match; detail: MatchDetail }> = ({ match, detail }) => {
  const c = useThemeColors();
  const { t } = useTranslation();
  const { isDark } = useDarkMode();
  const navigation = useNavigation<any>();
  const captureRef = useRef<any>(null);
  // Durante la captura, el banner de AdMob se sustituye por la barra de
  // Analistas: la imagen compartida NO debe llevar publicidad de terceros
  // (feedback dueño 12-jul-2026) — solo las barras "ANALISTAS APP · DESCARGA
  // YA" arriba y abajo. En la app el AdMob se ve normal.
  const [capturing, setCapturing] = useState(false);
  const theme = isDark ? DARK_PITCH : LIGHT_PITCH;
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];

  // ── What to draw: confirmed lineups, our probable XIs, or the skeleton ──
  const hasLineups = (detail.homeLineup.starters?.length ?? 0) > 0 || (detail.awayLineup.starters?.length ?? 0) > 0;
  const probable = !hasLineups && match.status === 'scheduled' && detail.probableLineups
    && (detail.probableLineups.home || detail.probableLineups.away)
    ? detail.probableLineups : null;
  const homeL: MatchLineup | null = hasLineups ? detail.homeLineup : probable?.home ?? null;
  const awayL: MatchLineup | null = hasLineups ? detail.awayLineup : probable?.away ?? null;

  const showRating = hasLineups && (match.status === 'live' || match.status === 'finished');
  const bestId = useMemo(() => {
    if (!hasLineups || match.status !== 'finished') return undefined;
    let best: LineupPlayer | undefined;
    for (const p of [...detail.homeLineup.starters, ...detail.homeLineup.bench, ...detail.awayLineup.starters, ...detail.awayLineup.bench]) {
      if (p.rating && (!best || p.rating > (best.rating ?? 0))) best = p;
    }
    return best?.id;
  }, [hasLineups, match.status, detail.homeLineup, detail.awayLineup]);
  const nodeOpts: NodeOpts = { showRating, bestId, theme };

  // ── Coaches (profile = nationality, age, photo, career; 1 call / 7 days each) ──
  const homeCoachId = homeL?.coachId;
  const awayCoachId = awayL?.coachId;
  const [homeProfile, setHomeProfile] = useState<CoachProfile | null>(null);
  const [awayProfile, setAwayProfile] = useState<CoachProfile | null>(null);
  useEffect(() => {
    let cancelled = false;
    setHomeProfile(null); setAwayProfile(null);
    if (homeCoachId) getCoachProfile(homeCoachId).then(p => { if (!cancelled) setHomeProfile(p); });
    if (awayCoachId) getCoachProfile(awayCoachId).then(p => { if (!cancelled) setAwayProfile(p); });
    return () => { cancelled = true; };
  }, [homeCoachId, awayCoachId]);

  // ── Sheets ──
  const [coachSheet, setCoachSheet] = useState<CoachSheetData | null>(null);
  const [playerSheet, setPlayerSheet] = useState<PlayerSheetData | null>(null);
  const [benchTeam, setBenchTeam] = useState<'home' | 'away'>('home');

  const openPlayer = useCallback((p: LineupPlayer, side: 'home' | 'away') => {
    const lineup = side === 'home' ? homeL : awayL;
    const ratings = side === 'home' ? detail.homePlayerRatings : detail.awayPlayerRatings;
    setPlayerSheet({
      player: p,
      team: side === 'home' ? match.homeTeam : match.awayTeam,
      teamColor: side === 'home' ? HOME_COLOR : AWAY_COLOR,
      starter: !!lineup?.starters.some(s => s.id === p.id),
      rating: ratings.find(r => r.playerId === p.id),
      probableSource: lineup?.isProbable ? lineup.probableSource : undefined,
    });
  }, [homeL, awayL, detail.homePlayerRatings, detail.awayPlayerRatings, match]);

  const openProfile = useCallback((p: LineupPlayer, team: Team) => {
    const playerId = parseInt(p.id, 10);
    setPlayerSheet(null);
    if (!playerId) return;
    navigation.push('PlayerDetail', {
      playerId,
      playerName: p.name || p.shortName,
      playerImage: p.imageUrl,
      teamName: team.name,
      teamLogo: team.logo,
      jerseyNumber: p.number,
    });
  }, [navigation]);

  const handleSave = async () => {
    if (!ViewShot || !captureRef.current) return;
    try {
      setCapturing(true);
      await new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      const uri: string = await captureRef.current.capture();

      if (MediaLibrary) {
        try {
          const { granted } = await MediaLibrary.requestPermissionsAsync(true); // writeOnly
          if (granted) {
            await MediaLibrary.saveToLibraryAsync(uri);
            Alert.alert('✅', t('lineup.savedOk'));
            return;
          }
        } catch { /* cae al share sheet */ }
      }
      if (Sharing && await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          UTI: 'public.png',
          dialogTitle: t('lineup.saveImage'),
        });
      }
    } catch {}
    finally { setCapturing(false); }
  };

  const handleShare = async () => {
    if (!ViewShot || !captureRef.current) return;
    try {
      // Swap AdMob→barra Analistas y esperar a que el re-render pinte antes
      // de capturar (dos frames para asegurar layout en dispositivos lentos).
      setCapturing(true);
      await new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      const uri: string = await captureRef.current.capture();
      if (!Sharing) return;
      if (await Sharing.isAvailableAsync()) {
        // UTI 'public.png': sin él iOS trata el archivo como documento y el
        // share sheet no ofrece "Guardar imagen" (mismo fix que Wallpapers).
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          UTI: 'public.png',
          dialogTitle: t('lineup.shareLineup'),
        });
      }
    } catch {}
    finally { setCapturing(false); }
  };

  if (!homeL && !awayL) {
    return (
      <LineupSkeleton
        theme={theme}
        limited={match.status !== 'scheduled'}
        friendly={isFriendliesLeague(match.league ?? '')}
      />
    );
  }

  // ── Team header (above the pitch for home, below for away) ──
  const TeamHeader = ({ team, lineup }: { team: Team; lineup: MatchLineup | null }) => {
    const avg = showRating && lineup ? teamAverage(lineup) : null;
    const src = lineup?.probableSource;
    return (
      <View style={ms.thead}>
        {isImageUri(team.logo) ? <Image source={{ uri: team.logo }} style={ms.theadLogo} contentFit="contain" /> : null}
        <View style={{ flex: 1 }}>
          <Text style={[ms.theadName, { color: c.textPrimary }]} numberOfLines={1}>{teamLabel(team)}</Text>
          <Text style={[ms.theadSub, { color: c.textSecondary }]} numberOfLines={1}>
            {lineup ? <Text style={[ms.theadFormation, { color: c.textPrimary }]}>{lineup.formation}</Text> : null}
            {src ? `  ·  ${t('lineup.probableFrom', {
              opponent: translateNationalTeam(src.opponent.name),
              date: dayMonth(src.timestamp, months),
              score: `${src.goalsFor}-${src.goalsAgainst}`,
            })}` : !lineup ? t('lineup.probableMissing') : ''}
          </Text>
        </View>
        {avg != null ? (
          <View style={ms.theadRight}>
            <RatingPill value={avg} size="md" />
            <Text style={[ms.theadAvg, { color: c.textSecondary }]}>{t('lineup.avgShort')}</Text>
          </View>
        ) : probable ? (
          <View style={[ms.tag, { backgroundColor: c.accent + '26' }]}>
            <Text style={[ms.tagText, { color: c.accent }]}>{t('lineup.probableTag')}</Text>
          </View>
        ) : null}
      </View>
    );
  };

  // ── Pitch block (captured for sharing) ──
  const PitchBlock = (
    <View style={{ overflow: 'hidden', borderRadius: 18 }}>
      {/* Banner superior: AdMob en la app; barra Analistas en la CAPTURA
          (la imagen compartida no lleva publicidad de terceros). */}
      {capturing ? <MatchBanner /> : (ADMOB_ENABLED && <AdMobBanner />)}
      <View style={[ms.pitchCard, { backgroundColor: c.card, borderColor: c.border }]}>
        <TeamHeader team={match.homeTeam} lineup={homeL} />
        <Pitch home={homeL} away={awayL} theme={theme} opts={nodeOpts} onPlayer={openPlayer} />
        <TeamHeader team={match.awayTeam} lineup={awayL} />
      </View>
      {capturing ? <MatchBanner /> : null}
    </View>
  );

  // ── Bench ──
  const benchLineup = benchTeam === 'home' ? homeL : awayL;
  const bench = benchLineup?.bench ?? [];
  const entered = bench.filter(p => p.subInMinute != null)
    .sort((a, b) => (a.subInMinute! - b.subInMinute!) || ((a.subInAddedTime ?? 0) - (b.subInAddedTime ?? 0)));
  const unused = bench.filter(p => p.subInMinute == null);
  const unusedTitle = match.status === 'finished' ? 'lineup.unused' : match.status === 'live' ? 'lineup.onBenchCount' : 'lineup.substitutes';

  const BenchRow = ({ p, dimmed, first }: { p: LineupPlayer; dimmed: boolean; first: boolean }) => (
    <TouchableOpacity
      style={[ms.benchRow, !first && { borderTopWidth: 1, borderTopColor: c.border }]}
      onPress={() => openPlayer(p, benchTeam)}
      activeOpacity={0.7}
    >
      {p.imageUrl && isImageUri(p.imageUrl) ? (
        <Image source={{ uri: p.imageUrl }} style={[ms.benchPhoto, dimmed && { opacity: 0.5 }]} contentFit="cover" />
      ) : (
        <View style={[ms.benchPhoto, { backgroundColor: benchTeam === 'home' ? HOME_COLOR : AWAY_COLOR, alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={ms.benchNumText}>{p.number}</Text>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={[ms.benchName, { color: dimmed ? c.textTertiary : c.textPrimary }]} numberOfLines={1}>
          <Text style={{ color: c.textTertiary, fontWeight: '700' }}>{p.number}  </Text>{p.shortName}
        </Text>
        {p.subInMinute != null ? (
          <Text style={[ms.benchSub, { color: c.textSecondary }]} numberOfLines={1}>
            <Text style={ms.benchUp}>↑ {minuteLabel(p.subInMinute, p.subInAddedTime)}</Text>
            {p.replacedName ? `  ${t('lineup.replacedFor', { name: p.replacedName })}` : ''}
          </Text>
        ) : null}
      </View>
      <View style={ms.benchRight}>
        {p.goals ? <Text style={ms.benchIcons}>{repeatIcon('⚽', p.goals)}</Text> : null}
        {p.assists ? <Text style={ms.benchIcons}>{repeatIcon('👟', p.assists)}</Text> : null}
        {p.redCard ? <View style={[ms.miniCard, { backgroundColor: '#ef4444' }]} />
          : p.yellowCard ? <View style={[ms.miniCard, { backgroundColor: '#facc15' }]} /> : null}
        {p.subInMinute != null
          ? (showRating ? (p.rating ? <RatingPill value={p.rating} /> : <Text style={{ color: c.textTertiary }}>–</Text>) : null)
          : <View style={[ms.posChip, { borderColor: c.border }]}><Text style={[ms.posText, { color: c.textTertiary }]}>{p.positionShort}</Text></View>}
      </View>
    </TouchableOpacity>
  );

  const coachCard = (side: 'home' | 'away') => {
    const lineup = side === 'home' ? homeL : awayL;
    const profile = side === 'home' ? homeProfile : awayProfile;
    const team = side === 'home' ? match.homeTeam : match.awayTeam;
    const color = side === 'home' ? HOME_COLOR : AWAY_COLOR;
    if (!lineup) return <View style={[ms.coachCard, { backgroundColor: c.card, borderColor: c.border, opacity: 0.5 }]} />;
    const name = profile?.name || lineup.coach || 'DT';
    const meta = coachMeta(profile, t);
    return (
      <TouchableOpacity
        style={[ms.coachCard, { backgroundColor: c.card, borderColor: c.border }]}
        onPress={() => setCoachSheet({ lineup, profile, teamColor: color })}
        activeOpacity={0.7}
      >
        <CoachAvatar name={name} imageUrl={profile?.photo || lineup.coachImageUrl} size={56} color={color} />
        <Text style={[ms.coachName, { color: c.textPrimary }]} numberOfLines={1}>{name}</Text>
        {meta ? (
          <Text style={[ms.coachMeta, { color: c.textSecondary }]} numberOfLines={1}>{meta.flag ? `${meta.flag} ` : ''}{meta.text}</Text>
        ) : null}
        <View style={ms.coachTeamRow}>
          {isImageUri(team.logo) ? <Image source={{ uri: team.logo }} style={ms.coachTeamLogo} contentFit="contain" /> : null}
          <Text style={[ms.coachTeam, { color: c.textTertiary }]} numberOfLines={1}>{teamLabel(team)}</Text>
        </View>
        {profile && profile.teams.length > 0 ? (
          <Text style={[ms.coachLink, { color: c.accent }]}>{t('lineup.career')} ›</Text>
        ) : null}
      </TouchableOpacity>
    );
  };

  return (
    <View style={ms.outer}>
      {probable ? (
        <View style={[ms.notice, { backgroundColor: c.accent + '14', borderColor: c.accent + '40' }]}>
          <Text style={[ms.noticeTitle, { color: c.textPrimary }]}>{t('lineup.probableTitle')}</Text>
          <Text style={[ms.noticeBody, { color: c.textSecondary }]}>{t('lineup.probableBody')}</Text>
        </View>
      ) : null}

      {/* ── Pitch ── */}
      {ViewShot && hasLineups ? (
        <ViewShot ref={captureRef} options={{ format: 'png', quality: 1.0 }}>
          {PitchBlock}
        </ViewShot>
      ) : PitchBlock}

      {/* ── Legend ── */}
      {showRating ? (
        <View style={ms.legend}>
          <Text style={[ms.legendItem, { color: c.textSecondary }]}>⚽ {t('lineup.legendGoal')}</Text>
          <Text style={[ms.legendItem, { color: c.textSecondary }]}>👟 {t('lineup.legendAssist')}</Text>
          <View style={ms.legendRow}>
            <View style={[ms.miniCard, { backgroundColor: '#facc15' }]} />
            <View style={[ms.miniCard, { backgroundColor: '#ef4444' }]} />
            <Text style={[ms.legendItem, { color: c.textSecondary }]}>{t('lineup.legendCard')}</Text>
          </View>
          <View style={ms.legendRow}>
            <View style={ms.legendOff}><Text style={nd.offText}>↓77'</Text></View>
            <Text style={[ms.legendItem, { color: c.textSecondary }]}>{t('lineup.legendSubOff')}</Text>
          </View>
          {bestId ? <Text style={[ms.legendItem, { color: c.textSecondary }]}>★ {t('lineup.legendBest')}</Text> : null}
        </View>
      ) : null}

      {/* ── Share card (confirmed lineups only) ── */}
      {!!(ViewShot && Sharing) && hasLineups && (
        <View style={[ms.shareCard, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={ms.shareCardHeader}>
            <View style={[ms.shareCardIconWrap, { backgroundColor: 'rgba(0,224,150,0.12)' }]}>
              <ShareIcon color={c.accent} size={18} />
            </View>
            <Text style={[ms.shareCardTitle, { color: c.textPrimary }]}>
              {t('lineup.shareLineupTitle')}
            </Text>
          </View>
          <Text style={[ms.shareCardDesc, { color: c.textSecondary }]}>
            {t('lineup.shareLineupDesc')}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
              style={[ms.shareCardBtn, { backgroundColor: c.accent, flex: 1 }]}
              onPress={handleShare}
              activeOpacity={0.82}
            >
              <ShareIcon color="#000" size={15} />
              <Text style={ms.shareCardBtnText}>
                {t('common.share').toUpperCase()}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[ms.shareCardBtn, { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: c.accent, flex: 1 }]}
              onPress={handleSave}
              activeOpacity={0.82}
            >
              <Text style={[ms.shareCardBtnText, { color: c.accent }]}>
                ⬇️ {t('lineup.saveImage').toUpperCase()}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ── Coaches ── */}
      <Text style={[ms.sectionTitle, { color: c.textTertiary }]}>{t('lineup.coachesTitle').toUpperCase()}</Text>
      <View style={ms.coachesRow}>
        {coachCard('home')}
        {coachCard('away')}
      </View>

      {/* ── Bench ── */}
      <Text style={[ms.sectionTitle, { color: c.textTertiary }]}>{t('lineup.benchTitle').toUpperCase()}</Text>
      {probable ? (
        <View style={[ms.emptyCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[ms.emptyCardText, { color: c.textSecondary }]}>{t('lineup.benchPending')}</Text>
        </View>
      ) : (
        <>
          <View style={[ms.segmented, { backgroundColor: c.surface, borderColor: c.border }]}>
            {(['home', 'away'] as const).map(side => {
              const team = side === 'home' ? match.homeTeam : match.awayTeam;
              const on = benchTeam === side;
              return (
                <TouchableOpacity
                  key={side}
                  style={[ms.segBtn, on && { backgroundColor: c.accent }]}
                  onPress={() => setBenchTeam(side)}
                  activeOpacity={0.7}
                >
                  {isImageUri(team.logo) ? <Image source={{ uri: team.logo }} style={ms.segLogo} contentFit="contain" /> : null}
                  <Text style={[ms.segText, { color: on ? '#fff' : c.textTertiary }]} numberOfLines={1}>{teamLabel(team)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={[ms.benchList, { backgroundColor: c.card, borderColor: c.border }]}>
            {bench.length === 0 ? (
              <View style={{ padding: 20, alignItems: 'center' }}>
                <Text style={{ color: c.textTertiary, fontSize: 13 }}>{t('lineup.noBench')}</Text>
              </View>
            ) : (
              <>
                {entered.length > 0 ? (
                  <>
                    <Text style={[ms.benchHeader, { color: c.textTertiary }]}>{t('lineup.entered', { count: entered.length }).toUpperCase()}</Text>
                    {entered.map((p, i) => <BenchRow key={p.id} p={p} dimmed={false} first={i === 0} />)}
                  </>
                ) : null}
                {unused.length > 0 ? (
                  <>
                    <Text style={[ms.benchHeader, { color: c.textTertiary }, entered.length > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                      {t(unusedTitle, { count: unused.length }).toUpperCase()}
                    </Text>
                    {unused.map((p, i) => <BenchRow key={p.id} p={p} dimmed={match.status === 'finished'} first={i === 0} />)}
                  </>
                ) : null}
              </>
            )}
          </View>
        </>
      )}

      {/* ── Bajas y Suspensiones ── */}
      <SidelinedSection
        home={detail.missingPlayers?.home ?? []}
        away={detail.missingPlayers?.away ?? []}
        homeTeamName={match.homeTeam.name}
        awayTeamName={match.awayTeam.name}
      />

      {ADMOB_ENABLED && <AdMobBanner />}

      <View style={{ height: 20 }} />

      <CoachSheet data={coachSheet} onClose={() => setCoachSheet(null)} />
      <PlayerSheet data={playerSheet} match={match} bestId={bestId} onClose={() => setPlayerSheet(null)} onProfile={openProfile} />
    </View>
  );
};

// ── Upload / Export icon — universal share symbol (↑ arrow + base tray) ──────
function UploadIcon({ color, size = 18 }: { color: string; size?: number }) {
  const s = size;
  const th = Math.max(1.8, s * 0.1); // stroke thickness
  const aw = s * 0.28;               // arrowhead arm width
  return (
    <View style={{ width: s, height: s }}>
      <View style={{ position: 'absolute', top: s * 0.06, left: s / 2 - th / 2, width: th, height: s * 0.58, backgroundColor: color, borderRadius: th }} />
      <View style={{ position: 'absolute', top: s * 0.06 + aw * 0.28, left: s / 2 - aw - th * 0.2, width: aw, height: th, backgroundColor: color, borderRadius: th, transform: [{ rotate: '-45deg' }] }} />
      <View style={{ position: 'absolute', top: s * 0.06 + aw * 0.28, right: s / 2 - aw - th * 0.2, width: aw, height: th, backgroundColor: color, borderRadius: th, transform: [{ rotate: '45deg' }] }} />
      <View style={{ position: 'absolute', bottom: s * 0.07, left: s * 0.1, right: s * 0.1, height: th, backgroundColor: color, borderRadius: th }} />
    </View>
  );
}
const ShareIcon = UploadIcon;

// ── Styles ────────────────────────────────────────────────────────────────────

const ms = StyleSheet.create({
  outer: { paddingHorizontal: PITCH_MARGIN, paddingTop: 8 },

  // Probable notice
  notice: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 12 },
  noticeTitle: { fontSize: 15, fontWeight: '800', marginBottom: 3 },
  noticeBody: { fontSize: 13, lineHeight: 18 },

  // Pitch card + team headers
  pitchCard: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  thead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  theadLogo: { width: 28, height: 28 },
  theadName: { fontSize: 15.5, fontWeight: '800' },
  theadSub: { fontSize: 12.5, marginTop: 1 },
  theadFormation: { fontWeight: '800', fontSize: 13 },
  theadRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  theadAvg: { fontSize: 12 },
  tag: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  tagText: { fontSize: 11.5, fontWeight: '800' },

  // Pitch container (skeleton)
  pitchContainer: { borderRadius: 18, padding: 3, overflow: 'hidden' },
  pitchShadow: { ...StyleSheet.absoluteFillObject, borderWidth: 3, borderRadius: 18, opacity: 0.5 },
  pitch: { height: PITCH_HEIGHT, borderRadius: 14, overflow: 'hidden', position: 'relative' },
  topHalf: { flex: 1, flexDirection: 'column', justifyContent: 'space-evenly', paddingVertical: 16, paddingHorizontal: 10, zIndex: 2 },
  bottomHalf: { flex: 1, flexDirection: 'column-reverse', justifyContent: 'space-evenly', paddingVertical: 16, paddingHorizontal: 10, zIndex: 2 },
  playerRow: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center' },

  // Legend
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 6, paddingHorizontal: 4, paddingTop: 10 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendItem: { fontSize: 12.5 },
  legendOff: { backgroundColor: '#fff', borderRadius: 5, paddingHorizontal: 3, borderWidth: 1, borderColor: 'rgba(0,0,0,0.2)' },
  miniCard: { width: 9, height: 12, borderRadius: 2 },

  // Share card
  shareCard: {
    marginTop: 16, marginBottom: 4, borderRadius: 16, borderWidth: 1,
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16, gap: 10,
  },
  shareCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  shareCardIconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  shareCardTitle: { fontSize: 15, fontWeight: '800', flex: 1 },
  shareCardDesc: { fontSize: 13, lineHeight: 19, fontWeight: '400' },
  shareCardBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderRadius: 12, paddingVertical: 13, marginTop: 2,
  },
  shareCardBtnText: { fontSize: 14, fontWeight: '800', color: '#000', letterSpacing: 0.8 },

  // Section title
  sectionTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 1, marginTop: 20, marginBottom: 10 },

  // Coaches
  coachesRow: { flexDirection: 'row', gap: 10 },
  coachCard: { flex: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1, gap: 4 },
  coachName: { fontSize: 14.5, fontWeight: '800', textAlign: 'center', marginTop: 4 },
  coachMeta: { fontSize: 12.5, textAlign: 'center' },
  coachTeamRow: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%' },
  coachTeamLogo: { width: 16, height: 16 },
  coachTeam: { fontSize: 12, fontWeight: '500' },
  coachLink: { fontSize: 13, fontWeight: '700', marginTop: 4 },

  // Segmented toggle
  segmented: { flexDirection: 'row', borderRadius: 12, borderWidth: 1, overflow: 'hidden', marginBottom: 10, padding: 3 },
  segBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, gap: 6, borderRadius: 9 },
  segLogo: { width: 18, height: 18 },
  segText: { fontSize: 14, fontWeight: '700' },

  // Bench list
  benchList: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  benchHeader: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.4, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 },
  benchRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 9, gap: 10 },
  benchPhoto: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#d9dde3' },
  benchNumText: { fontSize: 12, fontWeight: '800', color: '#fff' },
  benchName: { fontSize: 14.5, fontWeight: '600' },
  benchSub: { fontSize: 12.5, marginTop: 1 },
  benchUp: { color: '#16a34a', fontWeight: '800' },
  benchRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  benchIcons: { fontSize: 13 },
  posChip: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  posText: { fontSize: 11, fontWeight: '700' },

  emptyCard: { borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', padding: 16 },
  emptyCardText: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
