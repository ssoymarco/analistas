// «Predicciones» de la Previa de básquetbol (`predictions()` del prototipo): el
// mismo carrusel de fútbol con tres preguntas: quién gana, si habrá más puntos
// que la línea del mercado (solo si hay línea) y quién anotará más (el mejor
// anotador de cada equipo u «Otro»). Un voto por pregunta; después de votar se
// ven los porcentajes, nunca un número de votos.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { haptics } from '../../../../utils/haptics';
import type { BkTeamRef } from '../../../../services/basketball/types';
import { initials } from '../model';

const GAP = 10;
const SIDE = 16;
const KEY = '@bk_prediction_votes_';

type Votes = Partial<Record<'w' | 't' | 's', string>>;
interface Card { q: 'w' | 't' | 's'; title: string; options: { key: string; big: string; sub: string; pct: number }[] }

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export function BkPredictions({
  gameId,
  league,
  L,
  R,
  homeWinPct,
  total,
  scorers,
}: {
  gameId: string;
  league: string;
  L: BkTeamRef;
  R: BkTeamRef;
  /** Probabilidad del local según el mercado (si la hay). */
  homeWinPct: number | null;
  /** Línea de puntos del mercado (si la hay). */
  total: number | null;
  /** Mejor anotador de cada equipo (visitante, local). */
  scorers: [{ name: string; fullName: string } | null, { name: string; fullName: string } | null];
}) {
  const v = useV2();
  const { t } = useTranslation();
  const win = useWindowDimensions();
  const [width, setWidth] = useState(win.width);
  const [votes, setVotes] = useState<Votes>({});

  useEffect(() => {
    let alive = true;
    setVotes({});
    AsyncStorage.getItem(KEY + gameId).then(raw => { if (alive && raw) setVotes(JSON.parse(raw)); }).catch(() => {});
    return () => { alive = false; };
  }, [gameId]);

  const cards = useMemo<Card[]>(() => {
    const id = Number(gameId) || 0;
    const seed = (n: number) => ((id * 7 + n * 13) % 17) - 8;
    const pR = clamp(Math.round(homeWinPct ?? 50) + seed(1), 18, 82);
    const pO = clamp(50 + seed(2) * 2, 26, 74);
    const s1 = clamp(40 + seed(3), 25, 55);
    const s2 = clamp(36 - seed(3), 22, 50);
    const out: Card[] = [{
      q: 'w',
      title: t('bkm.pollWin'),
      options: [
        { key: 'L', big: L.code, sub: L.shortName, pct: 100 - pR },
        { key: 'R', big: R.code, sub: R.shortName, pct: pR },
      ],
    }];
    if (total) {
      out.push({
        q: 't',
        title: t('bkm.pollTotal', { total }),
        options: [
          { key: 'o', big: t('bkm.pollMore'), sub: t('bkm.pollPoints'), pct: pO },
          { key: 'u', big: t('bkm.pollLess'), sub: t('bkm.pollPoints'), pct: 100 - pO },
        ],
      });
    }
    const [a, b] = scorers;
    if (a && b) {
      out.push({
        q: 's',
        title: t('bkm.pollScorer'),
        options: [
          { key: 'a', big: initials(a.fullName), sub: a.name, pct: s1 },
          { key: 'b', big: initials(b.fullName), sub: b.name, pct: s2 },
          { key: 'c', big: t('bkm.pollOther'), sub: t('bkm.pollPlayer'), pct: 100 - s1 - s2 },
        ],
      });
    }
    return out;
  }, [gameId, homeWinPct, total, scorers, L, R, t]);

  const vote = useCallback((q: Card['q'], option: string) => {
    if (votes[q]) return;
    haptics.medium();
    const next = { ...votes, [q]: option };
    setVotes(next);
    AsyncStorage.setItem(KEY + gameId, JSON.stringify(next)).catch(() => {});
  }, [gameId, votes]);

  const done = cards.filter(c => votes[c.q] != null).length;
  const one = cards.length === 1;
  const cardW = one ? width - SIDE * 2 : Math.round((width - SIDE * 2) * 0.88 * 100) / 100;
  const maxX = Math.max(0, SIDE * 2 + cards.length * cardW + (cards.length - 1) * GAP - width);
  const snaps = cards.map((_, i) => Math.min(maxX, Math.max(0, SIDE + i * (cardW + GAP) + cardW / 2 - width / 2)));

  return (
    <>
      <View style={s.head}>
        <View style={[s.bar, { backgroundColor: v.accent }]} />
        <Text style={[s.headText, s.headTitle, { color: v.t1 }]}>{t('bkm.pollTitle')}</Text>
        <Text numberOfLines={1} style={[s.headText, { color: v.t3, flexShrink: 1 }]}>· {league}</Text>
        {/* En el prototipo el separador (.sp1) no se estira dentro de .prh: el contador va junto a la liga. */}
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
            const mine = votes[c.q];
            return (
              <View key={c.q} style={[s.card, { width: cardW, backgroundColor: v.card, borderColor: v.border }]}>
                <Text style={[s.question, { color: v.t1 }]}>{c.title}</Text>
                <View style={s.options}>
                  {c.options.map(o => {
                    const sel = mine === o.key;
                    return (
                      <Pressable
                        key={o.key}
                        disabled={mine != null}
                        onPress={() => vote(c.q, o.key)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: sel }}
                        accessibilityLabel={`${c.title} ${o.sub}`}
                        style={[s.option, { borderColor: sel ? v.accent : v.border, backgroundColor: sel ? v.accentDim : v.surface }]}
                      >
                        <Text numberOfLines={1} style={[s.big, { color: sel ? v.accent : v.t1 }]}>{o.big}</Text>
                        <Text numberOfLines={1} style={[s.sub, { color: sel ? v.accent : v.t3 }]}>{o.sub}</Text>
                        {mine != null && <Text style={[s.pct, { color: sel ? v.accent : v.t3 }]}>{o.pct}%</Text>}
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
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 2, paddingHorizontal: 2 },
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
