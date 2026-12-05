/**
 * baseball/standings.ts — standings computed from the games (no provider call).
 *
 * The provider's standings come in zeros (LMP) or don't exist (LMB), so every table is built here from the
 * season index, the same way the prototype does (bb.js › stand / seeds):
 *   MLB  six divisions and, per league, the six postseason seeds (three division champions, then three wild cards).
 *   LMB  zones Norte and Sur; the first six of each make the postseason (prototype).
 *   LMP  general table, first half and second half (each team's first 34 games / the rest), and the points table:
 *        at the end of each half every team gets points by its place; the eight with most points make the
 *        playoffs. The points per place are our own config (LMP_POINTS) and must be confirmed by the owner.
 * Order: winning percentage, then run difference.
 */

import {
  BB_COL,
  bbSeasonKey,
  parseIndexGame,
  type BbIndexGameTuple,
  type BbSeasonIndexDoc,
  type BbStandingRow,
  type BbStandingsDoc,
  type BbStandingsGroup,
} from '../shared/baseball/model';
import { bbTeamInfo, MLB_DIVISIONS } from '../shared/baseball/teams';
import { BB_LEAGUE_CONFIG, bbLgOf } from './leagues';
import { meta, type BbStore, type BbWrite, type DocData } from './store';

/** LMP points per place at the end of each half (1st … 10th). TO CONFIRM with the owner. */
export const LMP_POINTS: number[] | null = [10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5, 6, 5.5];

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

export function computeStandings(index: BbSeasonIndexDoc, pointsTable: number[] | null = LMP_POINTS): BbStandingsDoc | null {
  const lg = bbLgOf(index.leagueId);
  if (lg === 'mlbst') return null;
  const games = index.games.map(parseIndexGame).sort((a, b) => a.ts - b.ts || Number(a.id) - Number(b.id));
  const teamIds = [...new Set(index.teams.map(t => t.split(',')[0]))].filter(id => !bbTeamInfo(lg, id).allStar);
  // Dates the provider hasn't scheduled yet (TBD placeholders) still count as games of the calendar.
  const reg = games.filter(g => g.kind === 'r' && g.st !== 'CANC' && teamIds.includes(g.home) && teamIds.includes(g.away));
  const rows = [...accumulate(games, teamIds).values()].map(finish);
  const groups: BbStandingsGroup[] = [];
  const doc: BbStandingsDoc = {
    leagueId: index.leagueId, season: index.season, groups,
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
      order.forEach((r, i) => { r.rank = i + 1; r.seed = i < 6 ? i + 1 : undefined; if (!r.seed) delete r.seed; });
      // «JD» of the wild-card race: against the last wild card (6th seed).
      const cut = order[5];
      order.forEach((r, i) => { r.gb = i < 3 || !cut ? 0 : gbOf(r, cut); });
      groups.push({ name: conf === 'LA' ? 'Liga Americana' : 'Liga Nacional', kind: 'league', rows: order, cut: 6 });
    }
  } else if (lg === 'lmb') {
    for (const zone of ['Norte', 'Sur']) {
      const list = ranked(rows.filter(r => bbTeamInfo(lg, r.teamId).conf === zone));
      list.forEach((r, i) => { if (i < 6) r.seed = i + 1; });
      groups.push({ name: `Zona ${zone}`, kind: 'zone', rows: list, cut: 6 });
    }
  } else {
    // LMP: general, halves and points.
    groups.push({ name: 'General', kind: 'overall', rows: ranked(rows) });
    const perTeam = new Map<string, BbIndexGameTuple[]>();
    for (const g of reg) for (const t of [g.home, g.away]) perTeam.set(t, [...(perTeam.get(t) ?? []), g]);
    const sched = Math.max(0, ...[...perTeam.values()].map(l => l.length));
    const halfAt = Math.ceil(sched / 2) + 1; // 68 games → the second half starts at game 35
    doc.halfAt = halfAt;
    const half = (k: 1 | 2) => {
      const acc = new Map(teamIds.map(t => [t, blankAcc(t)]));
      for (const t of teamIds) {
        const mine = (perTeam.get(t) ?? []).filter((_, i) => (k === 1 ? i < halfAt - 1 : i >= halfAt - 1));
        const a = accumulate(mine, [t]).get(t)!;
        acc.set(t, a);
      }
      const list = ranked([...acc.values()].map(finish));
      const size = k === 1 ? halfAt - 1 : sched - (halfAt - 1);
      const complete = sched > 0 && teamIds.every(t => {
        const l = (perTeam.get(t) ?? []).filter((_, i) => (k === 1 ? i < halfAt - 1 : i >= halfAt - 1));
        return l.length >= size && l.every(g => g.st !== 'NS' && g.st !== 'TBD' && !/^IN/.test(g.st));
      });
      return { list, complete, started: list.some(r => r.won + r.lost > 0) };
    };
    const h1 = half(1);
    const h2 = half(2);
    groups.push({ name: 'Primera vuelta', kind: 'half1', rows: h1.list });
    if (h2.started) groups.push({ name: 'Segunda vuelta', kind: 'half2', rows: h2.list });
    doc.pointsTable = pointsTable;
    if (pointsTable) {
      const pts = (h: typeof h1, id: string) => {
        if (!h.complete) return null;
        const i = h.list.findIndex(r => r.teamId === id);
        return i >= 0 ? pointsTable[i] ?? 0 : null;
      };
      const general = groups[0].rows;
      const list = general.map(r => {
        const p1 = pts(h1, r.teamId);
        const p2 = pts(h2, r.teamId);
        return { ...r, points1: p1, points2: p2, points: (p1 ?? 0) + (p2 ?? 0) };
      }).sort((a, b) => b.points - a.points || byPct(a, b));
      list.forEach((r, i) => { r.rank = i + 1; r.gb = 0; if (i < 8) r.seed = i + 1; else delete r.seed; });
      groups.push({ name: 'Puntos', kind: 'points', rows: list, cut: 8 });
    }
  }
  return doc;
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
    const doc = computeStandings(index);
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
