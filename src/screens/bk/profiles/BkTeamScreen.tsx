// Perfil de un equipo de básquetbol (`team()` del módulo NBA del prototipo):
// encabezado con seguir y Modo Rival, y las pestañas Resumen, Partidos, Plantilla y
// Tabla. NBA y LNBP usan la misma pantalla; la LNBP no tiene conferencias.
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SkeletonPane } from '../../../components/Skeleton';
import { useTranslation } from 'react-i18next';
import { useV2 } from '../../../theme/v2';
import { Note } from '../../../ui/v2/Blk';
import { ordinal } from '../../../utils/ordinal';
import type { BkPlayerSeasonDoc, BkStandingRow, BkTeamRef } from '../../../services/basketball/types';
import {
  findTeamLeague, getAllTeamSeasons, getIndex, getStandings, getTeamGames, getTeamPlayers, getTeamRoster,
} from './data';
import {
  avg, f1, formSeq, homeArena, ini, isNba, lastFinal, nextGame, phaseMap, playerStats, quarters, raceLine,
  rankOf, tableModel, teamCalendar, teamTotals, won, type Item, type PlayerStats, type StatKey,
} from './model';
import {
  FollowBtn, FormDots, GameRow, H2, HeroLine, Kv, LBox, LRow, Pc, Pch, Pcb, Res, SLabel, SLine, Strip,
} from './parts';
import { Hc, MatchCard, More, Plain, PRow, QTable, useLeagueChip } from './cards';
import { MiniTable, RaceLineRow } from './table';
import { TablaPane, stRow, useColumns, useGamesText } from './TablaPane';
import { Shell } from './Shell';
import { BkRivalSheet } from './BkRivalSheet';
import { useBkFollow, useBkRival } from './follow';
import { useBkNav, useDates, useLoad } from './util';

type Tab = 'resumen' | 'partidos' | 'plantilla' | 'tabla';

export function BkTeamScreen({ route }: { route: { params: { teamId: number } } }) {
  const { t } = useTranslation();
  const k = String(route.params.teamId);
  const nav = useBkNav();
  const [tab, setTab] = useState<Tab>('resumen');
  const [sheet, setSheet] = useState(false);
  const follow = useBkFollow('team', k);
  const rival = useBkRival(k);

  const where = useLoad(() => findTeamLeague(k), [k]);
  const lg = where.data;
  const base = useLoad(async () => {
    const [st, ix] = await Promise.all([getStandings(lg!.leagueId, lg!.season), getIndex(lg!.leagueId, lg!.season)]);
    return { st, ix };
  }, [lg?.leagueId, lg?.season], !!lg);
  const leagueId = lg?.leagueId ?? '';
  const season = lg?.season ?? '';
  const nba = isNba(leagueId);
  const chip = useLeagueChip(leagueId);

  const model = useMemo(() => tableModel(base.data?.st ?? null), [base.data?.st]);
  const cal = useMemo(() => teamCalendar(base.data?.ix ?? null, k), [base.data?.ix, k]);
  const phases = useMemo(() => phaseMap(base.data?.ix ?? null), [base.data?.ix]);
  const me = model.byTeam.get(k);
  const teams = base.data?.ix?.teams ?? {};
  const allTeams: Record<string, BkTeamRef> = useMemo(() => {
    const m: Record<string, BkTeamRef> = { ...teams };
    for (const g of model.groups) for (const r of g.rows) m[r.teamId] = m[r.teamId] ?? r.team;
    return m;
  }, [teams, model]);
  const team: BkTeamRef | undefined = me?.row.team ?? teams[k];

  // Plantilla y líderes (Resumen y Plantilla), estadísticas de todos (Resumen).
  const wantPlayers = !!lg && (tab === 'resumen' || tab === 'plantilla');
  const players = useLoad(() => getTeamPlayers(k, leagueId, season), [k, leagueId, season], wantPlayers);
  const roster = useLoad(() => getTeamRoster(k), [k], !!lg && tab === 'plantilla');
  const allTs = useLoad(() => getAllTeamSeasons(leagueId, season), [leagueId, season], !!lg && tab === 'resumen');
  const games = useLoad(() => getTeamGames(k, leagueId, season), [k, leagueId, season], !!lg && tab === 'resumen');

  const loading = where.loading || base.loading;
  const seq = formSeq(cal, k);
  const confName = me?.conf ? t(`bkp.conf.${me.conf}`) : '';
  const heroLine = nba && me?.conf ? `${chip} · ${t('bkp.team.confLine', { conf: confName })}` : chip;

  const hero = team ? (
    <>
      <HeroLine>{heroLine}</HeroLine>
      <LBox logo={team.logo} />
      <H2>{team.name}</H2>
      <View style={s.rvrow}>
        <FollowBtn label={follow.on ? t('bkp.following') : t('bkp.follow')} on={follow.on} onPress={follow.toggle} />
        <FollowBtn
          rival
          label={rival.on ? t('bkp.rivalOn') : t('bkp.rivalOff')}
          on={rival.on}
          onPress={() => (rival.on ? rival.toggle() : setSheet(true))}
        />
      </View>
      <Strip
        items={[
          ...(me ? [{ value: `#${me.pos}`, label: t('bkp.strip.pos') }, { value: `${me.row.won}-${me.row.lost}`, label: t('bkp.strip.record') }] : []),
          ...(seq.length ? [{ value: <FormDots seq={seq} labels={{ w: t('bkp.w'), l: t('bkp.l') }} />, label: t('bkp.strip.form') }] : []),
        ]}
      />
    </>
  ) : null;

  const tabs: { key: Tab; label: string }[] = [
    { key: 'resumen', label: t('bkp.tab.resumen') },
    { key: 'partidos', label: t('bkp.tab.partidos') },
    { key: 'plantilla', label: t('bkp.tab.plantilla') },
    ...(model.groups.length ? [{ key: 'tabla' as const, label: t('bkp.tab.tabla') }] : []),
  ];

  let pane: React.ReactNode;
  if (loading) pane = <Loading />;
  else if (!team || !lg) pane = <Note>{t('bkp.noTeam')}</Note>;
  else if (tab === 'resumen') {
    pane = (
      <Resumen
        k={k} leagueId={leagueId} chip={chip} cal={cal} seq={seq} teams={allTeams} model={model}
        players={players.data} phases={phases} allTs={allTs.data} games={games.data}
        onTab={() => setTab('tabla')}
      />
    );
  } else if (tab === 'partidos') pane = <Partidos k={k} cal={cal} teams={allTeams} />;
  else if (tab === 'plantilla') {
    pane = players.loading || roster.loading ? <Loading /> : (
      <Plantilla docs={players.data ?? []} roster={roster.data?.roster ?? []} phases={phases} />
    );
  } else {
    pane = (
      <TablaPane
        model={model} leagueId={leagueId} season={season} highlight={[k]} initial={me?.conf ?? null}
        onPressTeam={id => { if (id !== k) nav.team(id); }}
      />
    );
  }

  return (
    <Shell
      miniLogo={team?.logo}
      miniName={team?.name ?? ''}
      hero={hero}
      tabs={team ? tabs : null}
      tab={tab}
      onTab={setTab}
      overlay={team ? (
        <BkRivalSheet
          visible={sheet}
          onClose={() => setSheet(false)}
          onActivate={() => { setSheet(false); if (!rival.on) rival.toggle(); }}
          name={team.shortName || team.name}
          logo={team.logo}
          following={follow.on}
        />
      ) : null}
    >
      {pane}
    </Shell>
  );
}

/** Una pestaña que aún carga (la usan también los perfiles de NFL y de béisbol). */
export function Loading() {
  return <SkeletonPane />;
}

// ── Resumen ─────────────────────────────────────────────────────────────────

function Resumen({ k, leagueId, chip, cal, seq, teams, model, players, phases, allTs, games, onTab }: {
  k: string; leagueId: string; chip: string; cal: Item[]; seq: boolean[];
  teams: Record<string, BkTeamRef>; model: ReturnType<typeof tableModel>;
  players: BkPlayerSeasonDoc[] | undefined; phases: ReturnType<typeof phaseMap>;
  allTs: Awaited<ReturnType<typeof getAllTeamSeasons>> | undefined;
  games: Awaited<ReturnType<typeof getTeamGames>> | undefined;
  onTab: () => void;
}) {
  const { t, i18n } = useTranslation();
  const nav = useBkNav();
  const h = useColumns();
  const gtxt = useGamesText();
  const nba = isNba(leagueId);
  const me = model.byTeam.get(k);
  const last = lastFinal(cal), next = nextGame(cal);
  const ord = (n: number) => ordinal(n, i18n.language);

  // Todos los equipos de la liga (para los lugares).
  const rows: BkStandingRow[] = model.groups.flatMap(g => g.rows);
  const nTeams = rows.length;
  const rankSmall = (n: number) => t('bkp.team.rankOf', { rank: ord(n), n: nTeams });
  const per = (r: BkStandingRow, f: 'pointsFor' | 'pointsAgainst') => r[f] / (r.played || 1);

  const stats = useMemo(
    () => (players ?? []).map(d => playerStats(d, phases)).filter(p => p.gp > 0),
    [players, phases],
  );
  const played = me?.row.played ?? seq.length;
  const topBy = (f: StatKey) => stats.filter(p => p.gp >= played * 0.5).sort((a, b) => avg(b, f) - avg(a, f))[0];

  const totals = useMemo(() => (allTs ? teamTotals(allTs, phases) : null), [allTs, phases]);
  const x = totals?.get(k);
  const q = games ? quarters(games, k) : null;
  const arena = games ? homeArena(games, k) : null;

  // Mini tabla: cinco filas alrededor del equipo.
  const group = me?.group.rows ?? [];
  const at = group.findIndex(r => r.teamId === k);
  const from = Math.max(0, Math.min(at - 2, group.length - 5));
  const race = nba && me?.conf ? raceLine(group, k) : null;

  return (
    <>
      {!!last && (
        <>
          <SLabel>{t('bkp.team.last')}</SLabel>
          <MatchCard item={last} teams={teams} league={chip} onPress={() => nav.game(last.id)} />
        </>
      )}
      {!!next && (
        <>
          <SLabel>{t('bkp.team.next')}</SLabel>
          <MatchCard item={next} teams={teams} league={chip} onPress={() => nav.game(next.id)} />
        </>
      )}
      {seq.length > 0 && (
        <Pc>
          <Pch title={t('bkp.team.form')} right={t('bkp.team.lastN', { n: Math.min(10, seq.length) })} />
          <Pcb><FormDots seq={seq} n={10} labels={{ w: t('bkp.w'), l: t('bkp.l') }} /></Pcb>
        </Pc>
      )}
      {!!me && (
        <Pc onPress={onTab}>
          <Pch
            title={t('bkp.team.inTable')}
            em={me.conf ? `#${me.pos} ${t(`bkp.conf.${me.conf}`)}` : `#${me.pos}`}
          />
          <MiniTable
            rows={group.slice(from, from + 5).map((r, n) => ({ ...stRow(r), pos: from + n + 1 }))}
            me={k}
            h={h}
          />
          {!!race && (
            <RaceLineRow kind={race.kind} tag={t(`bkp.race.${race.kind}`)} text={t(`bkp.race.${race.key}`, { x: gtxt(race.x) })} />
          )}
          <More>{t('bkp.team.fullTable')}</More>
        </Pc>
      )}
      {!!topBy('pts') && (
        <Pc>
          <Pch title={t('bkp.team.leaders')} right={t('bkp.team.perGame')} />
          {(['pts', 'reb', 'ast'] as const).map(f => {
            const p = topBy(f);
            return p ? (
              <LRow
                key={f}
                av={ini(p.full)}
                pid={p.id}
                name={p.full}
                sub={t(`bkp.stat.${f}`)}
                value={f1(avg(p, f))}
                onPress={() => nav.player(p.id)}
              />
            ) : null;
          })}
        </Pc>
      )}
      {!!me && (
        <Pc>
          <Pch title={t('bkp.team.averages')} right={t('bkp.team.rankIn', { league: chip })} />
          <Pcb>
            <Kv
              first label={t('bkp.team.pf')} value={f1(per(me.row, 'pointsFor'))}
              small={rankSmall(rankOf(rows, me.row, r => per(r, 'pointsFor'), true))}
            />
            <Kv
              last={!x} label={t('bkp.team.pa')} value={f1(per(me.row, 'pointsAgainst'))}
              small={rankSmall(rankOf(rows, me.row, r => per(r, 'pointsAgainst'), false))}
            />
            {!!x && !!totals && (
              ([['tpm', 'threes', true], ['reb', 'reb', true], ['ast', 'ast', true], ['stl', 'stl', true], ['blk', 'blk', true], ['tov', 'tov', false]] as const)
                .map(([f, l, desc], n, all) => {
                  const keys = [...totals.keys()];
                  const val = (id: string) => { const z = totals.get(id)!; return z[f] / (z.n || 1); };
                  return (
                    <Kv
                      key={f}
                      last={n === all.length - 1}
                      label={t(`bkp.team.${l}`)}
                      value={f1(val(k))}
                      small={t('bkp.team.rankOf', { rank: ord(rankOf(keys, k, val, desc)), n: keys.length })}
                    />
                  );
                })
            )}
          </Pcb>
        </Pc>
      )}
      {!!q && (
        <Pc>
          <Pch title={t('bkp.team.quarters')} right={t('bkp.team.average')} />
          <Pcb>
            <Quarters q={q} />
          </Pcb>
        </Pc>
      )}
      {!!me && (
        <Pc>
          <Pch title={t('bkp.team.info')} />
          <Pcb>
            {(() => {
              const rowsKv: [string, string][] = [];
              if (me.conf) rowsKv.push([t('bkp.team.conference'), t(`bkp.conf.${me.conf}`)]);
              if (me.div) rowsKv.push([t('bkp.team.division'), t(`bkp.div.${me.div}`, { defaultValue: me.div })]);
              if (arena) rowsKv.push([t('bkp.team.arena'), arena]);
              rowsKv.push([t('bkp.team.home'), `${me.row.home[0]}-${me.row.home[1]}`]);
              rowsKv.push([t('bkp.team.away'), `${me.row.away[0]}-${me.row.away[1]}`]);
              rowsKv.push([t('bkp.team.league'), chip]);
              return rowsKv.map(([l, val], n) => <Kv key={l} first={n === 0} last={n === rowsKv.length - 1} label={l} value={val} />);
            })()}
          </Pcb>
        </Pc>
      )}
    </>
  );
}

function Quarters({ q }: { q: { qf: number[]; qa: number[]; n: number } }) {
  const { t } = useTranslation();
  const d = q.qf.map((v, i) => (v - q.qa[i]) / q.n);
  const hi = Math.max(...d), lo = Math.min(...d);
  const qs = [1, 2, 3, 4].map(n => t('bkp.team.q', { n }));
  return (
    <QTable
      head={['', ...qs]}
      rows={[
        { cells: [t('bkp.team.for'), ...q.qf.map(v => f1(v / q.n))] },
        { cells: [t('bkp.team.against'), ...q.qa.map(v => f1(v / q.n))] },
        {
          df: true,
          cells: [t('bkp.team.diff'), ...d.map(v => `${v > 0 ? '+' : ''}${f1(v)}`)],
          tone: [null, ...d.map(v => (v === hi ? 'up' : v === lo ? 'dn' : null))],
        },
      ]}
    />
  );
}

// ── Partidos ────────────────────────────────────────────────────────────────

export function TeamGameRow({ i, k, teams }: { i: Item; k: string; teams: Record<string, BkTeamRef> }) {
  const { t } = useTranslation();
  const nav = useBkNav();
  const { date, time } = useDates();
  const fin = i.state === 'final';
  const w = fin && won(i, k);
  const line = (id: string) => ({ logo: teams[id]?.logo ?? '', name: teams[id]?.shortName || teams[id]?.name || '', me: id === k });
  return (
    <GameRow
      top={date(i.timestamp)}
      sub={fin ? undefined : time(i.timestamp)}
      lines={[line(i.L), line(i.R)]}
      scores={fin ? [i.ls ?? 0, i.rs ?? 0] : null}
      end={fin ? <Res win={w} label={w ? t('bkp.w') : t('bkp.l')} /> : <Res win={null} />}
      onPress={() => nav.game(i.id)}
    />
  );
}

function Partidos({ k, cal, teams }: { k: string; cal: Item[]; teams: Record<string, BkTeamRef> }) {
  const { t } = useTranslation();
  const fin = cal.filter(i => i.state === 'final').slice(-8);
  const up = cal.filter(i => i.state !== 'final').slice(0, 8);
  return (
    <>
      <Pc>
        <Pch up title={t('bkp.team.before')} />
        {fin.map(i => <TeamGameRow key={i.id} i={i} k={k} teams={teams} />)}
      </Pc>
      <Pc>
        <Pch up title={t('bkp.team.upcoming')} />
        {up.length ? up.map(i => <TeamGameRow key={i.id} i={i} k={k} teams={teams} />) : <Pcb><Plain>{t('bkp.team.noUpcoming')}</Plain></Pcb>}
      </Pc>
    </>
  );
}

// ── Plantilla ───────────────────────────────────────────────────────────────

function Plantilla({ docs, roster, phases }: {
  docs: BkPlayerSeasonDoc[];
  roster: { id: string; position: 'G' | 'F' | 'C' | null; country: string | null }[];
  phases: ReturnType<typeof phaseMap>;
}) {
  const { t } = useTranslation();
  const nav = useBkNav();
  const info = new Map(roster.map(r => [r.id, r]));
  const list: (PlayerStats & { short: string })[] = docs
    .map(d => ({ ...playerStats(d, phases), short: d.name }))
    .filter(p => p.gp > 0);
  const groups: ['G' | 'F' | 'C' | '', string][] = [['G', 'G'], ['F', 'F'], ['C', 'C'], ['', 'none']];
  return (
    <>
      <SLine>{t('bkp.squad.line', { n: list.length })}</SLine>
      {groups.map(([g, key]) => {
        const rows = list
          .filter(p => (info.get(p.id)?.position ?? '') === g)
          .sort((a, b) => avg(b, 'pts') - avg(a, 'pts'));
        if (!rows.length) return null;
        return (
          <Pc key={key}>
            <Pch pos title={t(`bkp.squad.${key}`)} right={String(rows.length)}>
              <Hc>{t('bkp.col.gp')}</Hc>
              <Hc>{t('bkp.col.pts')}</Hc>
              <Hc>{t('bkp.col.reb')}</Hc>
              <Hc>{t('bkp.col.ast')}</Hc>
            </Pch>
            {rows.map(p => (
              <PRow
                key={p.id}
                av={ini(p.full)}
                pid={p.id}
                name={p.short}
                sub={info.get(p.id)?.country ?? ''}
                cells={[String(p.gp), f1(avg(p, 'pts')), f1(avg(p, 'reb')), f1(avg(p, 'ast'))]}
                onPress={() => nav.player(p.id)}
              />
            ))}
          </Pc>
        );
      })}
    </>
  );
}

const s = StyleSheet.create({
  rvrow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
});
