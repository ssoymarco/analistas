// Tarjeta de un partido de la NFL, igual a la del prototipo (`card()` de
// nfl.js): el visitante a la izquierda y el local a la derecha (decisión del
// dueño), la hora al centro antes del partido, el marcador con el cuarto (sin
// reloj) mientras se juega y
// el marcador con «Final» (o «Final · TE» si hubo tiempo extra) al terminar,
// el perdedor atenuado y el ganador en negritas. A diferencia de la NBA, el
// centro no se ensancha con el marcador (`.ctr` de 76). Debajo, la sede solo
// cuando no es la habitual del local (Londres, Río, Melbourne…). En Favoritos
// lleva arriba su competencia (`.mc-meta`: el balón y «NFL · Semana 13»).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { SportIcon } from '../../../ui/v2/icons';
import { AnimatedPressable } from '../../../components/AnimatedPressable';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { formatMatchTime } from '../../../utils/formatMatchTime';
import { localizeCityName } from '../../../utils/cityI18n';
import { BkLiveBadge } from '../../bk/home/BkCard';
import { nflLocalTime } from '../../../services/nfl/read';
import { nflLiveLabel } from './nflLabels';
import type { NflGameDoc, NflTeamRef } from '../../../services/nfl/types';

/** «EN VIVO» con su punto que late (`liveB` del prototipo, el mismo de la NBA). */
export const NflLiveBadge = BkLiveBadge;

/** Etiqueta de un partido que no se jugó o se detuvo (el prototipo no tiene este caso). */
function haltedKey(short: string): string {
  if (short === 'PST') return 'matchStatus.postponed';
  if (short === 'CANC') return 'matchStatus.cancelled';
  return 'matchStatus.suspended';
}

function Team({ team, right, win }: { team: NflTeamRef; right?: boolean; win: boolean }) {
  const v = useV2();
  const logo = team.logo ? <Image source={{ uri: team.logo }} style={s.logo} contentFit="contain" /> : null;
  return (
    <View style={[s.tm, right && s.tmR]}>
      {!right && logo}
      <Text numberOfLines={1} style={[s.name, { color: v.t1 }, right && s.nameR, win && s.win]}>
        {team.shortName || team.name}
      </Text>
      {right && logo}
    </View>
  );
}

export function NflCard({ game, last, meta, why, onPress }: {
  game: NflGameDoc;
  /** Último renglón de su grupo: no lleva raya abajo. */
  last?: boolean;
  /** Línea de competencia de Favoritos («NFL · Semana 13»). */
  meta?: string;
  /** Por qué aparece en Favoritos («Sigues este partido», `.why` del prototipo). */
  why?: string;
  onPress: (g: NflGameDoc) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const hs = game.homeScore;
  const as = game.awayScore;
  const scored = hs != null && as != null;
  const fin = game.status === 'finished' && scored;
  const live = game.status === 'live';
  const halted = game.status === 'interrupted';
  // Visitante primero: el de la izquierda es `awayTeam`.
  const lw = fin && as! > hs!;
  const rw = fin && hs! > as!;
  const ot = Math.max(game.homeQuarters?.length ?? 0, game.awayQuarters?.length ?? 0) > 4;
  // La hora en 12 h no cabe en 76 (como en las demás tarjetas de la app).
  const wide = !live && !scored && timeFormat === '12h';

  let center: React.ReactNode;
  if ((fin || halted) && scored) {
    center = (
      <>
        <View style={s.sc}>
          <Text style={[s.num, { color: fin && !lw ? v.t3 : v.t1 }]}>{as}</Text>
          <Text style={[s.dash, { color: v.t3 }]}>—</Text>
          <Text style={[s.num, { color: fin && !rw ? v.t3 : v.t1 }]}>{hs}</Text>
        </View>
        <Text style={[s.stt, { color: halted ? v.amber : v.t3 }, halted && s.sttB]}>
          {halted ? t(haltedKey(String(game.statusShort))) : t(ot ? 'nflh.finalOT' : 'nflh.final')}
        </Text>
      </>
    );
  } else if (live && scored) {
    // En vivo: el marcador y solo el cuarto, sin reloj (`ckTxt` de nfl.js, decisión del dueño del 5-dic-2026).
    center = (
      <>
        <View style={s.sc}>
          <Text style={[s.num, { color: v.t1 }]}>{as}</Text>
          <Text style={[s.dash, { color: v.t3 }]}>—</Text>
          <Text style={[s.num, { color: v.t1 }]}>{hs}</Text>
        </View>
        <Text numberOfLines={1} style={[s.stt, s.sttB, { color: v.live }]}>{nflLiveLabel(game, t)}</Text>
      </>
    );
  } else if (live) {
    center = <NflLiveBadge />;
  } else {
    center = (
      <View style={[s.tp, { backgroundColor: halted ? 'rgba(245,158,11,0.12)' : v.surface }]}>
        <Text numberOfLines={1} style={[s.tpText, { color: halted ? v.amber : v.t2 }]}>
          {halted ? t(haltedKey(String(game.statusShort))) : formatMatchTime(nflLocalTime(game.timestamp), timeFormat)}
        </Text>
      </View>
    );
  }

  const venue = game.neutralVenue && game.venue
    ? [game.venue, game.city ? localizeCityName(game.city) : ''].filter(Boolean).join(', ')
    : '';

  return (
    <AnimatedPressable
      style={[s.mc, { backgroundColor: v.card, borderBottomColor: v.border }, last && s.last]}
      onPress={() => onPress(game)}
      scaleValue={0.98}
      haptic="none"
    >
      {!!meta && (
        <View style={s.meta}>
          <SportIcon sport="nfl" size={12} color={v.t3} />
          <Text numberOfLines={1} style={[s.metaText, { color: v.t3 }]}>{meta}</Text>
          {!!why && (
            <View style={[s.why, { backgroundColor: v.emeraldDim }]}>
              <Text numberOfLines={1} style={[s.whyT, { color: v.emerald }]}>{why}</Text>
            </View>
          )}
        </View>
      )}
      <View style={s.row}>
        <Team team={game.awayTeam} win={lw} />
        <View style={[s.ctr, wide && s.wide]}>{center}</View>
        <Team team={game.homeTeam} right win={rw} />
      </View>
      {!!venue && (
        <View style={s.vn}>
          <Text style={[s.vnIcon, { color: v.t3 }]}>🏟️</Text>
          <Text numberOfLines={1} style={[s.vnText, { color: v.t3 }]}>{venue}</Text>
        </View>
      )}
    </AnimatedPressable>
  );
}

const s = StyleSheet.create({
  mc: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  last: { borderBottomWidth: 0 },
  meta: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: -2, marginBottom: 8 },
  metaText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5), flexShrink: 1 },
  why: { marginLeft: 'auto', maxWidth: '54%', paddingVertical: 2, paddingHorizontal: 7, borderRadius: 7 },
  whyT: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },
  row: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 6 },
  tm: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  tmR: { justifyContent: 'flex-end' },
  logo: { width: 24, height: 24, borderRadius: 3 },
  name: { fontSize: 13, fontWeight: '500', lineHeight: lh(13), letterSpacing: -0.15, flexShrink: 1 },
  nameR: { textAlign: 'right' },
  win: { fontWeight: '700' },
  ctr: { width: 76, alignItems: 'center', flexShrink: 0 },
  wide: { width: 98 },
  sc: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  num: { ...scoreFont(19, '800'), lineHeight: lh(19) },
  dash: { fontSize: 13, fontWeight: '400', lineHeight: lh(13) },
  stt: { fontSize: 10, lineHeight: lh(10), marginTop: 2 },
  sttB: { fontWeight: '700' },
  tp: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  tpText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  vn: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  vnIcon: { fontSize: 11, lineHeight: lh(11) },
  vnText: { fontSize: 11, fontWeight: '500', lineHeight: lh(11), letterSpacing: 0.15, flexShrink: 1 },
});
