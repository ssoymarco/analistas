// Las ligas que descansan, en el inicio de béisbol (bb.js):
//   · `offRows()`: con una liga en temporada, las demás van en «Fuera de temporada»,
//     una fila cada una con su campeón y cuándo vuelven («🏆 Dodgers · vuelve el
//     jue 25 mar»), y abren su liga;
//   · `offSeason()`: con las tres fuera, el bloque de cada liga con su campeón, los
//     juegos de la serie final, la temporada en cuatro cifras, accesos a
//     Postemporada / Tabla final / Números y lo que sigue («Día inaugural …»).
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { shortDay } from '../../../components/v2/home/EmptyDay';
import {
  bbChampion, bbIndexWinner, bbInSeason, bbLocalDay, bbNextGame, type BbLeagueKey, type BbLeagueNow,
} from '../../../services/baseball/read';
import { bbSeasonLabel } from '../../../services/baseball/types';
import { Tile, Tiles } from '../../bk/profiles/parts';
import { BbCrest, BbLeagueLogo } from '../Crest';
import { BB_LEAGUE_SHORT, bbKindLabel, bbPostLabel } from '../labels';
import { bbF1, leagueNums } from '../model';

const LG_ID: Record<BbLeagueKey, string> = { mlb: '1', lmb: '21', lmp: '22' };

/** Las ligas fuera de temporada (en orden MLB, LMB, LMP). */
export function bbOutLeagues(list: BbLeagueNow[], nowSec = Date.now() / 1000): BbLeagueNow[] {
  return list.filter(l => !bbInSeason(l.cur, nowSec) && !bbInSeason(l.next, nowSec));
}

/** «Fuera de temporada» (`.sec.bboff`). Solo cuando al menos una liga está en temporada. */
export function BbOffRows({ list, onLeague }: { list: BbLeagueNow[]; onLeague: (k: BbLeagueKey) => void }) {
  const v = useV2();
  const { t } = useTranslation();
  const outs = bbOutLeagues(list);
  if (!outs.length || outs.length === list.length) return null;
  return (
    <View style={s.sec}>
      <View style={s.secH}><Text style={[s.secHT, { color: v.t3 }]}>{t('bb.home.offSeason')}</Text></View>
      {outs.map((l, i) => {
        const ch = bbChampion(l.cur);
        const nx = bbNextGame(l);
        const chName = ch ? (l.cur!.teams[ch.win!]?.short ?? '') : '';
        const parts = [
          ch ? `🏆 ${chName}` : '',
          nx ? t(ch ? 'bb.home.returns' : 'bb.home.starts', { day: shortDay(bbLocalDay(nx.ts)) }) : '',
        ].filter(Boolean).join(' · ');
        const first = i === 0, last = i === outs.length - 1;
        return (
          <Pressable
            key={l.k}
            onPress={() => onLeague(l.k)}
            accessibilityRole="button"
            style={({ pressed }) => [
              s.mrw,
              { backgroundColor: v.card, borderBottomColor: v.border },
              first && s.mrwFirst, last && s.mrwLast, last && { borderBottomWidth: 0 },
              pressed && { opacity: 0.7 },
            ]}
          >
            <BbLeagueLogo k={l.k} size={20} />
            <Text style={[s.mrwB, { color: v.t1 }]}>{BB_LEAGUE_SHORT[l.k]}</Text>
            <Text numberOfLines={1} style={[s.mrwN, { color: v.t3 }]}>{parts}</Text>
            <Text style={[s.chv, { color: v.t3 }]}>›</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Con las tres ligas fuera (`offSeason()`): un bloque por liga con campeón. */
export function BbOffSeason({ list, onLeague, onGame, onTeam, onDay }: {
  list: BbLeagueNow[];
  onLeague: (k: BbLeagueKey, tab?: 'post' | 'tabla' | 'nums') => void;
  onGame: (id: string) => void;
  onTeam: (id: string) => void;
  onDay: (iso: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <>
      {list.map(l => {
        const ix = l.cur;
        const ch = bbChampion(ix);
        if (!ix || !ch) return null;
        const w = ch.win!, lo = w === ch.a ? ch.b : ch.a;
        const tw = ix.teams[w], tl = ix.teams[lo];
        const hi = Math.max(ch.wa, ch.wb), low = Math.min(ch.wa, ch.wb);
        const N = leagueNums(ix);
        const nx = bbNextGame(l);
        const nxDay = nx ? bbLocalDay(nx.ts) : null;
        const nxCount = nxDay ? [l.cur, l.next].flatMap(x => x?.games ?? []).filter(g => bbLocalDay(g.ts) === nxDay && g.st !== 'CANC').length : 0;
        const days = nx ? Math.ceil((nx.ts - Date.now() / 1000) / 86400) : 0;
        const rec = (() => {
          let wn = 0, ls = 0;
          for (const g of ix.games) {
            if (g.kind !== 'r' || g.as == null || g.hs == null || g.as === g.hs || !['FT', 'AWD'].includes(g.st)) continue;
            if (g.home !== w && g.away !== w) continue;
            if (bbIndexWinner(g) === w) wn++; else ls++;
          }
          return `${wn}-${ls}`;
        })();
        return (
          <React.Fragment key={l.k}>
            <View style={[s.gpc, { backgroundColor: v.card, borderColor: v.border }]}>
              <View style={s.gpcTop}>
                <View style={s.bbl}>
                  <BbLeagueLogo k={l.k} size={18} />
                  <Text style={[s.gpcTopT, { color: v.t3 }]}>{`${BB_LEAGUE_SHORT[l.k]} · ${t('bb.home.seasonUpper', { season: l.seasonLabel })}`}</Text>
                </View>
                <View style={[s.bdg, { backgroundColor: v.surface }]}><Text style={[s.bdgT, { color: v.t2 }]}>{t('bb.home.over')}</Text></View>
              </View>
              <Pressable onPress={() => onTeam(w)} accessibilityRole="button" style={[s.chm, { backgroundColor: v.isDark ? 'rgba(245,158,11,0.12)' : 'rgba(245,158,11,0.10)' }]}>
                <View style={s.chmLg}>{tw && <BbCrest team={tw} size={56} />}</View>
                <View style={s.chmTx}>
                  <Text style={[s.chmSmall, { color: v.t3 }]}>{`🏆 ${t('bb.home.champion')} · ${bbKindLabel(ch.kind, t)}`}</Text>
                  <Text style={[s.chmB, { color: v.t1 }]}>{tw?.name ?? ''}</Text>
                  <Text style={[s.chmSpan, { color: v.t2 }]}>{t('bb.home.over_', { hi, lo: low, team: tl?.name ?? '' })}</Text>
                  <Text style={[s.chmSpan, { color: v.t2 }]}>{t('bb.home.inRegular', { rec })}</Text>
                </View>
              </Pressable>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.bbsg} style={{ marginTop: 10 }}>
                {ch.games.filter(g => ['FT', 'AWD'].includes(g.st)).map((g, n) => {
                  const win = bbIndexWinner(g);
                  return (
                    <Pressable key={g.id} onPress={() => onGame(g.id)} accessibilityRole="button" style={[s.chip, { backgroundColor: v.surface }]}>
                      <Text style={[s.chipS, { color: v.t3 }]}>{`J${n + 1}`}</Text>
                      <Text style={[s.chipB, { color: v.t1 }]}>{`${g.as}–${g.hs}`}</Text>
                      <Text style={[s.chipI, { color: win === w ? v.emerald : v.t3 }]}>{ix.teams[win]?.code ?? ''}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <View style={{ marginTop: 12 }}>
                <Tiles cols={4}>
                  <Tile c4 value={bbF1(N.rpg)} label={t('bb.nums.rpg')} />
                  <Tile c4 value={`${Math.round((N.one / (N.n || 1)) * 100)}%`} label={t('bb.nums.oneRun')} />
                  <Tile c4 value={N.ext} label={t('bb.home.withExtras')} />
                  <Tile c4 value={N.wo} label={t('bb.nums.walkoffs')} />
                </Tiles>
              </View>
              <View style={[s.acts, { borderTopColor: v.border2 }]}>
                <Pressable onPress={() => onLeague(l.k, 'post')} accessibilityRole="button"><Text style={[s.act, { color: v.accent }]}>{`${bbPostLabel(l.k, t)} ›`}</Text></Pressable>
                <Pressable onPress={() => onLeague(l.k, 'tabla')} accessibilityRole="button"><Text style={[s.act, { color: v.accent }]}>{`${t('bb.home.finalTable')} ›`}</Text></Pressable>
                <Pressable onPress={() => onLeague(l.k, 'nums')} accessibilityRole="button"><Text style={[s.act, { color: v.accent }]}>{`${t('bb.home.seasonNums')} ›`}</Text></Pressable>
              </View>
            </View>
            <View style={[s.nx, { backgroundColor: v.card }]}>
              <Text style={[s.nxB, { color: v.t1 }]}>{`${BB_LEAGUE_SHORT[l.k]} ${bbSeasonLabel(LG_ID[l.k], Number(l.season) + 1)}`}</Text>
              {nx && nxDay ? (
                <>
                  <Text style={[s.nxT, { color: v.t3 }]}>
                    {t('bb.home.opening')}{' '}
                    <Text style={{ color: v.t1, fontWeight: '700' }}>{shortDay(nxDay)}</Text>
                    {t('bb.home.openingRest', { count: nxCount, days })}
                  </Text>
                  <Pressable onPress={() => onDay(nxDay)} accessibilityRole="button" style={[s.cta, { backgroundColor: v.brand }]}>
                    <Text style={[s.ctaT, { color: v.onBrand }]}>{t('bb.home.seeOpening')}</Text>
                  </Pressable>
                </>
              ) : (
                <Text style={[s.nxT, { color: v.t3 }]}>{t('bb.home.noCalendar')}</Text>
              )}
            </View>
          </React.Fragment>
        );
      })}
    </>
  );
}

const s = StyleSheet.create({
  sec: { marginHorizontal: 16, marginBottom: 8 },
  secH: { paddingHorizontal: 16, paddingVertical: 10 },
  secHT: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  mrw: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
  mrwFirst: { borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  mrwLast: { borderBottomLeftRadius: 14, borderBottomRightRadius: 14 },
  mrwB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  mrwN: { flex: 1, fontSize: 12, fontWeight: '600', lineHeight: lh(12), textAlign: 'right' },
  chv: { fontSize: 18, lineHeight: lh(18) },
  gpc: { marginHorizontal: 16, marginTop: 12, marginBottom: 10, borderWidth: 1, borderRadius: 16, padding: 14 },
  gpcTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  bbl: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  gpcTopT: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.735, lineHeight: lh(10.5), flexShrink: 1 },
  bdg: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8 },
  bdgT: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.665, lineHeight: lh(9.5) },
  chm: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12, padding: 12, borderRadius: 14 },
  chmLg: { width: 76, height: 60, alignItems: 'center', justifyContent: 'center' },
  chmTx: { flex: 1, minWidth: 0 },
  chmSmall: { fontSize: 11, fontWeight: '700', lineHeight: lh(11) },
  chmB: { fontSize: 17, fontWeight: '800', lineHeight: 20.4, marginTop: 1, marginBottom: 2 },
  chmSpan: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  bbsg: { gap: 6, flexGrow: 1 },
  chip: { flexGrow: 1, minWidth: 54, alignItems: 'center', gap: 2, paddingVertical: 7, paddingHorizontal: 4, borderRadius: 10, borderWidth: 1.5, borderColor: 'transparent' },
  chipS: { fontSize: 9, fontWeight: '700', lineHeight: lh(9) },
  chipB: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5), fontVariant: ['tabular-nums'] },
  chipI: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },
  acts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, marginTop: 12, paddingTop: 10, borderTopWidth: 1 },
  act: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  nx: { marginHorizontal: 16, marginBottom: 10, borderRadius: 14, padding: 14 },
  nxB: { fontSize: 15, fontWeight: '800', lineHeight: lh(15), marginBottom: 3 },
  nxT: { fontSize: 12.5, lineHeight: 18.1 },
  cta: { marginTop: 10, borderRadius: 12, padding: 12, alignItems: 'center' },
  ctaT: { fontSize: 14, fontWeight: '800', lineHeight: lh(14) },
});
