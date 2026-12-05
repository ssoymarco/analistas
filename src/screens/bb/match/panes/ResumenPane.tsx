// Resumen del juego terminado (`paneResumen()` de bb.js), En vivo (`paneVivo()`) y
// Estadísticas (`paneStats()`).
//
// Resumen: el flujo con la probabilidad de ganar, la onda y el minuto a minuto si se
// siguió en vivo (un juego seguido en vivo los conserva), las carreras por entrada,
// carreras-hits-errores, la serie, la nota sin alineaciones e Información.
// En vivo: la onda, el flujo con la probabilidad de ahora, carreras-hits-errores, el
// minuto a minuto y lo que todavía no se muestra.
// Estadísticas: carreras-hits-errores, en qué tramo anotaron, contra su promedio de la
// temporada y qué tan común fue el marcador.
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Note } from '../../../../ui/v2/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import { Cap, GroupHead, Tiles } from '../../../nfl/match/pieces/Bits';
import type { BbPaneProps } from '../ctx';
import { LG_NAME, T, extra, f1, leagueNums, regular, stand, sum } from '../model';
import { Crest, InfoBlk, NoLine, RheBlock, SerieBlock } from '../pieces/Bits';
import { FlowChart } from '../pieces/FlowChart';
import { Feed, InningBars, Wave } from '../pieces/Live';

export function ResumenPane(p: BbPaneProps) {
  const { S, g, v: lv } = p;
  const followed = !!lv && lv.feed.length > 0;
  return (
    <>
      <FlowChart S={S} G={g} wp={p.wp} wpKey={p.wpKey} colL={p.colL} colR={p.colR} />
      {followed && <Wave S={S} g={g} v={lv} colL={p.colL} colR={p.colR} />}
      <InningBars S={S} g={g} colL={p.colL} colR={p.colR} />
      <RheBlock S={S} G={g} colL={p.colL} colR={p.colR} />
      <SerieBlock S={S} g={g} dateShort={p.dateShort} timeOf={p.timeOf} openGame={p.openGame} />
      {followed && <Feed S={S} g={g} v={lv} all={p.feedAll} setAll={p.setFeedAll} colL={p.colL} colR={p.colR} timeOf={p.timeOf} />}
      <NoLine />
      <InfoBlk S={S} g={g} startText={p.startText} />
    </>
  );
}

export function VivoPane(p: BbPaneProps) {
  const { t } = useTranslation();
  const { S, g, G, v: lv } = p;
  if (!lv) return null;
  return (
    <>
      <Wave S={S} g={g} v={lv} colL={p.colL} colR={p.colR} />
      <FlowChart S={S} G={G} wp={p.wp} wpKey={p.wpKey} colL={p.colL} colR={p.colR} />
      <RheBlock S={S} G={G} colL={p.colL} colR={p.colR} />
      <Feed S={S} g={g} v={lv} all={p.feedAll} setAll={p.setFeedAll} colL={p.colL} colR={p.colR} timeOf={p.timeOf} />
      <Note strong={t('bbm.notYetStrong')}>{t('bbm.notYetBody')}{lv.hasX ? ` ${t('bbm.notYetExtra')}` : ''}</Note>
    </>
  );
}

export function StatsPane(p: BbPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const { S, g } = p;
  const st = stand(S), sa = st[g.a], sh = st[g.h];
  const ext = extra(g);
  const part = (arr: Array<number | null>, x: number | null) => [sum(arr.slice(0, 3)), sum(arr.slice(3, 6)), sum(arr.slice(6, 9)), x || 0];
  const labs = [t('bbm.tr1'), t('bbm.tr2'), t('bbm.tr3'), t('bbm.trX')];
  const ops = [1, 0.78, 0.56, 0.4];

  const prow = (tid: string, pp: number[], col: string, tot: number) => (
    <View style={s.nfy}>
      <View style={s.hd}>
        <View style={s.hdL}>
          <Crest team={T(S, tid)} size={16} />
          <Text numberOfLines={1} style={[s.hdName, { color: v.t1 }]}>{T(S, tid).s}</Text>
        </View>
        <Text style={[s.hdB, { color: v.t1 }]}>{tot}<Text style={[s.hdSmall, { color: v.t3 }]}> {t('bbm.runsWord')}</Text></Text>
      </View>
      <View style={s.nfb}>
        {pp.map((x, k) => (k === 3 && !ext ? null : (
          <View
            key={k}
            style={[s.seg, { flex: Math.max(x, 0.6) }, x ? { backgroundColor: col, opacity: ops[k] } : { backgroundColor: v.surface, borderWidth: 1, borderColor: v.border }]}
          >
            <Text style={[s.segT, { color: x ? '#ffffff' : v.t3 }]}>{x}</Text>
          </View>
        )))}
      </View>
    </View>
  );

  const vsAvg = (tid: string, x: typeof sa, home: boolean) => {
    if (!x || !x.hn) return null;
    const col = home ? p.colR : p.colL;
    const rows: [string, number, number, boolean][] = [
      [t('bbm.runs'), home ? g.hs : g.as, x.rf / x.n, false],
      [t('bbm.runsAllowed'), home ? g.as : g.hs, x.ra / x.n, true],
    ];
    if (g.aH != null && g.hH != null) rows.push([t('bbm.hits'), (home ? g.hH : g.aH) ?? 0, x.h / x.hn, false], [t('bbm.errors'), (home ? g.hE : g.aE) ?? 0, x.e / x.hn, true]);
    return (
      <View>
        <GroupHead label={T(S, tid).s} logo={T(S, tid).noLogo ? undefined : T(S, tid).logo} />
        {rows.map(([l, val, avg, low], k) => {
          const mx = Math.max(val, avg) * 1.25 || 1;
          const good = low ? val < avg : val > avg, same = Math.abs(val - avg) < Math.max(0.5, avg * 0.2);
          return (
            <View key={k} style={[s.avR, k > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }]}>
              <Text style={[s.avL, { color: v.t2 }]}>{l}</Text>
              <View style={[s.avT, { backgroundColor: v.surface }]}>
                <View style={{ width: `${Math.min(100, (val / mx) * 100)}%`, height: '100%', borderRadius: 4, backgroundColor: col }} />
                <View style={[s.avM, { left: `${Math.min(100, (avg / mx) * 100)}%`, backgroundColor: v.t1 }]} />
              </View>
              <Text style={[s.avB, { color: same ? v.t1 : good ? v.emerald : v.live }]}>{val}</Text>
              <Text style={[s.avS, { color: v.t3 }]}>{t('bbm.avgShort', { n: f1(avg) })}</Text>
            </View>
          );
        })}
      </View>
    );
  };

  const key = (x: { as: number; hs: number }) => `${Math.max(x.as, x.hs)}–${Math.min(x.as, x.hs)}`;
  const freq = useMemo(() => {
    const c: Record<string, number> = {};
    for (const x of regular(S)) c[key(x)] = (c[key(x)] || 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [S]);
  const fi = freq.findIndex(f => f[0] === key(g));
  const avgR = leagueNums(S).rpg, tot = g.as + g.hs;
  const bars = fi < 8 ? freq.slice(0, 8) : [...freq.slice(0, 7), freq[fi]];
  const times = fi >= 0 ? freq[fi][1] : 0;

  return (
    <>
      <RheBlock S={S} G={g} colL={p.colL} colR={p.colR} />
      <Blk title={t('bbm.stretchTitle')}>
        {prow(g.a, part(g.ai, g.ax), p.colL, g.as)}
        {prow(g.h, part(g.hi, g.hx), p.colR, g.hs)}
        <View style={s.lg}>
          {labs.slice(0, ext ? 4 : 3).map((l, k) => (
            <View key={k} style={s.lgItem}>
              <View style={[s.lgI, { backgroundColor: v.t2, opacity: 1 - k * 0.22 }]} />
              <Text style={[s.lgT, { color: v.t3 }]}>{l}</Text>
            </View>
          ))}
        </View>
      </Blk>
      {!!sa && !!sh && sa.hn > 0 && (
        <View style={[s.pc, { backgroundColor: v.card, borderColor: v.border }]}>
          <View style={s.pch}><Text style={[s.pchT, { color: v.t2 }]}>{t('bbm.vsAvgTitle')}</Text></View>
          {vsAvg(g.a, sa, false)}
          {vsAvg(g.h, sh, true)}
          <Text style={[s.pcCap, { color: v.t3 }]}>{t('bbm.vsAvgCap', { season: S.label })}</Text>
        </View>
      )}
      {freq.length > 0 && (
        <Blk title={t('bbm.freqTitle')}>
          <Tiles
            cols={3}
            items={[
              { b: times, label: t('bbm.freqTimes', { count: times, score: key(g), season: S.label }) },
              { b: fi >= 0 ? p.ord(fi + 1) : '—', label: t('bbm.freqRank') },
              { b: tot, label: t('bbm.freqRuns', { n: f1(avgR) }) },
            ]}
          />
          <View style={s.fq}>
            {bars.map(f => {
              const on = f[0] === key(g);
              return (
                <View key={f[0]} style={s.fqCol}>
                  <View style={[s.fqBar, { height: `${(f[1] / freq[0][1]) * 100}%`, backgroundColor: on ? v.emerald : v.border }]} />
                  <Text style={[s.fqB, { color: on ? v.emerald : v.t1 }]}>{f[0]}</Text>
                  <Text style={[s.fqS, { color: v.t3 }]}>{f[1]}</Text>
                </View>
              );
            })}
          </View>
          <Cap>{t(fi >= 8 ? 'bbm.freqCapMine' : 'bbm.freqCap', { lg: LG_NAME[g.lg] })}</Cap>
        </Blk>
      )}
      <NoLine />
    </>
  );
}

const s = StyleSheet.create({
  nfy: { marginBottom: 12 },
  hd: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 6 },
  hdL: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  hdName: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5), flexShrink: 1 },
  hdB: { fontSize: 18, fontWeight: '800', lineHeight: lh(18), fontVariant: ['tabular-nums'] },
  hdSmall: { fontSize: 10.5, fontWeight: '600' },
  nfb: { flexDirection: 'row', gap: 2, height: 28 },
  seg: { minWidth: 22, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  segT: { fontSize: 12, fontWeight: '800', lineHeight: lh(12) },
  lg: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 12, marginTop: 2 },
  lgItem: { flexDirection: 'row', alignItems: 'center' },
  lgI: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },
  lgT: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  pc: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  pch: { paddingVertical: 12, paddingHorizontal: 14 },
  pchT: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.8, textTransform: 'uppercase' },
  pcCap: { fontSize: 11, lineHeight: lh(11), paddingHorizontal: 14, paddingBottom: 12, paddingTop: 8 },
  avR: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingHorizontal: 14 },
  avL: { width: 118, fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  avT: { flex: 1, height: 8, borderRadius: 4 },
  avM: { position: 'absolute', top: -4, bottom: -4, width: 2, borderRadius: 1 },
  avB: { width: 26, fontSize: 14, fontWeight: '800', lineHeight: lh(14), textAlign: 'right', fontVariant: ['tabular-nums'] },
  avS: { width: 62, fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5), textAlign: 'right' },
  fq: { flexDirection: 'row', gap: 6, alignItems: 'flex-end', height: 104, marginTop: 14 },
  fqCol: { flex: 1, minWidth: 0, height: '100%', justifyContent: 'flex-end', alignItems: 'center', gap: 3 },
  fqBar: { width: '100%', minHeight: 4, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  fqB: { fontSize: 11, fontWeight: '800', lineHeight: lh(11), fontVariant: ['tabular-nums'] },
  fqS: { fontSize: 9.5, fontWeight: '600', lineHeight: lh(9.5) },
});
