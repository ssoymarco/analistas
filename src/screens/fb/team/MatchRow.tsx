// Renglón compacto de un partido visto desde el equipo (`frow` del prototipo):
// fecha y competencia, el rival con «En casa / De visitante · Jornada», el
// marcador (primero los goles del equipo) o la hora, y el resultado.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { TeamLogo } from '../../../ui/TeamLogo';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { getLeagueDisplayName } from '../../../config/leagues';
import { formatMatchTime } from '../../../utils/formatMatchTime';
import { translateNationalTeam } from '../../../utils/nationalTeams';
import { roundDisplayName } from '../../../utils/roundLabel';
import type { RecentMatch } from '../../../hooks/useTeamDetail';
import { isLive, resOf } from './logic';
import { ResBox } from './parts';

export function MatchRow({ m, first, onPress }: { m: RecentMatch; first?: boolean; onPress: (m: RecentMatch) => void }) {
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const months = t('dates.monthsShort', { returnObjects: true }) as unknown as string[];
  const [, mm, dd] = m.date.split('-');
  const live = isLive(m);
  const res = resOf(m);
  const rivalName = translateNationalTeam(m.isHome ? m.awayName : m.homeName);
  // Los amistosos llegan como «Club Friendlies 1»: el prototipo dice «Amistoso».
  const round = /friendl/i.test(m.match?.roundLabel ?? '') ? t('tx.partidos.friendly') : roundDisplayName(m.match?.roundLabel, t, m.match?.leagueId);
  const gf = m.isHome ? m.homeScore : m.awayScore;
  const ga = m.isHome ? m.awayScore : m.homeScore;
  const pens = typeof m.match?.homePenScore === 'number' && typeof m.match?.awayPenScore === 'number';
  return (
    <Pressable
      onPress={() => onPress(m)}
      accessibilityRole="button"
      style={[s.fqm, !first && { borderTopWidth: 1, borderTopColor: v.border2 }]}
    >
      <View style={s.d}>
        <Text allowFontScaling={false} numberOfLines={1} style={[s.dB, { color: v.t1 }]}>{`${parseInt(dd, 10)} ${months[parseInt(mm, 10) - 1] ?? ''}`}</Text>
        <Text numberOfLines={1} style={[s.dSmall, { color: v.t3 }]}>{getLeagueDisplayName(m.match?.leagueId ?? '', m.league)}</Text>
      </View>
      <View style={s.rv}>
        <TeamLogo logo={m.isHome ? m.awayLogo : m.homeLogo} size={24} />
        <View style={s.rvTx}>
          <Text numberOfLines={1} style={[s.rvB, { color: v.t1 }]}>{rivalName}</Text>
          <Text numberOfLines={1} style={[s.rvSmall, { color: v.t3 }]}>
            {`${m.isHome ? t('tx.partidos.home') : t('tx.partidos.away')}${round ? ` · ${round}` : ''}`}
          </Text>
        </View>
      </View>
      {m.isFinished || live ? (
        <Text allowFontScaling={false} style={[s.sc, { color: live ? v.live : v.t1 }]}>
          {`${gf}–${ga}`}
          {pens && <Text style={[s.scPen, { color: v.t3 }]}>{` ${t('tx.partidos.pen')}`}</Text>}
        </Text>
      ) : (
        <View style={[s.tp, { backgroundColor: v.surface }]}>
          <Text allowFontScaling={false} style={[s.tpText, { color: v.t2 }]}>{formatMatchTime(m.match?.time ?? '', timeFormat)}</Text>
        </View>
      )}
      <ResBox res={m.isFinished ? res : null} live={live} label={res ? t(`tx.res.${res}`) : undefined} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  fqm: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12 },
  d: { width: 54, gap: 1 },
  dB: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  dSmall: { fontSize: 10, lineHeight: lh(10) },
  rv: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 },
  rvTx: { flex: 1, minWidth: 0 },
  rvB: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  rvSmall: { fontSize: 10.5, lineHeight: lh(10.5) },
  sc: { fontSize: 15, fontWeight: '800', lineHeight: lh(15), fontVariant: ['tabular-nums'] },
  scPen: { fontSize: 9, fontWeight: '400' },
  tp: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8 },
  tpText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
});
