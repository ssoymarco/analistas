// «Predicciones» del Gran Premio (`polls()` del prototipo): el mismo carrusel
// de fútbol con tres preguntas (`questions` en model.ts). Un voto por pregunta,
// guardado en el teléfono; después de votar, o cuando cierra, se ven los
// porcentajes. Cuando ya hay resultado se marca en verde la respuesta y se dice
// si acertaste.
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { haptics } from '../../../../utils/haptics';
import type { GpCtx } from '../ctx';
import type { Question } from '../model';

const GAP = 10;
const SIDE = 16;
const KEY = '@f1_prediction_votes_';

type Votes = Partial<Record<Question['k'], string>>;

export function F1Polls({ c, qs }: { c: GpCtx; qs: Question[] }) {
  const v = useV2();
  const { t, gp, now } = c;
  const win = useWindowDimensions();
  const [width, setWidth] = useState(win.width);
  const [votes, setVotes] = useState<Votes>({});

  useEffect(() => {
    let alive = true;
    setVotes({});
    AsyncStorage.getItem(KEY + gp.id).then(raw => { if (alive && raw) setVotes(JSON.parse(raw)); }).catch(() => {});
    return () => { alive = false; };
  }, [gp.id]);

  const vote = useCallback((k: Question['k'], option: string) => {
    if (votes[k] != null) return;
    haptics.medium();
    const next = { ...votes, [k]: option };
    setVotes(next);
    AsyncStorage.setItem(KEY + gp.id, JSON.stringify(next)).catch(() => {});
  }, [gp.id, votes]);

  if (!qs.length) return null;
  const done = qs.filter(x => votes[x.k] != null).length;
  const one = qs.length === 1;
  const cardW = one ? width - SIDE * 2 : Math.round((width - SIDE * 2) * 0.88 * 100) / 100;
  const maxX = Math.max(0, SIDE * 2 + qs.length * cardW + (qs.length - 1) * GAP - width);
  const snaps = qs.map((_, i) => Math.min(maxX, Math.max(0, SIDE + i * (cardW + GAP) + cardW / 2 - width / 2)));
  const title = (x: Question) => (x.k === 'pts' ? t('f1g.pollPts', { name: x.who }) : t(`f1g.poll_${x.k}`));

  return (
    <>
      <View style={s.head}>
        <View style={[s.bar, { backgroundColor: v.accent }]} />
        <Text style={[s.headText, s.headTitle, { color: v.t1 }]}>{t('f1g.pollTitle')}</Text>
        <Text numberOfLines={1} style={[s.headText, { color: v.t3, flexShrink: 1 }]}>· {t('f1g.f1')}</Text>
        {/* Como en el prototipo, el contador va junto al nombre (el separador no se estira). */}
        <Text style={[s.headText, s.count, { color: v.t3 }]}>{done}/{qs.length}</Text>
      </View>
      <View style={s.wrap} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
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
            const right = (k: string) => known && (k === x.ans || (k === 'o' && !x.opts.some(o => o[0] === x.ans)));
            const iso = new Date(x.closes).toISOString();
            const st = known
              ? mine == null ? t('f1g.pollClosed') : right(mine) ? t('f1g.pollRight') : t('f1g.pollWrong')
              : closed ? t('f1g.pollWaiting') : t('f1g.pollCloses', { when: `${c.dowl(iso)} ${c.hm(iso)}` });
            const stColor = known && mine != null ? (right(mine) ? v.emerald : v.live) : v.t3;
            return (
              <View key={x.k} style={[s.card, { width: cardW, backgroundColor: v.card, borderColor: v.border }]}>
                <Text style={[s.question, { color: v.t1 }]}>{title(x)}</Text>
                <View style={s.options}>
                  {x.opts.map(([k, big, sub], n) => {
                    const sel = String(mine) === k;
                    const ok = right(k);
                    const col = ok ? v.emerald : sel ? v.accent : null;
                    return (
                      <Pressable
                        key={k}
                        disabled={closed || mine != null}
                        onPress={() => vote(x.k, k)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: sel }}
                        accessibilityLabel={`${title(x)} ${sub}`}
                        style={[
                          s.option,
                          { borderColor: v.border, backgroundColor: v.surface },
                          sel && { borderColor: v.accent, backgroundColor: v.accentDim },
                          ok && { borderColor: v.emerald, backgroundColor: v.emeraldDim },
                        ]}
                      >
                        <Text numberOfLines={1} style={[s.big, { color: col ?? v.t1 }]}>{big}</Text>
                        <Text numberOfLines={1} style={[s.sub, { color: col ?? v.t3 }]}>{sub}</Text>
                        {show && <Text style={[s.pct, { color: col ?? v.t3 }]}>{x.pct[n]}%</Text>}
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
      {!one && <Text style={[s.hint, { color: v.t3 }]}>{t('f1g.pollSwipe')}</Text>}
    </>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 2, paddingHorizontal: 2, marginBottom: -4 },
  bar: { width: 3, height: 16, borderRadius: 2 },
  headText: { fontSize: 12, lineHeight: lh(12) },
  headTitle: { fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
  count: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  wrap: { marginHorizontal: -SIDE },
  track: { paddingHorizontal: SIDE, gap: GAP },
  card: { borderWidth: 1, borderRadius: 18, paddingTop: 18, paddingHorizontal: 14, paddingBottom: 16 },
  question: { fontSize: 16, fontWeight: '800', lineHeight: lh(16), textAlign: 'center', marginBottom: 14 },
  options: { flexDirection: 'row', gap: 8 },
  option: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2, paddingTop: 14, paddingHorizontal: 4, paddingBottom: 12, borderRadius: 14, borderWidth: 1.5 },
  big: { fontSize: 20, fontWeight: '900', lineHeight: lh(20), maxWidth: '100%' },
  sub: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), maxWidth: '100%' },
  pct: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), marginTop: 4, fontVariant: ['tabular-nums'] },
  prs: { textAlign: 'center', fontSize: 11, fontWeight: '600', lineHeight: lh(11), marginTop: 10 },
  hint: { fontSize: 11, fontWeight: '500', lineHeight: lh(11), textAlign: 'right', paddingHorizontal: 4, marginTop: -6 },
});
