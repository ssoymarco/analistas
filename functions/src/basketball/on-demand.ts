/**
 * basketball/on-demand.ts
 *
 * bkOnDemand (callable, like fbOnDemand): the app asks for data the scheduled
 * jobs don't keep warm. Each kind reads the provider at most once per TTL and
 * answers from Firestore otherwise. The app then reads the doc it names.
 *
 *   { kind: 'team', teamId }            → bk_teams/{teamId}          1 call   TTL 7 days
 *   { kind: 'h2h', teamA, teamB }       → bk_h2h/{lo}_{hi}           1 call   TTL 12 h
 *   { kind: 'game', gameId }            → bk_game_details/{gameId}   2 calls  finished game without box
 *   { kind: 'season', leagueId, season }→ bk_season_index + bk_standings of a PAST season  3 calls, once
 *
 * Budget guard: on-demand stops when fewer than 1,500 calls remain today, so
 * the live poller always has room.
 */

import {
  BK_COL,
  bkSeasonKey,
  type BkGameDoc,
  type BkH2HDoc,
  type BkStandingsDoc,
  type BkTeamDoc,
} from '../shared/basketball/model';
import { bkGet, bkQuota } from './apisports';
import type { RawGame, RawRosterPlayer } from './apisports-types';
import { storeBoxes } from './boxes';
import { BK_LEAGUE_CONFIG, BK_LEAGUE_IDS } from './leagues';
import { h2hGames, mapRoster } from './mapping';
import { syncStandings } from './standings';
import { meta, remainingToday, saveQuota, type BkStore, type DocData } from './store';
import { loadSeasons, syncCalendar } from './sync';

export const ON_DEMAND_RESERVE = 1_500;
const TEAM_TTL_MS = 7 * 86_400_000;
const H2H_TTL_MS = 12 * 3_600_000;

export type BkOnDemandRequest =
  | { kind: 'team'; teamId: string }
  | { kind: 'h2h'; teamA: string; teamB: string }
  | { kind: 'game'; gameId: string }
  | { kind: 'season'; leagueId: string; season: string };

export interface BkOnDemandResult {
  ok: boolean;
  /** Doc(s) the app should read. */
  paths: string[];
  /** 'cache' | 'fetched' | 'budget' | 'invalid' | 'notFound'. */
  source: string;
  calls: number;
}

const ID = /^\d{1,9}$/;
const SEASON = /^\d{4}(-\d{4})?$/;

export function validate(req: unknown): BkOnDemandRequest | null {
  const r = (req ?? {}) as Record<string, unknown>;
  const s = (k: string) => (typeof r[k] === 'string' || typeof r[k] === 'number' ? String(r[k]) : '');
  switch (r.kind) {
    case 'team': return ID.test(s('teamId')) ? { kind: 'team', teamId: s('teamId') } : null;
    case 'h2h': return ID.test(s('teamA')) && ID.test(s('teamB')) && s('teamA') !== s('teamB')
      ? { kind: 'h2h', teamA: s('teamA'), teamB: s('teamB') } : null;
    case 'game': return ID.test(s('gameId')) ? { kind: 'game', gameId: s('gameId') } : null;
    case 'season': return BK_LEAGUE_IDS.includes(s('leagueId')) && SEASON.test(s('season'))
      ? { kind: 'season', leagueId: s('leagueId'), season: s('season') } : null;
    default: return null;
  }
}

async function budgetAllows(store: BkStore, cost: number): Promise<boolean> {
  return (await remainingToday(store, bkQuota.remainingDay)) - cost >= ON_DEMAND_RESERVE;
}

export async function handleOnDemand(store: BkStore, raw: unknown): Promise<BkOnDemandResult> {
  const req = validate(raw);
  if (!req) return { ok: false, paths: [], source: 'invalid', calls: 0 };
  const nowMs = store.now();
  const out = (paths: string[], source: string, calls = 0): BkOnDemandResult => ({ ok: source !== 'budget', paths, source, calls });

  if (req.kind === 'team') {
    const path = `${BK_COL.teams}/${req.teamId}`;
    const cur = (await store.get(path)) as unknown as BkTeamDoc | null;
    if (cur && nowMs - cur.fetchedAt < TEAM_TTL_MS) return out([path], 'cache');
    if (!(await budgetAllows(store, 1))) return out([path], 'budget');
    // The team's league and season: from the season index that lists it.
    const { seasons } = await loadSeasons(store);
    let leagueId = '';
    let team = null;
    for (const id of ['12', '63']) {
      const info = seasons[id];
      if (!info) continue;
      const idx = await store.get(`${BK_COL.seasonIndex}/${bkSeasonKey(id, info.season)}`);
      const t = (idx?.teams as Record<string, BkTeamDoc['team']> | undefined)?.[req.teamId];
      if (t) { leagueId = id; team = t; break; }
    }
    if (!team) return out([path], 'notFound');
    const season = seasons[leagueId].season;
    const roster = await bkGet<RawRosterPlayer[]>('/players', { team: req.teamId, season });
    const st = (await store.get(`${BK_COL.standings}/${bkSeasonKey(leagueId, season)}`)) as unknown as BkStandingsDoc | null;
    const groupOf = (kind: 'conference' | 'division') =>
      st?.groups.find(g => g.kind === kind && g.rows.some(r => r.teamId === req.teamId))?.name ?? null;
    const doc: BkTeamDoc = {
      id: req.teamId, team, leagueId, season,
      conference: groupOf('conference'), division: groupOf('division'),
      roster: mapRoster(roster), fetchedAt: nowMs,
    };
    await store.set([{ path, data: doc as unknown as DocData, replace: true }]);
    await saveQuota(store, bkQuota);
    return out([path], 'fetched', 1);
  }

  if (req.kind === 'h2h') {
    const [lo, hi] = [req.teamA, req.teamB].sort((a, b) => Number(a) - Number(b));
    const path = `${BK_COL.h2h}/${lo}_${hi}`;
    const cur = (await store.get(path)) as unknown as BkH2HDoc | null;
    if (cur && nowMs - cur.fetchedAt < H2H_TTL_MS) return out([path], 'cache');
    if (!(await budgetAllows(store, 1))) return out([path], 'budget');
    const games = await bkGet<RawGame[]>('/games', { h2h: `${lo}-${hi}` });
    // Only the leagues we cover (NBA, NBA Cup, LNBP).
    const ours = games.filter(g => BK_LEAGUE_CONFIG[String(g.league.id)]);
    const doc: BkH2HDoc = { key: `${lo}_${hi}`, games: h2hGames(ours), fetchedAt: nowMs };
    await store.set([{ path, data: doc as unknown as DocData, replace: true }]);
    return out([path], 'fetched', 1);
  }

  if (req.kind === 'game') {
    const path = `${BK_COL.details}/${req.gameId}`;
    const row = (await store.get(`${BK_COL.games}/${req.gameId}`)) as unknown as BkGameDoc | null;
    if (!row) return out([path], 'notFound');
    if (row.hasBox || row.status !== 'finished') return out([path], 'cache');
    const detail = await store.get(path);
    const fetchedAt = (detail?.boxFetchedAt as number | undefined) ?? 0;
    if (nowMs - fetchedAt < 10 * 60_000) return out([path], 'cache');
    if (!(await budgetAllows(store, 2))) return out([path], 'budget');
    const r = await storeBoxes(store, [row], new Set([row.id]));
    return out([path], 'fetched', r.calls);
  }

  // Past season: calendar + standings, built once (a finished season doesn't change).
  const key = bkSeasonKey(req.leagueId, req.season);
  const paths = [`${BK_COL.seasonIndex}/${key}`, `${BK_COL.standings}/${key}`];
  const built = await store.get(meta(`fp_${key}`));
  if (built?.__index) return out(paths, 'cache');
  if (!(await budgetAllows(store, 2))) return out(paths, 'budget');
  const r = await syncCalendar(store, {
    only: [req.leagueId], seasonOverride: { [req.leagueId]: req.season }, repair: false, rows: false,
  });
  const s = await syncStandings(store, { keys: [key] });
  let again = 0;
  if (!BK_LEAGUE_CONFIG[req.leagueId].fixedPhase) {
    // The playoffs are told apart with the final standings (games played per
    // team), which didn't exist on the first pass.
    again = (await syncCalendar(store, {
      only: [req.leagueId], seasonOverride: { [req.leagueId]: req.season }, repair: false, rows: false,
    })).calls;
  }
  return out(paths, 'fetched', r.calls + s.calls + again);
}
