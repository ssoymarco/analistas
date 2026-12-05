// Playoffs de una temporada de la NBA (pestaña «Playoffs» de `BKH.league()` del
// prototipo): tarjeta del campeón, el cuadro común de eliminatorias (`poCuadro`,
// el mismo de la pestaña Tabla de un partido de playoffs) y el Play-In. Además
// las pastillas de mes de la pestaña Partidos.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2, type V2Tokens } from '../../../theme/v2';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import type { BkTeamRef } from '../../../services/basketball/types';
import type { BkSeasonIndex } from '../../../services/basketball/read';
import { BkPoCuadro } from '../match/cuadro';
import { Chv, GameRow, Pc, Pch } from './parts';
import type { Item, Series } from './model';
import { useBkNav, useDates } from './util';

/** `color-mix(in srgb, #f59e0b 10%, var(--surface))`. */
function champBg(v: V2Tokens) {
  const a = [0xf5, 0x9e, 0x0b];
  const b = [1, 3, 5].map(i => parseInt(v.surface.slice(i, i + 2), 16));
  const m = a.map((x, i) => Math.round(x * 0.1 + b[i] * 0.9));
  return `rgb(${m[0]},${m[1]},${m[2]})`;
}

const tName = (teams: Record<string, BkTeamRef>, k: string) => teams[k]?.shortName || teams[k]?.name || '';

/** Renglón de un partido terminado de la temporada (visitante arriba). */
export function FinalRow({ i, teams, tag }: { i: Item; teams: Record<string, BkTeamRef>; tag?: string }) {
  const { t } = useTranslation();
  const nav = useBkNav();
  const hw = (i.rs ?? 0) > (i.ls ?? 0);
  const line = (k: string, me: boolean) => ({ logo: teams[k]?.logo ?? '', name: tName(teams, k), me });
  return (
    <GameRow
      top={`${t('bkp.final')}${i.ot ? ` · ${t('bkp.ot')}` : ''}`}
      sub={tag}
      lines={[line(i.L, !hw), line(i.R, hw)]}
      scores={[i.ls ?? 0, i.rs ?? 0]}
      end={<Chv />}
      onPress={() => nav.game(i.id)}
    />
  );
}

export function PlayoffsPane({ series, playin, index, teams, label, final }: {
  series: Series[];
  playin: Item[];
  /** El calendario de la temporada (de ahí sale el cuadro). */
  index: BkSeasonIndex;
  teams: Record<string, BkTeamRef>;
  /** «2024/25». */
  label: string;
  /** La temporada ya terminó (muestra al campeón). */
  final: boolean;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useBkNav();
  const { date } = useDates();
  const fin = series.find(x => x.round === 4);
  const champ = final && fin?.win ? fin.win : null;
  const lose = champ && fin ? (champ === fin.a ? fin.b : fin.a) : null;
  return (
    <>
      {!!champ && !!fin && !!lose && (
        <View style={[s.gpc, { backgroundColor: v.card, borderColor: v.border }]}>
          <Pressable onPress={() => nav.team(champ)} accessibilityRole="button" style={[s.chm, { backgroundColor: champBg(v) }]}>
            <View style={s.chmLg}><TeamLogo logo={teams[champ]?.logo ?? ''} size={56} /></View>
            <View style={s.tx}>
              <Text style={s.chmSmall}>{t('bkp.po.champion', { label })}</Text>
              <Text numberOfLines={1} style={[s.chmB, { color: v.t1 }]}>{teams[champ]?.name ?? ''}</Text>
              <Text style={[s.chmSpan, { color: v.t2 }]}>
                {t('bkp.po.finalLine', { a: Math.max(fin.wa, fin.wb), b: Math.min(fin.wa, fin.wb), team: teams[lose]?.name ?? '' })}
              </Text>
            </View>
          </Pressable>
        </View>
      )}
      {/* `<div style="height:12px">` del prototipo antes del cuadro. */}
      <View style={s.gap} />
      <BkPoCuadro index={index} champ={false} openTeam={id => nav.team(id)} openGame={id => nav.game(id)} dateShort={ts => date(ts)} />
      {playin.length > 0 && (
        <Pc>
          <Pch up title={t('bkp.po.playin')} right={t('bkp.gamesN', { count: playin.length })} />
          {playin.map(i => <FinalRow key={i.id} i={i} teams={teams} />)}
        </Pc>
      )}
    </>
  );
}

/** Pastillas de mes («Jun 2025») de la pestaña Partidos de una temporada pasada. */
export function MonthPills({ months, value, onChange }: { months: { key: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  const v = useV2();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pills} style={s.pillsWrap}>
      {months.map(m => {
        const on = m.key === value;
        return (
          <Pressable
            key={m.key}
            onPress={() => onChange(m.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[s.pill, on ? { backgroundColor: v.brand, borderColor: v.brand } : { backgroundColor: v.surface, borderColor: v.border }]}
          >
            <Text style={[s.pillText, { color: on ? v.onBrand : v.t2 }]}>{m.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  gap: { height: 12 },
  gpc: { padding: 14, borderWidth: 1, borderRadius: 16 },
  chm: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 14 },
  chmLg: { width: 76, height: 60, alignItems: 'center', justifyContent: 'center' },
  tx: { flex: 1, minWidth: 0 },
  chmSmall: { fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.525, textTransform: 'uppercase', color: '#d97706' },
  chmB: { fontSize: 17, fontWeight: '800', lineHeight: 20.4, letterSpacing: -0.34, marginTop: 1, marginBottom: 2 },
  chmSpan: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },

  pillsWrap: { flexGrow: 0 },
  pills: { gap: 8, paddingBottom: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1 },
  pillText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
});
