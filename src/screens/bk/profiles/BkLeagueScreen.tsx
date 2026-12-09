// Perfil de una liga de básquetbol (`league()` del módulo NBA y `BKH.league()` del
// prototipo). Temporada en curso: Clasificación (con la carrera a playoffs),
// Partidos, Líderes y Equipos (y Playoffs cuando ya empezaron). Una temporada
// anterior de la NBA, elegida con la pastilla de temporada: Clasificación final,
// Playoffs, Partidos por mes y Equipos.
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Note } from '../../../ui/Blk';
import { TSeg } from '../../fb/team/parts';
import { SeasonPill, seasonWord } from '../../fb/league/SeasonPill';
import { SeasonSheet } from '../../fb/league/SeasonSheet';
import { bkLocalDay } from '../../../services/basketball/read';
import { BK_LEAGUES, type BkLeadersDoc, type BkTeamRef } from '../../../services/basketball/types';
import { useFavorites, sportFollowIds } from '../../../contexts/FavoritesContext';
import {
  currentSeason, getIndex, getLeaders, getPastSeason, getPlayerSeason, getStandings, pastSeasons, slashSeason,
  type BkSeasonIndex,
} from './data';
import {
  confOf, f1, fullName, ini, isNba, playoffSeries, seasonGameRecords, tableModel, toItem,
  type Conf, type Item, type TableModel,
} from './model';
import { Cap, Chv, FitSeg, FollowBtn, GameRow, H2, H4, LBox, Legend, LRow, Pc, Pch, Strip, TileTeam, Tiles } from './parts';
import { WideTable } from './table';
import { TablaPane, stRow, useColumns } from './TablaPane';
import { FinalRow, MonthPills, PlayoffsPane } from './playoffs';
import { Shell } from './Shell';
import { Loading } from './BkTeamScreen';
import { useBkFollow } from './follow';
import { useBkNav, useDates } from './util';
import { useLoad } from '../../../hooks/useLoad';
import { TeamLogo } from '../../../ui/TeamLogo';

type Tab = 'tabla' | 'playoffs' | 'partidos' | 'lideres' | 'equipos';
const leagueLogo = (id: string) => `https://media.api-sports.io/basketball/leagues/${id}.png`;
const startYear = (s: string) => parseInt(s, 10);

export function BkLeagueScreen({ route }: { route: { params: { leagueId: number; season?: string } } }) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  // La NBA Cup no tiene perfil propio: como en el prototipo, abre la NBA (mismos
  // equipos y misma temporada; la Copa lleva el año «2026» y la NBA «2026-2027»).
  const cup = String(route.params.leagueId) === BK_LEAGUES.nbaCup.id;
  const leagueId = cup ? BK_LEAGUES.nba.id : String(route.params.leagueId);
  const startSeason = cup && route.params.season && !route.params.season.includes('-')
    ? `${route.params.season}-${Number(route.params.season) + 1}`
    : route.params.season;
  const nba = isNba(leagueId);
  const cur = currentSeason(leagueId);
  const [season, setSeason] = useState(startSeason ?? cur);
  const [tab, setTab] = useState<Tab>('tabla');
  const [sheet, setSheet] = useState(false);
  const follow = useBkFollow('league', leagueId);
  const past = season !== cur;
  const name = nba ? BK_LEAGUES.nba.name : leagueId === BK_LEAGUES.lnbp.id ? BK_LEAGUES.lnbp.name : '';

  const now = useLoad(async () => {
    const [st, ix, leaders] = await Promise.all([getStandings(leagueId, cur), getIndex(leagueId, cur), getLeaders(leagueId, cur)]);
    return { st, ix, leaders };
  }, [leagueId, cur], !past);
  const old = useLoad(() => getPastSeason(leagueId, season), [leagueId, season], past);

  const data = past
    ? (old.data ? { st: old.data.standings, ix: old.data.index, leaders: null as BkLeadersDoc | null } : null)
    : now.data ?? null;
  const model = useMemo(() => tableModel(data?.st ?? null), [data?.st]);
  const teams = useMemo(() => {
    const m: Record<string, BkTeamRef> = { ...(data?.ix?.teams ?? {}) };
    for (const g of model.groups) for (const r of g.rows) m[r.teamId] = m[r.teamId] ?? r.team;
    return m;
  }, [data?.ix, model]);
  const items = useMemo(
    () => (data?.ix?.games ?? []).filter(g => g.phase !== 'preseason').map(toItem).filter(i => i.state !== 'off'),
    [data?.ix],
  );
  const finals = items.filter(i => i.state === 'final');
  const confOfTeam = (k: string) => model.byTeam.get(k)?.conf ?? null;
  const series = useMemo(() => (nba ? playoffSeries(data?.ix ?? null, confOfTeam) : []), [data?.ix, model]); // eslint-disable-line react-hooks/exhaustive-deps
  const playin = items.filter(i => i.phase === 'playin' && i.state === 'final');
  const hasPO = nba && (series.length > 0 || playin.length > 0);
  const nTeams = model.groups.reduce((n, g) => n + g.rows.length, 0) || Object.keys(teams).length;
  const lbl = slashSeason(season);
  const finSeries = series.find(x => x.round === 4);
  const champ = past && finSeries?.win ? finSeries.win : null;

  // Pastilla de temporada (solo NBA tiene temporadas anteriores).
  const seasons = nba ? [cur, ...pastSeasons(leagueId)] : [];
  const pill = seasons.length > 1 ? (
    <SeasonPill
      label={seasonWord(lbl, t)}
      onPress={() => setSheet(true)}
      onBack={past ? () => { setSeason(cur); setTab('tabla'); } : undefined}
    />
  ) : (
    <Text style={[s.affSpan, { color: v.t3 }]}>{seasonWord(lbl, t)}</Text>
  );

  const hero = (
    <>
      <LBox xl logo={leagueLogo(leagueId)} />
      <H2 size="xl">{name}</H2>
      <View style={s.aff}>
        <Text style={[s.affSpan, { color: v.t3 }]}>{`${t(`bkp.league.country${leagueId}`, { defaultValue: '' })} ·`}</Text>
        {pill}
      </View>
      <Strip
        items={[
          { value: String(nTeams || '—'), label: t('bkp.strip.teams') },
          ...(data ? [{ value: finals.length.toLocaleString(i18n.language.startsWith('es') ? 'es-MX' : i18n.language), label: t('bkp.strip.played') }] : []),
          ...(champ ? [{ value: teams[champ]?.code ?? '', label: t('bkp.strip.champion') }] : []),
        ]}
      />
      <FollowBtn label={follow.on ? t('bkp.following') : t('bkp.followLeague')} on={follow.on} onPress={follow.toggle} />
    </>
  );

  const tabs: { key: Tab; label: string }[] = past
    ? [
      { key: 'tabla', label: t('bkp.tab.clasif') },
      { key: 'playoffs', label: t('bkp.tab.playoffs') },
      { key: 'partidos', label: t('bkp.tab.partidos') },
      { key: 'equipos', label: t('bkp.tab.equipos') },
    ]
    : [
      { key: 'tabla', label: t('bkp.tab.clasif') },
      ...(hasPO ? [{ key: 'playoffs' as const, label: t('bkp.tab.playoffs') }] : []),
      { key: 'partidos', label: t('bkp.tab.partidos') },
      ...(data?.leaders ? [{ key: 'lideres' as const, label: t('bkp.tab.lideres') }] : []),
      { key: 'equipos', label: t('bkp.tab.equipos') },
    ];
  const on: Tab = tabs.some(x => x.key === tab) ? tab : 'tabla';

  const nav = useBkNav();
  let pane: React.ReactNode;
  if (past && old.loading) pane = <Note>{t('bkp.league.loadingSeason', { season: seasonWord(lbl, t) })}</Note>;
  else if (past && (old.error || !old.data)) pane = <Note strong={t('bkp.league.failStrong')}>{` ${t('bkp.league.failText')}`}</Note>;
  else if (!past && now.loading) pane = <Loading />;
  else if (!data) pane = <Note>{t('bkp.noData')}</Note>;
  else if (on === 'tabla') {
    pane = past ? (
      <PastTable model={model} index={data.ix} label={lbl} onPressTeam={id => nav.team(id)} />
    ) : (
      <CurTable leagueId={leagueId} season={season} model={model} />
    );
  } else if (on === 'playoffs') {
    pane = (
      <PlayoffsPane
        series={series} playin={playin} index={data.ix ?? { leagueId, season, games: [], teams }} teams={teams} label={lbl}
        final={past || (!!finSeries?.win)}
      />
    );
  } else if (on === 'partidos') {
    pane = past ? <PastGames items={items} series={series} teams={teams} label={lbl} /> : <CurGames items={items} teams={teams} />;
  } else if (on === 'lideres' && data.leaders) {
    pane = <Lideres leaders={data.leaders} leagueId={leagueId} season={season} index={data.ix} teams={teams} />;
  } else {
    pane = <Equipos model={model} teams={teams} cap={past ? t('bkp.league.teamsCapPast', { label: lbl }) : undefined} />;
  }

  const sheetSeasons = seasons.map(x => ({
    id: startYear(x), name: slashSeason(x), year: startYear(x), current: x === cur, finished: x !== cur, pending: false,
  }));

  return (
    <Shell
      miniLogo={leagueLogo(leagueId)}
      miniName={name}
      hero={hero}
      tabs={tabs}
      tab={on}
      onTab={setTab}
      overlay={seasons.length > 1 ? (
        <SeasonSheet
          visible={sheet}
          title={t('bkp.league.seasonsTitle', { league: name })}
          seasons={sheetSeasons}
          selectedId={startYear(season)}
          onSelect={id => {
            setSheet(false);
            const next = seasons.find(x => startYear(x) === id) ?? cur;
            if (next !== season) { setSeason(next); setTab('tabla'); }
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

function CurTable({ leagueId, season, model }: { leagueId: string; season: string; model: TableModel }) {
  const nav = useBkNav();
  const { followedSportKeys } = useFavorites();
  const mine = sportFollowIds(followedSportKeys, 'bk', 'team');
  return <TablaPane wide model={model} leagueId={leagueId} season={season} highlight={mine} onPressTeam={id => nav.team(id)} />;
}

function PastTable({ model, index, label, onPressTeam }: {
  model: TableModel; index: BkSeasonIndex | null; label: string; onPressTeam: (id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const h = useColumns();
  const [cf, setCf] = useState<Conf>('W');
  const pi = (index?.games ?? []).some(g => g.phase === 'playin');
  const group = model.groups.find(g => confOf(g) === cf) ?? model.groups[0];
  const rows = group?.rows ?? [];
  const n = rows.length ? Math.max(...rows.map(r => r.played)) : 0;
  const zone = (x: number) => (pi ? (x < 6 ? 'z1' : x < 10 ? 'z2' : null) : x < 8 ? 'z1' : null);
  const cut = (x: number) => (pi ? x === 5 || x === 9 : x === 7);
  const two = model.groups.length > 1;
  return (
    <>
      {two && (
        <TSeg<Conf> options={[{ key: 'W', label: t('bkp.conf.W') }, { key: 'E', label: t('bkp.conf.E') }]} value={cf} onChange={setCf} />
      )}
      <WideTable short rows={rows.map(stRow)} zone={two ? zone : undefined} cut={two ? cut : undefined} onPressTeam={onPressTeam} h={h} />
      {two && (
        <Legend
          items={pi
            ? [{ color: v.emerald, label: t('bkp.table.legendDirect') }, { color: v.accent, label: t('bkp.table.legendPI') }]
            : [{ color: v.emerald, label: t('bkp.table.legendPO8') }]}
        />
      )}
      <Cap>
        {`${t('bkp.table.capPast', { label })}${n ? t('bkp.table.capPastN', { n }) : ''}${t('bkp.table.capPastEnd')}`}
      </Cap>
    </>
  );
}

// ── Partidos ────────────────────────────────────────────────────────────────

function CurGames({ items, teams }: { items: Item[]; teams: Record<string, BkTeamRef> }) {
  const { t } = useTranslation();
  const nav = useBkNav();
  const { date, time } = useDates();
  const today = bkLocalDay(Date.now() / 1000);
  const byDay = new Map<string, Item[]>();
  for (const i of items.slice().sort((a, b) => a.timestamp - b.timestamp)) {
    const d = bkLocalDay(i.timestamp);
    byDay.set(d, [...(byDay.get(d) ?? []), i]);
  }
  const days = [...byDay.keys()].sort();
  let at = days.findIndex(d => d >= today);
  if (at < 0) at = days.length - 1;
  const show = days.slice(Math.max(0, at - 2), at + 4);
  if (!show.length) return <Note>{t('bkp.league.noGames')}</Note>;
  return (
    <>
      {show.map(d => {
        const list = byDay.get(d)!;
        return (
          <Pc key={d}>
            <Pch up title={`${d === today ? `${t('bkp.today')} · ` : ''}${date(list[0].timestamp)}`} right={t('bkp.gamesN', { count: list.length })} />
            {list.map(i => {
              const fin = i.state === 'final', live = i.state === 'live';
              const line = (k: string, me: boolean) => ({ logo: teams[k]?.logo ?? '', name: teams[k]?.shortName || teams[k]?.name || '', me });
              return (
                <GameRow
                  key={i.id}
                  top={fin ? t('bkp.final') : live ? t('bkp.live') : time(i.timestamp)}
                  live={live}
                  lines={[line(i.L, fin && (i.ls ?? 0) > (i.rs ?? 0)), line(i.R, fin && (i.rs ?? 0) > (i.ls ?? 0))]}
                  scores={i.state === 'sched' ? null : [i.ls ?? 0, i.rs ?? 0]}
                  end={<Chv />}
                  onPress={() => nav.game(i.id)}
                />
              );
            })}
          </Pc>
        );
      })}
    </>
  );
}

function PastGames({ items, series, teams, label }: {
  items: Item[]; series: ReturnType<typeof playoffSeries>; teams: Record<string, BkTeamRef>; label: string;
}) {
  const { t } = useTranslation();
  const { dayLong, months } = useDates();
  const fin = items.filter(i => i.state === 'final').sort((a, b) => a.timestamp - b.timestamp);
  const round = new Map<string, number>();
  for (const x of series) for (const g of x.games) round.set(g.id, x.round);
  const mk = (ts: number) => { const d = new Date(ts * 1000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const ms: string[] = [];
  for (const g of fin) { const k = mk(g.timestamp); if (ms[ms.length - 1] !== k) ms.push(k); }
  const [mes, setMes] = useState<string>('');
  const sel = ms.includes(mes) ? mes : ms[ms.length - 1];
  const days: { k: string; l: Item[] }[] = [];
  for (const g of fin) {
    if (mk(g.timestamp) !== sel) continue;
    const k = bkLocalDay(g.timestamp);
    if (!days.length || days[days.length - 1].k !== k) days.push({ k, l: [] });
    days[days.length - 1].l.push(g);
  }
  const fase = (l: Item[]) => {
    const ks = [...new Set(l.map(g => (g.phase === 'playoffs' ? `r${round.get(g.id) ?? 0}` : g.phase)))];
    if (ks.length > 1) return ks.every(k => k.startsWith('r')) ? t('bkh.phase.playoffs') : '';
    const k = ks[0];
    if (k.startsWith('r')) { const r = Number(k.slice(1)); return r ? t(`bkp.po.round${r}`) : t('bkh.phase.playoffs'); }
    return k === 'playin' ? t('bkp.po.playin') : '';
  };
  const cap = (m: string) => { const [y, n] = m.split('-').map(Number); const w = months[n - 1] ?? ''; return `${w.charAt(0).toUpperCase()}${w.slice(1)} ${y}`; };
  return (
    <>
      <MonthPills months={[...ms].reverse().map(k => ({ key: k, label: cap(k) }))} value={sel} onChange={setMes} />
      {days.map(x => {
        const f = fase(x.l);
        return (
          <Pc key={x.k}>
            <Pch up title={dayLong(x.l[0].timestamp)} right={f || t('bkp.gamesN', { count: x.l.length })} />
            {x.l.map(i => <FinalRow key={i.id} i={i} teams={teams} tag={i.phase === 'cup' && !f ? t('bkh.phase.cup') : undefined} />)}
          </Pc>
        );
      })}
      <Cap>{t('bkp.league.gamesCapPast', { label })}</Cap>
    </>
  );
}

// ── Líderes ─────────────────────────────────────────────────────────────────

const LEAD = ['pts', 'reb', 'ast', 'tpm'] as const;
type Lead = (typeof LEAD)[number];

function Lideres({ leaders, leagueId, season, index, teams }: {
  leaders: BkLeadersDoc; leagueId: string; season: string; index: BkSeasonIndex | null; teams: Record<string, BkTeamRef>;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useBkNav();
  const { date } = useDates();
  const [f, setF] = useState<Lead>('pts');
  const list = leaders[f].slice(0, 10);
  // Nombres completos (la lista guarda «L. Doncic»).
  const names = useLoad(async () => {
    const docs = await Promise.all(list.map(r => getPlayerSeason(r.playerId, leagueId, season).catch(() => null)));
    return Object.fromEntries(docs.filter(Boolean).map(d => [d!.playerId, fullName(d!)]));
  }, [f, leagueId, season, list.map(r => r.playerId).join()]);
  const nm = (id: string, fallback: string) => names.data?.[id] ?? fallback;
  const rec = seasonGameRecords(index);
  const grow = (label: string, i: Item, val: string) => {
    const w = (i.ls ?? 0) > (i.rs ?? 0) ? i.L : i.R;
    const tn = (k: string) => teams[k]?.shortName || teams[k]?.name || '';
    return (
      <LRow
        key={label}
        inPad
        avNode={<View style={s.avTm}><TeamLogo logo={teams[w]?.logo ?? ''} size={26} /></View>}
        name={`${tn(i.L)} ${i.ls} – ${i.rs} ${tn(i.R)}`}
        sub={`${label} · ${date(i.timestamp)}`}
        value={val}
        onPress={() => nav.game(i.id)}
      />
    );
  };
  return (
    <>
      <FitSeg<Lead> options={LEAD.map(k => ({ key: k, label: t(`bkp.stat.${k}`) }))} value={f} onChange={setF} />
      <Pc pad>
        <H4>{t('bkp.league.perGame', { stat: t(`bkp.stat.${f}`) })}</H4>
        <View style={s.lhead}>
          <Text style={[s.lheadText, s.lhRank, { color: v.t3 }]}>#</Text>
          <Text style={[s.lheadText, s.lhName, { color: v.t3 }]}>{t('bkp.league.player')}</Text>
          <Text style={[s.lheadText, s.lhVal, { color: v.t3 }]}>{t(`bkp.col.${f === 'tpm' ? 'tp' : f}`)}</Text>
        </View>
        {list.map((r, n) => (
          <LRow
            key={r.playerId}
            inPad
            rank={n + 1}
            av={ini(nm(r.playerId, r.name))}
            pid={r.playerId}
            name={nm(r.playerId, r.name)}
            sub={teams[r.teamId]?.shortName || teams[r.teamId]?.name || ''}
            subLogo={teams[r.teamId]?.logo}
            value={f1(r.value)}
            onPress={() => nav.player(r.playerId)}
          />
        ))}
        <Cap>{t('bkp.league.leadersCap', { n: leaders.minGames })}</Cap>
      </Pc>
      {!!rec && (
        <Pc pad>
          <H4>{t('bkp.league.records')}</H4>
          {grow(t('bkp.league.recTeam'), rec.hi, String(Math.max(rec.hi.ls ?? 0, rec.hi.rs ?? 0)))}
          {grow(t('bkp.league.recMargin'), rec.mg, `+${Math.abs((rec.mg.ls ?? 0) - (rec.mg.rs ?? 0))}`)}
          {grow(t('bkp.league.recTotal'), rec.tt, String((rec.tt.ls ?? 0) + (rec.tt.rs ?? 0)))}
        </Pc>
      )}
    </>
  );
}

// ── Equipos ─────────────────────────────────────────────────────────────────

function Equipos({ model, teams, cap }: { model: TableModel; teams: Record<string, BkTeamRef>; cap?: string }) {
  const { t } = useTranslation();
  const nav = useBkNav();
  const groups = model.groups.length
    ? model.groups.map(g => ({ key: g.name, conf: confOf(g), rows: g.rows.map(r => ({ id: r.teamId, sub: `${r.won}-${r.lost}` })) }))
    : [{ key: 'all', conf: null, rows: Object.keys(teams).map(id => ({ id, sub: '' })) }];
  return (
    <>
      {groups.map(g => (
        <Pc pad key={g.key}>
          <H4>{g.conf ? t('bkp.league.confN', { conf: t(`bkp.conf.${g.conf}`), n: g.rows.length }) : t('bkp.league.teamsN', { n: g.rows.length })}</H4>
          <Tiles cols={3}>
            {g.rows.map(r => (
              <TileTeam
                key={r.id}
                logo={teams[r.id]?.logo ?? ''}
                name={teams[r.id]?.shortName || teams[r.id]?.name || ''}
                sub={r.sub}
                onPress={() => nav.team(r.id)}
              />
            ))}
          </Tiles>
        </Pc>
      ))}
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
  lhName: { flex: 1, marginLeft: 64 },
  lhVal: { width: 46, textAlign: 'center' },
  avTm: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
