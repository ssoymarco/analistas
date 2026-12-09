// «Predicciones» de la Previa (`.prh` + `.prc` del prototipo): encabezado con
// la liga y el contador, y un carrusel de tres preguntas. Un voto por pregunta;
// después de votar cada opción muestra su porcentaje.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { haptics } from '../../../../utils/haptics';
import type { Match } from '../../../../data/types';
import type { MarketReading } from './marketReading';
import { loadVotes, samplePercents, saveVote, type PollKey, type Votes } from './votes';

interface Option { key: string; big: string; sub: string }
interface Card { poll: PollKey; title: string; options: Option[] }

const GAP = 10;
const SIDE = 16;

export function Predictions({
  match,
  league,
  homeName,
  awayName,
  reading,
}: {
  match: Match;
  league: string;
  homeName: string;
  awayName: string;
  /** La lectura de los momios, si la hay: de ella parten los porcentajes de muestra. */
  reading: MarketReading | null;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const win = useWindowDimensions();
  const [width, setWidth] = useState(win.width);
  const [votes, setVotes] = useState<Votes>({});

  useEffect(() => {
    let alive = true;
    setVotes({});
    loadVotes(match.id).then(stored => { if (alive) setVotes(stored); });
    return () => { alive = false; };
  }, [match.id]);

  const cards = useMemo<Card[]>(() => [
    {
      poll: 'winner',
      title: t('predictions.whoWillWin'),
      options: [
        { key: '1', big: match.homeTeam.shortName || homeName, sub: homeName },
        { key: 'X', big: 'X', sub: t('predictions.draw') },
        { key: '2', big: match.awayTeam.shortName || awayName, sub: awayName },
      ],
    },
    {
      poll: 'bothScore',
      title: t('predictions.bothScore'),
      options: [
        { key: 'si', big: t('predictions.yes'), sub: t('mx.previa.bothYes') },
        { key: 'no', big: t('predictions.no'), sub: t('mx.previa.bothNo') },
      ],
    },
    {
      poll: 'over25',
      title: t('mx.previa.over25'),
      options: [
        { key: 'mas', big: t('mx.previa.more'), sub: t('mx.previa.moreSub') },
        { key: 'menos', big: t('mx.previa.less'), sub: t('mx.previa.lessSub') },
      ],
    },
  ], [t, match.homeTeam.shortName, match.awayTeam.shortName, homeName, awayName]);

  const percents = useMemo(() => samplePercents(match.id, reading), [match.id, reading]);

  const vote = useCallback((poll: PollKey, option: string) => {
    if (votes[poll]) return;
    haptics.medium();
    setVotes(prev => ({ ...prev, [poll]: option }));
    saveVote(match.id, poll, option).then(setVotes);
  }, [match.id, votes]);

  const done = cards.filter(c => votes[c.poll] != null).length;

  // Cada tarjeta ocupa el 88 % del ancho de la pestaña y se detiene centrada.
  const cardW = Math.round((width - SIDE * 2) * 0.88 * 100) / 100;
  const maxX = Math.max(0, SIDE * 2 + cards.length * cardW + (cards.length - 1) * GAP - width);
  const snaps = cards.map((_, i) => Math.min(maxX, Math.max(0, SIDE + i * (cardW + GAP) + cardW / 2 - width / 2)));

  return (
    <>
      <View style={s.head}>
        <View style={[s.bar, { backgroundColor: v.accent }]} />
        <Text style={[s.headText, s.headTitle, { color: v.t1 }]}>{t('mx.previa.title')}</Text>
        <Text numberOfLines={1} style={[s.headText, { color: v.t3, flexShrink: 1 }]}>· {league}</Text>
        <View />
        <Text style={[s.headText, s.count, { color: v.t3 }]}>{done}/{cards.length}</Text>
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
          {cards.map(c => {
            const mine = votes[c.poll];
            return (
              <View key={c.poll} style={[s.card, { width: cardW, backgroundColor: v.card, borderColor: v.border }]}>
                <Text style={[s.question, { color: v.t1 }]}>{c.title}</Text>
                <View style={s.options}>
                  {c.options.map(o => {
                    const sel = mine === o.key;
                    return (
                      <Pressable
                        key={o.key}
                        disabled={mine != null}
                        onPress={() => vote(c.poll, o.key)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: sel }}
                        accessibilityLabel={`${c.title} ${o.sub}`}
                        style={[
                          s.option,
                          { borderColor: sel ? v.accent : v.border, backgroundColor: sel ? v.accentDim : v.surface },
                        ]}
                      >
                        <Text numberOfLines={1} style={[s.big, { color: sel ? v.accent : v.t1 }]}>{o.big}</Text>
                        <Text numberOfLines={1} style={[s.sub, { color: sel ? v.accent : v.t3 }]}>{o.sub}</Text>
                        {mine != null && (
                          <Text style={[s.pct, { color: sel ? v.accent : v.t3 }]}>{percents[c.poll][o.key]}%</Text>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </ScrollView>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 2, paddingHorizontal: 2, marginTop: 2, marginHorizontal: 2, marginBottom: -4 },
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
});
