/**
 * nfl/on-demand.ts
 *
 * nflOnDemand (callable, like fbOnDemand and bkOnDemand): the app asks for data
 * the scheduled jobs don't keep warm. Each kind reads the provider at most once
 * per TTL and answers from Firestore otherwise. The app then reads the docs it
 * names.
 *
 *   { kind: 'team', teamId }          → nfl_teams/{teamId} + nfl_injuries/{teamId}   2 calls   TTL 24 h
 *   { kind: 'h2h', teamA, teamB }     → nfl_h2h/{lo}_{hi}                            1 call    TTL 24 h
 *   { kind: 'game', gameId }          → nfl_game_details/{gameId}                    3 calls   finished game without detail
 *   { kind: 'player', playerId }      → nfl_players/{playerId}                       1 call    only when missing
 *   { kind: 'season', season }        → nfl_season_index + nfl_standings of a PAST season   2 calls, once
 *
 * Budget guard: on-demand stops when fewer than 1,500 calls remain today, so
 * the live poller always has room.
 */

import { NFL_COL, NFL_LEAGUE, type NflGameDoc, type NflH2HDoc, type NflTeamDoc } from '../shared/nfl/model';
import { nflGet, nflQuota } from './apisports';
import type { RawGame, RawRosterPlayer } from './apisports-types';
import { storeFinalDetail } from './details';
import { h2hGames, mapPlayerDoc } from './mapping';
import { meta, remainingToday, saveQuota, type DocData, type NflStore } from './store';
import { currentRoundKey, loadWindow, syncCalendar, syncInjuries, syncRosters, syncStandings } from './sync';
import { isNflTeam } from './teams';

export const ON_DEMAND_RESERVE = 1_500;
const TEAM_TTL_MS = 24 * 3_600_000;
const H2H_TTL_MS = 24 * 3_600_000;

export type NflOnDemandRequest =
  | { kind: 'team'; teamId: string }
  | { kind: 'h2h'; teamA: string; teamB: string }
  | { kind: 'game'; gameId: string }
  | { kind: 'player'; playerId: string }
  | { kind: 'season'; season: string };

export interface NflOnDemandResult {
  ok: boolean;
  /** Doc(s) the app should read. */
  paths: string[];
  /** 'cache' | 'fetched' | 'budget' | 'invalid' | 'notFound'. */
  source: string;
  calls: number;
}

const ID = /^\d{1,9}$/;
const SEASON = /^(19|20)\d{2}$/;

export function validate(req: unknown): NflOnDemandRequest | null {
  const r = (req ?? {}) as Record<string, unknown>;
  const s = (k: string) => (typeof r[k] === 'string' || typeof r[k] === 'number' ? String(r[k]) : '');
  switch (r.kind) {
    case 'team': return isNflTeam(s('teamId')) ? { kind: 'team', teamId: s('teamId') } : null;
    case 'h2h': return isNflTeam(s('teamA')) && isNflTeam(s('teamB')) && s('teamA') !== s('teamB')
      ? { kind: 'h2h', teamA: s('teamA'), teamB: s('teamB') } : null;
    case 'game': return ID.test(s('gameId')) ? { kind: 'game', gameId: s('gameId') } : null;
    case 'player': return ID.test(s('playerId')) ? { kind: 'player', playerId: s('playerId') } : null;
    case 'season': return SEASON.test(s('season')) ? { kind: 'season', season: s('season') } : null;
    default: return null;
  }
}

async function budgetAllows(store: NflStore, cost: number): Promise<boolean> {
  return (await remainingToday(store, nflQuota.remainingDay)) - cost >= ON_DEMAND_RESERVE;
}

export async function handleOnDemand(store: NflStore, raw: unknown): Promise<NflOnDemandResult> {
  const req = validate(raw);
  if (!req) return { ok: false, paths: [], source: 'invalid', calls: 0 };
  const nowMs = store.now();
  const out = (paths: string[], source: string, calls = 0): NflOnDemandResult => ({ ok: source !== 'budget', paths, source, calls });

  if (req.kind === 'team') {
    const paths = [`${NFL_COL.teams}/${req.teamId}`, `${NFL_COL.injuries}/${req.teamId}`];
    const cur = (await store.get(paths[0])) as unknown as NflTeamDoc | null;
    if (cur?.rosterFetchedAt && nowMs - cur.rosterFetchedAt < TEAM_TTL_MS) return out(paths, 'cache');
    if (!(await budgetAllows(store, 2))) return out(paths, 'budget');
    const { season } = await loadWindow(store);
    const r = await syncRosters(store, season, [req.teamId]);
    // An unchanged roster is not rewritten: stamp the read so the TTL holds.
    await store.set([{ path: paths[0], data: { rosterFetchedAt: nowMs } }]);
    const index = await store.get(`${NFL_COL.seasonIndex}/${season}`);
    const i = await syncInjuries(store, [req.teamId], currentRoundKey(index as never, Math.floor(nowMs / 1000)));
    await saveQuota(store, nflQuota);
    return out(paths, 'fetched', r.calls + i.calls);
  }

  if (req.kind === 'h2h') {
    const [lo, hi] = [req.teamA, req.teamB].sort((a, b) => Number(a) - Number(b));
    const path = `${NFL_COL.h2h}/${lo}_${hi}`;
    const cur = (await store.get(path)) as unknown as NflH2HDoc | null;
    if (cur && nowMs - cur.fetchedAt < H2H_TTL_MS) return out([path], 'cache');
    if (!(await budgetAllows(store, 1))) return out([path], 'budget');
    const games = (await nflGet<RawGame[]>('/games', { h2h: `${lo}-${hi}` })) ?? [];
    const doc: NflH2HDoc = {
      teams: [lo, hi],
      games: h2hGames(games.filter(g => g.league?.id === Number(NFL_LEAGUE.id))),
      fetchedAt: nowMs,
    };
    await store.set([{ path, data: doc as unknown as DocData, replace: true }]);
    return out([path], 'fetched', 1);
  }

  if (req.kind === 'game') {
    const path = `${NFL_COL.details}/${req.gameId}`;
    const row = (await store.get(`${NFL_COL.games}/${req.gameId}`)) as unknown as NflGameDoc | null;
    if (!row) return out([path], 'notFound');
    if (row.hasDetail || row.status !== 'finished') return out([path], 'cache');
    const detail = await store.get(path);
    const fetchedAt = (detail?.statsFetchedAt as number | undefined) ?? 0;
    if (nowMs - fetchedAt < 10 * 60_000) return out([path], 'cache');
    if (!(await budgetAllows(store, 3))) return out([path], 'budget');
    const r = await storeFinalDetail(store, row);
    return out([path], 'fetched', r.calls);
  }

  if (req.kind === 'player') {
    const path = `${NFL_COL.players}/${req.playerId}`;
    if (await store.get(path)) return out([path], 'cache');
    if (!(await budgetAllows(store, 1))) return out([path], 'budget');
    const raw = (await nflGet<RawRosterPlayer[]>('/players', { id: req.playerId })) ?? [];
    if (!raw[0]) return out([path], 'notFound', 1);
    await store.set([{ path, data: mapPlayerDoc(raw[0], null) as unknown as DocData }]);
    return out([path], 'fetched', 1);
  }

  // Past season: calendar + standings, built once (a finished season doesn't change).
  const { season: current } = await loadWindow(store);
  const paths = [`${NFL_COL.seasonIndex}/${req.season}`, `${NFL_COL.standings}/${req.season}`];
  if (Number(req.season) >= Number(current)) return out(paths, 'cache');
  const built = await store.get(meta(`fp_${req.season}`));
  if (built?.__index) return out(paths, 'cache');
  if (!(await budgetAllows(store, 2))) return out(paths, 'budget');
  const r = await syncCalendar(store, { season: req.season, rows: false, repair: false });
  const s = await syncStandings(store, { seasons: [req.season] });
  return out(paths, 'fetched', r.calls + s.calls);
}
