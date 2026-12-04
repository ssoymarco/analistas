// Playoffs de una temporada de la NBA (pestaña «Playoffs» de `BKH.league()` del
// prototipo): tarjeta del campeón, una tarjeta por ronda con sus series (`.bbsr`:
// los dos equipos con su lugar y récord y los juegos de la serie en fichas que se
// deslizan) y el Play-In. Además las pastillas de mes de la pestaña Partidos.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2, type V2Tokens } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import type { BkTeamRef } from '../../../services/basketball/types';
import { ordinal } from '../../../utils/ordinal';
import { Cap, Chv, GameRow, Pc, Pch } from './parts';
import { won, type Conf, type Item, type Series, type TableModel } from './model';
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

export function PlayoffsPane({ series, playin, model, teams, label, final }: {
  series: Series[];
  playin: Item[];
  model: TableModel;
  teams: Record<string, BkTeamRef>;
  /** «2024/25». */
  label: string;
  /** La temporada ya terminó (cambia la nota y muestra al campeón). */
  final: boolean;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useBkNav();
  const fin = series.find(x => x.round === 4);
  const champ = final && fin?.win ? fin.win : null;
  const lose = champ && fin ? (champ === fin.a ? fin.b : fin.a) : null;
  const rounds = ([4, 3, 2, 1] as const).map(rd => ({
    rd,
    list: series.filter(x => x.round === rd).sort((a, b) => (a.conf === 'E' ? 1 : 0) - (b.conf === 'E' ? 1 : 0)),
  })).filter(r => r.list.length);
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
      {rounds.map(r => (
        <Pc key={r.rd}>
          <Pch up title={t(`bkp.po.round${r.rd}`)} right={t('bkp.po.bestOf')} />
          {r.list.map(x => <SeriesBlock key={`${x.a}_${x.b}`} x={x} model={model} teams={teams} />)}
        </Pc>
      ))}
      {playin.length > 0 && (
        <Pc>
          <Pch up title={t('bkp.po.playin')} right={t('bkp.gamesN', { count: playin.length })} />
          {playin.map(i => <FinalRow key={i.id} i={i} teams={teams} />)}
        </Pc>
      )}
      <Cap style={{ marginTop: -2 }}>{t('bkp.po.cap')}</Cap>
    </>
  );
}

function SeriesBlock({ x, model, teams }: { x: Series; model: TableModel; teams: Record<string, BkTeamRef> }) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const nav = useBkNav();
  const { date } = useDates();
  const line = (k: string, w: number) => {
    const m = model.byTeam.get(k);
    const win = x.win === k;
    const conf = m?.conf ? t(`bkp.conf.${m.conf as Conf}`) : '';
    return (
      <Pressable key={k} onPress={() => nav.team(k)} accessibilityRole="button" style={s.tr}>
        <TeamLogo logo={teams[k]?.logo ?? ''} size={26} />
        <Text numberOfLines={1} style={[s.trName, { color: win ? v.t1 : v.t3 }, win && { fontWeight: '800' }]}>{tName(teams, k)}</Text>
        {!!m && (
          <Text style={[s.trSmall, { color: win ? v.t1 : v.t3 }]}>
            {t('bkp.po.seed', { pos: ordinal(m.pos, i18n.language), conf, rec: `${m.row.won}-${m.row.lost}` })}
          </Text>
        )}
        <Text allowFontScaling={false} style={[s.trB, { color: win ? v.t1 : v.t3 }]}>{w}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[s.bbsr, { borderTopColor: v.border2 }]}>
      {line(x.a, x.wa)}
      {line(x.b, x.wb)}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bbsg} contentContainerStyle={s.bbsgIn}>
        {x.games.filter(g => g.state === 'final').map((g, n) => {
          const w = won(g, g.L) ? g.L : g.R;
          const sw = w === x.win;
          return (
            <Pressable key={g.id} onPress={() => nav.game(g.id)} style={[s.chip, { backgroundColor: v.surface }]}>
              <Text numberOfLines={1} style={[s.chipSmall, { color: v.t3 }]}>{`${t('bkp.po.game', { n: n + 1 })} · ${date(g.timestamp)}`}</Text>
              <Text allowFontScaling={false} numberOfLines={1} style={[s.chipB, { color: v.t1 }]}>{`${g.ls}–${g.rs}`}</Text>
              <Text style={[s.chipI, { color: sw ? v.emerald : v.t3 }]}>{teams[w]?.code ?? ''}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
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
  gpc: { padding: 14, borderWidth: 1, borderRadius: 16 },
  chm: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 14 },
  chmLg: { width: 76, height: 60, alignItems: 'center', justifyContent: 'center' },
  tx: { flex: 1, minWidth: 0 },
  chmSmall: { fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.525, textTransform: 'uppercase', color: '#d97706' },
  chmB: { fontSize: 17, fontWeight: '800', lineHeight: 20.4, letterSpacing: -0.34, marginTop: 1, marginBottom: 2 },
  chmSpan: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },

  bbsr: { paddingTop: 10, paddingHorizontal: 14, paddingBottom: 12, borderTopWidth: 1 },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 4 },
  trName: { flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: '600', lineHeight: lh(13.5) },
  trSmall: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  trB: { minWidth: 22, textAlign: 'right', ...scoreFont(17, '800'), lineHeight: lh(17) },
  bbsg: { marginTop: 10 },
  bbsgIn: { gap: 6, flexGrow: 1 },
  chip: { flexGrow: 1, flexBasis: 62, minWidth: 62, alignItems: 'center', gap: 2, paddingVertical: 5, paddingHorizontal: 3, borderRadius: 10, borderWidth: 1, borderColor: 'transparent' },
  chipSmall: { fontSize: 9, fontWeight: '700', lineHeight: lh(9) },
  chipB: { fontSize: 11.5, fontWeight: '800', lineHeight: lh(11.5), fontVariant: ['tabular-nums'] },
  chipI: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },

  pillsWrap: { flexGrow: 0 },
  pills: { gap: 8, paddingBottom: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1 },
  pillText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
});
