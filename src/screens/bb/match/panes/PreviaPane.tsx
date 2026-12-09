// Pestaña Previa del juego de béisbol (`panePrevia()` de bb.js): predicciones, hacia
// dónde se inclina (los momios sin nombres de casas o, sin ellos, lo que dicen sus
// temporadas), la serie, cómo llegan, ataque contra pitcheo, en qué entradas hace daño
// cada uno, los últimos enfrentamientos, la nota sin abridores, Información y
// «🔔 Seguir solo este juego».
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Kv, Note } from '../../../../ui/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import { FormDots } from '../../../fb/match/previa/FormDots';
import { Cap, Prob } from '../../../nfl/match/pieces/Bits';
import type { BbPaneProps } from '../ctx';
import {
  LG_NAME, T, f1, fpt, teamAny, lean, leagueNums, pg, placeOf, rec, rk, stand, teamGames, teamsOf,
  type BG, type RkKey, type Season,
} from '../model';
import { Crest, H2Row, InfoBlk, NoLine, RkTag, SerieBlock } from '../pieces/Bits';
import { BbPredictions } from '../pieces/BbPredictions';
import { InnGrid } from '../pieces/Tables';
import { meetings } from './HistorialPane';

/** Renglón de comparación (`.vs`): cifra del visitante, rótulo y cifra del local. */
export function Vs({ label, left, right, first }: { label: string; left: React.ReactNode; right: React.ReactNode; first?: boolean }) {
  const v = useV2();
  const cell = (x: React.ReactNode, end?: boolean) =>
    typeof x === 'string' || typeof x === 'number'
      ? <Text style={[s.vsB, { color: v.t1 }, end && { textAlign: 'right' }]}>{x}</Text>
      : x;
  return (
    <View style={[s.vs, first ? { borderTopWidth: 0 } : { borderTopColor: v.border2 }]}>
      <View style={s.vsL}>{cell(left)}</View>
      <Text style={[s.vsLabel, { color: v.t3 }]}>{label}</Text>
      <View style={s.vsR}>{cell(right, true)}</View>
    </View>
  );
}

/** «Seguir solo este juego» al final de la Previa (`.cta`). */
export function FollowGameCta({ on, onPress }: { on: boolean; onPress: () => void }) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[s.cta, on ? { backgroundColor: v.emeraldDim, borderWidth: 1.5, borderColor: v.emerald } : { backgroundColor: v.brand }]}
    >
      <Text style={[s.ctaText, { color: on ? v.emerald : v.onBrand }]}>{t(on ? 'bbm.followingGame' : 'bbm.followOnlyGame')}</Text>
    </Pressable>
  );
}

/** La línea de carreras de la pregunta: la del mercado o, sin momios, la que sugieren sus temporadas. */
export const totLine = (S: Season, g: BG, tot: number | undefined) => {
  if (tot) return tot;
  const l = lean(S, g);
  return l ? Math.round(l.ra + l.rh) + 0.5 : null;
};

export function PreviaPane(p: BbPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const { S, g, odds } = p;
  const A = T(S, g.a), H = T(S, g.h);
  const st = stand(S), tot = teamsOf(S).length;
  const ok = !A.as && !H.as && (st[g.a]?.n ?? 0) > 0 && (st[g.h]?.n ?? 0) > 0;
  const l = lean(S, g);
  const o = odds ?? null;
  const live = p.live;
  const m = meetings(S, g, p.h2h);
  const old = [...m.season, ...m.old];

  // ── Hacia dónde se inclina ──
  const bar = (ph: number) => <Prob a={`${100 - ph}%`} b={`${ph}%`} aSub={A.s} bSub={H.s} colL={p.colL} colR={p.colR} fa={100 - ph} fb={ph} />;
  const withAvg = (main: string, avg: number) => (
    <Text style={[s.kvB, { color: v.t1 }]}>
      {main}
      <Text style={[s.kvSmall, { color: v.t3 }]}>{'  '}{t('bbm.leagueAvg', { n: f1(avg) })}</Text>
    </Text>
  );
  const market = () => {
    if (o && o.ph != null) {
      const ph = Math.round(o.ph);
      const fav = o.rl ? (o.rl[0] === 'h' ? H : A) : null;
      const avg = leagueNums(S).rpg;
      const kvs: [string, React.ReactNode][] = [];
      if (o.tot) kvs.push([t('bbm.expectedRuns'), withAvg(String(o.tot), avg)]);
      if (o.ta && o.th) kvs.push([t('bbm.suggestedScore'), `${A.a} ${Math.round(o.ta)} – ${Math.round(o.th)} ${H.a}`]);
      if (fav && o.rl) kvs.push([t('bbm.winsBy2', { team: fav.s }), `${o.rl[1]}%`]);
      if (o.f5 != null) kvs.push([t('bbm.aheadAfter5'), `${(o.f5 >= 50 ? H : A).s} ${Math.max(o.f5, 100 - o.f5)}%`]);
      if (o.r1 != null) kvs.push([t('bbm.runFirst'), `${o.r1}%`]);
      if (o.xi != null) kvs.push([t('bbm.goesExtra'), `${o.xi}%`]);
      return (
        <Blk title={t('bbm.leanTitle')}>
          {bar(ph)}
          <View style={s.kvs}>{kvs.map(([k, x], i) => <Kv key={k} first={i === 0} last={i === kvs.length - 1} label={k} value={x} />)}</View>
          <Cap>{t('bbm.marketCap')}</Cap>
        </Blk>
      );
    }
    if (!l) return <Note strong={t('bbm.leanNoteStrong')}>{t('bbm.leanNoteBody')}</Note>;
    return (
      <Blk title={t('bbm.leanSeason')}>
        {bar(l.ph)}
        <View style={s.kvs}>
          <Kv first label={t('bbm.expectedRuns')} value={withAvg(f1(l.ra + l.rh), l.avg)} />
          <Kv last label={t('bbm.expectedScore')} value={`${A.a} ${f1(l.ra)} – ${f1(l.rh)} ${H.a}`} />
        </View>
        <Cap>{t('bbm.leanSeasonCap')}</Cap>
      </Blk>
    );
  };

  // ── Cómo llegan ──
  const how = () => {
    const sa = st[g.a], sh = st[g.h];
    const dots = (tid: string) => <FormDots results={st[tid].res.slice(-5).map(r => (r === 'g' ? 'W' : 'L'))} letters={{ W: t('bbm.wShort'), D: '', L: t('bbm.lShort') }} />;
    const l10 = (tid: string) => { const r = st[tid].res.slice(-10); return `${r.filter(x => x === 'g').length}-${r.filter(x => x === 'p').length}`; };
    const place = (tid: string) => (S.lg === 'lmp'
      ? `${p.ord(placeOf(S, tid))} · ${t('bbm.ptsN', { n: fpt(st[tid].pts) })}`
      : `${p.ord(placeOf(S, tid))} · ${t(`bbm.confShort.${T(S, tid).conf}`)}`);
    const stk = (tid: string, end?: boolean) => {
      const k = st[tid].stk;
      if (!k) return '—';
      return <Text style={[s.vsB, { color: k[0] === 'G' ? v.emerald : v.live }, end && { textAlign: 'right' }]}>{t(k[0] === 'G' ? 'bbm.wonN' : 'bbm.lostN', { n: k.slice(1) })}</Text>;
    };
    const day = (ts: number) => { const d = new Date(ts * 1000); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
    const rest = (tid: string, end?: boolean) => {
      const pv = teamGames(S, tid).filter(x => x.ts < g.ts && x.id !== g.id).pop();
      if (!pv) return null;
      const d = Math.round((day(g.ts) - day(pv.ts)) / 86400e3);
      const txt = d <= 0 ? t('bbm.doubleHeader') : d === 1 ? t('bbm.playedYesterday') : t('bbm.restDays', { count: d - 1 });
      return <Text style={[s.vsB, { color: d >= 2 ? v.emerald : v.t1 }, end && { textAlign: 'right' }]}>{txt}</Text>;
    };
    const withRk = (txt: string, key: RkKey, tid: string, end?: boolean) => (
      <Text style={[s.vsB, { color: v.t1 }, end && { textAlign: 'right' }]}>
        {txt} <RkTag n={rk(S, tid, key)} tot={tot} ord={p.ord} />
      </Text>
    );
    const ra = rest(g.a), rh = rest(g.h, true);
    return (
      <Blk title={t('bbm.howTitle')}>
        <SidesPlain S={S} g={g} />
        <Vs first label={t('bbm.record')} left={rec(S, g.a)} right={rec(S, g.h)} />
        <Vs label={t('bbm.place')} left={place(g.a)} right={place(g.h)} />
        <Vs label={t('bbm.last5')} left={dots(g.a)} right={dots(g.h)} />
        <Vs label={t('bbm.last10')} left={l10(g.a)} right={l10(g.h)} />
        <Vs label={t('bbm.streak')} left={stk(g.a)} right={stk(g.h, true)} />
        <Vs label={t('bbm.awayHome')} left={`${sa.aw}-${sa.al}`} right={`${sh.hw}-${sh.hl}`} />
        <Vs label={t('bbm.oneRun')} left={withRk(`${sa.r1w}-${sa.r1l}`, 'r1', g.a)} right={withRk(`${sh.r1w}-${sh.r1l}`, 'r1', g.h, true)} />
        {!!ra && !!rh && <Vs label={t('bbm.rest')} left={ra} right={rh} />}
        <Cap>{t('bbm.rankCap', { n: tot })}</Cap>
      </Blk>
    );
  };

  // ── Ataque contra pitcheo ──
  const matchup = () => {
    const blk = (off: string, def: string, first: boolean) => {
      const so = st[off], sd = st[def];
      return (
        <View style={[!first && { marginTop: 12 }]}>
          <View style={s.sides}>
            <View style={s.side}><Crest team={T(S, off)} size={18} /><Text numberOfLines={1} style={[s.sideT, { color: v.t1 }]}>{t('bbm.offenseOf', { team: T(S, off).s })}</Text></View>
            <View style={[s.side, { justifyContent: 'flex-end' }]}><Text numberOfLines={1} style={[s.sideT, { color: v.t1 }]}>{t('bbm.pitchingOf', { team: T(S, def).s })}</Text><Crest team={T(S, def)} size={18} /></View>
          </View>
          <Vs
            first
            label={t('bbm.runsPerGame')}
            left={<Text style={[s.vsB, { color: v.t1 }]}>{f1(pg(so, 'rf'))} <RkTag n={rk(S, off, 'rf')} tot={tot} ord={p.ord} /></Text>}
            right={<Text style={[s.vsB, { color: v.t1, textAlign: 'right' }]}><RkTag n={rk(S, def, 'ra')} tot={tot} ord={p.ord} /> {f1(pg(sd, 'ra'))}</Text>}
          />
          {so.hn > 0 && sd.hn > 0 && (
            <Vs
              label={t('bbm.hitsPerGameSho')}
              left={<Text style={[s.vsB, { color: v.t1 }]}>{f1(so.h / so.hn)} <RkTag n={rk(S, off, 'h')} tot={tot} ord={p.ord} /></Text>}
              right={<Text style={[s.vsB, { color: v.t1, textAlign: 'right' }]}><RkTag n={rk(S, def, 'sho')} tot={tot} ord={p.ord} /> {sd.sho}</Text>}
            />
          )}
        </View>
      );
    };
    return (
      <Blk title={t('bbm.matchupTitle')}>
        {blk(g.a, g.h, true)}
        {blk(g.h, g.a, false)}
        <Cap>{t('bbm.matchupCap')}</Cap>
      </Blk>
    );
  };

  // ── En qué entradas hace daño ──
  const whenScore = () => {
    const sa = st[g.a], sh = st[g.h];
    const best = (arr: number[]) => arr.indexOf(Math.max(...arr.slice(0, 9))) + 1;
    const lab = (tid: string) => (
      <>
        <Crest team={T(S, tid)} size={16} />
        <Text numberOfLines={1} style={[s.hgLab, { color: v.t2 }]}>{T(S, tid).a}</Text>
      </>
    );
    return (
      <Blk title={t('bbm.whenTitle')}>
        <InnGrid per rows={[{ label: lab(g.a), arr: sa.inF, n: sa.n, color: p.colL }, { label: lab(g.h), arr: sh.inF, n: sh.n, color: p.colR }]} />
        <Cap>{t('bbm.whenCap', { a: A.s, na: p.ord(best(sa.inF)), h: H.s, nh: p.ord(best(sh.inF)) })}</Cap>
      </Blk>
    );
  };

  const total = totLine(S, g, o?.tot);
  return (
    <>
      {!live && (
        <BbPredictions
          gameId={g.id}
          league={LG_NAME[g.lg]}
          A={A}
          H={H}
          homeWinPct={o && o.ph != null ? Math.round(o.ph) : l ? l.ph : 52}
          total={total}
        />
      )}
      {ok ? (
        <>
          {market()}
          <SerieBlock S={S} g={g} dateShort={p.dateShort} timeOf={p.timeOf} openGame={p.openGame} />
          {how()}
          {matchup()}
          {whenScore()}
        </>
      ) : (
        <SerieBlock S={S} g={g} dateShort={p.dateShort} timeOf={p.timeOf} openGame={p.openGame} />
      )}
      {old.length > 0 && (
        <Blk title={t('bbm.lastMeetings')}>
          {old.slice(0, 3).map((x, i) => <H2Row key={`${x.ts}${i}`} S={S} {...x} first={i === 0} dateLong={p.dateLong} openGame={p.openGame} teamOf={id => teamAny(S, id)} />)}
          <Pressable onPress={() => p.goTab('h2h')} accessibilityRole="button" style={s.more}>
            <Text style={[s.moreText, { color: v.accent }]}>{t('bbm.seeHistory')}</Text>
          </Pressable>
        </Blk>
      )}
      <NoLine pre />
      <InfoBlk S={S} g={g} startText={p.startText} />
      {!live && <FollowGameCta on={p.bellOn} onPress={p.onBell} />}
    </>
  );
}

/** «Cómo llegan»: los dos equipos sin cuadrito de color (`.sides` del prototipo). */
function SidesPlain({ S, g }: { S: Season; g: BG }) {
  const v = useV2();
  return (
    <View style={s.sides}>
      <View style={s.side}><Crest team={T(S, g.a)} size={18} /><Text numberOfLines={1} style={[s.sideT, { color: v.t1 }]}>{T(S, g.a).s}</Text></View>
      <View style={[s.side, { justifyContent: 'flex-end' }]}><Text numberOfLines={1} style={[s.sideT, { color: v.t1 }]}>{T(S, g.h).s}</Text><Crest team={T(S, g.h)} size={18} /></View>
    </View>
  );
}


const s = StyleSheet.create({
  vs: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1 },
  vsL: { flex: 1, alignItems: 'flex-start' },
  vsR: { flex: 1, alignItems: 'flex-end' },
  vsB: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5), fontVariant: ['tabular-nums'] },
  vsLabel: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), textAlign: 'center' },
  kvs: { marginTop: 12 },
  kvB: { fontSize: 13, fontWeight: '600', lineHeight: lh(13), textAlign: 'right' },
  kvSmall: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  sides: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 6 },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 },
  sideT: { fontSize: 12, fontWeight: '700', lineHeight: lh(12), flexShrink: 1 },
  hgLab: { fontSize: 11.5, fontWeight: '700', lineHeight: lh(11.5) },
  more: { marginTop: 8, alignItems: 'center' },
  moreText: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), textAlign: 'center' },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, borderRadius: 12 },
  ctaText: { fontSize: 14, fontWeight: '800', lineHeight: lh(14) },
});
