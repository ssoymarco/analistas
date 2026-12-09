// Perfil de un jugador de básquetbol (`player()` del módulo NBA del prototipo):
// encabezado con iniciales, equipo, país, posición y seguir; pestañas Resumen,
// Estadísticas, Partidos e Historial.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Note } from '../../../ui/Blk';
import { TeamLogo } from '../../../ui/TeamLogo';
import { ordinal } from '../../../utils/ordinal';
import type { BkLeadersDoc, BkPlayerSeasonDoc, BkTeamRef } from '../../../services/basketball/types';
import { findPlayerSeason, getIndex, getLeaders, getPlayerHistory, getStandings, getTeamRoster, shortSeason } from './data';
import { avg, f1, ini, pc, phaseMap, playerStats, split, tableModel, type LogEntry, type PlayerStats, type StatKey } from './model';
import { Ava, Cap, Chv, FollowBtn, H2, H4, HeroLine, Kv, Pc, Res, Strip, Sub, Tile, TileL, Tiles, TRow, st, type Col } from './parts';
import { QTable, useLeagueChip } from './cards';
import { Shell } from './Shell';
import { Loading } from './BkTeamScreen';
import { useBkFollow } from './follow';
import { useBkNav, useDates } from './util';
import { useLoad } from '../../../hooks/useLoad';

type Tab = 'resumen' | 'stats' | 'partidos' | 'historial';
const BAR: Record<StatKey, string> = { pts: '#3b82f6', reb: '#f97316', ast: '#10b981', tpm: '#a855f7' };

export function BkPlayerScreen({ route }: { route: { params: { playerId: number } } }) {
  const { t } = useTranslation();
  const v = useV2();
  const pid = String(route.params.playerId);
  const nav = useBkNav();
  const [tab, setTab] = useState<Tab>('resumen');
  const follow = useBkFollow('player', pid);

  const doc = useLoad(() => findPlayerSeason(pid), [pid]);
  const d = doc.data;
  const base = useLoad(async () => {
    const [ix, leaders, standings, roster] = await Promise.all([
      getIndex(d!.leagueId, d!.season),
      getLeaders(d!.leagueId, d!.season),
      getStandings(d!.leagueId, d!.season),
      getTeamRoster(d!.teamId).catch(() => null),
    ]);
    return { ix, leaders, standings, roster };
  }, [d?.playerId, d?.leagueId, d?.season], !!d);
  const history = useLoad(
    () => getPlayerHistory(pid, d!.leagueId, d!.season),
    [pid, d?.leagueId, d?.season],
    !!d && tab === 'historial',
  );
  const chip = useLeagueChip(d?.leagueId ?? '');

  const phases = useMemo(() => phaseMap(base.data?.ix ?? null), [base.data?.ix]);
  const p = useMemo(() => (d ? playerStats(d, phases) : null), [d, phases]);
  const teams: Record<string, BkTeamRef> = useMemo(() => {
    const m: Record<string, BkTeamRef> = { ...(base.data?.ix?.teams ?? {}) };
    for (const g of base.data?.standings?.groups ?? []) for (const r of g.rows) m[r.teamId] = m[r.teamId] ?? r.team;
    return m;
  }, [base.data]);
  const team = d ? teams[d.teamId] ?? base.data?.roster?.team : undefined;
  const info = base.data?.roster?.roster.find(r => r.id === pid);
  const posOne = info?.position ? t(`bkp.posOne.${info.position}`) : '';
  const country = info?.country ?? '';
  const row = d ? tableModel(base.data?.standings ?? null).byTeam.get(d.teamId)?.row : undefined;
  const rec = row ? `${row.won}-${row.lost}` : '';

  const full = p?.full ?? '';
  const hero = p && d ? (
    <>
      <Ava name={ini(full)} pid={pid} />
      <H2 size="big">{full}</H2>
      <View style={s.aff}>
        {!!team && (
          <Pressable onPress={() => nav.team(d.teamId)} accessibilityRole="button" style={s.affBtn}>
            <TeamLogo logo={team.logo} size={18} />
            <Text style={[s.affBtnText, { color: v.accent }]}>{team.name}</Text>
          </Pressable>
        )}
        {!!country && <Text style={[s.affSpan, { color: v.t3 }]}>{`· ${country}`}</Text>}
      </View>
      <HeroLine>{`${posOne ? `${posOne} · ` : ''}${chip}`}</HeroLine>
      <FollowBtn label={follow.on ? t('bkp.following') : t('bkp.follow')} on={follow.on} onPress={follow.toggle} />
      <Strip
        items={[
          { value: f1(avg(p, 'pts')), label: t('bkp.stat.pts') },
          { value: f1(avg(p, 'reb')), label: t('bkp.stat.reb') },
          { value: f1(avg(p, 'ast')), label: t('bkp.stat.astShort') },
          { value: String(p.gp), label: t('bkp.col.gp') },
        ]}
      />
    </>
  ) : null;

  const tabs: { key: Tab; label: string }[] = [
    { key: 'resumen', label: t('bkp.tab.resumen') },
    { key: 'stats', label: t('bkp.tab.stats') },
    { key: 'partidos', label: t('bkp.tab.partidos') },
    { key: 'historial', label: t('bkp.tab.historial') },
  ];

  let pane: React.ReactNode;
  if (doc.loading || base.loading) pane = <Loading />;
  else if (!p || !d || !p.gp) pane = <Note>{t('bkp.noPlayer')}</Note>;
  else if (tab === 'resumen') {
    pane = (
      <Resumen
        p={p} leaders={base.data?.leaders ?? null} teams={teams} chip={chip}
        team={team} posOne={posOne} country={country} rec={rec} teamId={d.teamId}
      />
    );
  } else if (tab === 'stats') pane = <Stats p={p} season={d.season} />;
  else if (tab === 'partidos') {
    pane = (
      <Pc pad>
        <H4>{t('bkp.player.byGame')}</H4>
        <Sub>{t('bkp.player.gamesThis', { n: p.gp })}</Sub>
        <GLog list={p.log.slice().reverse()} teams={teams} />
      </Pc>
    );
  } else {
    pane = history.loading ? <Loading /> : (
      <Historial p={p} season={d.season} teamId={d.teamId} teams={teams} past={history.data ?? []} />
    );
  }

  return (
    <Shell miniLogo={team?.logo} miniName={full} hero={hero} tabs={p && p.gp ? tabs : null} tab={tab} onTab={setTab}>
      {pane}
    </Shell>
  );
}

// ── Piezas ──────────────────────────────────────────────────────────────────

/** Barra de un promedio con su lugar en la liga (`.sbar`). */
function SBar({ label, rank, value, pct, color }: { label: string; rank?: string; value: string; pct: number; color: string }) {
  const v = useV2();
  return (
    <View style={s.sbar}>
      <View style={s.sbarH}>
        <Text style={[s.sbarSpan, { color: v.t1 }]}>
          {label}
          {!!rank && <Text style={[s.sbarSmall, { color: v.t3 }]}>{`  ${rank}`}</Text>}
        </Text>
        <Text allowFontScaling={false} style={[s.sbarB, { color: v.t1 }]}>{value}</Text>
      </View>
      <View style={[s.track, { backgroundColor: v.surface }]}>
        <View style={[s.fill, { width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const LOG_COLS: Col[] = [
  { flex: 51, left: true }, { flex: 89, left: true }, { flex: 30.5 }, { flex: 32 }, { flex: 32 }, { flex: 33 }, { flex: 32 }, { flex: 42 },
];

/** Registro partido a partido (`.glog`). */
function GLog({ list, teams }: { list: LogEntry[]; teams: Record<string, BkTeamRef> }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useBkNav();
  const { date } = useDates();
  const head = [t('bkp.log.date'), t('bkp.log.opp'), '', t('bkp.col.min'), t('bkp.col.pts'), t('bkp.col.reb'), t('bkp.col.ast'), t('bkp.col.tp')];
  const td = (x: string | number, strong?: boolean) => (
    <Text allowFontScaling={false} numberOfLines={1} style={[strong ? st.tdS : st.td, s.pad, { color: strong ? v.t1 : v.t2 }]}>{x}</Text>
  );
  return (
    <View style={s.glog}>
      <TRow cols={LOG_COLS} style={s.glogHead}>
        {head.map((h, i) => <Text key={i} numberOfLines={1} style={[st.th, s.pad, { color: v.t3 }]}>{h}</Text>)}
      </TRow>
      {list.map(e => (
        <TRow key={e.id} cols={LOG_COLS} line style={s.glogRow} onPress={() => nav.game(e.id)}>
          {[
            <Text key="d" numberOfLines={1} style={[s.d, s.pad, { color: v.t3 }]}>{date(e.timestamp)}</Text>,
            <View key="o" style={[s.o, s.pad]}>
              <Text style={[st.td, { color: v.t2, fontWeight: '600' }]}>{e.home ? 'vs' : '@'}</Text>
              <TeamLogo logo={teams[e.opp]?.logo ?? ''} size={16} />
              <Text numberOfLines={1} style={[st.td, { color: v.t2, fontWeight: '600', flexShrink: 1 }]}>{teams[e.opp]?.code ?? ''}</Text>
            </View>,
            <View key="r" style={s.pad}><Res sm win={e.win} label={e.win ? t('bkp.w') : t('bkp.l')} /></View>,
            td(Math.round(e.sec / 60)),
            td(e.pts, true),
            td(e.reb),
            td(e.ast),
            td(`${e.tpm}-${e.tpa}`),
          ]}
        </TRow>
      ))}
    </View>
  );
}

// ── Resumen ─────────────────────────────────────────────────────────────────

function Resumen({ p, leaders, teams, chip, team, posOne, country, rec, teamId }: {
  p: PlayerStats; leaders: BkLeadersDoc | null; teams: Record<string, BkTeamRef>; chip: string;
  team: BkTeamRef | undefined; posOne: string; country: string; rec: string; teamId: string;
}) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const nav = useBkNav();
  const bar = (f: StatKey) => {
    const val = avg(p, f);
    const list = leaders?.[f] ?? [];
    const at = list.findIndex(r => r.playerId === p.id);
    const mx = list[0]?.value || val;
    return (
      <SBar
        key={f}
        label={t(`bkp.stat.${f === 'tpm' ? 'tpm' : f}`)}
        rank={at >= 0 ? t('bkp.player.rankIn', { rank: ordinal(at + 1, i18n.language), league: chip }) : undefined}
        value={f1(val)}
        pct={(val / (mx || 1)) * 100}
        color={BAR[f]}
      />
    );
  };
  const l5 = p.log.slice(-5);
  const diff = split(l5).pts - avg(p, 'pts');
  const sp = (log: LogEntry[]) => { const x = split(log); return [String(x.n), f1(x.pts), f1(x.reb), f1(x.ast)]; };
  return (
    <>
      <Pc pad>
        <H4>{t('bkp.player.averages')}</H4>
        <Sub>{t('bkp.player.inGames', { n: p.gp, min: f1(p.sec / 60 / p.gp) })}</Sub>
        {(['pts', 'reb', 'ast', 'tpm'] as const).map(bar)}
      </Pc>
      <Pc pad>
        <H4>{t('bkp.player.last5')}</H4>
        <GLog list={l5.slice().reverse()} teams={teams} />
      </Pc>
      <Pc pad>
        <H4>{t('bkp.player.where')}</H4>
        <QTable
          head={['', t('bkp.col.gp'), t('bkp.col.pts'), t('bkp.col.reb'), t('bkp.col.ast')]}
          first={2.8}
          strong={[2]}
          rows={[
            { cells: [t('bkp.player.home'), ...sp(p.log.filter(e => e.home))] },
            { cells: [t('bkp.player.away'), ...sp(p.log.filter(e => !e.home))] },
            { cells: [t('bkp.player.starter'), ...sp(p.log.filter(e => e.starter))] },
            { cells: [t('bkp.player.lastN', { n: 5 }), ...sp(l5)] },
          ]}
        />
        <Cap>{t(diff >= 0 ? 'bkp.player.capMore' : 'bkp.player.capLess', { x: f1(Math.abs(diff)) })}</Cap>
      </Pc>
      <Pc pad>
        <H4>{t('bkp.player.best')}</H4>
        <Tiles cols={4}>
          {(['pts', 'reb', 'ast', 'tpm'] as const).map(f => (
            <Tile key={f} c4 value={String(p.hi[f])} label={t(`bkp.stat.${f === 'ast' ? 'astShort' : f}`)} />
          ))}
        </Tiles>
      </Pc>
      <Pc pad>
        <H4>{t('bkp.player.personal')}</H4>
        <Tiles cols={2}>
          <TileL label={t('bkp.player.team')} value={team?.shortName || team?.name || '—'} />
          <TileL label={t('bkp.player.position')} value={posOne || '—'} />
          <TileL label={t('bkp.player.country')} value={country || '—'} />
          <TileL label={t('bkp.player.startedIn')} value={t('bkp.player.ofN', { a: p.gs, b: p.gp })} />
        </Tiles>
      </Pc>
      {!!team && (
        <Pc onPress={() => nav.team(teamId)} style={s.tlink}>
          <TeamLogo logo={team.logo} size={44} />
          <View style={s.tx}>
            <Text numberOfLines={1} style={[s.tlinkB, { color: v.t1 }]}>{team.name}</Text>
            <Text numberOfLines={1} style={[s.tlinkSmall, { color: v.t3 }]}>{rec ? `${chip} · ${rec}` : chip}</Text>
          </View>
          <Chv />
        </Pc>
      )}
    </>
  );
}

// ── Estadísticas ────────────────────────────────────────────────────────────

function Stats({ p, season }: { p: PlayerStats; season: string }) {
  const { t } = useTranslation();
  const kvs = (list: [string, string, string?][]) =>
    list.map(([l, val, small], n) => <Kv key={l} first={n === 0} last={n === list.length - 1} label={l} value={val} small={small} />);
  return (
    <>
      <Pc pad>
        <H4>{t('bkp.player.season', { season: shortSeason(season) })}</H4>
        <Tiles cols={3}>
          <Tile icon="🏟️" value={String(p.gp)} label={t('bkp.player.games')} />
          <Tile icon="🔰" value={String(p.gs)} label={t('bkp.player.starts')} />
          <Tile icon="⏱️" value={f1(p.sec / 60 / p.gp)} label={t('bkp.player.minutes')} />
          <Tile icon="🏀" value={f1(avg(p, 'pts'))} label={t('bkp.stat.pts')} />
          <Tile icon="💪" value={f1(avg(p, 'reb'))} label={t('bkp.stat.reb')} />
          <Tile icon="🅰️" value={f1(avg(p, 'ast'))} label={t('bkp.stat.ast')} />
        </Tiles>
      </Pc>
      <Pc pad>
        <H4>{t('bkp.player.shooting')}</H4>
        {kvs([
          [t('bkp.player.fg'), p.fga ? pc(p.fgm, p.fga) : '—', p.fga ? `${p.fgm}/${p.fga}` : undefined],
          [t('bkp.player.tp'), pc(p.tpm, p.tpa), `${p.tpm}/${p.tpa}`],
          [t('bkp.player.ft'), pc(p.ftm, p.fta), `${p.ftm}/${p.fta}`],
          [t('bkp.player.tpPer'), f1(avg(p, 'tpm'))],
        ])}
      </Pc>
      <Pc pad>
        <H4>{t('bkp.player.totals')}</H4>
        {kvs([
          [t('bkp.stat.pts'), String(p.pts)],
          [t('bkp.stat.reb'), String(p.reb)],
          [t('bkp.stat.ast'), String(p.ast)],
          [t('bkp.player.minutes'), String(Math.round(p.sec / 60))],
        ])}
      </Pc>
      <Pc pad>
        <H4>{t('bkp.player.bigNights')}</H4>
        {kvs([
          [t('bkp.player.dd'), String(p.dd)],
          [t('bkp.player.g20'), String(p.g20)],
          [t('bkp.player.g30'), String(p.g30)],
        ])}
      </Pc>
    </>
  );
}

// ── Historial ───────────────────────────────────────────────────────────────

function Historial({ p, season, teamId, teams, past }: {
  p: PlayerStats; season: string; teamId: string; teams: Record<string, BkTeamRef>;
  past: BkPlayerSeasonDoc[];
}) {
  const v = useV2();
  const { t } = useTranslation();
  const rows = [
    { season, team: teamId, s: p },
    ...past.map(d => ({ season: d.season, team: d.teamId, s: playerStats(d, new Map()) })),
  ].filter(r => r.s.gp > 0);
  const se = (sn: string, k: string) => (
    <View style={s.pad}>
      <Text style={[s.seB, { color: v.accent }]}>{shortSeason(sn)}</Text>
      {!!teams[k] && (
        <View style={s.seSpan}>
          <TeamLogo logo={teams[k].logo} size={13} />
          <Text numberOfLines={1} style={[s.seSpanText, { color: v.t3 }]}>{teams[k].shortName || teams[k].name}</Text>
        </View>
      )}
    </View>
  );
  return (
    <Pc pad>
      <H4>{t('bkp.player.recent')}</H4>
      <QTable
        head={[t('bkp.player.seasonCol'), t('bkp.col.gp'), t('bkp.col.pts'), t('bkp.col.reb'), t('bkp.col.ast'), t('bkp.col.min')]}
        first={2.2}
        strong={[2]}
        rows={rows.map(r => ({
          cells: [
            se(r.season, r.team), String(r.s.gp), f1(avg(r.s, 'pts')), f1(avg(r.s, 'reb')), f1(avg(r.s, 'ast')), f1(r.s.sec / 60 / r.s.gp),
          ],
        }))}
      />
      <Cap>{`${t('bkp.player.histCap')}${rows.length > 1 ? '' : t('bkp.player.histNone')}`}</Cap>
    </Pc>
  );
}

const s = StyleSheet.create({
  aff: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 },
  affBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  affBtnText: { fontSize: 14, fontWeight: '600', lineHeight: lh(14) },
  affSpan: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },

  sbar: { marginTop: 12 },
  sbarH: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 },
  sbarSpan: { flexShrink: 1, fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  sbarSmall: { fontSize: 11, fontWeight: '500', lineHeight: lh(11) },
  sbarB: { fontSize: 14, fontWeight: '800', lineHeight: lh(14), fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },

  glog: { marginHorizontal: -4 },
  glogHead: { paddingVertical: 6 },
  glogRow: { paddingVertical: 8 },
  pad: { paddingHorizontal: 4 },
  d: { fontSize: 11.5, lineHeight: lh(11.5) },
  o: { flexDirection: 'row', alignItems: 'center', gap: 5 },

  tlink: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  tx: { flex: 1, minWidth: 0 },
  tlinkB: { fontSize: 16, fontWeight: '700', lineHeight: lh(16) },
  tlinkSmall: { fontSize: 12, lineHeight: lh(12) },

  seB: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  seSpan: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  seSpanText: { flexShrink: 1, fontSize: 11, lineHeight: lh(11) },
});
