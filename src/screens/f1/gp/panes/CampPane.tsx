// Pestaña «Campeonato» del Gran Premio (`gpChamp` del prototipo): la tabla
// antes de este Gran Premio o, si ya se repartieron puntos aquí, cómo quedó
// después, con los puntos sumados aquí y los lugares ganados o perdidos.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { F1_POINTS } from '../../../../services/f1/types';
import type { GpCtx } from '../ctx';
import { afterGP, beforeGP, hasRes, type TEntry, type TTable } from '../model';
import { Card, Cap, Dv, More, Slabel, Tk } from '../pieces/Atoms';

export function CampPane({ c }: { c: GpCtx }) {
  const v = useV2();
  const { gp, season, now, st, t, champ } = c;
  const isD = champ === 'd';
  const b = beforeGP(season, gp);
  const a = afterGP(season, gp, now);
  const ran = gp.s.some(s => !!F1_POINTS[s.k] && hasRes(s, now));
  const tb = ran ? a : b;
  const key = isD ? 'd' : 't';
  const bp = new Map(b[key].map(e => [e.id, e]));
  const gain = (e: TEntry) => { const o = bp.get(e.id); return { p: e.pts - (o ? o.pts : 0), mv: o ? o.pos - e.pos : 0 }; };
  return (
    <>
      <Slabel>{ran ? (st === 'done' ? t('f1g.champAfter') : t('f1g.champDuring')) : t('f1g.champBefore')}</Slabel>
      <Card>
        <View style={s.pcp}>
          <View style={[s.tseg, { backgroundColor: v.surface }]} accessibilityRole="tablist">
            {(['d', 't'] as const).map(k => {
              const on = champ === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => c.setChamp(k)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={[s.tsegBtn, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}
                >
                  <Text style={[s.tsegText, { color: on ? v.t1 : v.t3 }]}>{k === 'd' ? t('f1g.drivers') : t('f1g.constructors')}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={s.chh}>
          <View style={{ flex: 1 }} />
          <Text style={[s.chhText, s.chhPts, { color: v.t3 }]}>{t('f1g.ptsH')}</Text>
          <Text style={[s.chhText, s.chhDf, { color: v.t3 }]}>{ran ? t('f1g.hereH') : t('f1g.difH')}</Text>
        </View>
        <ChampRows c={c} tb={tb} isD={isD} rows={tb[key].slice(0, isD ? 12 : 11)} gain={ran ? gain : null} />
        <More label={t('f1g.champMore')} onPress={c.openChamp} />
      </Card>
      {ran && (
        <Cap style={{ marginTop: 0, paddingHorizontal: 4 }}>
          {t(gp.s.some(s => s.k === 'spr') ? 'f1g.champCapSpr' : 'f1g.champCap')}
        </Cap>
      )}
    </>
  );
}

function ChampRows({
  c, tb, isD, rows, gain,
}: {
  c: GpCtx;
  tb: TTable;
  isD: boolean;
  rows: TEntry[];
  gain: ((e: TEntry) => { p: number; mv: number }) | null;
}) {
  const v = useV2();
  const { book, t } = c;
  const all = isD ? tb.d : tb.t;
  const top = all[0], sec = all[1];
  const left = isD ? tb.left : tb.leftT;
  const done = !!top && !!sec && top.pts - sec.pts > left;
  return (
    <>
      {rows.map(e => {
        const g = gain && gain(e);
        const me = isD ? c.fd.includes(e.id) : c.ft.includes(e.id);
        const name = isD ? book.driver(e.id).n : book.team(e.id)?.n ?? e.id;
        const sub = isD
          ? `${book.team(e.t)?.n ?? '—'}${!gain && e.wins ? ` · ${t(e.wins === 1 ? 'f1g.win1' : 'f1g.winN', { n: e.wins })}` : ''}`
          : tb.d.filter(x => x.t === e.id).slice(0, 2).map(x => book.driver(x.id).s).join(' · ');
        return (
          <Pressable
            key={e.id}
            onPress={() => (isD ? c.openDriver(e.id) : c.openTeam(e.id))}
            accessibilityRole="button"
            style={[s.chr, { borderTopColor: v.border2 }, me && { backgroundColor: v.emeraldDim }]}
          >
            <View style={s.ps}>
              <Text style={[s.psText, { color: e.pos === 1 ? '#f59e0b' : v.t3 }]}>{e.pos}</Text>
              {!!g?.mv && <Text style={[s.mv, { color: g.mv > 0 ? v.emerald : v.live }]}>{`${g.mv > 0 ? '▲' : '▼'}${Math.abs(g.mv)}`}</Text>}
            </View>
            {isD ? (
              <Dv driver={book.driver(e.id)} color={book.color(e.t)} />
            ) : (
              <View style={s.lg}><TeamLogo logo={book.team(e.id)?.logo ?? undefined} size={28} /></View>
            )}
            <View style={s.tx}>
              <Text numberOfLines={1} style={[s.txB, { color: v.t1 }]}>{name}{e.pos === 1 && done ? ' 🏆' : ''}</Text>
              <View style={s.txSmall}>
                {isD && <Tk color={book.color(e.t)} />}
                <Text numberOfLines={1} style={[s.txSmallText, { color: v.t3 }]}>{sub}</Text>
              </View>
            </View>
            <Text style={[s.pts, { color: v.t1 }]}>{e.pts}</Text>
            <Text style={[s.df, { color: v.t3 }]}>
              {g ? (g.p ? `+${g.p}` : '—') : e.pos === 1 ? '' : `−${top.pts - e.pts}`}
            </Text>
          </Pressable>
        );
      })}
    </>
  );
}

const s = StyleSheet.create({
  pcp: { paddingTop: 12, paddingHorizontal: 14, paddingBottom: 10 },
  tseg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12 },
  tsegBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8, borderRadius: 9 },
  tsegText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  chh: { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingBottom: 6 },
  chhText: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5), letterSpacing: 0.48 },
  chhPts: { minWidth: 38, textAlign: 'right' },
  chhDf: { width: 40, textAlign: 'right' },
  chr: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 14, borderTopWidth: 1 },
  ps: { width: 16, alignItems: 'center' },
  psText: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  mv: { fontSize: 8.5, fontWeight: '800', lineHeight: 8.5 },
  lg: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  tx: { flex: 1, minWidth: 0 },
  txB: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  txSmall: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  txSmallText: { fontSize: 11, lineHeight: lh(11), flexShrink: 1 },
  pts: { minWidth: 38, textAlign: 'right', fontSize: 15, fontWeight: '900', lineHeight: lh(15), fontVariant: ['tabular-nums'] },
  df: { width: 40, textAlign: 'right', fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), fontVariant: ['tabular-nums'] },
});
