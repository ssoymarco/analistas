// Pestaña Previa del partido de básquetbol (`panePrevia` del prototipo):
// predicciones, hacia dónde se inclina el mercado, cómo llegan los dos, el
// quinteto probable en la cancha, los últimos enfrentamientos, Información y
// «🔔 Seguir solo este partido».
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Kv, Sides } from '../../../../ui/v2/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import { scoreFont } from '../../../../theme/fonts';
import { FormDots } from '../../../match/previa/FormDots';
import {
  BK_COL,
  readPlayerGame,
  type BkGameDetailDoc,
  type BkPlayerLine,
  type BkPlayerSeasonDoc,
  type BkStandingRow,
} from '../../../../services/basketball/types';
import type { BkPaneProps } from '../ctx';
import { confOf, fiveOf, lastFinalOf, leagueAvgTotal, restDays, results, standingRow, type Pos } from '../model';
import { useBkDocs, useBkH2H, useBkLeaders, useBkOdds, useBkPlayerSeasons, useBkPositions } from '../useBkGame';
import { InfoBlk, VsRow } from '../pieces/Bits';
import { BkPredictions } from '../pieces/BkPredictions';
import { Court, type CourtPlayer } from '../pieces/Court';
import { H2HLine } from '../pieces/Rows';
import { asTeam } from './ResumenPane';
import { playedBetween } from './HistorialPane';
import { FollowGameCta } from '../../../avisos/GameBell';
import { TablePath } from '../../../../ui/v2/TablePath';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { bkTablePath } from '../tablePath';
import type { BkTeamRef } from '../../../../services/basketball/types';

const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const LETTERS = { W: 'G', D: 'E', L: 'P' } as const;

/** Promedios de la temporada regular de un jugador. */
function seasonAvg(doc: BkPlayerSeasonDoc | undefined) {
  if (!doc) return null;
  const games = Object.values(doc.games).map(readPlayerGame).filter(g => g.phase === 'regular');
  if (!games.length) return null;
  const n = games.length;
  const s = (f: (g: (typeof games)[number]) => number) => games.reduce((a, g) => a + f(g), 0) / n;
  return { pts: s(g => g.pts), reb: s(g => g.reb), ast: s(g => g.ast) };
}

export function PreviaPane(p: BkPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const { view, standings, rows } = p;
  const g = view.game;
  const L = view.L;
  const R = view.R;

  // ── Lecturas ──
  const odds = useBkOdds(view.id, true);
  const leaders = useBkLeaders(g.leagueId, g.season, true);
  const h2h = useBkH2H(L.id, R.id, true);
  const lastL = lastFinalOf(rows, L.id, g.timestamp);
  const lastR = lastFinalOf(rows, R.id, g.timestamp);
  const detPaths = lastL && lastR ? [`${BK_COL.details}/${lastL.id}`, `${BK_COL.details}/${lastR.id}`] : [];
  const dets = useBkDocs<BkGameDetailDoc>(detPaths);
  const dL = lastL ? dets?.[`${BK_COL.details}/${lastL.id}`] : null;
  const dR = lastR ? dets?.[`${BK_COL.details}/${lastR.id}`] : null;
  const posOf = useBkPositions([L.id, R.id], !!(dL && dR));
  const pos = (id: string): Pos => posOf?.(id) ?? null;
  const fives = useMemo(() => {
    if (!dL || !dR || !lastL || !lastR) return null;
    const sideL = lastL.homeId === L.id ? 'home' : 'away';
    const sideR = lastR.homeId === R.id ? 'home' : 'away';
    return { l: fiveOf(dL, sideL, pos).list, r: fiveOf(dR, sideR, pos).list };
  }, [dL, dR, lastL, lastR, L.id, R.id, posOf]); // eslint-disable-line react-hooks/exhaustive-deps
  const seasons = useBkPlayerSeasons(fives ? [...fives.l, ...fives.r].map(x => x.id) : [], g.leagueId, g.season, !!fives);

  // ── Predicciones ──
  const latest = odds?.latest ?? null;
  const top = (teamId: string) => {
    const r = leaders?.pts.find(x => x.teamId === teamId);
    // Los líderes ya traen el nombre corto («L. Doncic»); las iniciales salen de él.
    return r ? { name: r.name, fullName: r.name } : null;
  };
  const scorers = useMemo(() => [top(L.id), top(R.id)] as const, [leaders, L.id, R.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Mercado ──
  const avg = leagueAvgTotal(standings);
  const ph = latest ? Math.round(latest.homeWinPct) : 0;
  const move = odds ? Math.round(odds.latest.homeWinPct - odds.first.homeWinPct) : 0;

  // ── Cómo llegan ──
  const rowL = standingRow(standings, L.id);
  const rowR = standingRow(standings, R.id);

  // ── Su camino en la tabla ──
  const path = useMemo(() => bkTablePath(rows, standings, g.timestamp, [L.id, R.id]), [rows, standings, g.timestamp, L.id, R.id]);
  const pathTeam = (team: BkTeamRef, col: string) => {
    const conf = confOf(standings, team.id);
    return {
      abbr: team.code,
      name: team.shortName,
      logo: <TeamLogo logo={team.logo} size={18} />,
      color: col,
      pos: path?.pos[team.id] ?? [],
      sub: conf ? (/west/i.test(conf.name) ? t('bkm.west') : /east/i.test(conf.name) ? t('bkm.east') : undefined) : undefined,
    };
  };
  const rec = (r: BkStandingRow | null, id: string) => {
    if (r) return `${r.won}-${r.lost}`;
    const res = results(rows, id);
    return `${res.filter(Boolean).length}-${res.filter(x => !x).length}`;
  };
  const place = (id: string) => {
    const c = confOf(standings, id);
    const r = c?.rows.find(x => x.teamId === id);
    if (!c || !r) return '—';
    const conf = c.kind === 'conference' ? (/west/i.test(c.name) ? t('bkm.west') : t('bkm.east')) : '';
    return conf ? t('bkm.placeConf', { n: r.position, conf }) : t('bkm.place', { n: r.position });
  };
  const form = (id: string) => (
    <FormDots results={results(rows, id).slice(-5).map(w => (w ? 'W' : 'L'))} letters={LETTERS} />
  );
  const rest = (id: string) => {
    const d = restDays(rows, id, g);
    if (d == null) return '—';
    if (d <= 0) return <Text style={[s.vsB, { color: v.amber }]}>{t('bkm.playedYesterday')}</Text>;
    return t('bkm.restDays', { count: d });
  };
  const per = (r: BkStandingRow | null, f: 'pointsFor' | 'pointsAgainst') => (r && r.played ? f1(r[f] / r.played) : '—');
  const trends: { team: string; text: string }[] = [];
  for (const [team, r] of [[L, rowL], [R, rowR]] as const) {
    const m = r?.streak?.match(/^([GP])(\d+)$/);
    if (m && Number(m[2]) >= 3) trends.push({ team: team.shortName, text: t(m[1] === 'G' ? 'bkm.trendWins' : 'bkm.trendLosses', { n: m[2] }) });
  }
  const homeRes = results(rows, R.id, 'home');
  if (homeRes.length >= 5) trends.push({ team: R.shortName, text: t('bkm.trendHome', { n: homeRes.slice(-5).filter(Boolean).length }) });
  const awayRes = results(rows, L.id, 'away');
  if (awayRes.length >= 5) trends.push({ team: L.shortName, text: t('bkm.trendAway', { n: awayRes.slice(-5).filter(Boolean).length }) });

  // ── Cancha ──
  const toCourt = (x: BkPlayerLine): CourtPlayer => {
    const a = seasonAvg(seasons?.get(x.id));
    return {
      id: x.id,
      fullName: x.fullName,
      name: x.name,
      value: a ? f1(a.pts) : '–',
      sub: a ? t('bkm.rebAst', { reb: f1(a.reb), ast: f1(a.ast) }) : '',
    };
  };

  const played = playedBetween(p, h2h).reverse().slice(0, 3);
  const inSeason = new Set(rows.map(r => r.id));

  return (
    <>
      <BkPredictions
        gameId={view.id}
        league={g.league}
        L={L}
        R={R}
        homeWinPct={latest ? latest.homeWinPct : null}
        total={latest?.total ?? null}
        scorers={scorers as any}
      />
      {!!latest && (
        <Blk title={t('bkm.leanTitle')}>
          <View style={s.prob}>
            <View style={s.nums}>
              <View>
                <Text style={[scoreFont(22, '800'), { color: v.t1 }]}>{100 - ph}%</Text>
                <Text style={[s.numSmall, { color: v.t3 }]}>{L.shortName}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[scoreFont(22, '800'), { color: v.t1 }]}>{ph}%</Text>
                <Text style={[s.numSmall, { color: v.t3 }]}>{R.shortName}</Text>
              </View>
            </View>
            <View style={s.trk}>
              <View style={{ flex: 100 - ph, backgroundColor: p.colL }} />
              <View style={{ flex: ph, backgroundColor: p.colR }} />
            </View>
          </View>
          <View style={[s.kvs, { borderTopColor: v.border2 }]}>
            {(() => {
              const items: [string, React.ReactNode][] = [];
              if (latest.spread) items.push([t('bkm.expectedEdge'), t('bkm.edgeBy', { team: (latest.spread < 0 ? R : L).shortName, n: Math.abs(latest.spread) })]);
              if (move) items.push([t('bkm.marketMove'), t('bkm.moveBy', { team: (move > 0 ? R : L).shortName, n: Math.abs(move) })]);
              if (latest.total) {
                items.push([t('bkm.expectedPoints'), (
                  <Text style={[s.kvB, { color: v.t1 }]}>
                    {Math.round(latest.total)}
                    {avg != null && <Text style={[s.kvSmall, { color: v.t3 }]}>  {t('bkm.leagueAvg', { n: Math.round(avg) })}</Text>}
                  </Text>
                )]);
              }
              return items.map(([l, val], i) => <Kv key={l} first={i === 0} last={i === items.length - 1} label={l} value={val} />);
            })()}
          </View>
          <Text style={[s.cap, { color: v.t3 }]}>
            {latest.total && avg != null
              ? `${t(latest.total > avg + 5 ? 'bkm.capHigh' : latest.total < avg - 5 ? 'bkm.capLow' : 'bkm.capAvg')} `
              : ''}
            {t('bkm.capMarket')}
          </Text>
        </Blk>
      )}
      <Blk title={t('bkm.howTitle')}>
        <Sides home={asTeam(L)} away={asTeam(R)} />
        <VsRow label={t('bkm.record')} left={rec(rowL, L.id)} right={rec(rowR, R.id)} />
        <VsRow label={t('bkm.confPlace')} left={place(L.id)} right={place(R.id)} />
        <VsRow label={t('bkm.last5')} left={form(L.id)} right={form(R.id)} />
        <VsRow
          label={t('bkm.awayHome')}
          left={rowL ? `${rowL.away[0]}-${rowL.away[1]}` : '—'}
          right={rowR ? `${rowR.home[0]}-${rowR.home[1]}` : '—'}
        />
        <VsRow label={t('bkm.rest')} left={rest(L.id)} right={rest(R.id)} />
        <VsRow label={t('bkm.ppg')} left={per(rowL, 'pointsFor')} right={per(rowR, 'pointsFor')} />
        <VsRow label={t('bkm.papg')} left={per(rowL, 'pointsAgainst')} right={per(rowR, 'pointsAgainst')} />
        {trends.length > 0 && (
          <View style={[s.tr, { borderTopColor: v.border2 }]}>
            {trends.slice(0, 3).map((x, i) => (
              <Text key={i} style={[s.li, { color: v.t2 }]}>
                <Text style={{ color: v.t1, fontWeight: '700' }}>{x.team}</Text> {x.text}
              </Text>
            ))}
          </View>
        )}
      </Blk>
      {path && (
        <TablePath
          teams={[pathTeam(L, p.colL), pathTeam(R, p.colR)]}
          rounds={path.rounds}
          n={path.n}
          marks={[1, 6, 10, path.n]}
          unit={n => t('tp.week', { n })}
          short={n => t('tp.weekShort', { n })}
          caption={t('tp.bkCap')}
        />
      )}
      {!!fives && !!lastL && !!lastR && (
        <Court
          title={t('bkm.courtProbable')}
          caption={t('bkm.courtCapProb', { left: L.shortName, dl: p.dateShort(lastL.timestamp), right: R.shortName, dr: p.dateShort(lastR.timestamp) })}
          L={L}
          R={R}
          left={fives.l.map(toCourt)}
          right={fives.r.map(toCourt)}
          colL={p.rawL}
          colR={p.rawR}
          onPlayer={p.openPlayer}
        />
      )}
      {played.length > 0 && (
        <Blk title={t('bkm.lastMeetings')}>
          {played.map((x, i) => (
            <H2HLine
              key={x.id}
              item={x}
              first={i === 0}
              date={p.dateLong(x.ts)}
              time={p.timeOf(x.ts)}
              onOpen={inSeason.has(x.id) ? () => p.openGame(x.id) : undefined}
            />
          ))}
        </Blk>
      )}
      <InfoBlk view={view} comp={p.comp} dateLong={p.dateLong} timeOf={p.timeOf} />
      <FollowGameCta on={p.bellOn} onPress={p.onBell} />
    </>
  );
}


const s = StyleSheet.create({
  prob: { gap: 8 },
  nums: { flexDirection: 'row', justifyContent: 'space-between' },
  numSmall: { fontSize: 11, fontWeight: '600', lineHeight: lh(11) },
  trk: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  kvs: { marginTop: 12, borderTopWidth: 1, paddingTop: 8 },
  kvB: { fontSize: 13, fontWeight: '600', lineHeight: lh(13), textAlign: 'right' },
  kvSmall: { fontSize: 11, fontWeight: '600', lineHeight: lh(11) },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
  vsB: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5) },
  tr: { marginTop: 8, paddingTop: 10, borderTopWidth: 1, gap: 6 },
  li: { fontSize: 12.5, lineHeight: lh(12.5) },
});
