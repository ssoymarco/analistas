// Perfil de un equipo de la NFL (`team()` del módulo NFL del prototipo):
// encabezado con seguir y Modo Rival, y las pestañas Resumen, Partidos,
// Plantilla (organigrama o plantel completo) y Tabla.
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Note } from '../../../ui/Blk';
import { ordinal } from '../../../utils/ordinal';
import { nflTeamColor } from '../../../config/nflTeamColors';
import { TSeg } from '../../fb/team/parts';
import type { NflIndexGameRow, NflPlayerDoc, NflPlayerSeasonDoc, NflStandingRow, NflStandingsDoc, NflTeamSeasonTotals } from '../../../services/nfl/types';
import type { NflSeasonIndex } from '../../../services/nfl/read';
import { Cap, FollowBtn, H2, HeroLine, Kv, LBox, LRow, Pc, Pch, Pcb, SLabel, Strip } from '../../bk/profiles/parts';
import { More, Plain, QTable } from '../../bk/profiles/cards';
import { RaceLineRow } from '../../bk/profiles/table';
import { Loading } from '../../bk/profiles/BkTeamScreen';
import { getIndex, getPlayers, getStandings, getTeamDoc, getTeamPlayers, getTeamStats } from './data';
import { byeWeeks, divisionRows, f1, injFor, isFinal, pct, pct3, pctOf, quarters, raceLine, recOf, resOf, teamGames, type Res } from './model';
import { ByeRow, Face, FormDots, MiniStand, Rkm } from './parts';
import { NflTablaPane, useRaceText } from './table';
import { FullRoster, Organigrama } from './Roster';
import { TeamCalRow, TeamMatchCard, useWeekText } from './games';
import { Shell } from './Shell';
import { NflRivalSheet } from './NflRivalSheet';
import { useNflFollow, useNflRival } from './follow';
import { useNflNav } from './util';
import { useLoad } from '../../../hooks/useLoad';

type Tab = 'resumen' | 'partidos' | 'plantilla' | 'tabla';

export function useResLabels(): Record<Res, string> {
  const { t } = useTranslation();
  return { g: t('nflp.res.g'), p: t('nflp.res.p'), e: t('nflp.res.e') };
}

export function NflTeamScreen({ route }: { route: { params: { teamId: number } } }) {
  const { t, i18n } = useTranslation();
  const k = String(route.params.teamId);
  const nav = useNflNav();
  const [tab, setTab] = useState<Tab>('resumen');
  const [sheet, setSheet] = useState(false);
  const follow = useNflFollow('team', k);
  const rival = useNflRival(k);
  const labels = useResLabels();

  const base = useLoad(async () => {
    const ix = await getIndex();
    if (!ix) return null;
    const [st, ts] = await Promise.all([getStandings(ix.season), getTeamStats(ix.season)]);
    return { ix, st, ts };
  }, []);
  const ix = base.data?.ix ?? null;
  const st = base.data?.st ?? null;
  const season = ix?.season ?? '';
  const me = st?.rows.find(r => r.teamId === k);
  const ref = me?.team ?? ix?.teams[k];
  const gs = useMemo(() => teamGames(ix, k), [ix, k]);
  const fin = gs.filter(isFinal);
  const up = gs.filter(g => !isFinal(g));
  const seq = fin.map(g => resOf(g, k));

  const wantPlayers = !!ix && (tab === 'resumen' || tab === 'plantilla');
  const players = useLoad(() => getTeamPlayers(k, season), [k, season], wantPlayers);
  const teamDoc = useLoad(() => getTeamDoc(k), [k], !!ix && tab === 'plantilla');

  const conf = me?.conference ?? ref?.conference ?? null;
  const div = me?.division ?? ref?.division ?? null;
  const divName = div ? t(`nflp.div.${div}`) : '';
  const hero = ref ? (
    <>
      <HeroLine>{conf ? `NFL · ${conf} ${divName}` : 'NFL'}</HeroLine>
      <LBox logo={ref.logo} />
      <H2>{ref.name}</H2>
      <View style={s.rvrow}>
        <FollowBtn label={follow.on ? t('nflp.following') : t('nflp.follow')} on={follow.on} onPress={follow.toggle} />
        <FollowBtn
          rival
          label={rival.on ? t('nflp.rivalOn') : t('nflp.rivalOff')}
          on={rival.on}
          onPress={() => (rival.on ? rival.toggle() : setSheet(true))}
        />
      </View>
      <Strip
        items={[
          { value: me ? ordinal(me.divisionRank, i18n.language) : '—', label: t('nflp.team.stripPos') },
          { value: me ? recOf(me) : '—', label: t('nflp.team.stripRec') },
          { value: <FormDots seq={seq.slice(-5)} labels={labels} />, label: t('nflp.team.stripForm') },
        ]}
      />
    </>
  ) : null;

  const tabs: { key: Tab; label: string }[] = [
    { key: 'resumen', label: t('nflp.tab.resumen') },
    { key: 'partidos', label: t('nflp.tab.partidos') },
    { key: 'plantilla', label: t('nflp.tab.plantilla') },
    { key: 'tabla', label: t('nflp.tab.tabla') },
  ];

  let pane: React.ReactNode;
  if (base.loading) pane = <Loading />;
  else if (!ref || !ix) pane = <Note>{t('nflp.noTeam')}</Note>;
  else if (tab === 'resumen') {
    pane = (
      <Resumen
        k={k} ix={ix} st={st} me={me} fin={fin} up={up} seq={seq} gs={gs}
        ts={base.data?.ts?.teams[k]} players={players.data} onTab={() => setTab('tabla')}
      />
    );
  } else if (tab === 'partidos') pane = <Partidos k={k} ix={ix} gs={gs} fin={fin} up={up} me={me} />;
  else if (tab === 'plantilla') {
    pane = <Plantilla k={k} ix={ix} fin={fin} up={up} players={players.data} doc={teamDoc.data} loading={players.loading || teamDoc.loading} />;
  } else {
    pane = st && conf ? (
      <NflTablaPane st={st} season={season} highlight={[k]} conf={conf} onPressTeam={id => { if (id !== k) nav.team(id); }} />
    ) : <Note>{t('nflp.noTable')}</Note>;
  }

  return (
    <Shell
      miniLogo={ref?.logo}
      miniName={ref?.name ?? ''}
      hero={hero}
      tabs={ref ? tabs : null}
      tab={tab}
      onTab={setTab}
      overlay={ref ? (
        <NflRivalSheet
          visible={sheet}
          onClose={() => setSheet(false)}
          onActivate={() => { setSheet(false); if (!rival.on) rival.toggle(); }}
          name={ref.shortName || ref.name}
          logo={ref.logo}
          following={follow.on}
        />
      ) : null}
    >
      {pane}
    </Shell>
  );
}

// ── Resumen ─────────────────────────────────────────────────────────────────

const LEAD = [
  ['py', (ss: Record<string, number>) => ss.py || 0],
  ['ry', (ss: Record<string, number>) => ss.ry || 0],
  ['cy', (ss: Record<string, number>) => ss.cy || 0],
  ['tk', (ss: Record<string, number>) => ss.tk || 0],
  ['sk', (ss: Record<string, number>) => ss.sk || 0],
  ['it', (ss: Record<string, number>) => ss.it || 0],
] as const;

function Resumen({ k, ix, st, me, fin, up, seq, gs, ts, players, onTab }: {
  k: string; ix: NflSeasonIndex; st: NflStandingsDoc | null; me: NflStandingRow | undefined;
  fin: NflIndexGameRow[]; up: NflIndexGameRow[]; seq: Res[]; gs: NflIndexGameRow[];
  ts: NflTeamSeasonTotals | undefined; players: NflPlayerSeasonDoc[] | undefined; onTab: () => void;
}) {
  const { t, i18n } = useTranslation();
  const nav = useNflNav();
  const raceText = useRaceText();
  const labels = useResLabels();
  const wk = useWeekText();
  const ord = (n: number) => ordinal(n, i18n.language);
  const ref = ix.teams[k];

  // Líderes del equipo: el primero de cada cifra entre sus jugadores.
  const lead = useMemo(() => LEAD.map(([key, fn]) => {
    const p = (players ?? []).filter(d => d.totals).slice().sort((a, b) => fn(b.totals) - fn(a.totals))[0];
    return p && fn(p.totals) > 0 ? { key, p, val: fn(p.totals) } : null;
  }).filter((x): x is NonNullable<typeof x> => !!x), [players]);
  const leadIds = lead.map(x => x.p.playerId).join(',');
  const faces = useLoad<Record<string, NflPlayerDoc>>(() => getPlayers(leadIds ? leadIds.split(',') : []), [leadIds], !!leadIds);

  const div = me ? divisionRows(st, me.conference, me.division) : [];
  const race = raceLine(st, k);
  const rt = race ? raceText(race) : null;
  const q = quarters(fin, k);
  const d = q.q.map(x => (x[0] - x[1]) / q.n);
  const hi = Math.max(...d), lo = Math.min(...d);
  const pg = (f: keyof NflTeamSeasonTotals) => (ts?.gp ? f1(Number(ts[f] || 0) / ts.gp) : '—');
  const rk = ts?.rk ?? ({} as Record<string, number>);
  const tom = (ts?.tk || 0) - (ts?.to || 0);
  const byes = byeWeeks(ix, gs);
  const last = fin[fin.length - 1], next = up[0];

  return (
    <>
      {!!last && (
        <>
          <SLabel>{t('nflp.team.last')}</SLabel>
          <TeamMatchCard g={last} ix={ix} />
        </>
      )}
      {!!next && (
        <>
          <SLabel>{t('nflp.team.next')}</SLabel>
          <TeamMatchCard g={next} ix={ix} />
        </>
      )}
      <Pc>
        <Pch title={t('nflp.team.form')} right={fin.length ? t('nflp.team.lastN', { n: Math.min(10, fin.length) }) : ''} />
        <Pcb><FormDots seq={seq.slice(-10)} labels={labels} /></Pcb>
      </Pc>
      {!!me && (
        <Pc onPress={onTab}>
          <Pch title={t('nflp.team.inTable')} em={`${ord(me.divisionRank)} ${me.conference} ${t(`nflp.div.${me.division}`)}`} />
          <MiniStand
            rows={div.map(r => ({
              teamId: r.teamId, pos: r.divisionRank, logo: r.team.logo, name: r.team.shortName || r.team.name,
              w: r.won, l: r.lost, t: r.ties, pct: pct3(pctOf(r)),
            }))}
            me={k}
            h={{ pos: '#', team: t('nflp.col.team'), w: t('nflp.col.w'), l: t('nflp.col.l'), t: t('nflp.col.t'), pct: '%' }}
          />
          {!!race && !!rt && <RaceLineRow kind={race.kind} tag={rt.tag} text={rt.text} />}
          <More>{t('nflp.team.fullTable')}</More>
        </Pc>
      )}
      <Pc>
        <Pch title={t('nflp.team.leaders')} right={t('nflp.team.season')} />
        {lead.map(({ key, p, val }) => (
          <LRow
            key={key}
            avNode={<Face name={p.name} photo={faces.data?.[p.playerId]?.photo} />}
            name={p.name}
            sub={t(`nflp.lead.${key}`)}
            value={val.toLocaleString('en-US')}
            onPress={() => nav.player(p.playerId)}
          />
        ))}
      </Pc>
      {!!ts && (
        <>
          <Pc>
            <Pch title={t('nflp.team.offense')} right={t('nflp.team.offenseSub')} />
            <Pcb>
              <Rkm first label={t('nflp.team.pts')} value={pg('pf')} n={rk.pf} ord={rk.pf ? ord(rk.pf) : '—'} />
              <Rkm label={t('nflp.team.yds')} value={pg('yds')} n={rk.yds} ord={rk.yds ? ord(rk.yds) : '—'} />
              <Rkm label={t('nflp.team.pas')} value={pg('pas')} n={rk.pas} ord={rk.pas ? ord(rk.pas) : '—'} />
              <Rkm label={t('nflp.team.rus')} value={pg('rus')} n={rk.rus} ord={rk.rus ? ord(rk.rus) : '—'} />
              <Rkm label={t('nflp.team.third')} value={ts.a3 ? `${pct(ts.m3, ts.a3)}%` : '—'} n={rk.p3} ord={rk.p3 ? ord(rk.p3) : '—'} />
              <Rkm label={t('nflp.team.red')} value={ts.ar ? `${pct(ts.mr, ts.ar)}%` : '—'} n={rk.rz} ord={rk.rz ? ord(rk.rz) : '—'} />
            </Pcb>
          </Pc>
          <Pc>
            <Pch title={t('nflp.team.defense')} right={t('nflp.team.defenseSub')} />
            <Pcb>
              <Rkm first label={t('nflp.team.pts')} value={pg('pa')} n={rk.pa} ord={rk.pa ? ord(rk.pa) : '—'} />
              <Rkm label={t('nflp.team.yds')} value={pg('ydsA')} n={rk.ydsA} ord={rk.ydsA ? ord(rk.ydsA) : '—'} />
              <Rkm label={t('nflp.team.pas')} value={pg('pasA')} n={rk.pasA} ord={rk.pasA ? ord(rk.pasA) : '—'} />
              <Rkm label={t('nflp.team.rus')} value={pg('rusA')} n={rk.rusA} ord={rk.rusA ? ord(rk.rusA) : '—'} />
              <Rkm label={t('nflp.team.sacks')} value={String(ts.sk || 0)} n={rk.sk} ord={rk.sk ? ord(rk.sk) : '—'} />
              <Rkm label={t('nflp.team.tom')} value={`${tom > 0 ? '+' : ''}${tom}`} n={rk.tom} ord={rk.tom ? ord(rk.tom) : '—'} />
            </Pcb>
            <Cap style={s.rkCap}>{t('nflp.team.rkCap')}</Cap>
          </Pc>
        </>
      )}
      <Pc>
        <Pch title={t('nflp.team.quarters')} right={t('nflp.team.average')} />
        <Pcb>
          <QTable
            head={['', ...[1, 2, 3, 4].map(n => t('nflp.team.q', { n }))]}
            rows={[
              { cells: [t('nflp.team.for'), ...q.q.map(x => f1(x[0] / q.n))] },
              { cells: [t('nflp.team.against'), ...q.q.map(x => f1(x[1] / q.n))] },
              {
                df: true,
                cells: [t('nflp.team.diff'), ...d.map(x => `${x > 0 ? '+' : ''}${f1(x)}`)],
                tone: [null, ...d.map(x => (x === hi ? 'up' : x === lo ? 'dn' : null))],
              },
            ]}
          />
        </Pcb>
      </Pc>
      <Pc>
        <Pch title={t('nflp.team.info')} />
        <Pcb>
          {(() => {
            const rows: [string, string][] = [];
            const cf = me?.conference ?? ref?.conference;
            const dv = me?.division ?? ref?.division;
            if (cf) rows.push([t('nflp.team.conference'), t(`nflp.conf.${cf}`)]);
            if (cf && dv) rows.push([t('nflp.team.division'), `${cf} ${t(`nflp.div.${dv}`)}`]);
            if (ref?.venue) rows.push([t('nflp.team.venue'), ref.venue]);
            if (ref?.city) rows.push([t('nflp.team.city'), ref.city]);
            rows.push([t('nflp.team.home'), me?.home || '—']);
            rows.push([t('nflp.team.road'), me?.road || '—']);
            rows.push([t('nflp.team.inDiv'), me?.divisionRecord || '—']);
            rows.push([t('nflp.team.inConf'), me?.conferenceRecord || '—']);
            if (byes.length) rows.push([t('nflp.team.bye'), wk(ix, byes[0].index).full]);
            return rows.map(([l, val], n) => <Kv key={l} first={n === 0} last={n === rows.length - 1} label={l} value={val} />);
          })()}
        </Pcb>
      </Pc>
    </>
  );
}

// ── Partidos ────────────────────────────────────────────────────────────────

function Partidos({ k, ix, gs, fin, up, me }: {
  k: string; ix: NflSeasonIndex; gs: NflIndexGameRow[]; fin: NflIndexGameRow[]; up: NflIndexGameRow[]; me: NflStandingRow | undefined;
}) {
  const { t } = useTranslation();
  const wk = useWeekText();
  const byes = byeWeeks(ix, gs);
  const bye = byes[0];
  const byeRow = bye ? <ByeRow key="bye" week={wk(ix, bye.index).short} text={t('nflp.team.byeWeek')} /> : null;
  const lastR = fin.length ? fin[fin.length - 1].round : -1;
  const byeUp = !!bye && up.length > 0 && bye.index > lastR;
  return (
    <>
      <Pc>
        <Pch up title={t('nflp.team.upcoming')} right={t('nflp.gamesN', { count: up.length })} />
        {up.length ? up.map(g => (
          <React.Fragment key={g.id}>
            {byeUp && bye!.index === g.round - 1 ? byeRow : null}
            <TeamCalRow g={g} k={k} ix={ix} />
          </React.Fragment>
        )) : <Pcb><Plain>{t('nflp.team.noUpcoming')}</Plain></Pcb>}
      </Pc>
      <Pc>
        <Pch up title={t('nflp.team.played')} right={me ? recOf(me) : ''} />
        {fin.slice().reverse().map(g => (
          <React.Fragment key={g.id}>
            <TeamCalRow g={g} k={k} ix={ix} />
            {!byeUp && bye && bye.index === g.round - 1 ? byeRow : null}
          </React.Fragment>
        ))}
      </Pc>
    </>
  );
}

// ── Plantilla ───────────────────────────────────────────────────────────────

function Plantilla({ k, ix, fin, up, players, doc, loading }: {
  k: string; ix: NflSeasonIndex; fin: NflIndexGameRow[]; up: NflIndexGameRow[];
  players: NflPlayerSeasonDoc[] | undefined;
  doc: Awaited<ReturnType<typeof getTeamDoc>> | undefined;
  loading: boolean;
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'org' | 'all'>('org');
  const g = up[0] ?? fin[fin.length - 1];
  const docs = useMemo(() => new Map((players ?? []).map(d => [d.playerId, d])), [players]);
  const wkKey = g ? ix.weeks.find(w => w.index === g.round)?.key ?? '' : '';
  const inj = useMemo(() => injFor(doc?.injuries, wkKey, g?.timestamp ?? 0), [doc?.injuries, wkKey, g?.timestamp]);
  return (
    <>
      <TSeg<'org' | 'all'>
        options={[{ key: 'org', label: t('nflp.roster.org') }, { key: 'all', label: t('nflp.roster.all') }]}
        value={mode}
        onChange={setMode}
      />
      {loading ? <Loading /> : !doc?.team ? <Note>{t('nflp.roster.none')}</Note> : mode === 'org' ? (
        g ? <Organigrama team={doc.team} inj={inj} docs={docs} color={nflTeamColor(k)} /> : null
      ) : (
        <FullRoster roster={doc.team.roster} />
      )}
    </>
  );
}

const s = StyleSheet.create({
  rvrow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  rkCap: { paddingHorizontal: 14, paddingBottom: 12, marginTop: 0 },
});
