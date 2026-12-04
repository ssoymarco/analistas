// La cancha con los dos equipos (`pitch` del prototipo): franjas de pasto que
// cambian con el tema, las líneas, la etiqueta de formación de cada equipo y
// cada titular con su número, nombre, calificación y lo que hizo en el partido.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { Text } from '../../../ui/Text';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { useV2 } from '../../../theme/v2';
import type { LineupPlayer, MatchLineup, Team } from '../../../data/types';
import { numberColor, pitchColor, pitchSpots, shortPlayerName, type PitchSpot } from './logic';
import { RatingChip } from './RatingChip';

const STRIPES = 12;
/** Media cancha: área grande, área chica, medialuna, punto penal y esquinas. */
const HALF_AREAS = 'M20.95 1v27.97h58.1V1M36.8 1v9.32h26.4V1';
const HALF_ARC = 'M39.49 28.97A13.19 15.5 0 0 0 60.51 28.97';
const HALF_CORNERS = 'M1 3.5A2.2 2.5 0 0 0 3.2 1M96.8 1A2.2 2.5 0 0 0 99 3.5';

function Half({ line }: { line: string }) {
  return (
    <>
      <Path d={HALF_AREAS} />
      <Path d={HALF_ARC} />
      <Circle cx={50} cy={19.64} r={0.7} fill={line} stroke="none" />
      <Path d={HALF_CORNERS} />
    </>
  );
}

function Marker({
  spot,
  color,
  plain,
  noRatings,
  liveColor,
  onPress,
}: {
  spot: PitchSpot;
  color: string;
  plain: boolean;
  noRatings: boolean;
  liveColor: string;
  onPress?: () => void;
}) {
  const p = spot.player;
  const goals = plain ? 0 : p.goals ?? 0;
  const red = !plain && !!p.redCard;
  const yellow = !plain && !red && !!p.yellowCard;
  const off = plain ? undefined : p.substituteMinute;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={p.name}
      style={[s.pl, { left: `${spot.left}%`, top: `${spot.top}%` }]}
    >
      <View style={[s.dot, p.isCaptain ? s.dotCap : s.dotRing, { backgroundColor: color }]}>
        <Text allowFontScaling={false} style={[s.num, { color: numberColor(color) }]}>{p.number || ''}</Text>
        {!plain && !noRatings && !!p.rating && <RatingChip value={p.rating} size="dot" style={s.rt} />}
        {goals > 0 && (
          <Text allowFontScaling={false} style={s.gl}>⚽{goals > 1 ? goals : ''}</Text>
        )}
        {(red || yellow) && <View style={[s.card, { backgroundColor: red ? liveColor : '#facc15' }]} />}
      </View>
      <Text allowFontScaling={false} numberOfLines={1} style={s.name}>{shortPlayerName(p.name || p.shortName)}</Text>
      {off != null && <Text allowFontScaling={false} style={s.off}>▼ {off}'</Text>}
    </Pressable>
  );
}

export function Pitch({
  home,
  away,
  lineups,
  plain = false,
  noRatings = false,
  onPlayer,
}: {
  home: Team;
  away: Team;
  /** Local y visitante. */
  lineups: [MatchLineup, MatchLineup];
  /** Antes del partido: solo número y nombre. */
  plain?: boolean;
  /** En vivo: sin calificaciones (serían las del partido completo). */
  noRatings?: boolean;
  onPlayer?: (player: LineupPlayer, isHome: boolean) => void;
}) {
  const v = useV2();
  const [width, setWidth] = useState(0);
  const grassA = v.isDark ? '#1a1a1a' : '#2d5f3e';
  const grassB = v.isDark ? '#2d2d2d' : '#3a7a4f';
  const line = v.isDark ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.9)';
  // La raya mide 1.6 px sin importar el tamaño de la cancha.
  const stroke = 160 / (width || 348);

  const side = (i: 0 | 1) => {
    const team = i ? away : home;
    const color = pitchColor(team, !i);
    return pitchSpots(lineups[i].starters, !!i).map(spot => (
      <Marker
        key={`${i}-${spot.player.id}-${spot.player.number}`}
        spot={spot}
        color={color}
        plain={plain}
        noRatings={noRatings}
        liveColor={v.live}
        onPress={onPlayer && parseInt(spot.player.id, 10) ? () => onPlayer(spot.player, !i) : undefined}
      />
    ));
  };

  const tag = (i: 0 | 1) => {
    const team = i ? away : home;
    const formation = lineups[i].formation && lineups[i].formation !== '?' ? lineups[i].formation : '';
    return (
      <View style={[s.tg, i ? { bottom: 8 } : { top: 8 }]} pointerEvents="none">
        <TeamLogo logo={team.logo} size={16} />
        <Text allowFontScaling={false} style={s.tgText}>{[team.shortName, formation].filter(Boolean).join(' · ')}</Text>
      </View>
    );
  };

  return (
    <View style={s.pitch} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {Array.from({ length: STRIPES }, (_, i) => (
          <View key={i} style={{ flex: 1, backgroundColor: i % 2 ? grassB : grassA }} />
        ))}
      </View>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 100 180" preserveAspectRatio="none">
          <G fill="none" stroke={line} strokeWidth={stroke}>
            <Rect x={1} y={1} width={98} height={178} />
            <Path d="M1 90h98" />
            <Ellipse cx={50} cy={90} rx={13.19} ry={15.5} />
            <Circle cx={50} cy={90} r={0.9} fill={line} stroke="none" />
            <Half line={line} />
            <G transform="translate(0,180) scale(1,-1)">
              <Half line={line} />
            </G>
          </G>
        </Svg>
      </View>
      {v.isDark && <View style={[StyleSheet.absoluteFill, s.ring]} pointerEvents="none" />}
      {tag(0)}
      {tag(1)}
      {side(0)}
      {side(1)}
    </View>
  );
}

const SHADOW = { textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 } as const;

const s = StyleSheet.create({
  pitch: { aspectRatio: 100 / 180, borderRadius: 12, overflow: 'hidden' },
  ring: { borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  tg: {
    position: 'absolute', left: 8, flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 9, paddingVertical: 3, paddingLeft: 4, paddingRight: 8,
  },
  tgText: { color: '#fff', fontSize: 10, fontWeight: '800', lineHeight: 14.5 },
  pl: {
    position: 'absolute', width: 66, alignItems: 'center', gap: 2,
    transform: [{ translateX: '-50%' }, { translateY: '-50%' }],
  },
  dot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  dotRing: { boxShadow: '0px 0px 0px 1.5px rgba(255,255,255,0.85), 0px 2px 6px rgba(0,0,0,0.35)' },
  dotCap: { boxShadow: '0px 0px 0px 2px #facc15, 0px 2px 6px rgba(0,0,0,0.35)' },
  num: { fontSize: 12.5, fontWeight: '800', lineHeight: 18.125, fontVariant: ['tabular-nums'] },
  rt: { position: 'absolute', top: -8, right: -17 },
  gl: {
    position: 'absolute', bottom: -5, left: -12, fontSize: 10, lineHeight: 11, color: '#fff',
    textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2,
  },
  card: { position: 'absolute', bottom: -3, right: -8, width: 7, height: 10, borderRadius: 2, boxShadow: '0px 0px 0px 1px rgba(0,0,0,0.3)' },
  name: { maxWidth: '100%', color: '#fff', fontSize: 9.5, fontWeight: '700', lineHeight: 10.45, ...SHADOW },
  off: { color: '#fecaca', fontSize: 8.5, fontWeight: '700', lineHeight: 8.5, ...SHADOW },
});
