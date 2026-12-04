// Pestaña Líderes del perfil de liga (`.fqld` del prototipo): selector de
// categoría y los quince primeros, cada uno con su barra del color de su equipo.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../theme/v2';
import { isImageUri } from '../../../utils/imageUri';
import { translateNationalTeam } from '../../../utils/nationalTeams';
import type { LeagueDetailData, TopScorerRow } from '../../../hooks/useLeagueDetail';
import { kitColor } from '../logic';

type Kind = 'g' | 'a' | 'y';

const rowsOf = (data: LeagueDetailData | null, k: Kind): TopScorerRow[] =>
  (k === 'g' ? data?.topScorers : k === 'a' ? data?.topAssists : data?.topCards) ?? [];

/** ¿La competencia tiene alguna lista de líderes? (si no, la pestaña no aparece). */
export const hasLeaders = (data: LeagueDetailData | null) => (['g', 'a', 'y'] as Kind[]).some(k => rowsOf(data, k).length > 0);

export function LideresPane({ data, leagueName, seasonLabel, past, onPressPlayer }: {
  data: LeagueDetailData | null;
  leagueName: string;
  /** «Temporada 2024/25», para la nota de una temporada anterior. */
  seasonLabel: string;
  past: boolean;
  onPressPlayer: (row: TopScorerRow) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const kinds = (['g', 'a', 'y'] as Kind[]).filter(k => rowsOf(data, k).length > 0);
  const [picked, setPicked] = useState<Kind | null>(null);
  if (!kinds.length) return null;
  const kind = picked && kinds.includes(picked) ? picked : kinds[0];
  const rows = rowsOf(data, kind).slice(0, 15);
  const max = Math.max(1, ...rows.map(r => r.goals));
  const label: Record<Kind, string> = { g: t('lx.goals'), a: t('lx.assists'), y: t('lx.yellows') };
  const when = past ? seasonLabel.charAt(0).toLowerCase() + seasonLabel.slice(1) : t('lx.thisSeason');

  return (
    <>
      {/* Selector de categoría (`.tseg.sm4`) */}
      <View style={[s.seg, { backgroundColor: v.surface }]} accessibilityRole="tablist">
        {kinds.map(k => {
          const on = k === kind;
          return (
            <Pressable
              key={k}
              onPress={() => setPicked(k)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[s.segBtn, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}
            >
              <Text numberOfLines={1} style={[s.segText, { color: on ? v.t1 : v.t3 }]}>{label[k]}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={[s.sec, { backgroundColor: v.card }]}>
        {rows.map((r, i) => (
          <Pressable
            key={`${r.playerId}-${i}`}
            onPress={() => onPressPlayer(r)}
            accessibilityRole="button"
            style={[s.row, i > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }]}
          >
            <Text style={[s.rk, { color: v.t3 }]}>{i + 1}</Text>
            {isImageUri(r.playerImage) ? (
              <Image source={{ uri: r.playerImage }} style={[s.ph, { backgroundColor: v.elev }]} contentFit="cover" />
            ) : (
              <View style={s.lgw}><TeamLogo logo={r.teamLogo} size={28} /></View>
            )}
            <View style={s.tx}>
              <Text numberOfLines={1} style={[s.name, { color: v.t1 }]}>{r.playerName}</Text>
              <Text numberOfLines={1} style={[s.small, { color: v.t3 }]}>{translateNationalTeam(r.teamName)}</Text>
              <View style={[s.bar, { backgroundColor: v.surface }]}>
                <View style={[s.barIn, { width: `${(100 * r.goals) / max}%`, backgroundColor: kitColor(r.teamId) }]} />
              </View>
            </View>
            <Text style={[s.em, { color: v.t1 }]}>{r.goals}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[s.cap, { color: v.t3 }]}>{t('lx.leadersCap', { what: label[kind], league: leagueName, when })}</Text>
    </>
  );
}

const s = StyleSheet.create({
  seg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12 },
  segBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 9 },
  segText: { fontSize: 11.5, fontWeight: '700', lineHeight: 16.675 },
  sec: { borderRadius: 12, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 12 },
  rk: { width: 18, textAlign: 'center', fontSize: 12, fontWeight: '800', lineHeight: 17.4 },
  ph: { width: 36, height: 36, borderRadius: 18 },
  lgw: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  tx: { flex: 1, minWidth: 0, gap: 1 },
  name: { fontSize: 13.5, fontWeight: '700', lineHeight: 19.575 },
  small: { fontSize: 10.5, lineHeight: 15.225 },
  bar: { height: 5, borderRadius: 4, marginTop: 3, overflow: 'hidden' },
  barIn: { height: 5, borderRadius: 4 },
  em: { width: 30, textAlign: 'right', fontSize: 19, fontWeight: '800', lineHeight: 27.55, fontVariant: ['tabular-nums'] },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8, paddingHorizontal: 4 },
});
