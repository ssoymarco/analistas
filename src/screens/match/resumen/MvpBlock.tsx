// «Figura del partido» (prototipo: `mvp` de `fb.js`): el mejor calificado del
// partido, con su equipo, su posición, su calificación y tres cifras.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { Blk } from '../../../ui/v2/Blk';
import { CaraJugador } from '../../../ui/v2/CaraJugador';
import { fbPlayerPhoto } from '../../../../functions/src/shared/football/model';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { TEAM_KIT_COLORS } from '../../../config/teamKitColors';
import { DEFAULT_AWAY, DEFAULT_HOME, teamColor } from '../../../utils/teamColors';
import type { PlayerRating, Team } from '../../../data/types';
import type { MatchPaneProps } from '../types';
import { alphaColor, mixColor } from './calc';
import { Cap, RatingChip } from './Bits';

/** Iniciales: la primera letra de las dos primeras palabras. */
const initials = (n: string) =>
  n.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ ]/g, '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

const POS_KEY: Record<string, string> = { POR: 'posG', DEF: 'posD', MED: 'posM', DEL: 'posF' };

/** Color principal del equipo, sin mezclar (el `--tc` del prototipo). */
function teamPrimary(team: Team, fallback: string): string {
  return TEAM_KIT_COLORS[Number(team.id)]?.[0] ?? teamColor(team.shortName) ?? fallback;
}

export function MvpBlock({
  match,
  detail,
  onPressPlayer,
}: Pick<MatchPaneProps, 'match' | 'detail'> & {
  /** Abre la hoja del jugador en este partido. Sin ella, el renglón no se toca. */
  onPressPlayer?: (player: PlayerRating, side: 'home' | 'away') => void;
}) {
  const { t } = useTranslation();
  const v = useV2();
  if (!detail) return null;

  let best: PlayerRating | null = null;
  let side: 'home' | 'away' = 'home';
  for (const [list, sd] of [[detail.homePlayerRatings, 'home'], [detail.awayPlayerRatings, 'away']] as const) {
    for (const p of list ?? []) if (p.rating > 0 && (!best || p.rating > best.rating)) { best = p; side = sd; }
  }
  if (!best) return null;

  const team = side === 'home' ? match.homeTeam : match.awayTeam;
  const tc = teamPrimary(team, side === 'home' ? DEFAULT_HOME : DEFAULT_AWAY);
  const posKey = POS_KEY[best.position];
  const gk = best.position === 'POR';

  // Las tres cifras del prototipo. Del portero solo llegan las atajadas (sus pases y minutos no vienen por jugador).
  const g = best.goals ?? 0;
  const tiles: Array<[number, string]> = gk
    ? [[best.saves ?? 0, t('mx.resumen.saves')]]
    : [
        [g, t('mx.resumen.goalWord', { count: g })],
        best.assists ? [best.assists, t('mx.resumen.assistWord', { count: best.assists })] : [best.shots ?? 0, t('mx.resumen.shotsTile')],
        best.keyPasses ? [best.keyPasses, t('mx.resumen.keyPasses')] : [best.duelsWon ?? 0, t('mx.resumen.duelsWon')],
      ];

  const row = (
    <>
      <CaraJugador uri={best.playerId ? fbPlayerPhoto(best.playerId) : null} size={52} />
      <View style={s.tx}>
        <Text numberOfLines={1} style={[s.name, { color: v.t1 }]}>{best.name}</Text>
        <View style={s.sub}>
          <TeamLogo logo={team.logo} size={15} />
          <Text numberOfLines={1} style={[s.subText, { color: v.t3 }]}>
            {team.name}{posKey ? ` · ${t(`mx.resumen.${posKey}`)}` : ''}
          </Text>
        </View>
      </View>
      <RatingChip value={best.rating} big />
      {!!onPressPlayer && <Text style={[s.chv, { color: v.t3 }]}>›</Text>}
    </>
  );

  return (
    <Blk title={t('mx.resumen.mvpTitle')}>
      {onPressPlayer ? (
        <Pressable style={s.mv} accessibilityRole="button" onPress={() => onPressPlayer(best!, side)}>{row}</Pressable>
      ) : (
        <View style={s.mv}>{row}</View>
      )}
      <View style={s.tiles}>
        {[0, 1, 2].map(i => {
          const tile = tiles[i];
          if (!tile) return <View key={i} style={s.tileGap} />;
          return (
            <View key={i} style={[s.tile, { backgroundColor: v.surface, borderColor: v.border }]}>
              <Text style={[scoreFont(20, '800'), s.tileNum, { color: v.t1 }]}>{tile[0]}</Text>
              <Text numberOfLines={1} style={[s.tileLabel, { color: v.t3 }]}>{tile[1]}</Text>
            </View>
          );
        })}
      </View>
      <Cap>{t('mx.resumen.mvpCap')}</Cap>
    </Blk>
  );
}

const s = StyleSheet.create({
  mv: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  av: { width: 46, height: 46, borderRadius: 23, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  avText: { fontSize: 15, fontWeight: '800' },
  tx: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 17, fontWeight: '800', lineHeight: lh(17) },
  sub: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  subText: { fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5), flexShrink: 1 },
  chv: { fontSize: 18, lineHeight: 18 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' },
  tileGap: { flex: 1 },
  // La cifra ocupa un renglón de 29 y el rótulo uno de 20.3 (el de 14 px del prototipo); dentro de ellos
  // se asientan como allá: la cifra un poco arriba y el rótulo un poco abajo.
  tileNum: { lineHeight: lh(20) - 5, marginBottom: 5, textAlign: 'center' },
  tileLabel: { fontSize: 11, fontWeight: '600', lineHeight: lh(14) - 2, marginTop: 2, textAlign: 'center' },
});
