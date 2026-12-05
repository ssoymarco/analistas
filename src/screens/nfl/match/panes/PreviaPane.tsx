// Pestaña Previa del partido de la NFL (`panePrevia` del prototipo):
// predicciones, hacia dónde se inclina el mercado, cómo llegan, ataque contra
// defensa, bajas y dudas, los últimos enfrentamientos, Información y el botón
// «🔔 Seguir solo este partido».
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Kv } from '../../../../ui/v2/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import { FormDots } from '../../../match/previa/FormDots';
import { NFL_COL, type NflOddsDoc, type NflTeamRef, type NflTeamSeasonTotals } from '../../../../services/nfl/types';
import type { NflPaneProps } from '../ctx';
import {
  depthOf,
  findByName,
  formOf,
  injOf,
  initials,
  lastName,
  lineupOf,
  named,
  pct,
  perGame,
  recordOf,
  restDays,
  standingRow,
  type InjRow,
} from '../model';
import { useNflDoc, useNflPlayerSeasons } from '../useNflGame';
import { Face, GroupHead, Pc, Prob, Rank, Reason, TeamSides } from '../pieces/Bits';
import { NflPredictions } from '../pieces/NflPredictions';
import { useInjText } from '../pieces/injText';
import { InfoBlk, subOf } from './ResumenPane';
import { FollowGameCta } from '../../../avisos/GameBell';
import { MeetingLine, useMeetings } from './HistorialPane';
import { TablePath } from '../../../../ui/v2/TablePath';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { nflTablePath } from '../tablePath';

const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

/** Renglón de comparación (`.vs`): cifra del visitante, rótulo y cifra del local. */
function Vs({ label, left, right, first, big }: { label: string; left: React.ReactNode; right: React.ReactNode; first?: boolean; big?: boolean }) {
  const v = useV2();
  const cell = (x: React.ReactNode, end?: boolean) =>
    typeof x === 'string' || typeof x === 'number' ? (
      <Text style={[s.vsB, big && s.vsBig, { color: v.t1 }, end && { textAlign: 'right' }]}>{x}</Text>
    ) : (
      x
    );
  return (
    <View style={[s.vs, big && { marginTop: 4 }, first ? { borderTopWidth: 0 } : { borderTopColor: v.border2 }]}>
      <View style={s.vsL}>{cell(left)}</View>
      <Text style={[s.vsLabel, { color: v.t3 }]}>{label}</Text>
      <View style={s.vsR}>{cell(right, true)}</View>
    </View>
  );
}

export function PreviaPane(p: NflPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const injText = useInjText();
  const { view, standings, rows, teams } = p;
  const g = view.game;
  const L = view.L;
  const R = view.R;
  const dec = (x: number) => String(x).replace('.', t('nflm.decimal'));
  const ord = (n: number) => t('nflm.ord', { n });

  // ── Lecturas ──
  const odds = useNflDoc<NflOddsDoc>(`${NFL_COL.odds}/${view.id}`);
  const hh = useMeetings(p);
  const tdoc = (id: string) => teams?.teams[id] ?? null;
  const injs = useMemo(() => {
    const o: Record<string, ReturnType<typeof injOf>> = {};
    for (const id of [L.id, R.id]) o[id] = injOf(teams?.injuries[id], g, false);
    return o;
  }, [teams, g, L.id, R.id]);
  const pos = (id: string) => p.info(id).position;
  const qbOf = (id: string) => (teams ? lineupOf(depthOf(tdoc(id), injs[id], null, id, pos), injs[id], pos).qb : undefined);
  const qa = qbOf(L.id);
  const qh = qbOf(R.id);
  const qbs = useMemo(() => [qa ? p.info(qa).name : null, qh ? p.info(qh).name : null] as [string | null, string | null], [qa, qh, p.info]); // eslint-disable-line react-hooks/exhaustive-deps

  const outIds = useMemo(
    () => [L.id, R.id].flatMap(id => [...injs[id].out, ...injs[id].q, ...injs[id].il].map(x => x.pid)),
    [injs, L.id, R.id],
  );
  const seasons = useNflPlayerSeasons(outIds, g.season, !!teams);

  // ── Mercado ──
  const market = () => {
    const o = odds;
    if (!o || o.ph == null) return null;
    const ph = Math.round(o.ph);
    const fav = (o.spread ?? 0) > 0 ? L : R;
    const m = Math.abs(o.spread ?? 0);
    const sc = o.total && o.spread != null ? [Math.round((o.total + o.spread) / 2), Math.round((o.total - o.spread) / 2)] : null;
    const kvs: [string, React.ReactNode][] = [];
    if (o.spread != null) kvs.push([t('nflm.expectedEdge'), m ? t('nflm.edgeBy', { team: fav.shortName, n: dec(m) }) : t('nflm.even')]);
    if (o.total) {
      kvs.push([t('nflm.expectedPoints'), (
        <Text style={[s.kvB, { color: v.t1 }]}>
          {dec(o.total)}
          {p.rows.avgPoints != null && (
            <Text style={[s.kvSmall, { color: v.t3 }]}>{'  '}{t('nflm.leagueAvg', { n: dec(Math.round(p.rows.avgPoints * 10) / 10) })}</Text>
          )}
        </Text>
      )]);
    }
    if (sc) kvs.push([t('nflm.suggestedScore'), `${L.code} ${sc[0]} – ${sc[1]} ${R.code}`]);
    const qbList = named(o.qb);
    const qbCell = (team: NflTeamRef, end?: boolean) => {
      const r = qbList.find(q => findByName(tdoc(team.id), p.info, q.name));
      if (!r) return '—';
      return (
        <View style={end && { alignItems: 'flex-end' }}>
          <Text style={[s.vsB, s.vsBig, { color: v.t1 }]}>{Math.round(r.value)}</Text>
          <Text style={[s.small, { color: v.t3 }]}>{lastName(r.name)}</Text>
        </View>
      );
    };
    const td = (list: string[], team: NflTeamRef, col: string) =>
      named(list).map(({ name, value }) => {
        const pid = findByName(tdoc(team.id), p.info, name);
        return (
          <Pressable key={name} disabled={!pid} onPress={() => pid && p.openPlayer(pid)} style={s.nfm}>
            {pid ? (
              <Face info={p.info(pid)} size={32} />
            ) : (
              <View style={[s.nfa32, { backgroundColor: v.surface, borderColor: v.border }]}>
                <Text style={[s.nfaText, { color: v.t2 }]}>{initials(name)}</Text>
              </View>
            )}
            <View style={s.tx}>
              <Text numberOfLines={1} style={[s.nfmName, { color: v.t1 }]}>{name}</Text>
              <View style={[s.mt, { backgroundColor: v.surface }]}>
                <View style={{ width: `${value}%`, height: '100%', borderRadius: 3, backgroundColor: col }} />
              </View>
            </View>
            <Text style={[s.nfmV, { color: v.t1 }]}>{value}%</Text>
          </Pressable>
        );
      });
    return (
      <Blk title={t('nflm.leanTitle')}>
        <Prob a={`${100 - ph}%`} b={`${ph}%`} aSub={L.shortName} bSub={R.shortName} colL={p.colL} colR={p.colR} fa={100 - ph} fb={ph} />
        {kvs.length > 0 && (
          <View style={[s.kvs, { borderTopColor: v.border2 }]}>
            {kvs.map(([l, val], i) => <Kv key={l} first={i === 0} last={i === kvs.length - 1} label={l} value={val} />)}
          </View>
        )}
        {qbList.length > 0 && <Vs big label={t('nflm.expectedQbYards')} left={qbCell(L)} right={qbCell(R, true)} />}
        {o.tdAway.length + o.tdHome.length > 0 && (
          <>
            <Text style={[s.h3b, { color: v.t3, borderTopColor: v.border2 }]}>{t('nflm.tdCandidates')}</Text>
            {td(o.tdAway, L, p.colL)}
            {td(o.tdHome, R, p.colR)}
          </>
        )}
        <Text style={[s.cap, { color: v.t3 }]}>{t('nflm.marketCap')}</Text>
      </Blk>
    );
  };

  // ── Cómo llegan ──
  const ts = (id: string): NflTeamSeasonTotals | undefined => p.teamStats?.teams[id];
  const withRank = (text: string, n: number | undefined, end?: boolean, rankFirst?: boolean) => (
    <View style={[s.rkRow, end && { justifyContent: 'flex-end' }]}>
      {rankFirst && <Rank n={n} ord={n ? ord(n) : ''} />}
      <Text style={[s.vsB, { color: v.t1 }]}>{text}</Text>
      {!rankFirst && <Rank n={n} ord={n ? ord(n) : ''} />}
    </View>
  );
  const place = (id: string) => {
    const r = standingRow(standings, id);
    return r ? t('nflm.placeDiv', { n: ord(r.divisionRank), conf: r.conference, div: t(`nflm.div.${r.division}`, { defaultValue: r.division }) }) : '—';
  };
  const form = (id: string) => (
    <FormDots
      results={formOf(rows, id, g.timestamp).map(r => (r === 'g' ? 'W' : r === 'p' ? 'L' : 'D'))}
      letters={{ W: t('nflm.res.g'), L: t('nflm.res.p'), D: t('nflm.res.e') }}
    />
  );
  const rest = (id: string, end?: boolean) => {
    const d = restDays(rows, id, g);
    if (d == null) return '—';
    if (d >= 12) return t('nflm.restBye');
    if (d <= 5) return <Text style={[s.vsB, { color: v.amber }, end && { textAlign: 'right' }]}>{t('nflm.shortWeek', { count: d })}</Text>;
    return t('nflm.days', { count: d });
  };
  const tom = (id: string, end?: boolean) => {
    const x = ts(id);
    const d = (x?.tk ?? 0) - (x?.to ?? 0);
    return withRank(`${d > 0 ? '+' : ''}${d}`, x?.rk.tom, end);
  };
  const p3 = (id: string) => { const x = ts(id); return x?.a3 ? `${pct(x.m3, x.a3)}%` : '—'; };
  const rz = (id: string) => { const x = ts(id); return x?.ar ? `${pct(x.mr, x.ar)}%` : '—'; };
  const rowL = standingRow(standings, L.id);
  const rowR = standingRow(standings, R.id);

  // ── Su camino en la tabla ──
  const path = useMemo(() => nflTablePath(rows, standings, view.id, [L.id, R.id]), [rows, standings, view.id, L.id, R.id]);
  const pathTeam = (team: NflTeamRef, col: string) => ({
    abbr: team.code,
    name: team.shortName,
    logo: <TeamLogo logo={team.logo} size={18} />,
    color: col,
    pos: path?.pos[team.id] ?? [],
    sub: standingRow(standings, team.id)?.conference,
  });

  // ── Ataque contra defensa ──
  const mu = (off: NflTeamRef, def: NflTeamRef, i: number) => {
    const o = ts(off.id);
    const d = ts(def.id);
    if (!o || !d) return null;
    const row = (label: string, fo: 'pf' | 'pas' | 'rus', fd: 'pa' | 'pasA' | 'rusA', first?: boolean) => (
      <Vs
        first={first}
        label={label}
        left={withRank(f1(perGame(o, fo)), o.rk[fo])}
        right={withRank(f1(perGame(d, fd)), d.rk[fd], true, true)}
      />
    );
    return (
      <View key={off.id} style={i > 0 && [s.nfmu2, { borderTopColor: v.border }]}>
        <TeamSides
          L={off}
          R={def}
          size={11.5}
          prefix={[t('nflm.offenseOf', { team: off.shortName }), t('nflm.defenseOf', { team: def.shortName })]}
          style={{ marginBottom: 4 }}
        />
        {row(t('nflm.ppg'), 'pf', 'pa', true)}
        {row(t('nflm.passYpg'), 'pas', 'pasA')}
        {row(t('nflm.rushYpg'), 'rus', 'rusA')}
      </View>
    );
  };
  const mus = [mu(L, R, 0), mu(R, L, 1)].filter(Boolean);

  // ── Bajas y dudas ──
  const weight = (pid: string) => {
    const x = seasons?.get(pid)?.totals ?? {};
    return (x.pa || 0) * 0.5 + (x.rn || 0) + (x.ct || 0) + (x.tk || 0) + (x.gp || 0);
  };
  const absSide = (team: NflTeamRef) => {
    const i = injs[team.id];
    const l = [...i.out, ...i.q, ...i.il].filter(x => weight(x.pid) > 0).sort((a, b) => weight(b.pid) - weight(a.pid)).slice(0, 3);
    const reason = (x: InjRow) => {
      const { label, why } = injText(x);
      return `${x.label === 'il' ? t('nflm.injuredShort') : label}${why ? ` · ${why}` : ''}`;
    };
    return (
      <React.Fragment key={team.id}>
        <GroupHead logo={team.logo} label={team.shortName} />
        {l.length ? (
          l.map((x, n) => {
            const info = p.info(x.pid);
            return (
              <Pressable
                key={x.pid}
                onPress={() => p.openPlayer(x.pid)}
                accessibilityRole="button"
                style={[s.nfr, n === 0 ? { borderTopWidth: 0 } : { borderTopColor: v.border2 }]}
              >
                <Face info={info} dim />
                <View style={s.tx}>
                  <Text numberOfLines={2} style={[s.nfrName, { color: v.t1 }]}>{info.name}</Text>
                  <Text numberOfLines={1} style={[s.nfrSub, { color: v.t3 }]}>{subOf(info, t) || '—'}</Text>
                </View>
                <Reason text={reason(x)} kind={x.kind === 'q' ? 'dbt' : undefined} />
              </Pressable>
            );
          })
        ) : (
          <Text style={[s.nfe0, { color: v.t3 }]}>{t('nflm.noAbsences')}</Text>
        )}
      </React.Fragment>
    );
  };

  return (
    <>
      <NflPredictions
        gameId={view.id}
        league="NFL"
        L={L}
        R={R}
        homeWinPct={odds?.ph ?? null}
        total={odds?.total ?? null}
        qbs={qbs}
      />
      {market()}
      <Blk title={t('nflm.howTitle')}>
        <TeamSides L={L} R={R} />
        <Vs first label={t('nflm.record')} left={recordOf(standings, L.id)} right={recordOf(standings, R.id)} />
        <Vs label={t('nflm.divPlace')} left={place(L.id)} right={place(R.id)} />
        <Vs label={t('nflm.last5')} left={form(L.id)} right={<View style={{ alignItems: 'flex-end' }}>{form(R.id)}</View>} />
        <Vs label={t('nflm.awayHome')} left={rowL?.road || '—'} right={rowR?.home || '—'} />
        <Vs label={t('nflm.rest')} left={rest(L.id)} right={rest(R.id, true)} />
        <Vs label={t('nflm.turnoverDiff')} left={tom(L.id)} right={tom(R.id, true)} />
        <Vs label={t('nflm.thirdDown')} left={p3(L.id)} right={p3(R.id)} />
        <Vs label={t('nflm.redZone')} left={rz(L.id)} right={rz(R.id)} />
        <Text style={[s.cap, { color: v.t3 }]}>{t('nflm.howCap')}</Text>
      </Blk>
      {path && (
        <TablePath
          teams={[pathTeam(L, p.colL), pathTeam(R, p.colR)]}
          rounds={path.rounds}
          n={16}
          marks={[1, 7, 16]}
          unit={n => t('tp.week', { n })}
          short={n => t('tp.weekShort', { n })}
          caption={t('tp.nflCap')}
        />
      )}
      {mus.length > 0 && (
        <Blk title={t('nflm.matchupTitle')}>
          {mus}
          <Text style={[s.cap, { color: v.t3 }]}>{t('nflm.matchupCap')}</Text>
        </Blk>
      )}
      {!!teams && (
        <Pc title={t('nflm.absencesTitle')} go={{ label: t('nflm.fullReport'), onPress: () => p.goTab('alin') }}>
          {absSide(L)}
          {absSide(R)}
        </Pc>
      )}
      {!!hh && hh.length > 0 && (
        <Blk title={t('nflm.lastMeetings')}>
          {hh.slice(0, 3).map((m, i) => <MeetingLine key={`${m.date}${i}`} p={p} m={m} first={i === 0} />)}
          <Pressable onPress={() => p.goTab('h2h')} accessibilityRole="button" style={[s.more, { borderTopColor: v.border2 }]}>
            <Text style={[s.moreText, { color: v.accent }]}>{t('nflm.seeHistory')}</Text>
          </Pressable>
        </Blk>
      )}
      <InfoBlk view={view} comp={p.comp} startText={p.startText} />
      <FollowGameCta on={p.bellOn} onPress={p.onBell} />
    </>
  );
}

const s = StyleSheet.create({
  vs: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1 },
  vsL: { flex: 1, alignItems: 'flex-start' },
  vsR: { flex: 1, alignItems: 'flex-end' },
  vsB: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5), fontVariant: ['tabular-nums'] },
  vsBig: { fontSize: 16, lineHeight: lh(16) },
  vsLabel: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), textAlign: 'center' },
  small: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  rkRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kvs: { marginTop: 12, borderTopWidth: 1, paddingTop: 8 },
  kvB: { fontSize: 13, fontWeight: '600', lineHeight: lh(13), textAlign: 'right' },
  kvSmall: { fontSize: 11, fontWeight: '600', lineHeight: lh(11) },
  h3b: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.77, textTransform: 'uppercase', marginTop: 14, marginBottom: 8, paddingTop: 12, borderTopWidth: 1 },
  nfm: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  nfa32: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  nfaText: { fontSize: 10, fontWeight: '800', lineHeight: 12 },
  tx: { flex: 1, minWidth: 0 },
  nfmName: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  mt: { height: 5, borderRadius: 3, marginTop: 5, overflow: 'hidden' },
  nfmV: { fontSize: 14, fontWeight: '800', lineHeight: lh(14), minWidth: 38, textAlign: 'right', fontVariant: ['tabular-nums'] },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
  nfmu2: { marginTop: 14, paddingTop: 14, borderTopWidth: 1 },
  nfr: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 14, borderTopWidth: 1 },
  nfrName: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  nfrSub: { fontSize: 11, lineHeight: lh(11) },
  nfe0: { fontSize: 12, lineHeight: lh(12), paddingVertical: 8, paddingHorizontal: 14 },
  more: { marginTop: 8, paddingTop: 10, paddingHorizontal: 14, borderTopWidth: 1, alignItems: 'center' },
  moreText: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), textAlign: 'center' },
});
