// La tarjeta de la alineación (`xiCard` y `pitch` de `fb.js`, estilos `.fbxi`, `.fbxq`,
// `.fbpitch`, `.fbpl`): encabezado del local, la cancha con los dos equipos y el encabezado
// del visitante. Es también la imagen que se comparte.
//
// La cancha mide 100:204 y el dibujo 100×180 se estira: los radios verticales van × 180/204
// para que el círculo central, la media luna y las esquinas se vean redondos.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { CaraJugador } from '../../../../ui/CaraJugador';
import { useV2 } from '../../../../theme/v2';
import type { LineupPlayer, MatchLineup, Team } from '../../../../data/types';
import { avgRating, bestPlayerId, pitchSpots, shortPlayerName, type PitchSpot } from './logic';
import { AssistMark, CardMark, GoalMark, Rt, SubOffMark } from './Marks';

export const PH = 204;
const PK = 180 / PH;
const STRIPES = 12;

/** opt.plain: sin eventos (antes del partido) · noRt: sin calificaciones (en vivo) · prob: alineación probable. */
export interface PitchOpts {
  plain?: boolean;
  noRt?: boolean;
  prob?: boolean;
  /** Probable: «sáb 28 nov» de cada equipo. */
  when?: [string, string];
}

function Half({ line }: { line: string }) {
  return (
    <>
      <Path d="M20.95 1v27.97h58.1V1M36.8 1v9.32h26.4V1" />
      <Path d={`M39.49 28.97A13.19 ${13.19 * PK} 0 0 0 60.51 28.97`} />
      <Ellipse cx={50} cy={19.64} rx={0.7} ry={0.7 * PK} fill={line} stroke="none" />
      <Path d={`M1 ${1 + 2.2 * PK}A2.2 ${2.2 * PK} 0 0 0 3.2 1M96.8 1A2.2 ${2.2 * PK} 0 0 0 99 ${1 + 2.2 * PK}`} />
    </>
  );
}

const SHADOW = { textShadowColor: 'rgba(0,0,0,0.75)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 } as const;

function Player({ spot, opts, best, onPress }: { spot: PitchSpot; opts: PitchOpts; best: string | null; onPress?: () => void }) {
  const p = spot.player;
  const ev = !opts.plain;
  const rt = ev && !opts.noRt && p.rating ? p.rating : 0;
  const off = ev && p.substituteMinute != null ? p.substituteMinute : null;
  const goals = ev ? p.goals ?? 0 : 0;
  const assists = ev ? p.assists ?? 0 : 0;
  const width = spot.n >= 5 ? 72 : 86;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={p.name}
      style={[s.pl, { width, left: `${spot.left}%`, top: `${spot.top}%`, transform: [{ translateX: -width / 2 }, { translateY: '-50%' }] }]}
    >
      <View style={s.ph}>
        <CaraJugador uri={p.imageUrl} size={44} style={s.face} />
        {!!rt && <Rt value={rt} star={p.id === best} size="pitch" style={s.rt} />}
        {off != null && <SubOffMark minute={off} style={s.sb} />}
        {(goals > 0 || assists > 0) && (
          <View style={s.ks}>
            <GoalMark n={goals} onPitch />
            <AssistMark n={assists} />
          </View>
        )}
        {ev && (p.redCard || p.yellowCard) && <CardMark red={!!p.redCard} w={10} h={14} style={s.cd} />}
      </View>
      <View style={s.nameRow}>
        <Text allowFontScaling={false} numberOfLines={1} style={[s.name, spot.n >= 5 && { fontSize: 11 }]}>
          {!!p.number && <Text style={s.num}>{p.number} </Text>}
          {shortPlayerName(p.name || p.shortName)}
        </Text>
        {p.isCaptain && <View style={s.cap}><Text allowFontScaling={false} style={s.capText}>C</Text></View>}
      </View>
    </Pressable>
  );
}

export function Pitch({ lineups, opts, onPlayer }: {
  lineups: [MatchLineup, MatchLineup];
  opts: PitchOpts;
  onPlayer?: (player: LineupPlayer, isHome: boolean) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const grassA = v.isDark ? '#1a1a1a' : '#2d5f3e';
  const grassB = v.isDark ? '#2d2d2d' : '#3a7a4f';
  const line = v.isDark ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.9)';
  const stroke = 160 / (width || 360); // la raya mide 1.6 px sin importar el ancho
  const best = !opts.plain && !opts.noRt ? bestPlayerId(lineups) : null;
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
            <Ellipse cx={50} cy={90} rx={13.19} ry={13.19 * PK} />
            <Ellipse cx={50} cy={90} rx={0.9} ry={0.9 * PK} fill={line} stroke="none" />
            <Half line={line} />
            <G transform="translate(0,180) scale(1,-1)">
              <Half line={line} />
            </G>
          </G>
        </Svg>
      </View>
      {v.isDark && <View style={[StyleSheet.absoluteFill, s.ring]} pointerEvents="none" />}
      {opts.prob && (
        <>
          <View style={[s.pw, { left: 9, top: 9 }]} pointerEvents="none"><Text allowFontScaling={false} style={s.pwText}>{t('mx.alin.probablePill')}</Text></View>
          <View style={[s.pw, { right: 9, bottom: 9 }]} pointerEvents="none"><Text allowFontScaling={false} style={s.pwText}>{t('mx.alin.probablePill')}</Text></View>
        </>
      )}
      {([0, 1] as const).map(i =>
        pitchSpots(lineups[i].starters, !!i).map(spot => (
          <Player
            key={`${i}-${spot.player.id}-${spot.player.number}`}
            spot={spot}
            opts={opts}
            best={best}
            onPress={onPlayer ? () => onPlayer(spot.player, !i) : undefined}
          />
        )),
      )}
    </View>
  );
}

function Head({ team, lineup, opts, when }: { team: Team; lineup: MatchLineup; opts: PitchOpts; when?: string }) {
  const v = useV2();
  const { t } = useTranslation();
  const av = !opts.plain && !opts.noRt ? avgRating(lineup) : null;
  const f = lineup.formation && lineup.formation !== '?' ? lineup.formation : '';
  return (
    <View style={s.xq}>
      <View style={s.tm}>
        <TeamLogo logo={team.logo} size={26} />
        <Text numberOfLines={1} style={[s.tmName, { color: v.t1 }]}>{team.name}</Text>
        {!!f && (
          <View style={[s.fm, { backgroundColor: v.elev }]}>
            <Text allowFontScaling={false} style={[s.fmText, { color: v.t3 }]}>{f}</Text>
          </View>
        )}
      </View>
      {av ? (
        <View style={s.pm}>
          <Text style={[s.pmText, { color: v.t3 }]}>{t('mx.alin.average')}</Text>
          <Rt value={av} size="head" />
        </View>
      ) : opts.prob && when ? (
        <Text style={[s.pmText, { color: v.t3 }]}>{t('mx.alin.lastUsed', { date: when })}</Text>
      ) : null}
    </View>
  );
}

/** La tarjeta completa: encabezado del local, cancha y encabezado del visitante. */
export function XiCard({ home, away, lineups, opts, onPlayer }: {
  home: Team; away: Team; lineups: [MatchLineup, MatchLineup]; opts: PitchOpts;
  onPlayer?: (player: LineupPlayer, isHome: boolean) => void;
}) {
  const v = useV2();
  return (
    <View style={[s.xi, { backgroundColor: v.surface }]}>
      <Head team={home} lineup={lineups[0]} opts={opts} when={opts.when?.[0]} />
      <Pitch lineups={lineups} opts={opts} onPlayer={onPlayer} />
      <Head team={away} lineup={lineups[1]} opts={opts} when={opts.when?.[1]} />
    </View>
  );
}

const s = StyleSheet.create({
  xi: { overflow: 'hidden' },
  xq: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 10, paddingHorizontal: 12, minHeight: 48 },
  tm: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0, flexShrink: 1 },
  tmName: { flexShrink: 1, fontSize: 15.5, fontWeight: '800', lineHeight: 19 },
  fm: { paddingVertical: 2, paddingHorizontal: 6, borderRadius: 6 },
  fmText: { fontSize: 13, fontWeight: '700', lineHeight: 16, fontVariant: ['tabular-nums'] },
  pm: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pmText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.24, lineHeight: 15 },
  pitch: { aspectRatio: 100 / PH, overflow: 'hidden' },
  ring: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  pw: { position: 'absolute', zIndex: 1, backgroundColor: 'rgba(0,0,0,0.55)', paddingVertical: 4, paddingHorizontal: 9, borderRadius: 99 },
  pwText: { color: '#fde68a', fontSize: 11, fontWeight: '800', letterSpacing: 0.66, textTransform: 'uppercase', lineHeight: 13 },
  pl: { position: 'absolute', alignItems: 'center', gap: 5, zIndex: 2 },
  ph: { width: 44, height: 44 },
  face: { boxShadow: '0px 2px 6px rgba(0,0,0,0.4)' },
  rt: { position: 'absolute', top: -7, right: -15, boxShadow: '0px 0px 0px 1px rgba(0,0,0,0.25)' },
  sb: { position: 'absolute', top: -7, left: -14 },
  ks: { position: 'absolute', bottom: -5, left: -10, flexDirection: 'row', gap: 1 },
  cd: { position: 'absolute', bottom: -3, right: -6, boxShadow: '0px 0px 0px 1px rgba(0,0,0,0.3)' },
  name: { flexShrink: 1, color: '#fff', fontSize: 11.5, fontWeight: '700', lineHeight: 13.2, ...SHADOW },
  num: { fontWeight: '700', color: 'rgba(255,255,255,0.8)', fontVariant: ['tabular-nums'] },
  nameRow: { flexDirection: 'row', alignItems: 'center', maxWidth: '150%' },
  cap: { marginLeft: 3, width: 12, height: 12, borderRadius: 6, backgroundColor: '#facc15', alignItems: 'center', justifyContent: 'center' },
  capText: { fontSize: 8.5, fontWeight: '900', color: '#111', lineHeight: 10 },
});
