/**
 * baseball/on-demand.ts — bbOnDemand (callable): data the scheduled jobs don't keep warm.
 *
 *   { kind: 'h2h', teamA, teamB }          → bb_h2h/{lo}_{hi}                    1 call   TTL 12 h
 *   { kind: 'season', leagueId, season }   → bb_season_index + bb_standings of a season the calendar sync is not
 *                                            keeping (a league out of season, a past season)   1 call, once.
 *                                            The season the app shows today (`shownSeason`) also gets its game rows.
 *   { kind: 'game', gameId }               → bb_games/{id}: a finished game of a PAST season (the playoff chips
 *                                            of «Temporadas anteriores»)                1 call, once
 *
 * Budget guard: stops when fewer than 1,500 calls remain today, so the live poller always has room.
 */

import { BB_COL, bbProviderId, bbSeasonKey, type BbH2HDoc } from '../shared/baseball/model';
import { BB_ALIAS, bbProfileId } from '../shared/baseball/teams';
import { bbGet, bbQuota } from './apisports';
import type { RawGame } from './apisports-types';
import { BB_LEAGUE_CONFIG } from './leagues';
import { isFinalShort, mapGame } from './mapping';
import { syncStandings } from './standings';
import { meta, remainingToday, saveQuota, type BbStore, type DocData } from './store';
import { isActive, loadSeasons, syncCalendar } from './sync';

export const ON_DEMAND_RESERVE = 1_500;
const H2H_TTL_MS = 12 * 3_600_000;

export type BbOnDemandRequest =
  | { kind: 'h2h'; teamA: string; teamB: string }
  | { kind: 'season'; leagueId: string; season: string }
  | { kind: 'game'; gameId: string };

export interface BbOnDemandResult { ok: boolean; paths: string[]; source: string; calls: number }

const ID = /^\d{1,9}$/;

export function validate(req: unknown): BbOnDemandRequest | null {
  const r = (req ?? {}) as Record<string, unknown>;
  const s = (k: string) => (typeof r[k] === 'string' || typeof r[k] === 'number' ? String(r[k]) : '');
  if (r.kind === 'h2h' && ID.test(s('teamA')) && ID.test(s('teamB')) && s('teamA') !== s('teamB')) {
    return { kind: 'h2h', teamA: s('teamA'), teamB: s('teamB') };
  }
  if (r.kind === 'season' && BB_LEAGUE_CONFIG[s('leagueId')] && /^\d{4}$/.test(s('season'))) {
    return { kind: 'season', leagueId: s('leagueId'), season: s('season') };
  }
  if (r.kind === 'game' && ID.test(s('gameId'))) return { kind: 'game', gameId: s('gameId') };
  return null;
}

/** The season the app shows today for a league (the app's `bbCurrentSeason`): the calendar year from March (MLB, LMB) or September (LMP). */
export function shownSeason(leagueId: string, nowMs: number): string {
  const d = new Date(nowMs);
  const y = d.getUTCFullYear();
  return String(d.getUTCMonth() >= (leagueId === '22' ? 8 : 2) ? y : y - 1);
}

/**
 * Index and standings of a season the calendar sync is not keeping: a league out of season (the MLB in December: the
 * app still shows its last season) or a past season. The shown season also gets every game row, so its games open and
 * its days fill like in season; `rows_{key}` marks that they were written.
 */
async function seasonOnDemand(store: BbStore, leagueId: string, season: string): Promise<BbOnDemandResult> {
  const key = bbSeasonKey(leagueId, season);
  const paths = [`${BB_COL.seasonIndex}/${key}`, `${BB_COL.standings}/${key}`];
  const { seasons } = await loadSeasons(store);
  const info = seasons[leagueId];
  // In season: the calendar sync writes it (every 15 min).
  if (info?.season === season && isActive(leagueId, info, store.now())) return { ok: true, paths, source: 'cache', calls: 0 };
  const shown = shownSeason(leagueId, store.now()) === season;
  const rowsMark = meta(`rows_${key}`);
  if ((await store.get(paths[0])) && (!shown || (await store.get(rowsMark)))) return { ok: true, paths, source: 'cache', calls: 0 };
  if ((await remainingToday(store, bbQuota.remainingDay)) < ON_DEMAND_RESERVE) return { ok: false, paths: [], source: 'budget', calls: 0 };
  const res = await syncCalendar(store, { only: [leagueId], seasonOverride: { [leagueId]: season }, rows: shown ? 'all' : false });
  await syncStandings(store, { keys: [key] });
  if (shown) await store.set([{ path: rowsMark, data: { at: store.now(), rows: res.rowsWritten }, replace: true }]);
  await saveQuota(store, bbQuota);
  return { ok: true, paths, source: 'fetched', calls: res.calls };
}

/**
 * A finished game that is not stored, the first time someone opens it.
 * - Of the season the app shows (a league out of season): the whole season is loaded with its rows (`seasonOnDemand`).
 * - Of a past season (the playoff chips of «Temporadas anteriores»): only its line score, hits and errors. Old seasons
 *   come from the provider with spring training mixed into the regular season, so nothing of the season is stored:
 *   the app has each past season already checked (names of then, official records, the series); the row keeps the
 *   default kind and no venue (today's park may not be that one).
 */
async function gameOnDemand(store: BbStore, gameId: string): Promise<BbOnDemandResult> {
  const path = `${BB_COL.games}/${gameId}`;
  if (await store.get(path)) return { ok: true, paths: [path], source: 'cache', calls: 0 };
  if ((await remainingToday(store, bbQuota.remainingDay)) < ON_DEMAND_RESERVE) return { ok: false, paths: [], source: 'budget', calls: 0 };
  const raw = (await bbGet<RawGame[]>('/games', { id: gameId }))[0];
  await saveQuota(store, bbQuota);
  const leagueId = String(raw?.league?.id ?? '');
  const season = String(raw?.league?.season ?? '');
  const no: BbOnDemandResult = { ok: false, paths: [], source: 'unknown', calls: 1 };
  if (!raw || !BB_LEAGUE_CONFIG[leagueId] || !/^\d{4}$/.test(season)) return no;
  const shown = shownSeason(leagueId, store.now());
  if (season === shown) {
    const res = await seasonOnDemand(store, leagueId, season);
    const ok = res.ok && !!(await store.get(path));
    return { ok, paths: ok ? [path] : [], source: res.source, calls: 1 + res.calls };
  }
  if (Number(season) > Number(shown) || !isFinalShort(raw.status?.short ?? '') || raw.scores?.home?.total == null || raw.scores?.away?.total == null) return no;
  const { venue: _venue, ...row } = mapGame(raw, { nowSec: Math.floor(store.now() / 1000) });
  await store.set([{ path, data: row as unknown as DocData }]);
  return { ok: true, paths: [path], source: 'fetched', calls: 1 };
}

/** Previous meetings, newest first (pure). Regular season and postseason finals only. */
export function h2hDoc(games: RawGame[], a: string, b: string, nowMs: number): BbH2HDoc {
  const [lo, hi] = [a, b].sort((x, y) => Number(x) - Number(y));
  // Profile ids of each game's league (LMP Charros → 100303, Tucson 1013 → Navojoa 304), so they match the request.
  const lgOf: Record<string, 'mlb' | 'lmb' | 'lmp'> = { '1': 'mlb', '21': 'lmb', '22': 'lmp' };
  const normIn = (g: RawGame) => (id: number) => (lgOf[String(g.league?.id)] ? bbProfileId(lgOf[String(g.league.id)], String(id)) : BB_ALIAS[String(id)] ?? String(id));
  const fin = games.filter(g => g.status?.short === 'FT' && g.scores?.home?.total != null && g.scores?.away?.total != null
    && g.league?.id !== 71).sort((x, y) => y.timestamp - x.timestamp);
  const wins: [number, number] = [0, 0];
  for (const g of fin) {
    const hs = g.scores.home.total!;
    const as = g.scores.away.total!;
    if (hs === as) continue;
    const w = normIn(g)(hs > as ? g.teams.home.id : g.teams.away.id);
    if (w === lo) wins[0]++; else if (w === hi) wins[1]++;
  }
  return {
    teams: [lo, hi], wins,
    since: fin.length ? new Date(fin[fin.length - 1].timestamp * 1000).getUTCFullYear() : null,
    last: fin.slice(0, 10).map(g => [g.timestamp, normIn(g)(g.teams.away.id), normIn(g)(g.teams.home.id), g.scores.away.total, g.scores.home.total, g.league.id].join(',')),
    fetchedAt: nowMs,
  };
}

export async function handleOnDemand(store: BbStore, req: unknown): Promise<BbOnDemandResult> {
  const r = validate(req);
  if (!r) return { ok: false, paths: [], source: 'invalid', calls: 0 };
  if (r.kind === 'game') return gameOnDemand(store, r.gameId);
  if (r.kind === 'h2h') {
    const [lo, hi] = [r.teamA, r.teamB].sort((x, y) => Number(x) - Number(y));
    const path = `${BB_COL.h2h}/${lo}_${hi}`;
    const cur = await store.get(path);
    if (cur && store.now() - Number(cur.fetchedAt ?? 0) < H2H_TTL_MS) return { ok: true, paths: [path], source: 'cache', calls: 0 };
    if ((await remainingToday(store, bbQuota.remainingDay)) < ON_DEMAND_RESERVE) return { ok: !!cur, paths: cur ? [path] : [], source: 'budget', calls: 0 };
    // The provider knows clubs by its own id (100303 → 303).
    const games = await bbGet<RawGame[]>('/games/h2h', { h2h: `${bbProviderId(lo)}-${bbProviderId(hi)}` });
    await store.set([{ path, data: h2hDoc(games, lo, hi, store.now()) as unknown as DocData, replace: true }]);
    await saveQuota(store, bbQuota);
    return { ok: true, paths: [path], source: 'fetched', calls: 1 };
  }
  return seasonOnDemand(store, r.leagueId, r.season);
}
