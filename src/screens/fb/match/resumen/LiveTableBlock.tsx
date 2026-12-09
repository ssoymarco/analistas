// «Tabla en vivo» (prototipo: `liveTable` y `standRows` de `fb.js`): cómo
// quedan los dos equipos en la tabla con el marcador de ahora, con sus vecinos.
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk } from '../../../../ui/Blk';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import { useLivescores } from '../../../../hooks/useLivescores';
import { parseRound } from '../../../../services/football/rounds';
import { ordinal } from '../../../../utils/ordinal';
import type { MatchPaneProps } from '../types';
import { liveTable, type LiveRow } from './liveTable';
import { zoneColor as zoneColorOf } from '../tabla/zones';
import { Cap, LiveTag, More, Story } from './Bits';

/** Solo mueven la tabla los partidos de la fase regular (una liguilla no). */
const countsForTable = (roundLabel?: string) => !roundLabel || parseRound(roundLabel).kind === 'league';

export function LiveTableBlock({ match, standings, phase, goTab }: Pick<MatchPaneProps, 'match' | 'standings' | 'phase' | 'goTab'>) {
  const { t, i18n } = useTranslation();
  const v = useV2();
  const on = phase === 'live' && standings.length > 0 && countsForTable(match.roundLabel);
  const { matches: liveNow } = useLivescores(match.leagueId, on);

  const rows = useMemo(() => {
    if (!on) return null;
    const others = liveNow.filter(g =>
      g.status === 'live' && String(g.id) !== String(match.id) && String(g.leagueId) === String(match.leagueId) && countsForTable(g.roundLabel));
    return liveTable(standings, match, others);
  }, [on, liveNow, standings, match]);
  if (!rows) return null;

  const H = rows.find(r => String(r.row.team.id) === String(match.homeTeam.id));
  const A = rows.find(r => String(r.row.team.id) === String(match.awayTeam.id));
  if (!H || !A) return null;
  const keep = new Set<number>();
  for (const r of [H, A]) for (const d of [-1, 0, 1]) keep.add(r.position + d);
  const shown = rows.filter(r => keep.has(r.position));

  const ord = (n: number) => ordinal(n, i18n.language);
  const say = (r: LiveRow, self = false) => {
    const mv = r.before - r.position;
    const key = mv > 0 ? 'moveUp' : mv < 0 ? 'moveDown' : 'moveSame';
    return t(`mx.resumen.${key}${self ? 'Self' : ''}`, { name: r.row.team.name, pos: ord(r.position) });
  };
  const a = match.homeScore ?? 0;
  const b = match.awayScore ?? 0;
  const [win, lose] = a > b ? [H, A] : [A, H];
  const story = a === b
    ? t('mx.resumen.tableDraw', { a: say(H), b: say(A) })
    : t('mx.resumen.tableWin', { winner: win.row.team.name, move: say(win, true), other: say(lose) });

  const zoneColor = (z: LiveRow['zone']) => (z ? zoneColorOf(z, v) : null);

  return (
    <Blk title={t('mx.resumen.liveTableTitle')} right={<LiveTag label={t('mx.resumen.live')} />}>
      <View>
        <View style={[s.tr, { borderBottomColor: v.border }]}>
          <Text style={[s.th, s.c1, { color: v.t3 }]}>#</Text>
          <Text style={[s.th, s.c2, { color: v.t3, textAlign: 'left' }]}>{t('mx.resumen.colTeam')}</Text>
          <Text style={[s.th, s.cn, { color: v.t3 }]}>{t('mx.resumen.colPlayed')}</Text>
          <Text style={[s.th, s.cl, { color: v.t3 }]}>{t('mx.resumen.colGd')}</Text>
          <Text style={[s.th, s.cp, { color: v.t3 }]}>{t('mx.resumen.colPts')}</Text>
        </View>
        {shown.map((r, i) => {
          const me = r === H || r === A;
          const lv = r.livePoints != null;
          const mv = lv ? r.before - r.position : 0;
          const dg = r.goalsFor - r.goalsAgainst;
          const zc = zoneColor(r.zone);
          const pad = { paddingVertical: lv ? 5 : 9 };
          return (
            <View
              key={r.row.team.id}
              style={[s.tr, { borderBottomColor: v.border2 }, i === shown.length - 1 && { borderBottomWidth: 0 }, me && { backgroundColor: v.emeraldDim }]}
            >
              <View style={[s.c1, s.cell, pad]}>
                {!!zc && <View style={[s.zone, { backgroundColor: zc }]} />}
                <Text style={[s.td, { color: v.t3, fontWeight: '700' }]}>{r.position}</Text>
                {!!mv && (
                  <Text style={[s.mv, { color: mv > 0 ? v.emerald : v.live }]}>{mv > 0 ? '▲' : '▼'}{Math.abs(mv)}</Text>
                )}
              </View>
              <View style={[s.c2, s.tn, pad]}>
                <TeamLogo logo={r.row.team.logo} size={20} />
                <Text numberOfLines={1} style={[s.td, s.tnText, { color: v.t1, fontWeight: me ? '800' : '600' }]}>{r.row.team.name}</Text>
              </View>
              <Text style={[s.td, s.cn, s.num, pad, { color: v.t2 }]}>{r.played}</Text>
              <Text style={[s.td, s.cl, s.num, pad, { color: dg >= 0 ? v.emerald : v.live, fontWeight: '700' }]}>{dg > 0 ? '+' : ''}{dg}</Text>
              <View style={[s.cp, s.pts, pad]}>
                {lv && (
                  <View style={[s.tp, { backgroundColor: v.liveDim }]}>
                    <Text style={[s.tpText, { color: v.live }]}>+{r.livePoints}</Text>
                  </View>
                )}
                <Text style={[s.td, { color: v.t1, fontWeight: '800' }]}>{r.points}</Text>
              </View>
            </View>
          );
        })}
      </View>
      <Story text={story} />
      <Cap>{t('mx.resumen.liveTableCap')}</Cap>
      <More label={t('mx.resumen.fullTable')} onPress={() => goTab('tabla')} />
    </Blk>
  );
}

const s = StyleSheet.create({
  tr: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  th: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), paddingTop: 9, paddingBottom: 7, paddingHorizontal: 4, textAlign: 'right' },
  td: { fontSize: 12.5, lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
  num: { textAlign: 'right', paddingHorizontal: 3 },
  c1: { width: 30 },
  c2: { flex: 1, minWidth: 0 },
  cn: { width: 27 },
  cl: { width: 34 },
  cp: { width: 62, paddingRight: 12 },
  cell: { alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  zone: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3 },
  mv: { fontSize: 8.5, fontWeight: '800', lineHeight: 8.5, marginTop: 2, fontVariant: ['tabular-nums'] },
  tn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 3 },
  tnText: { flexShrink: 1 },
  pts: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingLeft: 3 },
  tp: { marginRight: 5, paddingVertical: 2, paddingHorizontal: 4, borderRadius: 5 },
  tpText: { fontSize: 9.5, fontWeight: '800', lineHeight: 9.5, fontVariant: ['tabular-nums'] },
});
