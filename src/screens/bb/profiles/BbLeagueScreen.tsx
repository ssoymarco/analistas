// Perfil de liga de béisbol (`league()`, `paneTabla()`, `bracket()` y `numbers()`
// de bb.js): MLB, LMB o LMP con cuatro pestañas, Clasificación, Postemporada (en
// la LMP «Playoffs»), Números y Equipos. La tabla la calcula el servidor con los
// juegos (bb_standings); la postemporada, los números y los equipos salen del
// calendario de la temporada (bb_season_index), que guarda la pizarra de cada
// juego terminado. Mientras no termina la temporada regular, la postemporada
// muestra los cruces como quedarían hoy.
//
// Temporadas anteriores (bbh.js): la temporada del encabezado es una pastilla que abre
// la hoja «Temporadas»; al elegir una anterior se ve tal como terminó (BbPastLeague).
// MLB 2015-2018 y 2020-2025, LMB 2021-2025 y LMP 2019-20 a 2025-26.
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2, type V2Tokens } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { Blk, Note } from '../../../ui/Blk';
import { SeasonPill, seasonWord } from '../../fb/league/SeasonPill';
import { SeasonSheet } from '../../fb/league/SeasonSheet';
import { bbhSeasons } from '../../../services/baseball/history';
import { BbPastLeague } from './BbPastLeague';
import { ordinal } from '../../../utils/ordinal';
import { Cap, FollowBtn, H2, H4, LBox, LRow, Pc, Pch, Strip, Tile, Tiles } from '../../bk/profiles/parts';
import { Loading } from '../../bk/profiles/BkTeamScreen';
import { Shell } from '../../bk/profiles/Shell';
import { useLoad } from '../../nfl/profiles/util';
import {
  BB_LEAGUE_ID, bbChampion, bbCurrentSeason, bbIndexFinal, bbIndexWinner, bbInSeason, bbLeagueLogo,
  bbSeriesState, getBbSeasonIndex, getBbStandings, type BbLeagueKey, type BbSeasonIndex, type BbSeriesState,
} from '../../../services/baseball/read';
import { bbSeasonLabel, type BbIndexGameTuple, type BbKind, type BbStandingRow, type BbStandingsDoc } from '../../../services/baseball/types';
import { BbCrest } from '../Crest';
import { BB_LEAGUE_FLAG } from '../catalog';
import { BB_LEAGUE_SHORT, bbKindLabel, bbPostLabel } from '../labels';
import { useBbFollow } from '../follow';
import { bbF1, bbF2, bbPts, leagueNums, teamAgg, type BbTeamAgg } from '../model';
import { BB_CONFS, BB_DIVS, bbConfGroup, bbDivGroup, bbRegOver, bbTeamOf, lmpTables } from './league';
import { BbTablaPane } from './table';
import { useBbDates, useBbNav } from './util';

type Tab = 'tabla' | 'post' | 'nums' | 'equipos';
const TABS: Tab[] = ['tabla', 'post', 'nums', 'equipos'];

/** Al mejor de cuántos se juega cada ronda (`BEST`). */
const BEST: Partial<Record<BbKind, number>> = { wc: 3, ds: 5, cs: 7, ws: 7, p1: 7, p2: 7, p3: 7, p4: 7, q1: 7, q2: 7, q3: 7 };
const ORDER: Record<BbLeagueKey, BbKind[]> = { mlb: ['ws', 'cs', 'ds', 'wc'], lmb: ['p4', 'p3', 'p2', 'p1'], lmp: ['q3', 'q2', 'q1'] };

interface Data { st: BbStandingsDoc | null; ix: BbSeasonIndex | null }

export function BbLeagueScreen({ route }: { route: { params: { lg: BbLeagueKey; tab?: Tab; season?: string } } }) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const k = route.params.lg;
  const id = BB_LEAGUE_ID[k];
  const season = route.params.season ?? bbCurrentSeason(k);
  const [tab, setTab] = useState<Tab>(TABS.includes(route.params.tab as Tab) ? (route.params.tab as Tab) : 'tabla');
  const follow = useBbFollow('league', id);
  const data = useLoad<Data>(async () => {
    const [st, ix] = await Promise.all([getBbStandings(id, season), getBbSeasonIndex(id, season)]);
    return { st, ix };
  }, [id, season]);
  const st = data.data?.st ?? null;
  const ix = data.data?.ix ?? null;
  const sl = st?.seasonLabel ?? ix?.seasonLabel ?? bbSeasonLabel(id, season);
  const ch = useMemo(() => bbChampion(ix), [ix]);
  const nTeams = useMemo(() => {
    const ids = new Set((st?.groups ?? []).flatMap(g => g.rows.map(r => r.teamId)));
    return ids.size || Object.keys(ix?.teams ?? {}).length;
  }, [st, ix]);
  const played = st?.played ?? (ix ? ix.games.filter(g => g.kind === 'r' && bbIndexFinal(g)).length : 0);

  // Temporadas anteriores: pastilla y hoja (`BBH.pill`, `BBH.sheet`).
  const prevs = bbhSeasons(k);
  const [ss, setSs] = useState<string>('');
  const [sheet, setSheet] = useState(false);
  const curYear = Number(season);
  const shown = ss ? (prevs.find(e => String(e[0]) === ss)?.[1] ?? ss) : sl;
  const pill = prevs.length ? (
    <SeasonPill
      label={seasonWord(shown, t)}
      onPress={() => setSheet(true)}
      onBack={ss ? () => { setSs(''); setTab('tabla'); } : undefined}
    />
  ) : (
    <Text style={[s.affSpan, { color: v.t3 }]}>{seasonWord(sl, t)}</Text>
  );
  const subs: Record<number, React.ReactNode> = {};
  for (const e of prevs) {
    const tm = bbTeamOf(k, null, String(e[2]));
    subs[e[0]] = (
      <>
        <Text allowFontScaling={false} style={s.tr}>🏆</Text>
        <BbCrest team={tm} size={18} />
        <Text numberOfLines={1} style={[s.em, { color: v.t2 }]}>{e[3]}</Text>
      </>
    );
  }
  const overlay = prevs.length ? (
    <SeasonSheet
      visible={sheet}
      title={t('bbh.sheetTitle', { league: BB_LEAGUE_SHORT[k] })}
      seasons={[
        { id: curYear, name: sl, year: curYear, current: true, finished: false, pending: false },
        ...prevs.map(e => ({ id: e[0], name: e[1], year: e[0], current: false, finished: true, pending: false })),
      ]}
      selectedId={ss ? Number(ss) : curYear}
      subs={subs}
      cap={t(k === 'lmp' ? 'bbh.sheetCapLmp' : 'bbh.sheetCap')}
      onSelect={id => {
        setSheet(false);
        const next = id === curYear ? '' : String(id);
        if (next !== ss) { setSs(next); setTab('tabla'); }
      }}
      onClose={() => setSheet(false)}
    />
  ) : null;

  const hero = (
    <>
      <LBox logo={bbLeagueLogo(k)} xl />
      <H2 size="xl">{t(`bb.lg.full.${k}`)}</H2>
      <View style={s.aff}>
        <Text style={[s.affSpan, { color: v.t3 }]}>{`${BB_LEAGUE_FLAG[k]} ${t(k === 'mlb' ? 'bb.country.us' : 'bb.country.mx')} ·`}</Text>
        {pill}
      </View>
      <Strip
        items={[
          { value: nTeams ? String(nTeams) : '—', label: t('bb.lg.teams') },
          { value: played.toLocaleString(i18n.language), label: t('bb.lg.played') },
          ch
            ? { value: bbTeamOf(k, ix, ch.win ?? '').code, label: t('bb.lg.champion') }
            : { value: bbInSeason(ix) ? t('bb.lg.ongoing') : '—', label: t('bb.lg.season') },
        ]}
      />
      <FollowBtn label={follow.on ? t('bb.lg.following') : t('bb.lg.follow')} on={follow.on} onPress={follow.toggle} />
    </>
  );

  const tabs: { key: Tab; label: string }[] = [
    { key: 'tabla', label: t('bb.lg.tabTable') },
    { key: 'post', label: bbPostLabel(k, t) },
    { key: 'nums', label: t('bb.lg.tabNums') },
    { key: 'equipos', label: t('bb.lg.tabTeams') },
  ];

  if (ss) return <BbPastLeague k={k} y={ss} pill={pill} follow={follow} overlay={overlay} />;

  let pane: React.ReactNode;
  if (data.loading && !data.data) pane = <Loading />;
  else if (!st && !ix) pane = <Note>{t('bb.lg.noData')}</Note>;
  else if (tab === 'tabla') pane = <TablaTab k={k} st={st} ix={ix} />;
  else if (tab === 'post') pane = <Bracket k={k} st={st} ix={ix} sl={sl} ch={ch} />;
  else if (tab === 'nums') pane = <Numbers k={k} ix={ix} />;
  else pane = <Equipos k={k} st={st} ix={ix} />;

  return (
    <Shell miniLogo={bbLeagueLogo(k)} miniName={BB_LEAGUE_SHORT[k]} hero={hero} tabs={tabs} tab={tab} onTab={setTab} tabsAuto overlay={overlay}>
      {pane}
    </Shell>
  );
}

function TablaTab({ k, st, ix }: { k: BbLeagueKey; st: BbStandingsDoc | null; ix: BbSeasonIndex | null }) {
  const nav = useBbNav();
  return <BbTablaPane k={k} st={st} ix={ix} onPressTeam={id => nav.team(id)} />;
}

// ── Postemporada ────────────────────────────────────────────────────────────

/** Récord de temporada regular de cada equipo (`rec`). */
function recordsOf(st: BbStandingsDoc | null): Record<string, BbStandingRow> {
  const out: Record<string, BbStandingRow> = {};
  for (const g of st?.groups ?? []) {
    if (g.kind === 'half1' || g.kind === 'half2') continue;
    for (const r of g.rows) out[r.teamId] ??= r;
  }
  return out;
}

/** `color-mix(in srgb, #f59e0b 10%, var(--surface))` (la tarjeta del campeón). */
function champBg(v: V2Tokens) {
  const a = [0xf5, 0x9e, 0x0b];
  const b = [1, 3, 5].map(i => parseInt(v.surface.slice(i, i + 2), 16));
  const m = a.map((x, i) => Math.round(x * 0.1 + b[i] * 0.9));
  return `rgb(${m[0]},${m[1]},${m[2]})`;
}

type ChipState = 'final' | 'sched' | 'live' | 'nodata' | 'post' | 'canc' | 'abd';
function chipState(g: BbIndexGameTuple, nowSec: number): ChipState {
  if (bbIndexFinal(g)) return 'final';
  if (/^IN\d/.test(g.st)) return 'live';
  if (g.st === 'NS') return g.ts > nowSec ? 'sched' : 'nodata';
  if (g.st === 'POST') return 'post';
  if (g.st === 'CANC') return 'canc';
  if (g.st === 'FT' || g.st === 'AWD') return 'nodata';
  return 'abd';
}

/** Los juegos de una serie (`.bbsg.sm`): «J1 · 4 oct», el marcador y quién ganó. */
function SeriesChips({ k, ix, s, mark }: { k: BbLeagueKey; ix: BbSeasonIndex; s: BbSeriesState; mark: string | null }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useBbNav();
  const { date, time } = useBbDates();
  const now = Date.now() / 1000;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={c.sg} contentContainerStyle={c.sgIn}>
      {s.games.map((g, n) => {
        const state = chipState(g, now);
        const fin = state === 'final';
        const open = fin || state === 'sched' || state === 'live';
        const win = fin ? bbIndexWinner(g) : null;
        return (
          <Pressable
            key={g.id}
            disabled={!open}
            onPress={() => nav.game(g.id)}
            accessibilityRole="button"
            style={[c.chip, { backgroundColor: v.surface }]}
          >
            <Text numberOfLines={1} style={[c.chipS, { color: v.t3 }]}>{`${t('bb.post.gameN', { n: n + 1 })} · ${date(g.ts)}`}</Text>
            {fin ? (
              <Text allowFontScaling={false} style={[c.chipB, { color: v.t1 }]}>{`${g.as}–${g.hs}`}</Text>
            ) : (
              <Text allowFontScaling={false} style={[c.chipB, c.chipOff, { color: v.t3 }]}>{state === 'sched' ? time(g.ts) : state === 'live' ? '●' : '—'}</Text>
            )}
            <Text numberOfLines={1} style={[c.chipI, { color: fin && win === mark ? v.emerald : v.t3 }]}>
              {fin && win ? bbTeamOf(k, ix, win).code : t(`bb.chip.${state}`)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Renglón de un equipo en una serie (`.bbsr .tr`): escudo, apodo, récord y victorias. */
function SeriesTeam({ k, ix, id, small, right, on, seed }: {
  k: BbLeagueKey; ix: BbSeasonIndex | null; id: string; small: string; right: string; on: boolean; seed?: boolean;
}) {
  const v = useV2();
  const nav = useBbNav();
  const tm = bbTeamOf(k, ix, id);
  return (
    <Pressable onPress={() => nav.team(id)} accessibilityRole="button" accessibilityLabel={tm.short} style={c.tr}>
      <BbCrest team={tm} size={26} />
      <Text numberOfLines={1} style={[c.trSpan, { color: on ? v.t1 : v.t3, fontWeight: on ? '800' : '600' }]}>{tm.short}</Text>
      <Text style={[c.trSmall, { color: on ? v.t1 : v.t3 }]}>{small}</Text>
      <Text allowFontScaling={false} style={[seed ? c.trSd : c.trB, { color: seed ? v.t3 : on ? v.t1 : v.t3 }]}>{right}</Text>
    </Pressable>
  );
}

function Bracket({ k, st, ix, sl, ch }: { k: BbLeagueKey; st: BbStandingsDoc | null; ix: BbSeasonIndex | null; sl: string; ch: BbSeriesState | null }) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const nav = useBbNav();
  const recs = useMemo(() => recordsOf(st), [st]);
  const rec = (id: string) => (recs[id] ? `${recs[id].won}-${recs[id].lost}` : '');
  const order = ORDER[k];
  const all = (ix?.series ?? []).filter(x => order.includes(x.kind)).map(x => (ix ? bbSeriesState(ix, x) : null)).filter((x): x is BbSeriesState => !!x);
  const ord = (n: number) => ordinal(n, i18n.language);

  const one = (s: BbSeriesState, i: number) => {
    const lead = s.win ?? (s.wa > s.wb ? s.a : s.wb > s.wa ? s.b : null);
    return (
      <View key={i} style={[c.bbsr, { borderTopColor: v.border2 }]}>
        <SeriesTeam k={k} ix={ix} id={s.a} small={rec(s.a)} right={String(s.wa)} on={lead === s.a} />
        <SeriesTeam k={k} ix={ix} id={s.b} small={rec(s.b)} right={String(s.wb)} on={lead === s.b} />
        {!!ix && <SeriesChips k={k} ix={ix} s={s} mark={lead} />}
      </View>
    );
  };
  const mu = (a: [number, BbStandingRow | undefined], b: [number, BbStandingRow | undefined], key: string) => (a[1] && b[1] ? (
    <View key={key} style={[c.bbsr, { borderTopColor: v.border2 }]}>
      {[a, b].map(([n, r]) => (
        <SeriesTeam
          key={n}
          k={k}
          ix={ix}
          id={r!.teamId}
          small={k === 'lmp' ? t('bb.post.pts', { pts: bbPts(r!.points ?? 0) }) : `${r!.won}-${r!.lost}`}
          right={ord(n)}
          on
          seed
        />
      ))}
    </View>
  ) : null);

  const out: React.ReactNode[] = [];
  if (ch?.win) {
    const champ = bbTeamOf(k, ix, ch.win);
    out.push(
      <View key="ch" style={[c.gpc, { backgroundColor: v.card, borderColor: v.border }]}>
        <Pressable onPress={() => nav.team(ch.win!)} accessibilityRole="button" style={[c.chm, { backgroundColor: champBg(v) }]}>
          <View style={c.chmLg}><BbCrest team={champ} size={56} /></View>
          <View style={c.tx}>
            <Text style={c.chmSmall}>{`🏆 ${t('bb.post.champion', { season: sl })}`}</Text>
            <Text numberOfLines={1} style={[c.chmB, { color: v.t1 }]}>{champ.name}</Text>
            <Text style={[c.chmSpan, { color: v.t2 }]}>{`${bbKindLabel(ch.kind, t)} · ${Math.max(ch.wa, ch.wb)}–${Math.min(ch.wa, ch.wb)}`}</Text>
          </View>
        </Pressable>
      </View>,
    );
  }
  for (const kd of order) {
    const l = all.filter(x => x.kind === kd);
    if (!l.length) continue;
    out.push(
      <Pc key={kd}>
        <Pch up title={bbKindLabel(kd, t)} right={t('bb.post.bestOf', { n: BEST[kd] ?? l[0].best })} />
        {l.map(one)}
      </Pc>,
    );
  }
  if (!bbRegOver(ix, st)) {
    if (k === 'lmp') {
      const G = lmpTables(st, ix);
      if (!G.v1.started) {
        out.push(<Note key="n" strong={t('bb.table.notYet', { season: sl })}>{t('bb.post.lmpJanuary')}</Note>);
        return <>{out}</>;
      }
      const o = G.points;
      const S2 = (n: number): [number, BbStandingRow | undefined] => [n, o[n - 1]];
      out.push(
        <Note key="n" strong={t('bb.post.lmpNotYet')}>{t('bb.post.ifToday')}</Note>,
        <Pc key="q1">
          <Pch up title={bbKindLabel('q1', t)} right={t('bb.post.bestOf', { n: 7 })} />
          {mu(S2(1), S2(8), '18')}{mu(S2(2), S2(7), '27')}{mu(S2(3), S2(6), '36')}{mu(S2(4), S2(5), '45')}
        </Pc>,
        <Cap key="cap">{t('bb.post.lmpCap')}</Cap>,
      );
      return <>{out}</>;
    }
    out.push(<Note key="n" strong={t('bb.post.notYet')}>{t('bb.post.ifToday')}</Note>);
    for (const cf of BB_CONFS[k]) {
      const o = bbConfGroup(st, k, cf)?.rows ?? [];
      const S2 = (n: number): [number, BbStandingRow | undefined] => [n, o[n - 1]];
      out.push(
        <Pc key={cf}>
          <Pch up title={t(`bb.conf.${cf}`)} right={bbKindLabel(k === 'mlb' ? 'wc' : 'p1', t)} />
          {k === 'mlb' ? (
            <>
              {o.length >= 2 && (
                <Text style={[c.bye, { borderTopColor: v.border2, color: v.t3 }]}>
                  {`${t('bb.post.byes')} `}
                  <Text style={{ color: v.t1, fontWeight: '700' }}>{bbTeamOf(k, ix, o[0].teamId).short}</Text>
                  {` (${ord(1)}) ${t('bb.post.and')} `}
                  <Text style={{ color: v.t1, fontWeight: '700' }}>{bbTeamOf(k, ix, o[1].teamId).short}</Text>
                  {` (${ord(2)})`}
                </Text>
              )}
              {mu(S2(3), S2(6), '36')}{mu(S2(4), S2(5), '45')}
            </>
          ) : (
            <>{mu(S2(1), S2(6), '16')}{mu(S2(2), S2(5), '25')}{mu(S2(3), S2(4), '34')}</>
          )}
        </Pc>,
      );
    }
  }
  if (all.length) out.push(<Cap key="cap2">{t('bb.post.orderCap')}</Cap>);
  return <>{out}</>;
}

// ── Números ─────────────────────────────────────────────────────────────────

const BIN_H = 128;
/** Lo que queda para la barra más alta en `.bbin` (la cifra de arriba, el número de abajo y sus huecos). */
const BIN_BAR = BIN_H - 34;

function Numbers({ k, ix }: { k: BbLeagueKey; ix: BbSeasonIndex | null }) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const nav = useBbNav();
  const N = useMemo(() => leagueNums(ix), [ix]);
  const agg = useMemo(() => Object.values(teamAgg(ix)), [ix]);
  const n = N.n;
  if (!n || !agg.length) return <Note>{t('bb.nums.none')}</Note>;
  const runs = N.rpg * n || 1;
  const mx = Math.max(...N.inn, 1);
  const bi = N.inn.indexOf(mx);
  const pc = (x: number) => `${Math.round((x / n) * 100)}%`;
  const top = (fn: (s: BbTeamAgg) => number, low?: boolean) => [...agg].sort((a, b) => (low ? fn(a) - fn(b) : fn(b) - fn(a)))[0];
  const a = top(s => s.rf / (s.n || 1)), b = top(s => s.ra / (s.n || 1), true), cc = top(s => s.h / (s.hn || 1)), d = top(s => s.e / (s.hn || 1), true);
  const e = top(s => s.r1w / ((s.r1w + s.r1l) || 1)), f = top(s => s.sho), g2 = top(s => s.hw / ((s.hw + s.hl) || 1)), h = top(s => s.aw / ((s.aw + s.al) || 1));
  const ldr = (lab: string, s: BbTeamAgg, val: string) => {
    const tm = bbTeamOf(k, ix, s.t);
    return <LRow key={lab} avNode={<View style={{ width: 44, height: 44, padding: 4 }}><BbCrest team={tm} size={36} /></View>} name={tm.short} sub={lab} value={val} onPress={() => nav.team(s.t)} />;
  };
  return (
    <>
      <Tiles cols={3}>
        <Tile value={n.toLocaleString(i18n.language)} label={t('bb.nums.games')} />
        <Tile value={bbF1(N.rpg)} label={t('bb.nums.rpg')} />
        <Tile value={bbF1(N.hpg)} label={t('bb.nums.hpg')} />
        <Tile value={pc(N.hw)} label={t('bb.nums.homeWins')} />
        <Tile value={pc(N.one)} label={t('bb.nums.oneRun')} />
        <Tile value={pc(N.first)} label={t('bb.nums.firstWins')} />
        <Tile value={String(N.ext)} label={t('bb.nums.withExtras')} />
        <Tile value={String(N.sho)} label={t('bb.nums.shutouts')} />
        <Tile value={String(N.wo)} label={t('bb.nums.walkoffs')} />
      </Tiles>
      <Blk title={t('bb.nums.innTitle')}>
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
        <Cap>{`${t('bb.nums.innCap', { n: bi + 1 })} ${t('bb.nums.comeback', { count: N.come })}`}</Cap>
      </Blk>
      <Pc>
        <Pch up title={t('bb.nums.bestTitle')} right={t('bb.nums.regular')} />
        {ldr(t('bb.nums.rpg'), a, bbF1(a.rf / (a.n || 1)))}
        {ldr(t('bb.nums.fewestRa'), b, bbF1(b.ra / (b.n || 1)))}
        {cc.hn ? ldr(t('bb.nums.hpg'), cc, bbF1(cc.h / cc.hn)) : null}
        {cc.hn ? ldr(t('bb.nums.fewestE'), d, bbF2(d.e / (d.hn || 1))) : null}
        {ldr(t('bb.nums.oneRunGames'), e, `${e.r1w}-${e.r1l}`)}
        {ldr(t('bb.nums.shutoutsFor'), f, String(f.sho))}
        {ldr(t('bb.nums.home'), g2, `${g2.hw}-${g2.hl}`)}
        {ldr(t('bb.nums.away'), h, `${h.aw}-${h.al}`)}
      </Pc>
      <Cap>{t('bb.nums.noPlayers')}</Cap>
    </>
  );
}

// ── Equipos ─────────────────────────────────────────────────────────────────

function TeamTile({ k, ix, r, five }: { k: BbLeagueKey; ix: BbSeasonIndex | null; r: BbStandingRow; five: boolean }) {
  const v = useV2();
  const nav = useBbNav();
  const tm = bbTeamOf(k, ix, r.teamId);
  return (
    <Pressable
      onPress={() => nav.team(r.teamId)}
      accessibilityRole="button"
      accessibilityLabel={tm.short}
      style={[five ? c.t5 : c.t4, { backgroundColor: v.surface, borderColor: v.border }]}
    >
      <BbCrest team={tm} size={five ? 32 : 40} />
      <Text numberOfLines={1} style={[five ? c.t5B : c.t4B, { color: v.t1 }]}>{tm.short}</Text>
      <Text numberOfLines={1} style={[five ? c.t5L : c.t4L, { color: v.t3 }]}>{`${r.won}-${r.lost}`}</Text>
    </Pressable>
  );
}

function TileGrid({ cols, children }: { cols: 4 | 5; children: React.ReactNode[] }) {
  const rows: React.ReactNode[][] = [];
  children.forEach((x, i) => { if (i % cols === 0) rows.push([]); rows[rows.length - 1].push(x); });
  const gap = cols === 5 ? 5 : 8;
  return (
    <View style={{ gap }}>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row', gap }}>
          {r}
          {Array.from({ length: cols - r.length }, (_, j) => <View key={`f${j}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}

function Equipos({ k, st, ix }: { k: BbLeagueKey; st: BbStandingsDoc | null; ix: BbSeasonIndex | null }) {
  const { t } = useTranslation();
  const groups: { label: string; rows: BbStandingRow[] }[] = k === 'mlb'
    ? BB_CONFS.mlb.flatMap(cf => BB_DIVS.map(d => ({ label: `${t(`bb.conf.${cf}`)} · ${t(`bb.div.${d}`)}`, rows: bbDivGroup(st, cf, d)?.rows ?? [] })))
    : k === 'lmb'
      ? BB_CONFS.lmb.map(cf => ({ label: t(`bb.conf.${cf}`), rows: bbConfGroup(st, k, cf)?.rows ?? [] }))
      : [{ label: t('bb.lg.byPoints'), rows: lmpTables(st, ix).points }];
  const shown = groups.filter(g => g.rows.length);
  if (!shown.length) return <Note>{t('bb.lg.noData')}</Note>;
  return (
    <>
      {shown.map(g => (
        <Pc pad key={g.label}>
          <H4>{g.label}</H4>
          <TileGrid cols={k === 'mlb' ? 5 : 4}>
            {g.rows.map(r => <TeamTile key={r.teamId} k={k} ix={ix} r={r} five={k === 'mlb'} />)}
          </TileGrid>
        </Pc>
      ))}
    </>
  );
}

const s = StyleSheet.create({
  aff: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 },
  affSpan: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  tr: { fontSize: 12, lineHeight: lh(12) },
  em: { flexShrink: 1, maxWidth: 132, fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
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
  trSpan: { flex: 1, minWidth: 0, fontSize: 13.5, lineHeight: lh(13.5) },
  trSmall: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  trB: { minWidth: 22, textAlign: 'right', ...scoreFont(17, '800'), lineHeight: lh(17), fontVariant: ['tabular-nums'] },
  trSd: { minWidth: 22, textAlign: 'right', fontSize: 12, fontWeight: '800', lineHeight: lh(12) },
  bye: { paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: 1, fontSize: 12, lineHeight: lh(12) },

  sg: { marginTop: 10 },
  sgIn: { flexGrow: 1, gap: 6 },
  chip: {
    flexGrow: 1, flexShrink: 0, flexBasis: 46, minWidth: 46, alignItems: 'center', gap: 2,
    paddingVertical: 5, paddingHorizontal: 3, borderRadius: 10, borderWidth: 1.5, borderColor: 'transparent',
  },
  chipS: { fontSize: 9, fontWeight: '700', lineHeight: lh(9) },
  chipB: { fontSize: 12, fontWeight: '800', lineHeight: lh(12), fontVariant: ['tabular-nums'] },
  chipOff: { fontSize: 12 },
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
