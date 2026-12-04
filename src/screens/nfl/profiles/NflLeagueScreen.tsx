// Perfil de la NFL (`league()` del módulo NFL y `NFH.league()` del prototipo).
// Temporada en curso: Clasificación (con «Si la temporada terminara hoy»),
// Partidos (esta semana y la anterior), Líderes y Equipos. Una temporada
// anterior, elegida con la pastilla de temporada: Clasificación final, Playoffs,
// Partidos por semana y Equipos.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2, type V2Tokens } from '../../../theme/v2';
import { Note } from '../../../ui/v2/Blk';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { SeasonPill, seasonWord } from '../../league/SeasonPill';
import { SeasonSheet } from '../../league/SeasonSheet';
import { nflLocalDay, type NflSeasonIndex, type NflWeek } from '../../../services/nfl/read';
import type { NflIndexGameRow, NflLeadersDoc, NflPlayerDoc, NflStandingsDoc } from '../../../services/nfl/types';
import { sportFollowIds, useFavorites } from '../../../contexts/FavoritesContext';
import { nflWeekLabel } from '../home/nflLabels';
import { Cap, Chv, FollowBtn, GameRow, H2, H4, LRow, Pc, Pch, Strip, TileTeam, Tiles } from '../../bk/profiles/parts';
import { Loading } from '../../bk/profiles/BkTeamScreen';
import { getIndex, getLeaders, getPastSeason, getPlayers, getStandings, pastSeasons } from './data';
import { CONFS, DIVS, currentWeek, divisionRows, isFinal, recOf, seedsOf } from './model';
import { Face, LeagueBox, Lgi, Pills } from './parts';
import { NflTablaPane } from './table';
import { teamRef } from './games';
import { Shell } from './Shell';
import { useNflFollow } from './follow';
import { useDates, useLoad, useNflNav } from './util';

type Tab = 'tabla' | 'playoffs' | 'partidos' | 'lideres' | 'equipos';
const LEAD = ['py', 'ptd', 'ry', 'cy', 'td', 'tk', 'sk', 'it'] as const;
type Lead = (typeof LEAD)[number];
const big = (n: number) => n.toLocaleString('en-US');

export function NflLeagueScreen({ route }: { route: { params?: { season?: string } } }) {
  const v = useV2();
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<string | null>(route.params?.season ?? null);
  const [tab, setTab] = useState<Tab>('tabla');
  const [sheet, setSheet] = useState(false);
  const follow = useNflFollow('league', '1');
  const { dow, date } = useDates();

  const now = useLoad(async () => {
    const ix = await getIndex();
    if (!ix) return null;
    const [st, leaders] = await Promise.all([getStandings(ix.season), getLeaders(ix.season)]);
    return { ix, st, leaders };
  }, []);
  const cur = now.data?.ix.season ?? '';
  const season = chosen && chosen !== cur ? chosen : cur;
  const past = !!cur && season !== cur;
  const old = useLoad(() => getPastSeason(season), [season], past);

  const seasons = cur ? [cur, ...pastSeasons(cur)] : [];
  const pill = seasons.length > 1 ? (
    <SeasonPill
      label={seasonWord(season, t)}
      onPress={() => setSheet(true)}
      onBack={past ? () => { setChosen(null); setTab('tabla'); } : undefined}
    />
  ) : (
    <Text style={[s.affSpan, { color: v.t3 }]}>{seasonWord(season || '', t)}</Text>
  );

  // Cifras del encabezado.
  const ix = past ? old.data?.index ?? null : now.data?.ix ?? null;
  const st = past ? old.data?.standings ?? null : now.data?.st ?? null;
  const cw = useMemo(() => (now.data?.ix ? currentWeek(now.data.ix) : null), [now.data?.ix]);
  const regIdx = useMemo(() => new Set((ix?.weeks ?? []).filter(w => w.stage === 'reg').map(w => w.index)), [ix]);
  const played = (ix?.games ?? []).filter(g => isFinal(g) && regIdx.has(g.round)).length;
  const sb = past ? (ix?.weeks.find(w => w.key === 'post_sb')?.games ?? []).find(isFinal) : undefined;
  const champ = sb ? ((sb.homeScore ?? 0) > (sb.awayScore ?? 0) ? sb.homeId : sb.awayId) : null;
  const pastGames = (ix?.games ?? []).filter(g => isFinal(g) && ix?.weeks.find(w => w.index === g.round && w.stage !== 'pre' && w.key !== 'post_pb'));
  const strip = past
    ? [
      { value: '32', label: t('nflp.league.teams') },
      ...(old.data ? [{ value: String(pastGames.length), label: t('nflp.league.played') }] : []),
      ...(champ ? [{ value: teamRef(ix, champ).code, label: t('nflp.league.champion') }] : []),
    ]
    : [
      { value: String(st?.rows.length || 32), label: t('nflp.league.teams') },
      { value: String(played), label: t('nflp.league.played') },
      ...(cw ? [{
        value: cw.stage === 'reg' ? (/^reg_(\d+)$/.exec(cw.key)?.[1] ?? '') : nflWeekLabel(cw.key, cw.label, t),
        label: cw.stage === 'reg' ? t('nflp.league.week') : t('nflp.league.round'),
      }] : []),
    ];

  const hero = (
    <>
      <LeagueBox />
      <H2 size="xl">NFL</H2>
      <View style={s.aff}>
        <Text style={[s.affSpan, { color: v.t3 }]}>{`🇺🇸 ${t('nflp.league.country')} ·`}</Text>
        {pill}
      </View>
      <Strip items={strip} />
      <FollowBtn label={follow.on ? t('nflp.following') : t('nflp.followLeague')} on={follow.on} onPress={follow.toggle} />
    </>
  );

  const tabs: { key: Tab; label: string }[] = past
    ? [
      { key: 'tabla', label: t('nflp.tab.clasif') },
      { key: 'playoffs', label: t('nflp.tab.playoffs') },
      { key: 'partidos', label: t('nflp.tab.partidos') },
      { key: 'equipos', label: t('nflp.tab.equipos') },
    ]
    : [
      { key: 'tabla', label: t('nflp.tab.clasif') },
      { key: 'partidos', label: t('nflp.tab.partidos') },
      { key: 'lideres', label: t('nflp.tab.lideres') },
      { key: 'equipos', label: t('nflp.tab.equipos') },
    ];
  const on: Tab = tabs.some(x => x.key === tab) ? tab : 'tabla';

  let pane: React.ReactNode;
  if (now.loading) pane = <Loading />;
  else if (!now.data) pane = <Note>{t('nflp.noData')}</Note>;
  else if (past && old.loading) pane = <Note>{t('nflp.past.loading', { season: seasonWord(season, t) })}</Note>;
  else if (past && (old.error || !old.data)) pane = <Note strong={t('nflp.past.failStrong')}>{t('nflp.past.failText')}</Note>;
  else if (past && old.data) {
    const npo = Number(season) >= 2020 ? 7 : 6;
    if (on === 'tabla') pane = old.data.standings ? <PastTable st={old.data.standings} season={season} npo={npo} /> : <Note>{t('nflp.noTable')}</Note>;
    else if (on === 'playoffs') pane = <PastPlayoffs ix={old.data.index} st={old.data.standings} season={season} npo={npo} />;
    else if (on === 'partidos') pane = <PastGames ix={old.data.index} season={season} />;
    else pane = <Equipos st={old.data.standings} ix={old.data.index} cap={t('nflp.past.teamsCap', { season })} />;
  } else if (on === 'tabla') pane = st ? <CurTable st={st} season={cur} /> : <Note>{t('nflp.noTable')}</Note>;
  else if (on === 'partidos') pane = <CurGames ix={now.data.ix} cw={cw} dow={dow} date={date} />;
  else if (on === 'lideres') pane = now.data.leaders ? <Lideres leaders={now.data.leaders} ix={now.data.ix} /> : <Note>{t('nflp.noData')}</Note>;
  else pane = <Equipos st={st} ix={now.data.ix} />;

  const sheetSeasons = seasons.map(x => ({
    id: Number(x), name: x, year: Number(x), current: x === cur, finished: x !== cur, pending: false,
  }));

  return (
    <Shell
      miniIcon={<Lgi size={20} color={v.emerald} />}
      miniName="NFL"
      hero={hero}
      tabs={tabs}
      tab={on}
      onTab={setTab}
      overlay={seasons.length > 1 ? (
        <SeasonSheet
          visible={sheet}
          title={t('nflp.league.seasonsTitle')}
          seasons={sheetSeasons}
          selectedId={Number(season)}
          onSelect={id => {
            setSheet(false);
            const next = String(id);
            if (next !== season) { setChosen(next === cur ? null : next); setTab('tabla'); }
          }}
          onClose={() => setSheet(false)}
        />
      ) : null}
    >
      {pane}
    </Shell>
  );
}

// ── Clasificación ───────────────────────────────────────────────────────────

function CurTable({ st, season }: { st: NflStandingsDoc; season: string }) {
  const nav = useNflNav();
  const { followedSportKeys } = useFavorites();
  const mine = sportFollowIds(followedSportKeys, 'nfl', 'team');
  return <NflTablaPane bracket st={st} season={season} highlight={mine} conf="AFC" onPressTeam={id => nav.team(id)} />;
}

function PastTable({ st, season, npo }: { st: NflStandingsDoc; season: string; npo: number }) {
  const nav = useNflNav();
  return <NflTablaPane st={st} season={season} highlight={[]} conf="AFC" past={{ npo }} onPressTeam={id => nav.team(id)} />;
}

// ── Partidos ────────────────────────────────────────────────────────────────

function CurGames({ ix, cw, dow, date }: { ix: NflSeasonIndex; cw: NflWeek | null; dow: (ts: number) => string; date: (ts: number) => string }) {
  const { t } = useTranslation();
  const nav = useNflNav();
  const { time } = useDates();
  if (!cw) return <Note>{t('nflp.noData')}</Note>;
  const at = ix.weeks.indexOf(cw);
  const weeks = [cw, ...(at > 0 ? [ix.weeks[at - 1]] : [])];
  return (
    <>
      {weeks.map(w => (
        <Pc key={w.key}>
          <Pch up title={`${nflWeekLabel(w.key, w.label, t)}${w === cw ? ` · ${t('nflp.league.thisWeek')}` : ''}`} right={t('nflp.gamesN', { count: w.games.length })} />
          {w.games.map(g => {
            const fin = isFinal(g);
            const a = teamRef(ix, g.awayId), h = teamRef(ix, g.homeId);
            const as = g.awayScore ?? 0, hs = g.homeScore ?? 0;
            return (
              <GameRow
                key={g.id}
                top={fin ? t('nflp.final') : `${dow(g.timestamp)} ${new Date(g.timestamp * 1000).getDate()}`}
                sub={fin ? date(g.timestamp) : time(g.timestamp)}
                lines={[{ logo: a.logo, name: a.name, me: fin && as > hs }, { logo: h.logo, name: h.name, me: fin && hs > as }]}
                scores={fin ? [as, hs] : null}
                end={<Chv />}
                onPress={() => nav.game(g.id)}
              />
            );
          })}
        </Pc>
      ))}
    </>
  );
}

const PO_KEYS = ['post_sb', 'post_conf', 'post_div', 'post_wc'] as const;
const PO_SHORT: Record<string, string> = { post_wc: 'wc', post_div: 'div', post_conf: 'conf', post_sb: 'sb' };
const romano = (n: number) => [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  .reduce((acc, [val, r]) => { let s = acc; while (n >= (val as number)) { s += r; n -= val as number; } return s; }, '');

/** Renglón de un partido terminado de una temporada anterior (visitante arriba). */
function PastRow({ g, ix, tag }: { g: NflIndexGameRow; ix: NflSeasonIndex; tag?: string }) {
  const { t } = useTranslation();
  const a = teamRef(ix, g.awayId), h = teamRef(ix, g.homeId);
  const as = g.awayScore ?? 0, hs = g.homeScore ?? 0;
  return (
    <GameRow
      top={`${t('nflp.final')}${g.statusShort === 'AOT' ? ` · ${t('nflp.ot')}` : ''}`}
      sub={tag}
      lines={[{ logo: a.logo, name: a.name, me: as > hs }, { logo: h.logo, name: h.name, me: hs > as }]}
      scores={[as, hs]}
      end={<View style={s.noChv} />}
    />
  );
}

function PastGames({ ix, season }: { ix: NflSeasonIndex; season: string }) {
  const { t } = useTranslation();
  const { dayLong } = useDates();
  const weeks = ix.weeks.filter(w => w.stage !== 'pre' && w.key !== 'post_pb' && w.games.some(isFinal)).slice().reverse();
  const nreg = ix.weeks.filter(w => w.stage === 'reg').length;
  const lab = (w: NflWeek) => (w.stage === 'post' ? t(`nflp.past.short.${PO_SHORT[w.key] ?? 'wc'}`) : nflWeekLabel(w.key, w.label, t));
  const [wk, setWk] = useState<string>('');
  const sel = weeks.find(w => w.key === wk) ?? weeks[0];
  if (!sel) return <Note>{t('nflp.noData')}</Note>;
  const days: { k: string; l: NflIndexGameRow[] }[] = [];
  for (const g of sel.games.filter(isFinal)) {
    const k = nflLocalDay(g.timestamp);
    if (!days.length || days[days.length - 1].k !== k) days.push({ k, l: [] });
    days[days.length - 1].l.push(g);
  }
  const playoff = sel.stage === 'post' && sel.key !== 'post_sb';
  const conf = (g: NflIndexGameRow) => ix.teams[g.homeId]?.conference ?? '';
  const n = /^reg_(\d+)$/.exec(sel.key)?.[1];
  return (
    <>
      <Pills options={weeks.map(w => ({ key: w.key, label: lab(w) }))} value={sel.key} onChange={setWk} style={s.wkPills} />
      {days.map(x => (
        <Pc key={x.k}>
          <Pch up title={dayLong(x.l[0].timestamp)} right={t('nflp.gamesN', { count: x.l.length })} />
          {x.l.map(g => <PastRow key={g.id} g={g} ix={ix} tag={playoff ? conf(g) : undefined} />)}
        </Pc>
      ))}
      <Cap>
        {`${sel.stage === 'post' ? t('nflp.past.gamesCapRound', { round: t(`nflp.past.round.${PO_SHORT[sel.key] ?? 'wc'}`), season }) : t('nflp.past.gamesCapWeek', { n, of: nreg, season })}${sel.games.some(g => g.statusShort === 'AOT') ? ` ${t('nflp.past.otNote')}` : ''}`}
      </Cap>
    </>
  );
}

/** `color-mix(in srgb, #f59e0b 10%, var(--surface))` (la tarjeta del campeón). */
function champBg(v: V2Tokens) {
  const a = [0xf5, 0x9e, 0x0b];
  const b = [1, 3, 5].map(i => parseInt(v.surface.slice(i, i + 2), 16));
  const m = a.map((x, i) => Math.round(x * 0.1 + b[i] * 0.9));
  return `rgb(${m[0]},${m[1]},${m[2]})`;
}

function PastPlayoffs({ ix, st, season, npo }: { ix: NflSeasonIndex; st: NflStandingsDoc | null; season: string; npo: number }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useNflNav();
  const { dayLong } = useDates();
  const conf = (g: NflIndexGameRow) => ix.teams[g.homeId]?.conference ?? '';
  const wk = (k: string) => ix.weeks.find(w => w.key === k);
  const sb = (wk('post_sb')?.games ?? []).find(isFinal);
  const nsb = `Super Bowl ${romano(Number(season) - 1965)}`;
  const champ = sb ? ((sb.homeScore ?? 0) > (sb.awayScore ?? 0) ? sb.homeId : sb.awayId) : null;
  const lose = sb && champ ? (champ === sb.homeId ? sb.awayId : sb.homeId) : null;
  const wc = wk('post_wc')?.games ?? [];
  const bye = CONFS.flatMap(cf => seedsOf(st, cf).slice(0, npo).filter(r => !wc.some(g => g.homeId === r.teamId || g.awayId === r.teamId)));
  const anyOt = PO_KEYS.some(k => (wk(k)?.games ?? []).some(g => g.statusShort === 'AOT'));
  return (
    <>
      {!!sb && !!champ && !!lose && (
        <View style={[s.gpc, { backgroundColor: v.card, borderColor: v.border }]}>
          <Pressable onPress={() => nav.team(champ)} accessibilityRole="button" style={[s.chm, { backgroundColor: champBg(v) }]}>
            <View style={s.chmLg}><TeamLogo logo={teamRef(ix, champ).logo} size={56} /></View>
            <View style={s.tx}>
              <Text style={s.chmSmall}>{`🏆 ${t('nflp.past.champion', { season })}`}</Text>
              <Text numberOfLines={1} style={[s.chmB, { color: v.t1 }]}>{ix.teams[champ]?.name ?? ''}</Text>
              <Text style={[s.chmSpan, { color: v.t2 }]}>
                {t('nflp.past.sbLine', {
                  sb: nsb, a: Math.max(sb.homeScore ?? 0, sb.awayScore ?? 0), b: Math.min(sb.homeScore ?? 0, sb.awayScore ?? 0), team: ix.teams[lose]?.name ?? '',
                })}
              </Text>
            </View>
          </Pressable>
        </View>
      )}
      {PO_KEYS.map(k => {
        const l = (wk(k)?.games ?? []).filter(isFinal).slice()
          .sort((a, b) => Number(conf(a) === 'NFC') - Number(conf(b) === 'NFC') || a.timestamp - b.timestamp);
        if (!l.length) return null;
        const isSb = k === 'post_sb';
        return (
          <Pc key={k}>
            <Pch
              up
              title={isSb ? nsb : t(`nflp.past.round.${PO_SHORT[k]}`)}
              right={isSb ? `${dayLong(l[0].timestamp)} ${new Date(l[0].timestamp * 1000).getFullYear()}` : t('nflp.gamesN', { count: l.length })}
            />
            {l.map(g => <PastRow key={g.id} g={g} ix={ix} tag={isSb ? undefined : conf(g)} />)}
            {k === 'post_wc' && bye.length > 0 && (
              <Text style={[s.byeCap, { color: v.t3 }]}>
                {`${t('nflp.past.byes')} `}
                {bye.map((r, i) => (
                  <Text key={r.teamId}>
                    <Text style={{ fontWeight: '700', color: v.t2 }}>{r.team.shortName || r.team.name}</Text>
                    {` (${recOf(r)})${i < bye.length - 1 ? ', ' : '.'}`}
                  </Text>
                ))}
              </Text>
            )}
          </Pc>
        );
      })}
      <Cap>{`${t('nflp.past.poCap')}${anyOt ? ` ${t('nflp.past.otNote')}` : ''}`}</Cap>
    </>
  );
}

// ── Líderes ─────────────────────────────────────────────────────────────────

function Lideres({ leaders, ix }: { leaders: NflLeadersDoc; ix: NflSeasonIndex }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useNflNav();
  const [k, setK] = useState<Lead>('py');
  const list = (leaders.categories[k] ?? []).slice(0, 10).map(x => { const [pid, tid, val] = x.split(','); return { pid, tid, val: Number(val) }; });
  const ids = list.map(x => x.pid).join(',');
  const players = useLoad<Record<string, NflPlayerDoc>>(() => getPlayers(ids ? ids.split(',') : []), [ids], !!ids);
  return (
    <>
      <Pills options={LEAD.map(x => ({ key: x, label: t(`nflp.lead.${x}`) }))} value={k} onChange={setK} />
      <Pc pad>
        <H4>{t(`nflp.lead.${k}`)}</H4>
        <View style={s.lhead}>
          <Text style={[s.lheadText, s.lhRank, { color: v.t3 }]}>#</Text>
          <Text style={[s.lheadText, s.lhName, { color: v.t3 }]}>{t('nflp.league.player')}</Text>
          <Text style={[s.lheadText, s.lhVal, { color: v.t3 }]}>{t(`nflp.leadUnit.${k}`)}</Text>
        </View>
        {list.map((r, n) => {
          const p = players.data?.[r.pid];
          const tm = teamRef(ix, r.tid);
          const name = p?.name ?? '';
          return (
            <LRow
              key={r.pid}
              inPad
              rank={n + 1}
              avNode={<Face name={name} photo={p?.photo} />}
              name={name}
              sub={tm.name}
              subLogo={tm.logo}
              value={big(r.val)}
              onPress={() => nav.player(r.pid)}
            />
          );
        })}
        <Cap>{t('nflp.league.leadersCap')}</Cap>
      </Pc>
    </>
  );
}

// ── Equipos ─────────────────────────────────────────────────────────────────

function Equipos({ st, ix, cap }: { st: NflStandingsDoc | null; ix: NflSeasonIndex | null; cap?: string }) {
  const { t } = useTranslation();
  const nav = useNflNav();
  return (
    <>
      {CONFS.flatMap(cf => DIVS.map(d => {
        const rows = divisionRows(st, cf, d);
        if (!rows.length) return null;
        return (
          <Pc pad key={`${cf}${d}`}>
            <H4>{`${cf} ${t(`nflp.div.${d}`)}`}</H4>
            <Tiles cols={4}>
              {rows.map(r => {
                const tm = teamRef(ix, r.teamId);
                return (
                  <TileTeam
                    key={r.teamId}
                    logo={tm.logo || r.team.logo}
                    name={r.team.shortName || r.team.name}
                    sub={recOf(r)}
                    onPress={() => nav.team(r.teamId)}
                  />
                );
              })}
            </Tiles>
          </Pc>
        );
      }))}
      {!!cap && <Cap>{cap}</Cap>}
    </>
  );
}

const s = StyleSheet.create({
  aff: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 },
  affSpan: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  lhead: { flexDirection: 'row', paddingBottom: 4 },
  lheadText: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), textTransform: 'uppercase' },
  lhRank: { width: 18, textAlign: 'center' },
  lhName: { flex: 1, marginLeft: 54 },
  lhVal: { width: 46, textAlign: 'center' },
  wkPills: { marginBottom: 0 },
  noChv: { width: 14 },

  gpc: { padding: 14, borderWidth: 1, borderRadius: 16 },
  chm: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 14 },
  chmLg: { width: 76, height: 60, alignItems: 'center', justifyContent: 'center' },
  tx: { flex: 1, minWidth: 0 },
  chmSmall: { fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.525, textTransform: 'uppercase', color: '#d97706' },
  chmB: { fontSize: 17, fontWeight: '800', lineHeight: 20.4, letterSpacing: -0.34, marginTop: 1, marginBottom: 2 },
  chmSpan: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  byeCap: { fontSize: 11, lineHeight: lh(11), paddingTop: 8, paddingHorizontal: 14, paddingBottom: 12 },
});
