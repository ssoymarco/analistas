// Pestaña Historial del partido de la NFL (`paneH2H` del prototipo): cuántas
// ganó cada uno entre ellos, la lista de enfrentamientos y los últimos cinco
// partidos de cada equipo antes de este.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Note } from '../../../../ui/v2/Blk';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import { scoreFont } from '../../../../theme/fonts';
import type { NflTeamRef } from '../../../../services/nfl/types';
import { H2HLine } from '../../../bk/match/pieces/Rows';
import type { NflPaneProps } from '../ctx';
import { dayTs, isFinalRow, meetings, recordOf, refOf, resOf, teamGames, type NflMeeting } from '../model';
import { Cap, Pc } from '../pieces/Bits';
import { useNflH2H } from '../useNflGame';

/** Enfrentamientos anteriores de los dos (historial guardado más esta temporada). */
export function useMeetings(p: NflPaneProps): NflMeeting[] | undefined {
  const h2h = useNflH2H(p.view.L.id, p.view.R.id, true);
  if (h2h === undefined) return undefined;
  return meetings(h2h?.games, p.rows, p.view.game);
}

/** Un enfrentamiento (`h2row`): fecha, visitante arriba y local abajo. */
export function MeetingLine({ p, m, first }: { p: NflPaneProps; m: NflMeeting; first: boolean }) {
  const ts = dayTs(m.date);
  return (
    <H2HLine
      first={first}
      date={p.dateLong(ts)}
      time=""
      item={{
        id: `${m.date}${m.awayId}`,
        ts,
        away: refOf(p.view, p.standings, m.awayId),
        home: refOf(p.view, p.standings, m.homeId),
        as: m.awayScore,
        hs: m.homeScore,
      }}
    />
  );
}

export function HistorialPane(p: NflPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const { view } = p;
  const hh = useMeetings(p);
  if (hh === undefined) return null;
  const winner = (m: NflMeeting) => (m.homeScore > m.awayScore ? m.homeId : m.awayScore > m.homeScore ? m.awayId : '');
  const wins = (id: string) => hh.filter(m => winner(m) === id).length;

  const side = (team: NflTeamRef) => (
    <View style={s.s}>
      <TeamLogo logo={team.logo} size={34} />
      <Text style={[s.sText, { color: v.t2 }]}>{team.shortName}</Text>
    </View>
  );

  const lastOf = (team: NflTeamRef) =>
    teamGames(p.rows, team.id)
      .filter(r => isFinalRow(r) && r.timestamp <= view.game.timestamp && r.id !== view.id)
      .slice(-5)
      .reverse()
      .map(r => {
        const home = r.homeId === team.id;
        const opp = refOf(view, p.standings, home ? r.awayId : r.homeId);
        const res = resOf(r, team.id);
        const my = home ? r.homeScore : r.awayScore;
        const op = home ? r.awayScore : r.homeScore;
        return (
          <Pressable
            key={r.id}
            onPress={() => p.openGame(r.id)}
            accessibilityRole="button"
            style={[s.grow, { borderTopColor: v.border2 }]}
          >
            <Text style={[s.dd, { color: v.t3 }]}>{p.dateShort(r.timestamp)}</Text>
            <View style={s.mm}>
              <TeamLogo logo={opp.logo} size={18} />
              <Text numberOfLines={1} style={[s.lnText, { color: v.t1 }]}>
                {`${home ? t('nflm.vsShort') : t('nflm.atShort')} ${opp.shortName}`}
              </Text>
            </View>
            <Text style={[s.scs, scoreFont(13, '700'), { color: v.t1 }]}>{`${my}–${op}`}</Text>
            <View style={[s.res, { backgroundColor: res === 'g' ? '#10b981' : res === 'p' ? '#ef4444' : 'transparent' }]}>
              <Text style={[s.resText, res === 'e' && { color: v.t1 }]}>{t(`nflm.res.${res}`)}</Text>
            </View>
            <Text style={[s.chv, { color: v.t3 }]}>›</Text>
          </Pressable>
        );
      });

  return (
    <>
      {hh.length ? (
        <>
          <Blk title={t('nflm.betweenThem', { n: hh.length })}>
            <View style={s.series}>
              {side(view.L)}
              <Text style={[scoreFont(30, '800'), { color: v.t1 }]}>{wins(view.L.id)} – {wins(view.R.id)}</Text>
              {side(view.R)}
            </View>
          </Blk>
          <Blk title={t('nflm.meetings')}>
            {hh.map((m, i) => <MeetingLine key={`${m.date}${i}`} p={p} m={m} first={i === 0} />)}
          </Blk>
        </>
      ) : (
        <Note strong={t('nflm.noMeetingsStrong')}>{t('nflm.noMeetingsBody')}</Note>
      )}
      {[view.L, view.R].map(team => (
        <Pc key={team.id} logo={team.logo} title={t('nflm.lastFiveOf', { team: team.shortName })} sub={recordOf(p.standings, team.id)}>
          {lastOf(team)}
        </Pc>
      ))}
      <Cap>{t('nflm.historyCap')}</Cap>
    </>
  );
}

const s = StyleSheet.create({
  series: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, paddingTop: 4, paddingBottom: 2 },
  s: { alignItems: 'center', gap: 5 },
  sText: { fontSize: 11, fontWeight: '700', lineHeight: 16 },
  grow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 14, borderTopWidth: 1 },
  dd: { width: 58, fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  mm: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7 },
  lnText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), flexShrink: 1 },
  scs: { width: 48, textAlign: 'right' },
  res: { width: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  resText: { fontSize: 10, fontWeight: '800', lineHeight: 12, color: '#fff' },
  chv: { fontSize: 18, lineHeight: 18 },
});
