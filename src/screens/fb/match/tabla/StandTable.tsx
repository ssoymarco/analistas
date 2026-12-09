// La tabla (`.st-t` + `standRows` del prototipo): franja de color de zona a la
// izquierda, escudo, nombre, J G E P DG Pts y los equipos del partido
// resaltados. Con partidos en juego, el renglón lleva lo que suma («+3») y los
// lugares que sube o baja.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { useV2 } from '../../../../theme/v2';
import { translateNationalTeam } from '../../../../utils/nationalTeams';
import type { Team } from '../../../../data/types';
import type { StandRow } from './project';
import { zoneColor } from './zones';

const LH = 18.13; // 12.5 × 1.45

export function StandTable({ rows, highlight, onPressTeam }: { rows: StandRow[]; highlight: string[]; onPressTeam: (team: Team) => void }) {
  const v = useV2();
  const { t } = useTranslation();
  const liveTable = rows.some(r => r.livePts != null);
  const th = [s.th, { color: v.t3 }];
  const ptsW = { width: liveTable ? 62 : 34 };
  return (
    <View style={[s.card, { backgroundColor: v.card }]}>
      <View style={[s.head, { borderBottomColor: v.border }]}>
        <Text style={[th, { width: 30 }]}>#</Text>
        <Text style={[th, s.c2, { textAlign: 'left' }]}>{t('mx.tabla.team')}</Text>
        <Text style={[th, { width: 27 }]}>{t('mx.tabla.colPlayed')}</Text>
        <Text style={[th, { width: 27 }]}>{t('mx.tabla.colWon')}</Text>
        <Text style={[th, { width: 27 }]}>{t('mx.tabla.colDrawn')}</Text>
        <Text style={[th, { width: 27 }]}>{t('mx.tabla.colLost')}</Text>
        <Text style={[th, { width: 34 }]}>{t('mx.tabla.colDiff')}</Text>
        <Text style={[th, ptsW, { paddingRight: 12 }]}>{t('mx.tabla.colPts')}</Text>
      </View>
      {rows.map((r, i) => {
        const st = r.standing;
        const me = highlight.includes(st.team.id);
        const lv = r.livePts != null;
        const zc = zoneColor(r.zone, v);
        const dg = st.goalsFor - st.goalsAgainst;
        const mv = lv ? r.move ?? 0 : 0;
        const pad = { paddingVertical: lv ? 5 : 9 };
        const td = [s.td, { color: v.t2 }];
        return (
          <Pressable
            key={st.team.id || `r${i}`}
            onPress={() => onPressTeam(st.team)}
            accessibilityRole="button"
            style={[
              s.tr,
              i < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: v.border2 },
              me && { backgroundColor: v.emeraldDim },
            ]}
          >
            <View style={[s.c1, s.pos, pad]}>
              {!!zc && <View style={[s.zone, { backgroundColor: zc }]} />}
              <Text style={[s.td, s.posText, { color: v.t3 }]}>{st.position}</Text>
              {mv !== 0 && (
                <Text style={[s.move, { color: mv > 0 ? v.emerald : v.live }]}>{mv > 0 ? '▲' : '▼'}{Math.abs(mv)}</Text>
              )}
            </View>
            <View style={[s.c2, s.tn, pad]}>
              <TeamLogo logo={st.team.logo} size={20} />
              <Text numberOfLines={1} style={[s.td, s.name, { color: v.t1, fontWeight: me ? '800' : '600' }]}>
                {translateNationalTeam(st.team.name)}
              </Text>
            </View>
            <Text style={[td, s.cn, pad]}>{st.played}</Text>
            <Text style={[td, s.cn, pad]}>{st.won}</Text>
            <Text style={[td, s.cn, pad]}>{st.drawn}</Text>
            <Text style={[td, s.cn, pad]}>{st.lost}</Text>
            <Text style={[s.td, s.cl, pad, { color: dg >= 0 ? v.emerald : v.live, fontWeight: '700' }]}>{dg > 0 ? '+' : ''}{dg}</Text>
            <View style={[ptsW, s.pts, pad]}>
              {lv && (
                <View style={[s.tp, { backgroundColor: v.liveDim }]}>
                  <Text style={[s.tpText, { color: v.live }]}>+{r.livePts}</Text>
                </View>
              )}
              <Text style={[s.td, { color: v.t1, fontWeight: '800' }]}>{st.points}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 14, overflow: 'hidden' },
  head: { flexDirection: 'row', borderBottomWidth: 1 },
  th: { fontSize: 10, fontWeight: '700', lineHeight: 14.5, paddingTop: 9, paddingBottom: 7, paddingHorizontal: 4, textAlign: 'right' },
  tr: { flexDirection: 'row', alignItems: 'center' },
  td: { fontSize: 12.5, lineHeight: LH, textAlign: 'right', fontVariant: ['tabular-nums'] },
  c1: { width: 30 },
  c2: { flex: 1, minWidth: 0 },
  cn: { width: 27, paddingHorizontal: 3 },
  cl: { width: 34, paddingHorizontal: 3 },
  pos: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  posText: { textAlign: 'center', fontWeight: '700' },
  zone: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3 },
  move: { marginTop: 2, fontSize: 8.5, fontWeight: '800', lineHeight: 8.5, fontVariant: ['tabular-nums'] },
  tn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 3, overflow: 'hidden' },
  name: { flexShrink: 1, textAlign: 'left' },
  pts: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingLeft: 3, paddingRight: 12 },
  tp: { marginRight: 5, paddingVertical: 2, paddingHorizontal: 4, borderRadius: 5 },
  tpText: { fontSize: 9.5, fontWeight: '800', lineHeight: 9.5, fontVariant: ['tabular-nums'] },
});
