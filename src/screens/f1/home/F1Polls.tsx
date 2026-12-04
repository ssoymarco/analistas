// «Predicciones · Fórmula 1» del inicio de Motor (`polls` del prototipo): el
// mismo encabezado, carrusel y botones que las Predicciones de fútbol. Tres
// preguntas por Gran Premio; cada una se cierra al empezar su sesión y, con el
// resultado, marca en verde la respuesta y dice si acertaste. Solo porcentajes
// (los de muestra del prototipo); el voto se guarda en el teléfono.
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { haptics } from '../../../utils/haptics';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import type { F1GpRow, F1SeasonDoc } from '../../../services/f1/types';
import { isRight, questions, type Poll } from './f1Model';
import { dwl, hm } from './f1Labels';
import { useF1Votes } from './useF1Home';

const GAP = 10;
const SIDE = 16;

export function F1Polls({ sd, row, now, followedDrivers }: {
  sd: F1SeasonDoc;
  row: F1GpRow;
  now: number;
  followedDrivers: string[];
}) {
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const win = useWindowDimensions();
  const [width, setWidth] = useState(win.width);
  const [votes, vote] = useF1Votes(row.id);
  const qs = useMemo(() => questions(sd, row, followedDrivers, now), [sd, row, followedDrivers, now]);
  const done = qs.filter(x => votes[x.k] != null).length;

  const title = (x: Poll) => (x.k === 'pts' ? t('f1h.poll.pts', { n: sd.drivers[x.mine!]?.s ?? '' }) : t(`f1h.poll.${x.k}`));
  const label = (key: string): [string, string] => {
    if (key === 'o') return [t('f1h.poll.other'), t('f1h.poll.otherSub')];
    if (key === 'si') return [t('f1h.poll.yes'), t('f1h.poll.yesSub')];
    if (key === 'no') return [t('f1h.poll.no'), t('f1h.poll.noSub')];
    const d = sd.drivers[key];
    return [d?.a ?? '?', d?.s ?? ''];
  };

  const cardW = Math.round((width - SIDE * 2) * 0.88 * 100) / 100;
  const maxX = Math.max(0, SIDE * 2 + qs.length * cardW + (qs.length - 1) * GAP - width);
  const snaps = qs.map((_, i) => Math.min(maxX, Math.max(0, SIDE + i * (cardW + GAP) + cardW / 2 - width / 2)));

  return (
    <>
      <View style={s.head}>
        <View style={[s.bar, { backgroundColor: v.accent }]} />
        <Text style={[s.headText, s.headTitle, { color: v.t1 }]}>{t('f1h.poll.title')}</Text>
        <Text numberOfLines={1} style={[s.headText, { color: v.t3, flexShrink: 1 }]}>{t('f1h.poll.league')}</Text>
        <View style={s.sp1} />
        <Text style={[s.headText, s.count, { color: v.t3 }]}>{done}/{qs.length}</Text>
      </View>
      <View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToOffsets={snaps}
          disableIntervalMomentum
          contentContainerStyle={s.track}
        >
          {qs.map(x => {
            const mine = votes[x.k];
            const closed = now >= x.closes;
            const known = x.ans != null;
            const show = mine != null || closed;
            const d = new Date(x.closes).toISOString();
            const st = known
              ? (mine == null ? t('f1h.poll.closed') : isRight(x, mine) ? t('f1h.poll.right') : t('f1h.poll.wrong'))
              : closed ? t('f1h.poll.waiting') : t('f1h.poll.closes', { d: dwl(d, t), h: hm(d, timeFormat) });
            const stColor = known && mine != null ? (isRight(x, mine) ? v.emerald : v.live) : v.t3;
            return (
              <View key={x.k} style={[s.card, { width: cardW, backgroundColor: v.card, borderColor: v.border }]}>
                <Text style={[s.question, { color: v.t1 }]}>{title(x)}</Text>
                <View style={s.options}>
                  {x.opts.map((o, n) => {
                    const sel = String(mine) === o.key;
                    const ok = isRight(x, o.key);
                    const [big, sub] = label(o.key);
                    const fg = ok ? v.emerald : sel ? v.accent : null;
                    return (
                      <Pressable
                        key={o.key}
                        disabled={closed || mine != null}
                        onPress={() => { haptics.medium(); vote(x.k, o.key); }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: sel }}
                        accessibilityLabel={`${title(x)} ${sub || big}`}
                        style={[
                          s.option,
                          {
                            borderColor: ok ? v.emerald : sel ? v.accent : v.border,
                            backgroundColor: ok ? v.emeraldDim : sel ? v.accentDim : v.surface,
                          },
                        ]}
                      >
                        <Text numberOfLines={1} style={[s.big, { color: fg ?? v.t1 }]}>{big}</Text>
                        <Text numberOfLines={1} style={[s.sub, { color: fg ?? v.t3 }]}>{sub}</Text>
                        {show && <Text style={[s.pct, { color: fg ?? v.t3 }]}>{x.pct[n]}%</Text>}
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={[s.prs, { color: stColor }]}>{st}</Text>
              </View>
            );
          })}
        </ScrollView>
      </View>
      <Text style={[s.hint, { color: v.t3 }]}>{t('f1h.poll.hint')}</Text>
    </>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 2, paddingHorizontal: 2, marginTop: 6, marginHorizontal: 18, marginBottom: 8 },
  bar: { width: 3, height: 16, borderRadius: 2 },
  headText: { fontSize: 12, lineHeight: lh(12) },
  headTitle: { fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
  count: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  sp1: { flex: 1 },
  track: { paddingHorizontal: SIDE, gap: GAP },
  card: { borderWidth: 1, borderRadius: 18, paddingTop: 18, paddingHorizontal: 14, paddingBottom: 16 },
  question: { fontSize: 16, fontWeight: '800', lineHeight: lh(16), textAlign: 'center', marginBottom: 14 },
  options: { flexDirection: 'row', gap: 8 },
  option: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2, paddingTop: 14, paddingHorizontal: 4, paddingBottom: 12, borderRadius: 14, borderWidth: 1.5 },
  big: { fontSize: 20, fontWeight: '900', lineHeight: lh(20), maxWidth: '100%' },
  sub: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), maxWidth: '100%' },
  pct: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), marginTop: 4, fontVariant: ['tabular-nums'] },
  prs: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), marginTop: 10, textAlign: 'center' },
  hint: { fontSize: 11, fontWeight: '500', lineHeight: lh(11), textAlign: 'right', paddingTop: 6, paddingHorizontal: 20, paddingBottom: 8 },
});
