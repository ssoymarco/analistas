/**
 * baseball/standings.ts — standings computed from the games (no provider call).
 *
 * The provider's standings come in zeros (MLB 2026, LMP) or don't exist (LMB), so every table is built here from the
 * season index, the same way the prototype does (bb.js › stand / seeds / vuelta / general):
 *   MLB  six divisions and, per league, the six postseason seeds (three division champions, then three wild cards).
 *   LMB  zones Norte and Sur; the first six of each make the postseason.
 *   LMP  (verified with the league's official table, prototype commit 3d4e4ee) two halves split by DATE (the second
 *        starts on the season's cut date, LMP_HALF2); each half gives points by place: 10, 9, 8, 7, 6, 5.5, 5, 4.5, 4,
 *        3.5, also while it is being played («si terminara hoy»). The points table adds both halves; the eight with
 *        most points make the playoffs (1-8, 2-7, 3-6, 4-5; Primera ronda, Semifinal, Serie Final, all best of 7,
 *        the better seed opens at home). Ties inside a half: percentage, games between them, runs scored over
 *        allowed. Points table: points, then the same over the whole regular season.
 * MLB and LMB order: winning percentage, then run difference.
 */

import {
  BB_COL,
  BB_KIND_LABEL,
  bbSeasonKey,
  bbSeasonLabel,
  parseIndexGame,
  type BbBracketRound,
  type BbBracketSeries,
  type BbIndexGameTuple,
  type BbKind,
  type BbPlayoffs,
  type BbSeasonIndexDoc,
  type BbStandingRow,
  type BbStandingsDoc,
  type BbStandingsGroup,
} from '../shared/baseball/model';
import { bbTeamInfo, MLB_DIVISIONS } from '../shared/baseball/teams';
import { BB_LEAGUE_CONFIG, bbLgOf } from './leagues';
import { meta, type BbStore, type BbWrite, type DocData } from './store';

/** LMP points per place at the end of each half (1st … 10th), verified with the league. */
export const LMP_POINTS = [10, 9, 8, 7, 6, 5.5, 5, 4.5, 4, 3.5];

/** LMP: when the second half starts, per provider season. Must be added every season (the provider has no halves). */
export const LMP_HALF2: Record<string, string> = {
  '2026': '2026-11-24T12:00:00Z', // the first half closed on 22-nov-2026
};

interface Acc extends Omit<BbStandingRow, 'rank' | 'pct' | 'gb' | 'streak' | 'last10'> { res: string[] }

const blankAcc = (teamId: string): Acc => ({
  teamId, won: 0, lost: 0, runsFor: 0, runsAgainst: 0, homeWon: 0, homeLost: 0, awayWon: 0, awayLost: 0, res: [],
});

function finish(a: Acc): BbStandingRow {
  const n = a.won + a.lost;
  const last = a.res[a.res.length - 1];
  let k = 0;
  for (let i = a.res.length - 1; i >= 0 && a.res[i] === last; i--) k++;
  const { res, ...rest } = a;
  return {
    ...rest, rank: 0, pct: n ? Math.round((a.won / n) * 1000) / 1000 : 0, gb: 0,
    streak: last ? `${last === 'g' ? 'G' : 'P'}${k}` : '', last10: res.slice(-10).join(''),
  };
}

const byPct = (a: BbStandingRow, b: BbStandingRow) =>
  b.pct - a.pct || (b.runsFor - b.runsAgainst) - (a.runsFor - a.runsAgainst) || b.won - a.won;

const gbOf = (a: BbStandingRow, lead: BbStandingRow) => ((lead.won - a.won) + (a.lost - lead.lost)) / 2;

function ranked(rows: BbStandingRow[], ref?: (r: BbStandingRow, i: number) => BbStandingRow): BbStandingRow[] {
  const out = rows.map(r => ({ ...r })).sort(byPct);
  out.forEach((r, i) => { r.rank = i + 1; r.gb = gbOf(r, ref ? ref(r, i) : out[0]); });
  return out;
}

const isRegularFinal = (g: BbIndexGameTuple) => g.kind === 'r' && g.st === 'FT' && g.as != null && g.hs != null && g.as !== g.hs;

/** Rows of these games (regular-season finals only), per team. */
function accumulate(games: BbIndexGameTuple[], teams: string[]): Map<string, Acc> {
  const acc = new Map(teams.map(t => [t, blankAcc(t)]));
  for (const g of games) {
    if (!isRegularFinal(g)) continue;
    for (const [me, home] of [[g.home, true], [g.away, false]] as const) {
      const s = acc.get(me);
      if (!s) continue;
      const my = (home ? g.hs : g.as)!;
      const th = (home ? g.as : g.hs)!;
      const w = my > th;
      if (w) s.won++; else s.lost++;
      s.runsFor += my; s.runsAgainst += th;
      if (home) { if (w) s.homeWon++; else s.homeLost++; } else if (w) s.awayWon++; else s.awayLost++;
      s.res.push(w ? 'g' : 'p');
    }
  }
  return acc;
}

const rawPct = (r: BbStandingRow) => (r.won + r.lost ? r.won / (r.won + r.lost) : 0);

/** LMP order (bb.js › byV): percentage, games between them, runs scored over allowed. */
function byV(games: BbIndexGameTuple[]) {
  const h2h = (a: string, b: string) => {
    let d = 0;
    for (const g of games) {
      if (!isRegularFinal(g) || !((g.home === a && g.away === b) || (g.home === b && g.away === a))) continue;
      const w = g.hs! > g.as! ? g.home : g.away;
      d += w === a ? 1 : -1;
    }
    return d;
  };
  return (a: BbStandingRow, b: BbStandingRow) => rawPct(b) - rawPct(a) || h2h(b.teamId, a.teamId)
    || b.runsFor / (b.runsAgainst || 1) - a.runsFor / (a.runsAgainst || 1);
}

function rankWith(rows: BbStandingRow[], cmp: (a: BbStandingRow, b: BbStandingRow) => number): BbStandingRow[] {
  const out = rows.map(r => ({ ...r })).sort(cmp);
  out.forEach((r, i) => { r.rank = i + 1; r.gb = gbOf(r, out[0]); });
  return out;
}

const OPEN = (st: string) => st === 'NS' || /^IN/.test(st) || st === 'INTR' || st === 'POST';

export function computeStandings(index: BbSeasonIndexDoc, nowSec = Math.floor(Date.now() / 1000)): BbStandingsDoc | null {
  const lg = bbLgOf(index.leagueId);
  if (lg === 'mlbst') return null;
  const games = index.games.map(parseIndexGame).sort((a, b) => a.ts - b.ts || Number(a.id) - Number(b.id));
  const teamIds = [...new Set(index.teams.map(t => t.split(',')[0]))].filter(id => !bbTeamInfo(lg, id).allStar);
  const reg = games.filter(g => g.kind === 'r' && g.st !== 'CANC' && teamIds.includes(g.home) && teamIds.includes(g.away));
  const rows = [...accumulate(games, teamIds).values()].map(finish);
  const groups: BbStandingsGroup[] = [];
  const doc: BbStandingsDoc = {
    leagueId: index.leagueId, season: index.season, seasonLabel: bbSeasonLabel(index.leagueId, index.season), groups,
    played: reg.filter(isRegularFinal).length, scheduled: reg.filter(g => g.st !== 'ABD').length,
  };

  if (lg === 'mlb') {
    for (const conf of ['LA', 'LN']) {
      const inConf = rows.filter(r => bbTeamInfo(lg, r.teamId).conf === conf);
      const champs: BbStandingRow[] = [];
      for (const [c, div] of MLB_DIVISIONS.filter(d => d[0] === conf)) {
        const list = ranked(inConf.filter(r => bbTeamInfo(lg, r.teamId).div === div));
        if (list[0]) { list[0].divLeader = true; champs.push(list[0]); }
        groups.push({ name: `${c} ${div}`, kind: 'division', rows: list });
      }
      const ch = [...champs].sort(byPct);
      const rest = ranked(inConf.filter(r => !ch.some(c => c.teamId === r.teamId)));
      const order = [...ch.map(c => ({ ...c })), ...rest];
      order.forEach((r, i) => { r.rank = i + 1; if (i < 6) r.seed = i + 1; else delete r.seed; });
      // «JD» of the wild-card race: against the last wild card (6th seed).
      const cut = order[5];
      order.forEach((r, i) => { r.gb = i < 3 || !cut ? 0 : gbOf(r, cut); });
      groups.push({ name: conf === 'LA' ? 'Liga Americana' : 'Liga Nacional', kind: 'league', rows: order, cut: 6 });
    }
    return doc;
  }
  if (lg === 'lmb') {
    for (const zone of ['Norte', 'Sur']) {
      const list = ranked(rows.filter(r => bbTeamInfo(lg, r.teamId).conf === zone));
      list.forEach((r, i) => { if (i < 6) r.seed = i + 1; });
      groups.push({ name: `Zona ${zone}`, kind: 'zone', rows: list, cut: 6 });
    }
    return doc;
  }

  // LMP: halves by date, points by place (also while a half is played), points table, playoffs.
  const cutIso = LMP_HALF2[index.season];
  const cut = cutIso ? Math.floor(Date.parse(cutIso) / 1000) : null;
  doc.half2From = cut;
  doc.pointsByPlace = LMP_POINTS;
  const halves = cut == null ? [] : ([[0, cut], [cut, null]] as Array<[number, number | null]>).map(([from, to], v) => {
    const mine = reg.filter(g => g.ts >= from && (to == null || g.ts < to));
    const finals = mine.filter(isRegularFinal);
    const list = rankWith([...accumulate(finals, teamIds).values()].map(finish), byV(finals));
    const started = finals.length > 0;
    const over = started && !mine.some(g => OPEN(g.st) && !(g.ts < nowSec - 86_400 && g.st === 'POST'));
    list.forEach((r, i) => { r.points = started ? LMP_POINTS[i] ?? 0 : undefined; if (!started) delete r.points; });
    const group: BbStandingsGroup = {
      name: v === 0 ? 'Primera vuelta' : 'Segunda vuelta', kind: v === 0 ? 'half1' : 'half2', rows: list,
      from: v === 0 ? (mine[0]?.ts ?? from) : from, to, started, over,
    };
    return group;
  });
  const ptsOf = (h: BbStandingsGroup | undefined, id: string) => (h?.started ? h.rows.find(r => r.teamId === id)?.points ?? null : null);
  const allFinals = reg.filter(isRegularFinal);
  const table = rows.map(r => {
    const p1 = ptsOf(halves[0], r.teamId);
    const p2 = ptsOf(halves[1], r.teamId);
    return { ...r, points1: p1, points2: p2, points: (p1 ?? 0) + (p2 ?? 0) };
  });
  const v = byV(allFinals);
  table.sort((a, b) => b.points - a.points || v(a, b));
  table.forEach((r, i) => { r.rank = i + 1; r.gb = gbOf(r, table[0]); if (i < 8) r.seed = i + 1; });
  groups.push({ name: 'Puntos', kind: 'points', rows: table, cut: 8 }, ...halves);
  doc.playoffs = lmpPlayoffs(index, games, table);
  return doc;
}

const LMP_ROUNDS: BbKind[] = ['q1', 'q2', 'q3'];

/** «Playoffs» of the LMP: the real series once they exist, else the matchups if the season ended today. */
export function lmpPlayoffs(index: BbSeasonIndexDoc, games: BbIndexGameTuple[], table: BbStandingRow[]): BbPlayoffs {
  const seedOf = new Map(table.map((r, i) => [r.teamId, i + 1]));
  const ptsOf = new Map(table.map(r => [r.teamId, r.points ?? 0]));
  const byId = new Map(games.map(g => [g.id, g]));
  const real = index.series.map(s => s.split(':')).filter(p => LMP_ROUNDS.includes(p[0] as BbKind));
  const pair = (a: string, b: string): BbBracketSeries => {
    const [A, B] = [a, b].sort((x, y) => (seedOf.get(x) ?? 99) - (seedOf.get(y) ?? 99));
    return { seedA: seedOf.get(A) ?? 0, teamA: A, seedB: seedOf.get(B) ?? 0, teamB: B, pointsA: ptsOf.get(A), pointsB: ptsOf.get(B) };
  };
  if (!real.length) {
    const s = (n: number) => table[n - 1]?.teamId;
    const series = [[1, 8], [2, 7], [3, 6], [4, 5]].filter(([a, b]) => s(a) && s(b)).map(([a, b]) => pair(s(a)!, s(b)!));
    return { projected: true, rounds: [{ kind: 'q1', label: BB_KIND_LABEL.q1, best: 7, series }] };
  }
  const rounds: BbBracketRound[] = [];
  let champion: string | undefined;
  for (const kind of LMP_ROUNDS) {
    const list = real.filter(p => p[0] === kind).map(p => {
      const ids = p[2].split(' ');
      const first = byId.get(ids[0]);
      if (!first) return null;
      const sr = { ...pair(first.home, first.away), games: ids, winsA: 0, winsB: 0 };
      for (const id of ids) {
        const g = byId.get(id);
        if (!g || g.st !== 'FT' || g.as == null || g.hs == null || g.as === g.hs) continue;
        const w = g.hs > g.as ? g.home : g.away;
        if (w === sr.teamA) sr.winsA++; else if (w === sr.teamB) sr.winsB++;
      }
      const win = sr.winsA >= 4 ? sr.teamA : sr.winsB >= 4 ? sr.teamB : undefined;
      return win ? { ...sr, winner: win } : sr;
    }).filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => a.seedA - b.seedA);
    if (!list.length) continue;
    rounds.push({ kind, label: BB_KIND_LABEL[kind], best: 7, series: list });
    if (kind === 'q3') champion = list[0].winner;
  }
  return { projected: false, rounds, ...(champion ? { champion } : {}) };
}

/** Standings of the dirty league-seasons (or `keys`): reads the season index, writes bb_standings. No calls. */
export async function syncStandings(store: BbStore, opts: { keys?: string[] } = {}): Promise<{ written: string[] }> {
  const dirtyDoc = await store.get(meta('standingsDirty'));
  const keys = opts.keys ?? ((dirtyDoc?.keys as string[] | undefined) ?? []);
  const written: string[] = [];
  const writes: BbWrite[] = [];
  for (const key of keys) {
    const [leagueId] = key.split('_');
    if (!BB_LEAGUE_CONFIG[leagueId]?.standings) continue;
    const index = (await store.get(`${BB_COL.seasonIndex}/${key}`)) as unknown as BbSeasonIndexDoc | null;
    if (!index?.games) continue;
    const doc = computeStandings(index, Math.floor(store.now() / 1000));
    if (!doc) continue;
    writes.push({ path: `${BB_COL.standings}/${bbSeasonKey(doc.leagueId, doc.season)}`, data: doc as unknown as DocData, replace: true });
    written.push(key);
  }
  await store.set(writes);
  if (!opts.keys && keys.length) {
    // Keys added while this ran stay for the next run.
    const now = ((await store.get(meta('standingsDirty')))?.keys as string[] | undefined) ?? [];
    await store.set([{ path: meta('standingsDirty'), data: { keys: now.filter(k => !keys.includes(k)) }, replace: true }]);
  }
  return { written };
}
