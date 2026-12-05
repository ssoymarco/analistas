// Motor en Favoritos (`favItems` / `f1Card` / `favHome` del prototipo):
// · Las sesiones que entran del día elegido: las que tienen aviso (toda la
//   Fórmula 1, o un Gran Premio con su campana) y, si sigues a un piloto o
//   escudería, las de los avisos por omisión de cada Gran Premio (`f1Shown`). Cada una es una tarjeta con la misma retícula que un
//   partido: el Gran Premio a la izquierda, la hora, «EN VIVO» o el ganador
//   («Ganó», «Pole») al centro, la sesión a la derecha y el circuito abajo;
//   arriba «Fórmula 1 · Ronda 23» y por qué aparece («Sigues la Fórmula 1»).
// · El renglón de Motor en «Más de cada deporte» y, si no sigues nada de
//   Fórmula 1, la nota que lo explica.
import React, { useMemo } from 'react';
import { StyleSheet, Text as RNText, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { SportIcon } from '../../../ui/v2/icons';
import { AnimatedPressable } from '../../../components/AnimatedPressable';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { BkLiveBadge } from '../../bk/home/BkCard';
import { sportEntry } from '../../../config/sports';
import type { F1GpRow, F1SeasonDoc, F1SessionRef } from '../../../services/f1/types';
import { currentGP, f1Shown, f1Why, gpState, rounds, seasonOver, startMs, stt, tableAt, winnerOf, type F1Follows } from './f1Model';
import { gpRange, hm, sesName, tl, winWord } from './f1Labels';
import { Tk } from './F1Bits';
import { useF1Follows, useF1Gp, useF1Season, useNow } from './useF1Home';

export interface F1FavItem {
  id: string;
  t: number;
  /** 0 en vivo · 1 por empezar · 2 terminada (`rank` de Favoritos). */
  rank: number;
  g: F1GpRow;
  s: F1SessionRef;
}

function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function items(sd: F1SeasonDoc, f: F1Follows, now: number): F1FavItem[] {
  const out: F1FavItem[] = [];
  for (const g of rounds(sd)) {
    for (const s of f1Shown(sd, g, f)) {
      const st = stt(s, now);
      out.push({ id: `f1${s.id}${s.k}`, t: startMs(s), rank: st === 'live' ? 0 : st === 'sched' ? 1 : 2, g, s });
    }
  }
  return out;
}

/** Las sesiones de Motor del día elegido en Favoritos y la cuenta por día para la tira de días. */
export function useF1FavDays(selectedDate: string): { list: F1FavItem[]; loading: boolean; counts: Record<string, number>; sd: F1SeasonDoc | null | undefined } {
  const built = sportEntry('f1').built;
  const f = useF1Follows();
  const following = f.all || f.drivers.length > 0 || f.teams.length > 0 || Object.values(f.gps ?? {}).some(k => k.length > 0);
  const sd = useF1Season(built && following);
  const now = useNow();
  const minute = Math.floor(now / 60000);
  const { all: fAll, drivers, teams, gps, kinds } = f;
  const all = useMemo(
    () => (sd && following ? items(sd, { all: fAll, drivers, teams, gps, kinds }, minute * 60000) : []),
    [sd, following, fAll, drivers, teams, gps, kinds, minute],
  );
  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const x of all) { const k = dayKey(x.t); out[k] = (out[k] ?? 0) + 1; }
    return out;
  }, [all]);
  const list = useMemo(() => all.filter(x => dayKey(x.t) === selectedDate), [all, selectedDate]);
  return { list, loading: built && following && sd === undefined, counts, sd };
}

export function F1FavCard({ sd, item, last, onPress }: { sd: F1SeasonDoc; item: F1FavItem; last: boolean; onPress: (x: F1FavItem) => void }) {
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const f = useF1Follows();
  const { g, s } = item;
  const done = item.rank === 2;
  const doc = useF1Gp(done ? g.id : null);
  const w = done ? winnerOf(sd, g, s, doc) : null;
  const why = f1Why(sd, f, g.id);
  // Solo «Sigues este Gran Premio» (campana del GP), como «Sigues este partido» en
  // los otros deportes. «Sigues a Pérez» / «Sigues la Fórmula 1» no se muestran
  // (decisión del dueño, 5-dic-2026: ya sabes por qué sale).
  const whyText = why?.k === 'gp' ? t('av5.whyGp') : '';

  let ctr: React.ReactNode;
  if (item.rank === 0) ctr = <BkLiveBadge />;
  else if (w) {
    ctr = (
      <>
        <View style={s2.sc}>
          <Tk sd={sd} team={w.t} h={13} />
          <Text style={[s2.scT, { color: v.t1 }]}>{sd.drivers[w.d]?.a ?? '?'}</Text>
        </View>
        <Text style={[s2.stt, { color: v.t3 }]}>{winWord(s.k, t)}</Text>
      </>
    );
  } else {
    ctr = (
      <View style={[s2.tp, { backgroundColor: v.surface }]}>
        <Text numberOfLines={1} style={[s2.tpT, { color: v.t2 }]}>{hm(s.d, timeFormat)}</Text>
      </View>
    );
  }

  return (
    <AnimatedPressable
      style={[s2.mc, { backgroundColor: v.card, borderBottomColor: v.border }, last && s2.last]}
      onPress={() => onPress(item)}
      scaleValue={0.98}
      haptic="none"
    >
      <View style={s2.meta}>
        <SportIcon sport="f1" size={12} color={v.t3} />
        <Text numberOfLines={1} style={[s2.metaText, { color: v.t3 }]}>{t('f1h.fav.meta', { r: g.r })}</Text>
        {!!whyText && (
          <View style={[s2.why, { backgroundColor: v.emeraldDim }]}>
            <Text numberOfLines={1} style={[s2.whyT, { color: v.emerald }]}>{whyText}</Text>
          </View>
        )}
      </View>
      <View style={s2.row}>
        <View style={s2.tm}>
          <RNText style={s2.fg}>{g.fl}</RNText>
          <Text numberOfLines={1} style={[s2.name, { color: v.t1 }]}>{g.n}</Text>
        </View>
        <View style={[s2.ctr, timeFormat === '12h' && item.rank === 1 && s2.wide]}>{ctr}</View>
        <View style={[s2.tm, s2.tmR]}>
          <Text numberOfLines={1} style={[s2.name, s2.nameR, { color: v.t1 }]}>{sesName(s.k, t)}</Text>
        </View>
      </View>
      <View style={s2.vn}>
        <Text style={[s2.vnIcon, { color: v.t3 }]}>🏁</Text>
        <Text numberOfLines={1} style={[s2.vnText, { color: v.t3 }]}>{tl(g.circ)}</Text>
      </View>
    </AnimatedPressable>
  );
}

/** Lo que dice el renglón de Motor en «Más de cada deporte» y si está en vivo. */
export function useF1FavRow(): { text: string | null; live: boolean; following: boolean } {
  const { t } = useTranslation();
  const built = sportEntry('f1').built;
  const f = useF1Follows();
  const sd = useF1Season(built);
  const now = useNow();
  return useMemo(() => {
    const following = f.all || f.drivers.length > 0 || f.teams.length > 0;
    if (!sd) return { text: null, live: false, following };
    const cur = currentGP(sd, now);
    const st = gpState(sd, cur, now);
    const text = seasonOver(sd, now)
      ? t('f1h.favRow.over', { n: sd.drivers[tableAt(sd, now).d[0]?.id ?? '']?.s ?? '' })
      : st === 'done' ? t('f1h.favRow.done', { n: cur.n }) : t('f1h.favRow.week', { n: cur.n, range: gpRange(cur, t) });
    return { text, live: st === 'live', following };
  }, [sd, now, f.all, f.drivers, f.teams, t]);
}

/** «● en vivo» junto al renglón de Motor (`.lvn`). */
export function F1LiveTag() {
  const v = useV2();
  const { t } = useTranslation();
  return <Text style={[s2.lvn, { color: v.live }]}>{t('f1h.favRow.live')}</Text>;
}

/** La nota cuando no sigues nada de Fórmula 1. */
export function F1NotFollowingNote() {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <View style={[s2.note, { backgroundColor: v.surface, borderColor: v.border }]}>
      <Text style={[s2.noteT, { color: v.t3 }]}>
        <Text style={[s2.noteB, { color: v.t2 }]}>{t('f1h.favRow.noneB')}</Text>
        {t('f1h.favRow.noneR')}
      </Text>
    </View>
  );
}

const s2 = StyleSheet.create({
  mc: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  last: { borderBottomWidth: 0 },
  meta: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: -2, marginBottom: 8 },
  metaText: { flexShrink: 1, fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  why: { marginLeft: 'auto', maxWidth: '54%', paddingVertical: 2, paddingHorizontal: 7, borderRadius: 7 },
  whyT: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },
  row: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 6 },
  tm: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  tmR: { justifyContent: 'flex-end' },
  fg: { width: 24, fontSize: 20, lineHeight: 20, textAlign: 'center' },
  name: { fontSize: 13, fontWeight: '500', lineHeight: lh(13), letterSpacing: -0.15, flexShrink: 1 },
  nameR: { textAlign: 'right' },
  ctr: { width: 76, alignItems: 'center', flexShrink: 0 },
  wide: { width: 98 },
  sc: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  scT: { fontSize: 15, fontWeight: '800', lineHeight: lh(15), letterSpacing: 0.3 },
  stt: { fontSize: 10, lineHeight: lh(10), marginTop: 2 },
  tp: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  tpT: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  vn: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  vnIcon: { fontSize: 11, lineHeight: lh(11) },
  vnText: { fontSize: 11, fontWeight: '500', lineHeight: lh(11), letterSpacing: 0.15, flexShrink: 1 },
  lvn: { fontSize: 11.5, fontWeight: '700', lineHeight: lh(11.5) },
  note: { marginTop: 0, marginHorizontal: 16, marginBottom: 10, paddingVertical: 9, paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed' },
  noteT: { fontSize: 11.5, lineHeight: lh(11.5) },
  noteB: { fontWeight: '700' },
});
