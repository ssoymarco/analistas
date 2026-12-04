/**
 * nfl/aggregates.ts
 *
 * Season figures rebuilt from the stored game lines (no provider calls), after
 * finals (nfl_meta/aggDirty) and once a day:
 *
 *  - nfl_team_stats/{season}: regular-season totals of each team and its place
 *    among the 32 (the prototype's TS and its `rk`). 32 reads.
 *  - nfl_player_seasons: `totals` (regular season, the prototype's `ss`),
 *    `ranks` (place in the NFL per total), position and name from the bio.
 *  - nfl_leaders/{season}: eight categories, top 25.
 *  - nfl_teams/{teamId}.depth: computed depth chart (the provider has none),
 *    each position ordered by use in the team's last five regular-season games,
 *    current roster only — the prototype's method.
 *
 * One query of the season's player docs (~1,500) and 32 + 32 reads; only the
 * player docs whose totals changed are written.
 */

import {
  NFL_COL,
  parsePlayerGame,
  parseTeamGame,
  type NflDepthGroup,
  type NflPlayerSeasonDoc,
  type NflTeamDoc,
  type NflTeamSeasonDoc,
  type NflTeamSeasonTotals,
} from '../shared/nfl/model';
import { shortHash, type DocData, type NflStore, type NflWrite } from './store';
import { NFL_TEAM_IDS } from './teams';

// ── Teams ───────────────────────────────────────────────────────────────────

const TEAM_SUM = ['pf', 'pa', 'yds', 'ydsA', 'pas', 'pasA', 'rus', 'rusA', 'to', 'tk', 'sk', 'skA', 'm3', 'a3', 'mr', 'ar'] as const;

export async function rebuildTeamStats(store: NflStore, season: string): Promise<number> {
  const docs = (await store.getAll(NFL_TEAM_IDS.map(t => `${NFL_COL.teamSeasons}/${t}_${season}`))) as unknown as Array<NflTeamSeasonDoc | null>;
  const teams: Record<string, NflTeamSeasonTotals> = {};
  NFL_TEAM_IDS.forEach((t, i) => {
    const acc: Record<string, number> = { gp: 0 };
    for (const k of TEAM_SUM) acc[k] = 0;
    for (const raw of Object.values(docs[i]?.games ?? {})) {
      const g = parseTeamGame(raw);
      if (g.stage !== 'reg') continue;
      acc.gp++;
      for (const k of TEAM_SUM) acc[k] += Number(g[k]) || 0;
    }
    teams[t] = { ...(acc as unknown as NflTeamSeasonTotals), rk: {} as NflTeamSeasonTotals['rk'] };
  });
  const per = (t: string, k: string) => (teams[t] as unknown as Record<string, number>)[k] / Math.max(1, teams[t].gp);
  // Equal values share the place (1, 2, 2, 4…).
  const rank = (key: keyof NflTeamSeasonTotals['rk'], value: (t: string) => number, highIsBest: boolean) => {
    const order = [...NFL_TEAM_IDS].sort((a, b) => (highIsBest ? value(b) - value(a) : value(a) - value(b)));
    order.forEach((t, n) => {
      const prev = order[n - 1];
      teams[t].rk[key] = n > 0 && Math.abs(value(prev) - value(t)) < 1e-9 ? teams[prev].rk[key] : n + 1;
    });
  };
  for (const [k, hi] of [['pf', 1], ['pa', 0], ['yds', 1], ['ydsA', 0], ['pas', 1], ['pasA', 0], ['rus', 1], ['rusA', 0]] as const) {
    rank(k, t => per(t, k), !!hi);
  }
  rank('tom', t => teams[t].tk - teams[t].to, true);
  rank('sk', t => teams[t].sk, true);
  rank('skA', t => teams[t].skA, false);
  rank('p3', t => teams[t].m3 / Math.max(1, teams[t].a3), true);
  rank('rz', t => teams[t].mr / Math.max(1, teams[t].ar), true);
  await store.set([{ path: `${NFL_COL.teamStats}/${season}`, data: { season, teams } as unknown as DocData, replace: true }]);
  return NFL_TEAM_IDS.length;
}

// ── Players ─────────────────────────────────────────────────────────────────

const PLAYER_SUM = ['pc', 'pa', 'py', 'ptd', 'pin', 'rn', 'ry', 'rtd', 'ct', 'cr', 'cy', 'ctd',
  'tk', 'sk', 'tfl', 'pd', 'qh', 'ff', 'it', 'fgm', 'fga', 'xpm', 'xpa', 'pn', 'pyd'] as const;

/** The prototype's eight leader categories. */
export const LEADER_CATEGORIES: Record<string, (t: Record<string, number>) => number> = {
  py: t => t.py ?? 0,
  ptd: t => t.ptd ?? 0,
  ry: t => t.ry ?? 0,
  cy: t => t.cy ?? 0,
  td: t => (t.rtd ?? 0) + (t.ctd ?? 0),
  tk: t => t.tk ?? 0,
  sk: t => t.sk ?? 0,
  it: t => t.it ?? 0,
};

const POS_GROUP: Record<string, NflDepthGroup> = {
  QB: 'QB', RB: 'RB', FB: 'RB', WR: 'WR', TE: 'TE', DT: 'DL', DE: 'DL', NT: 'DL', DL: 'DL',
  LB: 'LB', OLB: 'LB', ILB: 'LB', MLB: 'LB', CB: 'CB', DB: 'CB', S: 'S', FS: 'S', SS: 'S', PK: 'K', K: 'K', P: 'P',
};
const KEEP: Record<NflDepthGroup, number> = { QB: 3, RB: 4, WR: 6, TE: 3, DL: 7, LB: 7, CB: 5, S: 4, K: 1, P: 1 };

/** Use of one game line for its depth group (passes thrown; carries + targets; targets; tackles + 2×sacks + passes defended; kicks; punts). */
function useOf(group: NflDepthGroup, g: Record<string, number | string>): number {
  const n = (k: string) => Number(g[k]) || 0;
  switch (group) {
    case 'QB': return n('pa');
    case 'RB': return n('rn') + n('ct');
    case 'WR': case 'TE': return n('ct');
    case 'K': return n('fga') + n('xpa');
    case 'P': return n('pn');
    default: return n('tk') + 2 * n('sk') + n('pd');
  }
}

export interface PlayersRebuild {
  players: number;
  written: number;
  teamsWithDepth: number;
}

export async function rebuildPlayers(store: NflStore, season: string): Promise<PlayersRebuild> {
  const docs = (await store.query(NFL_COL.playerSeasons, 'season', season)) as unknown as NflPlayerSeasonDoc[];
  const bios = await store.getAll(docs.map(d => `${NFL_COL.players}/${d.playerId}`));
  const teamDocs = (await store.getAll(NFL_TEAM_IDS.map(t => `${NFL_COL.teams}/${t}`))) as unknown as Array<NflTeamDoc | null>;

  // Totals (regular season) and games played.
  const totals = new Map<string, Record<string, number>>();
  for (const d of docs) {
    const t: Record<string, number> = { gp: 0 };
    for (const raw of Object.values(d.games ?? {})) {
      const g = parsePlayerGame(raw);
      if (g.stage !== 'reg') continue;
      t.gp++;
      for (const k of PLAYER_SUM) t[k] = Math.round(((t[k] ?? 0) + (Number(g[k]) || 0)) * 10) / 10;
    }
    for (const k of Object.keys(t)) if (!t[k]) delete t[k];
    totals.set(d.playerId, t);
  }

  // Ranks per total (1 = most; only players with a value).
  const ranks = new Map<string, Record<string, number>>();
  for (const k of [...PLAYER_SUM, 'gp']) {
    const order = docs.map(d => d.playerId).filter(id => (totals.get(id)?.[k] ?? 0) > 0)
      .sort((a, b) => totals.get(b)![k] - totals.get(a)![k]);
    let prevVal = NaN;
    let prevRank = 0;
    order.forEach((id, n) => {
      const v = totals.get(id)![k];
      const r = v === prevVal ? prevRank : n + 1;
      prevVal = v;
      prevRank = r;
      ranks.set(id, { ...(ranks.get(id) ?? {}), [k]: r });
    });
  }

  // Leaders.
  const teamOf = new Map(docs.map(d => [d.playerId, d.teamId]));
  const categories: Record<string, string[]> = {};
  for (const [cat, f] of Object.entries(LEADER_CATEGORIES)) {
    categories[cat] = docs.map(d => [d.playerId, f(totals.get(d.playerId) ?? {})] as [string, number])
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([id, v]) => `${id},${teamOf.get(id) ?? ''},${v}`);
  }

  // Player docs whose totals / ranks / bio changed.
  const writes: NflWrite[] = [];
  docs.forEach((d, i) => {
    const bio = bios[i] as { name?: string; position?: string | null } | null;
    const next = {
      totals: totals.get(d.playerId) ?? {},
      ranks: ranks.get(d.playerId) ?? {},
      position: bio?.position ?? d.position ?? null,
      // Stat names lose the hyphen ("SmithNjigba"): the roster name wins.
      name: bio?.name ?? d.name,
    };
    const before = { totals: d.totals ?? {}, ranks: d.ranks ?? {}, position: d.position ?? null, name: d.name };
    if (shortHash(JSON.stringify(next)) !== shortHash(JSON.stringify(before))) {
      // totals / ranks replace whole maps: a merge would keep a stale key.
      writes.push({ path: `${NFL_COL.playerSeasons}/${d.playerId}_${season}`, data: { totals: null, ranks: null } });
      writes.push({ path: `${NFL_COL.playerSeasons}/${d.playerId}_${season}`, data: next });
    }
  });
  writes.push({ path: `${NFL_COL.leaders}/${season}`, data: { season, categories }, replace: true });

  // Depth charts: last five regular-season games of each team, current roster.
  let teamsWithDepth = 0;
  const lines = docs.map(d => ({ id: d.playerId, games: Object.values(d.games ?? {}).map(parsePlayerGame).filter(g => g.stage === 'reg') }));
  NFL_TEAM_IDS.forEach((teamId, i) => {
    const td = teamDocs[i];
    if (!td?.roster?.length) return;
    const roster = new Map(td.roster.map(p => [p.id, p]));
    const teamTs = [...new Set(lines.flatMap(l => l.games.filter(g => g.teamId === teamId).map(g => Number(g.ts))))].sort((a, b) => a - b);
    const last5 = new Set(teamTs.slice(-5));
    const last2 = new Set(teamTs.slice(-2));
    const groups: Partial<Record<NflDepthGroup, Array<[number, string]>>> = {};
    for (const l of lines) {
      const r = roster.get(l.id);
      const group = r?.position ? POS_GROUP[r.position] : undefined;
      if (!r || !group) continue;
      const mine = l.games.filter(g => g.teamId === teamId && last5.has(Number(g.ts)) && Number(g.u) > 0);
      if (!mine.length) continue;
      if (r.group === 'Practice Squad' && !mine.some(g => last2.has(Number(g.ts)))) continue;
      const use = mine.reduce((s, g) => s + useOf(group, g), 0) + mine.length * 0.01;
      (groups[group] ??= []).push([use, l.id]);
    }
    const depth: Partial<Record<NflDepthGroup, string[]>> = {};
    for (const [g, list] of Object.entries(groups) as Array<[NflDepthGroup, Array<[number, string]>]>) {
      // Ties: the higher id first, as the prototype's sort.
      depth[g] = list.sort((a, b) => b[0] - a[0] || Number(b[1]) - Number(a[1])).slice(0, KEEP[g]).map(x => x[1]);
    }
    writes.push({ path: `${NFL_COL.teams}/${teamId}`, data: { depth: null } });
    writes.push({ path: `${NFL_COL.teams}/${teamId}`, data: { depth } });
    teamsWithDepth++;
  });

  await store.set(writes);
  return { players: docs.length, written: writes.length, teamsWithDepth };
}

export async function rebuildSeason(store: NflStore, season: string): Promise<{ teams: number } & PlayersRebuild> {
  const teams = await rebuildTeamStats(store, season);
  return { teams, ...(await rebuildPlayers(store, season)) };
}
