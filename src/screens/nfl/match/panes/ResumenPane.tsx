// Pestaña Resumen del partido de la NFL (`paneResumen()` del prototipo): la
// figura del partido, el flujo del partido, el dominio del partido, las
// anotaciones por cuarto, las figuras de cada equipo e Información.
//
// En vivo (el prototipo aún no lo tiene) se ven los mismos bloques con lo que
// lleva el partido, menos la figura, que se decide al final.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Kv, Note } from '../../../../ui/v2/Blk';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import type { NflStatGroup } from '../../../../services/nfl/types';
import type { NflPaneProps } from '../ctx';
import { dec1, lastName, mmss, mvpOf, pressureOf, readPlay, rowsOf, type NflPlayerInfo } from '../model';
import { Cap, Face, Prob, TeamSides, Tiles } from '../pieces/Bits';
import { FlowChart } from '../pieces/FlowChart';
import { usePlayText } from '../pieces/playText';

/** «Corredor · #24» (`subOf()`). */
export function subOf(p: NflPlayerInfo, t: TFunction): string {
  const pos = p.position ? t(`nflm.pos.${p.position}`, { defaultValue: p.position }) : '';
  return [pos, p.number != null ? `#${p.number}` : ''].filter(Boolean).join(' · ');
}

/** Bloque Información: estadio, ciudad, inicio y competencia. */
export function InfoBlk({ view, comp, startText }: Pick<NflPaneProps, 'view' | 'comp' | 'startText'>) {
  const { t } = useTranslation();
  const g = view.game;
  return (
    <Blk title={t('nflm.info')}>
      <Kv first label={t('nflm.stadium')} value={g.venue || '—'} />
      <Kv label={t('nflm.city')} value={g.city || '—'} />
      <Kv label={t('nflm.start')} value={startText(g.timestamp)} />
      <Kv last label={t('nflm.competition')} value={comp} />
    </Blk>
  );
}

export function ResumenPane(p: NflPaneProps) {
  const { t } = useTranslation();
  const { view, detail } = p;
  if (detail === undefined) return null;
  if (!detail || (!detail.plays?.length && !detail.homeStats)) {
    return (
      <>
        <Note strong={t('nflm.noDetailStrong')}>{t('nflm.noDetailBody')}</Note>
        <InfoBlk {...p} />
      </>
    );
  }
  return (
    <>
      {view.status === 'final' && <Mvp {...p} />}
      <FlowChart {...p} />
      <Pressure {...p} />
      <Scoring {...p} />
      <Figures {...p} />
      <InfoBlk {...p} />
    </>
  );
}

// ── Figura del partido ──
function Mvp({ view, box, tl, info, openPlayer }: NflPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const m = mvpOf(view, box, tl.ev);
  if (!m) return null;
  const pl = info(m.pid);
  const team = m.tid === view.L.id ? view.L : view.R;
  return (
    <Pressable onPress={() => openPlayer(m.pid)} accessibilityRole="button" accessibilityLabel={pl.name}>
      <Blk title={t('nflm.mvpTitle')}>
        <View style={s.nfmh}>
          <Face info={pl} size={60} />
          <View style={s.tx}>
            <Text numberOfLines={1} style={[s.mvpName, { color: v.t1 }]}>{pl.name}</Text>
            <View style={s.small}>
              <TeamLogo logo={team.logo} size={15} />
              <Text numberOfLines={1} style={[s.smallText, { color: v.t3 }]}>{team.shortName} · {subOf(pl, t)}</Text>
            </View>
          </View>
          <Text style={[s.chv, { color: v.t3 }]}>›</Text>
        </View>
        <Tiles
          cols={3}
          items={m.tiles.map(x => ({ b: x.k === 'perCarry' ? dec1(x.n) : x.n, label: t(`nflm.mvp.${x.k}`, { count: x.n }) }))}
        />
      </Blk>
    </Pressable>
  );
}

// ── Dominio del partido ──
function Pressure({ view, detail, box, colL, colR }: NflPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const a = detail?.awayStats, b = detail?.homeStats;
  if (!a || !b) return null;
  const P = pressureOf(view, a, b, box);
  const top = P.a >= P.b ? { team: view.L, n: P.wonA } : { team: view.R, n: P.wonB };
  const even = Math.abs(P.a - P.b) <= 4;
  const lost = (P.a > P.b) !== (view.ls > view.rs) && view.ls !== view.rs && view.status === 'final';
  const verdict = even
    ? t('nflm.domEven')
    : `${t(top.n >= 4 ? 'nflm.domTopN' : 'nflm.domTop', { team: top.team.shortName, n: top.n, total: P.F.length })}${lost ? t('nflm.domLost') : ''}.`;
  const val = (k: string, s: typeof a, conv: number[]) => {
    switch (k) {
      case 'adv': return t('nflm.ydPerPlay', { n: dec1(s.yardsPerPlay) });
      case 'fd': return String(s.firstDowns);
      case 'conv': return t('nflm.xOfY', { x: conv[0], y: conv[1] });
      case 'rz': return String(s.redZoneAtt);
      case 'ball': return t('nflm.turnoversN', { count: s.turnovers });
      case 'qb': return t('nflm.sacksN', { count: s.sacks });
      default: return mmss(s.possessionSec);
    }
  };
  return (
    <Blk title={t('nflm.domTitle')}>
      <Prob a={`${P.a}%`} b={`${P.b}%`} aSub={view.L.shortName} bSub={view.R.shortName} fa={P.a} fb={P.b} colL={colL} colR={colR} />
      <Text style={[s.nfpl, { color: v.t1 }]}>{verdict}</Text>
      <View style={s.nfpf}>
        {P.F.map(f => {
          const aOn = f.share >= 0.5, bOn = f.share <= 0.5, sh = Math.round(f.share * 100);
          return (
            <View key={f.k}>
              <View style={s.fh}>
                <Text style={[s.fb, aOn ? { color: v.t1 } : s.dim, !aOn && { color: v.t3 }]}>{val(f.k, a, P.ca)}</Text>
                <Text style={[s.fl, { color: v.t2 }]}>{t(`nflm.front.${f.k}`)}</Text>
                <Text style={[s.fb, { textAlign: 'right' }, bOn ? { color: v.t1 } : s.dim, !bOn && { color: v.t3 }]}>{val(f.k, b, P.cb)}</Text>
              </View>
              <View style={s.ft}>
                <View style={[s.fi, { flex: sh, backgroundColor: colL }, !aOn && s.dimb]} />
                <View style={[s.fi, { flex: 100 - sh, backgroundColor: colR }, !bOn && s.dimb]} />
              </View>
            </View>
          );
        })}
      </View>
      <Cap>{t('nflm.domCap')}</Cap>
    </Blk>
  );
}

// ── Anotaciones ──
function Scoring({ view, tl, info, colL, colR, openPlayer }: NflPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const playText = usePlayText();
  if (!tl.ev.length) return null;
  const nq = Math.max(view.lq.length, view.rq.length);
  return (
    <Blk title={t('nflm.scoringTitle')}>
      <TeamSides L={view.L} R={view.R} />
      {Array.from({ length: nq }, (_, q) => {
        const list = tl.ev.filter(e => e.q === q);
        return (
          <View key={q}>
            <View style={[s.nfq, { backgroundColor: v.surface }]}>
              <Text style={[s.nfqT, { color: v.t3 }]}>{t(`nflm.qName${q + 1}`)}</Text>
              <Text style={[s.nfqB, { color: v.t1 }]}>{view.lq[q] ?? 0}–{view.rq[q] ?? 0}</Text>
            </View>
            {list.length ? list.map((e, k) => {
              const aw = e.team === view.L.id;
              const team = aw ? view.L : view.R;
              const pt = playText(readPlay(e.text));
              const who = e.pid && info(e.pid).name !== '?' ? info(e.pid).name : e.name || team.shortName;
              const ty = e.type === 'TD' ? 'TD' : e.type === 'FG' ? t('nflm.fgShort') : /safety/i.test(e.type) ? t('nflm.safetyShort') : e.type.slice(0, 2);
              return (
                <Pressable
                  key={k}
                  disabled={!e.pid}
                  onPress={() => e.pid && openPlayer(e.pid)}
                  style={[s.nfe, k > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }]}
                >
                  <View style={[s.bar, { backgroundColor: aw ? colL : colR }]} />
                  <Text style={[s.ck, { color: v.t3 }]}>{e.clock}</Text>
                  <View style={[s.ty, e.type === 'TD' ? { backgroundColor: v.t1, borderColor: v.t1 } : { borderColor: v.border }]}>
                    <Text allowFontScaling={false} style={[s.tyT, { color: e.type === 'TD' ? v.bg : v.t2 }]}>{ty}</Text>
                  </View>
                  <View style={s.tx}>
                    <View style={s.eb}>
                      <TeamLogo logo={team.logo} size={15} />
                      <Text numberOfLines={1} style={[s.ebT, { color: v.t1 }]}>{who}</Text>
                    </View>
                    <Text style={[s.es, { color: v.t3 }]}>{pt.main}{pt.extra ? ` · ${pt.extra}` : ''}</Text>
                  </View>
                  <Text style={[s.rs, { color: v.t3 }]}>
                    <Text style={aw ? { color: v.t1, fontWeight: '800' } : undefined}>{e.as}</Text>–<Text style={aw ? undefined : { color: v.t1, fontWeight: '800' }}>{e.hs}</Text>
                  </Text>
                </Pressable>
              );
            }) : <Text style={[s.nfe0, { color: v.t3 }]}>{t('nflm.noScores')}</Text>}
          </View>
        );
      })}
      <Cap>{t('nflm.scoringCap')}</Cap>
    </Blk>
  );
}

// ── Figuras ──
type Cat = { k: string; grp: NflStatGroup; f: string; unit: string; sub: (s: Record<string, number>) => string };

function Figures({ view, box, info, openPlayer }: NflPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const cats: Cat[] = [
    { k: 'pass', grp: 'passing', f: 'yds', unit: 'yd', sub: x => `${t('nflm.xOfY', { x: x.cmp || 0, y: x.att || 0 })} · ${x.td || 0} TD · ${x.int || 0} INT` },
    { k: 'rush', grp: 'rushing', f: 'yds', unit: 'yd', sub: x => `${t('nflm.carriesN', { count: x.att || 0 })}${x.td ? ` · ${x.td} TD` : ''}` },
    { k: 'rec', grp: 'receiving', f: 'yds', unit: 'yd', sub: x => `${t('nflm.xOfY', { x: x.rec || 0, y: x.tgt || 0 })}${x.td ? ` · ${x.td} TD` : ''}` },
    {
      k: 'def', grp: 'defensive', f: 'tk', unit: t('nflm.tklUnit'),
      sub: x => [x.sk && t('nflm.sacksN', { count: x.sk }), x.tfl && t('nflm.tflN', { n: x.tfl }), x.pd && t('nflm.pdShort', { count: x.pd })].filter(Boolean).slice(0, 2).join(' · ') || t('nflm.tackles'),
    },
  ];
  const top = (tid: string, c: Cat) => [...rowsOf(box, tid, c.grp)].sort((a, b) => (b[1][c.f] || 0) - (a[1][c.f] || 0))[0];
  const side = (r: ReturnType<typeof top>, c: Cat, best: boolean, right: boolean) => {
    if (!r) return <View style={s.p} />;
    const pl = info(r[0]);
    const val = (
      <Text style={[s.pv, { color: best ? v.emerald : v.t1 }]}>
        {r[1][c.f] || 0}<Text style={[s.pvI, { color: v.t3 }]}> {c.unit}</Text>
      </Text>
    );
    return (
      <Pressable style={s.p} onPress={() => openPlayer(r[0])} accessibilityRole="button" accessibilityLabel={pl.name}>
        <View style={[s.pTop, right && { flexDirection: 'row-reverse' }]}>
          <Face info={pl} />
          {val}
        </View>
        <Text numberOfLines={1} style={[s.pb, { color: v.t1 }, right && { textAlign: 'right' }]}>{lastName(pl.name)}</Text>
        <Text numberOfLines={1} style={[s.ps, { color: v.t3 }, right && { textAlign: 'right' }]}>{c.sub(r[1])}</Text>
      </Pressable>
    );
  };
  return (
    <Blk title={t('nflm.figuresTitle')}>
      <TeamSides L={view.L} R={view.R} />
      {cats.map((c, i) => {
        const a = top(view.L.id, c), b = top(view.R.id, c);
        const av = a ? a[1][c.f] || 0 : -1, bv = b ? b[1][c.f] || 0 : -1;
        return (
          <View key={c.k} style={[s.nfd, i > 0 && { borderTopWidth: 1, borderTopColor: v.border2, paddingTop: 11 }, i === cats.length - 1 && { paddingBottom: 0 }]}>
            <Text style={[s.nfdK, { color: v.t3 }]}>{t(`nflm.cat.${c.k}`)}</Text>
            <View style={s.pp}>
              {side(a, c, av >= bv, false)}
              {side(b, c, bv >= av, true)}
            </View>
          </View>
        );
      })}
    </Blk>
  );
}

const s = StyleSheet.create({
  nfmh: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  tx: { flex: 1, minWidth: 0 },
  mvpName: { fontSize: 17, fontWeight: '800', lineHeight: lh(17) },
  small: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  smallText: { fontSize: 12, lineHeight: lh(12), flexShrink: 1 },
  chv: { fontSize: 18, lineHeight: 18 },

  nfpl: { fontSize: 13.5, fontWeight: '600', lineHeight: lh(13.5), marginTop: 12, marginBottom: 14 },
  nfpf: { gap: 11 },
  fh: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 5 },
  fb: { flex: 1, fontSize: 12.5, fontWeight: '800', lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
  dim: { fontWeight: '600' },
  fl: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), textAlign: 'center' },
  ft: { flexDirection: 'row', gap: 2, height: 6 },
  fi: { borderRadius: 3 },
  dimb: { opacity: 0.35 },

  nfq: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 8, paddingVertical: 5, paddingHorizontal: 10, marginTop: 10, marginBottom: 2 },
  nfqT: { fontSize: 10.5, fontWeight: '700', lineHeight: lh(10.5), letterSpacing: 0.63, textTransform: 'uppercase' },
  nfqB: { fontSize: 12, fontWeight: '700', lineHeight: lh(12), fontVariant: ['tabular-nums'] },
  nfe: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 9, paddingLeft: 9 },
  bar: { position: 'absolute', left: 0, top: 9, bottom: 9, width: 3, borderRadius: 2 },
  ck: { width: 34, fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), fontVariant: ['tabular-nums'] },
  ty: { width: 26, height: 20, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tyT: { fontSize: 9.5, fontWeight: '800', lineHeight: 11 },
  eb: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ebT: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), flexShrink: 1 },
  es: { fontSize: 11.5, lineHeight: 14.95 },
  rs: { fontSize: 14, fontWeight: '600', lineHeight: lh(14), fontVariant: ['tabular-nums'] },
  nfe0: { fontSize: 12, lineHeight: lh(12), paddingVertical: 8, paddingHorizontal: 2 },

  nfd: { paddingBottom: 11 },
  nfdK: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), letterSpacing: 0.7, textTransform: 'uppercase', textAlign: 'center', marginBottom: 7 },
  pp: { flexDirection: 'row', gap: 10 },
  p: { flex: 1, minWidth: 0, gap: 3 },
  pTop: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  pv: { fontSize: 20, fontWeight: '800', lineHeight: lh(20), fontVariant: ['tabular-nums'] },
  pvI: { fontSize: 10, fontWeight: '700' },
  pb: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  ps: { fontSize: 11, fontWeight: '600', lineHeight: lh(11) },
});
