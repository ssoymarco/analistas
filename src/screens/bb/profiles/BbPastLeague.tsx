// Una temporada anterior en el perfil de liga de béisbol (`BBH.league()` de bbh.js): la
// misma cabecera y las mismas pestañas que la temporada en curso (Clasificación,
// Postemporada o Playoffs, Números y Equipos), tal como terminó y con los nombres de
// entonces. Los datos van dentro de la app (services/baseball/history.ts).
// Los juegos de la postemporada no se abren: el servidor no guarda las temporadas
// anteriores juego por juego.
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2, type V2Tokens } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { Blk } from '../../../ui/Blk';
import { TSeg, SubH } from '../../fb/team/parts';
import { Cap, FollowBtn, H2, H4, LBox, LRow, Legend, Pc, Pch, Strip, Tile, Tiles } from '../../bk/profiles/parts';
import { Shell } from '../../bk/profiles/Shell';
import { bbLeagueLogo, bbTeamLite, type BbLeagueKey } from '../../../services/baseball/read';
import { bbhEntry, bbhSeason, type BbhSeason, type BbhSeries, type BbhStand } from '../../../services/baseball/history';
import { BbCrest, type BbCrestTeam } from '../Crest';
import { BB_LEAGUE_FLAG } from '../catalog';
import { BB_LEAGUE_SHORT, bbKindLabel, bbPostLabel } from '../labels';
import { bbF1, bbF2, bbPct3 } from '../model';
import { gbTxt } from './league';
import { BbStandTable, type BbCell } from './table';
import { useBbDates, useBbNav } from './util';
import type { BbKind } from '../../../services/baseball/types';

type Tab = 'tabla' | 'post' | 'nums' | 'equipos';
const WINS: Record<string, number> = { ds: 3, cs: 4, ws: 4, p1: 4, p2: 4, p3: 4, p4: 4, q1: 4, q2: 4, q3: 4 };
const DIVS = ['Este', 'Central', 'Oeste'];
const fpt = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1));

/** El equipo como era esa temporada: siglas de entonces; si el escudo de hoy no le corresponde, sus siglas con su color. */
/** Juegos que el proveedor no tiene y se agregaron a mano (ids desde 900000000): no hay pizarra que abrir. */
const MANUAL_ID = 900000000;

function useTeam(k: BbLeagueKey, d: BbhSeason) {
  return useMemo(() => {
    const out = (t: number | string): BbCrestTeam & { id: string; short: string; full: string; conf: string; div: string } => {
      const H = d.T[String(t)];
      const now = bbTeamLite(k, String(t));
      return {
        id: String(t), code: H?.[2] ?? now.code, logo: now.logo, noLogo: H?.[3] ? true : now.noLogo, color: now.color,
        short: H?.[1] ?? now.short, full: H?.[0] ?? now.name, conf: H?.[4] ?? '', div: H?.[5] ?? '',
      };
    };
    return out;
  }, [k, d]);
}

export function BbPastLeague({ k, y, pill, follow, overlay }: {
  k: BbLeagueKey;
  y: string;
  pill: React.ReactNode;
  follow: { on: boolean; toggle: () => void };
  overlay: React.ReactNode;
}) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState<Tab>('tabla');
  const d = useMemo(() => bbhSeason(k, y), [k, y]);
  const e0 = bbhEntry(k, y);
  const yl = e0 ? e0[1] : y;

  const hero = (extra: Array<{ value: string; label: string }>) => (
    <>
      <LBox logo={bbLeagueLogo(k)} xl />
      <H2 size="xl">{t(`bb.lg.full.${k}`)}</H2>
      <View style={s.aff}>
        <Text style={[s.affSpan, { color: v.t3 }]}>{`${BB_LEAGUE_FLAG[k]} ${t(k === 'mlb' ? 'bb.country.us' : 'bb.country.mx')} ·`}</Text>
        {pill}
      </View>
      <Strip items={extra} />
      <FollowBtn label={follow.on ? t('bb.lg.following') : t('bb.lg.follow')} on={follow.on} onPress={follow.toggle} />
    </>
  );
  if (!d) {
    return (
      <Shell miniLogo={bbLeagueLogo(k)} miniName={BB_LEAGUE_SHORT[k]} hero={hero([{ value: '—', label: t('bb.lg.teams') }])} tabs={null} tab="tabla" onTab={() => {}} overlay={overlay}>
        <Cap>{t('bb.lg.noData')}</Cap>
      </Shell>
    );
  }
  const tabs: { key: Tab; label: string }[] = [
    { key: 'tabla', label: t('bb.lg.tabTable') },
    { key: 'post', label: bbPostLabel(k, t) },
    { key: 'nums', label: t('bb.lg.tabNums') },
    { key: 'equipos', label: t('bb.lg.tabTeams') },
  ];
  return (
    <Shell
      miniLogo={bbLeagueLogo(k)}
      miniName={BB_LEAGUE_SHORT[k]}
      hero={<PastHero k={k} d={d} hero={hero} lang={i18n.language} />}
      tabs={tabs}
      tab={tab}
      onTab={setTab}
      tabsAuto
      overlay={overlay}
    >
      {tab === 'tabla' ? <PastTable k={k} d={d} yl={yl} />
        : tab === 'post' ? <PastPost k={k} d={d} yl={yl} />
          : tab === 'nums' ? <PastNums k={k} d={d} yl={yl} />
            : <PastTeams k={k} d={d} yl={yl} />}
    </Shell>
  );
}

function PastHero({ k, d, hero, lang }: { k: BbLeagueKey; d: BbhSeason; hero: (x: Array<{ value: string; label: string }>) => React.ReactNode; lang: string }) {
  const { t } = useTranslation();
  const T = useTeam(k, d);
  return (
    <>
      {hero([
        { value: String(Object.keys(d.T).length), label: t('bb.lg.teams') },
        { value: d.nu.n.toLocaleString(lang), label: t('bb.lg.played') },
        { value: T(d.ch).code, label: t('bb.lg.champion') },
      ])}
    </>
  );
}

// ── Clasificación ───────────────────────────────────────────────────────────

function PastTable({ k, d, yl }: { k: BbLeagueKey; d: BbhSeason; yl: string }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useBbNav();
  const { date } = useBbDates();
  const T = useTeam(k, d);
  const mlb = k === 'mlb', lmp = k === 'lmp';
  const confs = mlb ? ['LA', 'LN'] : lmp ? ['G'] : ['Norte', 'Sur'];
  const [seg, setSeg] = useState<string>(lmp ? 'pts' : confs[0]);
  const row = (id: number | string, cells: BbCell[]) => {
    const tm = T(id);
    return { teamId: tm.id, code: tm.code, short: tm.short, logo: tm.logo, noLogo: tm.noLogo, color: tm.color, cells };
  };
  const dif = (rf: number, ra: number): BbCell => ({ t: `${rf - ra > 0 ? '+' : ''}${rf - ra}`, tone: rf - ra >= 0 ? 'up' : 'dn' });
  const open = (id: string) => nav.team(id);

  if (lmp) {
    const V = d.v?.[seg === 'v2' ? 1 : 0];
    const segs = (
      <TSeg
        options={[{ key: 'pts', label: t('bb.table.points') }, { key: 'v1', label: t('bb.table.v1') }, { key: 'v2', label: t('bb.table.v2') }]}
        value={seg}
        onChange={setSeg}
      />
    );
    if (seg === 'pts' || !V) {
      const ids = d.C.G ?? [];
      return (
        <>
          {segs}
          <BbStandTable
            head={[t('bb.col.w'), t('bb.col.l'), '%', t('bb.col.p1'), t('bb.col.p2'), t('bb.col.pts')]}
            rows={ids.map(id => {
              const s = d.st[id], p = d.PT?.[id] ?? [0, 0];
              return row(id, [{ t: String(s.w) }, { t: String(s.l) }, { t: bbPct3(s.w, s.l) }, { t: fpt(p[0]) }, { t: fpt(p[1]) }, { t: fpt(p[0] + p[1]), tone: 'pt' }]);
            })}
            zone={n => (n < d.nq ? 'z1' : null)}
            cut={d.nq - 1}
            onPressTeam={open}
          />
          <Legend items={[{ color: v.emerald, label: t('bbh.legendPlayoffs', { n: d.nq }) }]} />
          <Cap>{`${t('bbh.lmpPtsCap', { season: yl })}${d.nj ? ` ${t('bbh.notPlayed', { count: d.nj })}` : ''}${d.nota ? ` ${d.nota}` : ''}`}</Cap>
        </>
      );
    }
    const f = V.r[0];
    return (
      <>
        {segs}
        <BbStandTable
          head={[t('bb.col.w'), t('bb.col.l'), '%', t('bb.col.gb'), t('bb.col.dif'), t('bb.col.pts')]}
          rows={V.r.map(s => row(s.t, [
            { t: String(s.w) }, { t: String(s.l) }, { t: bbPct3(s.w, s.l) }, { t: gbTxt(((f.w - s.w) + (s.l - f.l)) / 2) }, dif(s.rf, s.ra), { t: fpt(s.pts), tone: 'pt' },
          ]))}
          onPressTeam={open}
        />
        <Cap>{t('bbh.halfCap', { half: t(seg === 'v1' ? 'bbh.half1' : 'bbh.half2'), season: yl, from: date(V.a), to: date(V.b) })}</Cap>
      </>
    );
  }

  const top = mlb ? 3 : d.nq;
  const rows = (ids: number[], seeds: boolean) => {
    const first = d.st[ids[0]], cutS = seeds ? d.st[ids[d.nq - 1]] : null;
    return ids.map((id, n) => {
      const s = d.st[id];
      const ref = seeds && mlb ? (n < 3 ? s : cutS!) : first;
      const g = ((ref.w - s.w) + (s.l - ref.l)) / 2;
      return row(id, [{ t: String(s.w) }, { t: String(s.l) }, { t: bbPct3(s.w, s.l) }, { t: `${g < 0 ? '+' : ''}${gbTxt(g)}` }, dif(s.rf, s.ra), { t: `${s.hw}-${s.hl}` }]);
    });
  };
  const head = [t('bb.col.w'), t('bb.col.l'), '%', t('bb.col.gb'), t('bb.col.dif'), t('bbh.colHome')];
  const opts = [...confs.map(x => ({ key: x, label: t(`bb.conf.${x}`) })), ...(mlb ? [{ key: 'div', label: t('bb.table.divisions') }] : [])];
  return (
    <>
      <TSeg options={opts} value={seg} onChange={setSeg} />
      {seg === 'div'
        ? confs.flatMap(cf => DIVS.map(dv => (
          <React.Fragment key={cf + dv}>
            <SubH>{`${t(`bb.conf.${cf}`)} · ${t(`bb.div.${dv}`)}`}</SubH>
            <BbStandTable head={head} rows={rows((d.C[cf] ?? []).filter(x => T(x).div === dv), false)} onPressTeam={open} />
          </React.Fragment>
        )))
        : (
          <>
            <BbStandTable
              head={head}
              rows={rows(d.C[seg] ?? [], true)}
              zone={n => (n < top ? 'z1' : n < d.nq ? 'z2' : null)}
              cut={d.nq - 1}
              onPressTeam={open}
            />
            <Legend
              items={mlb
                ? [{ color: v.emerald, label: t('bb.table.legendDiv') }, { color: v.accent, label: t(d.nq === 8 ? 'bbh.legendSecondWc' : 'bbh.legendWc', { n: d.nq }) }]
                : [{ color: v.emerald, label: t('bbh.legendPost', { n: d.nq }) }]}
            />
          </>
        )}
      <Cap>
        {[
          t(d.n ? 'bbh.tableCapN' : 'bbh.tableCap', { season: yl, n: d.n }),
          t(seg === 'div' || !mlb ? 'bbh.gbFirst' : 'bbh.gbCut'),
          t('bbh.difHome'),
          mlb ? '' : t('bbh.tiesNote'),
        ].filter(Boolean).join(' ')}
      </Cap>
    </>
  );
}

// ── Postemporada ────────────────────────────────────────────────────────────

/** `color-mix(in srgb, #f59e0b 10%, var(--surface))` (la tarjeta del campeón). */
function champBg(v: V2Tokens) {
  const a = [0xf5, 0x9e, 0x0b];
  const b = [1, 3, 5].map(i => parseInt(v.surface.slice(i, i + 2), 16));
  const m = a.map((x, i) => Math.round(x * 0.1 + b[i] * 0.9));
  return `rgb(${m[0]},${m[1]},${m[2]})`;
}

function PastPost({ k, d, yl }: { k: BbLeagueKey; d: BbhSeason; yl: string }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useBbNav();
  const { date } = useBbDates();
  const T = useTeam(k, d);
  const mlb = k === 'mlb', lmp = k === 'lmp';
  const ws = d.po.find(p => p.k === (mlb ? 'ws' : lmp ? 'q3' : 'p4'));
  const best = (kd: string) => 2 * (kd === 'wc' ? d.wc : WINS[kd] ?? 4) - 1;
  const rec = (id: number) => `${d.st[id]?.w ?? 0}-${d.st[id]?.l ?? 0}`;
  const lugar = (id: number) => {
    const n = d.seed[id] ?? 0;
    if (lmp) return t('bbh.placePts', { n, pts: fpt((d.PT?.[id]?.[0] ?? 0) + (d.PT?.[id]?.[1] ?? 0)) });
    return t(mlb ? 'bbh.placeLeague' : 'bbh.placeZone', { n, group: t(`bb.conf.${T(id).conf}`) });
  };
  const one = (sr: BbhSeries, i: number) => (
    <View key={i} style={[c.bbsr, { borderTopColor: v.border2 }]}>
      {([[sr.a, sr.wa], [sr.b, sr.wb]] as const).map(([id, w]) => {
        const on = sr.win === id, tm = T(id);
        return (
          <Pressable key={id} onPress={() => nav.team(tm.id)} accessibilityRole="button" accessibilityLabel={tm.short} style={c.tr}>
            <BbCrest team={tm} size={26} />
            <Text numberOfLines={1} style={[c.trSpan, { color: on ? v.t1 : v.t3, fontWeight: on ? '800' : '600' }]}>{tm.short}</Text>
            <Text numberOfLines={1} style={[c.trSmall, { color: on ? v.t1 : v.t3 }]}>{`${lugar(id)} · ${rec(id)}`}</Text>
            <Text allowFontScaling={false} style={[c.trB, { color: on ? v.t1 : v.t3 }]}>{String(w)}</Text>
          </Pressable>
        );
      })}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={c.sg} contentContainerStyle={c.sgIn}>
        {sr.gs.map((g, n) => {
          const w = g.hs > g.as ? g.h : g.a;
          return (
            <Pressable
              key={g.id}
              onPress={() => nav.game(String(g.id))}
              disabled={g.id >= MANUAL_ID}
              accessibilityRole="button"
              accessibilityLabel={`${t('bb.post.gameN', { n: n + 1 })} · ${T(g.a).short} ${g.as}–${g.hs} ${T(g.h).short}`}
              style={[c.chip, { backgroundColor: v.surface }]}
            >
              <Text numberOfLines={1} style={[c.chipS, { color: v.t3 }]}>{`${t('bb.post.gameN', { n: n + 1 })} · ${date(g.ts)}`}</Text>
              <Text allowFontScaling={false} style={[c.chipB, { color: v.t1 }]}>{`${g.as}–${g.hs}`}</Text>
              <Text numberOfLines={1} style={[c.chipI, { color: w === sr.win ? v.emerald : v.t3 }]}>{T(w).code}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
  const champ = T(d.ch);
  const lose = ws ? (ws.a === d.ch ? ws.b : ws.a) : null;
  const bye = mlb
    ? ['LA', 'LN'].flatMap(cf => (d.C[cf] ?? []).slice(0, d.nq).filter(id => !d.po.some(p => p.k === 'wc' && (p.a === id || p.b === id))))
    : [];
  const order = mlb ? ['ws', 'cs', 'ds', 'wc'] : lmp ? ['q3', 'q2', 'q1'] : ['p4', 'p3', 'p2', 'p1'];
  return (
    <>
      <View style={[c.gpc, { backgroundColor: v.card, borderColor: v.border }]}>
        <Pressable onPress={() => nav.team(champ.id)} accessibilityRole="button" style={[c.chm, { backgroundColor: champBg(v) }]}>
          <View style={c.chmLg}><BbCrest team={champ} size={56} /></View>
          <View style={c.tx}>
            <Text style={c.chmSmall}>{`🏆 ${t('bb.post.champion', { season: yl })}`}</Text>
            <Text numberOfLines={1} style={[c.chmB, { color: v.t1 }]}>{champ.full}</Text>
            {!!ws && lose != null && (
              <Text style={[c.chmSpan, { color: v.t2 }]}>{t('bbh.champLine', { kind: bbKindLabel(ws.k as BbKind, t), w: Math.max(ws.wa, ws.wb), l: Math.min(ws.wa, ws.wb), team: T(lose).full })}</Text>
            )}
          </View>
        </Pressable>
      </View>
      {order.map(kd => {
        const l = d.po.filter(p => p.k === kd);
        if (!l.length) return null;
        const b = best(kd);
        return (
          <Pc key={kd}>
            <Pch up title={b === 1 ? t('bbh.wcGame') : bbKindLabel(kd as BbKind, t)} right={b === 1 ? t('bbh.oneGame') : t('bb.post.bestOf', { n: b })} />
            {l.map(one)}
            {kd === 'wc' && bye.length > 0 && (
              <Text style={[c.bye, { borderTopColor: v.border2, color: v.t3 }]}>
                {`${t('bbh.byes')} `}
                {bye.map((id, i) => (
                  <Text key={id}>
                    <Text style={{ color: v.t1, fontWeight: '700' }}>{T(id).short}</Text>
                    {` (${lugar(id)})${i < bye.length - 1 ? ', ' : '.'}`}
                  </Text>
                ))}
              </Text>
            )}
          </Pc>
        );
      })}
      <Cap>
        {[
          t('bbh.postCap'),
          mlb && +d.y === 2020 ? t('bbh.post2020') : '',
          t('bbh.postCapScore'),
          !mlb && !lmp ? t('bbh.postLmb') : '',
        ].filter(Boolean).join(' ')}
      </Cap>
    </>
  );
}

// ── Números ─────────────────────────────────────────────────────────────────

const BIN_H = 128;
const BIN_BAR = BIN_H - 34;

function PastNums({ k, d, yl }: { k: BbLeagueKey; d: BbhSeason; yl: string }) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const nav = useBbNav();
  const T = useTeam(k, d);
  const N = d.nu, ni = N.ni || 1;
  const runs = N.inn.reduce((a, x) => a + x, 0) || 1, mx = Math.max(...N.inn, 1), bi = N.inn.indexOf(mx);
  const all = Object.values(d.st);
  const top = (fn: (s: BbhStand) => number, low?: boolean) => [...all].sort((a, b) => (low ? fn(a) - fn(b) : fn(b) - fn(a)))[0];
  const a = top(s => s.rf / s.n), b = top(s => s.ra / s.n, true), h = top(s => s.h / (s.hn || 1)), e = top(s => s.e / (s.hn || 1), true);
  const r1 = top(s => s.r1w / ((s.r1w + s.r1l) || 1)), sh = top(s => s.sho), hm = top(s => s.hw / ((s.hw + s.hl) || 1)), aw = top(s => s.aw / ((s.aw + s.al) || 1));
  const pc = (x: number, n: number) => `${Math.round((x / n) * 100)}%`;
  const ldr = (lab: string, s: BbhStand, val: string) => {
    const tm = T(s.t);
    return <LRow key={lab} avNode={<View style={{ width: 44, height: 44, padding: 4 }}><BbCrest team={tm} size={36} /></View>} name={tm.short} sub={lab} value={val} onPress={() => nav.team(tm.id)} />;
  };
  return (
    <>
      <Tiles cols={3}>
        <Tile value={N.n.toLocaleString(i18n.language)} label={t('bb.nums.games')} />
        <Tile value={bbF1(N.r / N.n)} label={t('bb.nums.rpg')} />
        <Tile value={bbF1(N.h / (N.hn || 1))} label={t('bb.nums.hpg')} />
        <Tile value={pc(N.hw, N.n)} label={t('bb.nums.homeWins')} />
        <Tile value={pc(N.one, N.n)} label={t('bb.nums.oneRun')} />
        <Tile value={pc(N.first, ni)} label={t('bb.nums.firstWins')} />
        <Tile value={String(N.ext)} label={t('bb.nums.withExtras')} />
        <Tile value={String(N.sho)} label={t('bb.nums.shutouts')} />
        <Tile value={String(N.wo)} label={t('bb.nums.walkoffs')} />
      </Tiles>
      <Blk title={t('bbh.innTitle')}>
        <View style={c.bin}>
          {N.inn.map((x, i) => {
            const on = i === bi;
            return (
              <View key={i} style={c.binCol}>
                <Text allowFontScaling={false} style={[c.binS, { color: on ? v.emerald : v.t3 }]}>{`${Math.round((x / runs) * 100)}%`}</Text>
                <View style={[c.binI, { height: Math.max(4, Math.min((x / mx) * BIN_H, BIN_BAR)), backgroundColor: on ? v.emerald : v.border }]} />
                <Text allowFontScaling={false} style={[c.binB, { color: v.t1 }]}>{i + 1}</Text>
              </View>
            );
          })}
        </View>
        <Cap>{`${t('bbh.innCap', { n: bi + 1 })} ${t('bbh.comeback', { count: N.come })}`}</Cap>
      </Blk>
      <Pc>
        <Pch up title={t('bb.nums.bestTitle')} right={t('bbh.regularOf', { season: yl })} />
        {ldr(t('bb.nums.rpg'), a, bbF1(a.rf / a.n))}
        {ldr(t('bb.nums.fewestRa'), b, bbF1(b.ra / b.n))}
        {ldr(t('bb.nums.hpg'), h, bbF1(h.h / (h.hn || 1)))}
        {ldr(t('bb.nums.fewestE'), e, bbF2(e.e / (e.hn || 1)))}
        {ldr(t('bb.nums.oneRunGames'), r1, `${r1.r1w}-${r1.r1l}`)}
        {ldr(t('bb.nums.shutoutsFor'), sh, String(sh.sho))}
        {ldr(t('bb.nums.home'), hm, `${hm.hw}-${hm.hl}`)}
        {ldr(t('bb.nums.away'), aw, `${aw.aw}-${aw.al}`)}
      </Pc>
      <Cap>{t('bbh.numsCap', { season: yl })}</Cap>
    </>
  );
}

// ── Equipos ─────────────────────────────────────────────────────────────────

function PastTeams({ k, d, yl }: { k: BbLeagueKey; d: BbhSeason; yl: string }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useBbNav();
  const T = useTeam(k, d);
  const mlb = k === 'mlb';
  const confs = mlb ? ['LA', 'LN'] : k === 'lmp' ? ['G'] : ['Norte', 'Sur'];
  const groups: Array<[string, number[]]> = mlb
    ? confs.flatMap(cf => DIVS.map(dv => [`${t(`bb.conf.${cf}`)} · ${t(`bb.div.${dv}`)}`, (d.C[cf] ?? []).filter(x => T(x).div === dv)] as [string, number[]]))
    : confs.map(cf => [cf === 'G' ? t('bb.lg.byPoints') : t(`bb.conf.${cf}`), d.C[cf] ?? []]);
  const cols = mlb ? 5 : 4;
  return (
    <>
      {groups.map(([lab, ids]) => {
        const rows: number[][] = [];
        ids.forEach((x, i) => { if (i % cols === 0) rows.push([]); rows[rows.length - 1].push(x); });
        const gap = cols === 5 ? 5 : 8;
        return (
          <Pc pad key={lab}>
            <H4>{lab}</H4>
            <View style={{ gap }}>
              {rows.map((r, i) => (
                <View key={i} style={{ flexDirection: 'row', gap }}>
                  {r.map(id => {
                    const tm = T(id);
                    return (
                      <Pressable
                        key={id}
                        onPress={() => nav.team(tm.id)}
                        accessibilityRole="button"
                        accessibilityLabel={tm.short}
                        style={[mlb ? c.t5 : c.t4, { backgroundColor: v.surface, borderColor: v.border }]}
                      >
                        <BbCrest team={tm} size={mlb ? 32 : 40} />
                        <Text numberOfLines={1} style={[mlb ? c.t5B : c.t4B, { color: v.t1 }]}>{tm.short}</Text>
                        <Text numberOfLines={1} style={[mlb ? c.t5L : c.t4L, { color: v.t3 }]}>{`${d.st[id]?.w ?? 0}-${d.st[id]?.l ?? 0}`}</Text>
                      </Pressable>
                    );
                  })}
                  {Array.from({ length: cols - r.length }, (_, j) => <View key={`f${j}`} style={{ flex: 1 }} />)}
                </View>
              ))}
            </View>
          </Pc>
        );
      })}
      <Cap>{t('bbh.teamsCap', { season: yl })}</Cap>
    </>
  );
}

const s = StyleSheet.create({
  aff: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 },
  affSpan: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
});

const c = StyleSheet.create({
  gpc: { padding: 14, borderWidth: 1, borderRadius: 16 },
  chm: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 14 },
  chmLg: { width: 76, height: 60, alignItems: 'center', justifyContent: 'center' },
  tx: { flex: 1, minWidth: 0 },
  chmSmall: { fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.525, textTransform: 'uppercase', color: '#d97706' },
  chmB: { fontSize: 17, fontWeight: '800', lineHeight: 20.4, marginTop: 1, marginBottom: 2 },
  chmSpan: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  bbsr: { paddingTop: 10, paddingHorizontal: 14, paddingBottom: 12, borderTopWidth: 1 },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 4 },
  trSpan: { flexShrink: 1, minWidth: 0, fontSize: 13.5, lineHeight: lh(13.5) },
  trSmall: { flex: 1, minWidth: 0, fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  trB: { minWidth: 22, textAlign: 'right', ...scoreFont(17, '800'), lineHeight: lh(17), fontVariant: ['tabular-nums'] },
  bye: { paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: 1, fontSize: 12, lineHeight: lh(12) },
  sg: { marginTop: 10 },
  sgIn: { flexGrow: 1, gap: 6 },
  chip: {
    flexGrow: 1, flexShrink: 0, flexBasis: 46, minWidth: 46, alignItems: 'center', gap: 2,
    paddingVertical: 5, paddingHorizontal: 3, borderRadius: 10, borderWidth: 1.5, borderColor: 'transparent',
  },
  chipS: { fontSize: 9, fontWeight: '700', lineHeight: lh(9) },
  chipB: { fontSize: 12, fontWeight: '800', lineHeight: lh(12), fontVariant: ['tabular-nums'] },
  chipI: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },
  bin: { flexDirection: 'row', gap: 6, alignItems: 'flex-end', height: BIN_H },
  binCol: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center', gap: 4 },
  binS: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },
  binI: { width: '100%', borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  binB: { fontSize: 11, fontWeight: '800', lineHeight: lh(11) },
  t4: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 2, alignItems: 'center', gap: 6 },
  t4B: { maxWidth: '100%', fontSize: 17, fontWeight: '700', lineHeight: lh(17) },
  t4L: { fontSize: 9.5, fontWeight: '600', lineHeight: lh(9.5) },
  t5: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 1, alignItems: 'center', gap: 6 },
  t5B: { maxWidth: '100%', fontSize: 10, fontWeight: '700', lineHeight: lh(10) },
  t5L: { fontSize: 10, fontWeight: '600', lineHeight: lh(10) },
});
