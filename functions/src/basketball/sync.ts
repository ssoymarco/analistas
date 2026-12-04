/**
 * basketball/sync.ts
 *
 * Calendar sync (bkSync, every 30 min) and season refresh (bkDaily).
 *
 *  - Seasons: `/leagues?id=` per league (3 calls a day) → bk_meta/seasons.
 *  - Calendar: `/games?league=&season=` returns the WHOLE season in one call
 *    (1,288 NBA games, ~1.2 MB). Rows whose fingerprint changed are written to
 *    bk_games; the season index is rewritten when anything changed.
 *  - Live gate: games from 6 h ago to 24 h ahead → bk_meta/liveGate, so the
 *    poller knows every minute, with one read, whether there is anything to poll.
 *  - Repair: finals of the last 3 days without a stored box score get it now.
 *
 * Leagues out of season (more than 3 days outside [start, end]) are not
 * fetched by bkSync; bkDaily still refreshes their season window.
 */

import * as logger from 'firebase-functions/logger';
import { BK_COL, bkSeasonKey, type BkGameDoc, type BkStandingsDoc } from '../shared/basketball/model';
import { bkGet } from './apisports';
import type { RawGame, RawLeague } from './apisports-types';
import { hasStats, storeBoxes } from './boxes';
import { BK_LEAGUE_CONFIG, BK_LEAGUE_IDS, resolveSeason } from './leagues';
import { buildSeasonIndex, computePhases, gameFingerprint, inferRegularGames, isFinalShort, mapGame } from './mapping';
import { markStandingsDirty, meta, shortHash, type BkStore, type BkWrite, type DocData } from './store';

const DAY_MS = 86_400_000;

export interface SeasonInfo {
  season: string;
  start: string;
  end: string;
  stats: boolean;
  odds: boolean;
  standings: boolean;
}

export type SeasonMap = Record<string, SeasonInfo>;

export async function refreshSeasons(store: BkStore): Promise<{ seasons: SeasonMap; calls: number }> {
  const today = new Date(store.now()).toISOString().slice(0, 10);
  const seasons: SeasonMap = {};
  let calls = 0;
  for (const id of BK_LEAGUE_IDS) {
    const res = await bkGet<RawLeague[]>('/leagues', { id });
    calls++;
    const s = resolveSeason(res[0]?.seasons ?? [], today);
    if (!s) continue;
    seasons[id] = {
      season: String(s.season), start: s.start, end: s.end,
      stats: !!s.coverage?.games?.statistics?.players, odds: !!s.coverage?.odds, standings: !!s.coverage?.standings,
    };
  }
  await store.set([{ path: meta('seasons'), data: { leagues: seasons, at: store.now() }, replace: true }]);
  return { seasons, calls };
}

export async function loadSeasons(store: BkStore): Promise<{ seasons: SeasonMap; calls: number }> {
  const doc = await store.get(meta('seasons'));
  const at = (doc?.at as number | undefined) ?? 0;
  if (doc?.leagues && store.now() - at < 2 * DAY_MS) return { seasons: doc.leagues as SeasonMap, calls: 0 };
  return refreshSeasons(store);
}

/** In season, with 3 days of margin either side. */
export function isActive(s: SeasonInfo | undefined, nowMs: number): boolean {
  if (!s) return false;
  const from = Date.parse(`${s.start}T00:00:00Z`) - 3 * DAY_MS;
  const to = Date.parse(`${s.end}T23:59:59Z`) + 3 * DAY_MS;
  return nowMs >= from && nowMs <= to;
}

export interface SyncResult {
  calls: number;
  leagues: string[];
  rowsWritten: number;
  finalsRepaired: string[];
  /** Mapped rows of the synced leagues (the local script dumps them). */
  games: BkGameDoc[];
}

/**
 * Sync the calendar of the active leagues (or `only`, even out of season).
 * `seasonOverride` lets the on-demand path build a past season.
 */
export async function syncCalendar(
  store: BkStore,
  opts: {
    only?: string[];
    seasonOverride?: Record<string, string>;
    repair?: boolean;
    /** false: only the season index (past seasons don't need a bk_games row per game). */
    rows?: boolean;
  } = {},
): Promise<SyncResult> {
  const nowMs = store.now();
  const { seasons, calls: seasonCalls } = await loadSeasons(store);
  let calls = seasonCalls;
  const result: SyncResult = { calls: 0, leagues: [], rowsWritten: 0, finalsRepaired: [], games: [] };
  const gate: string[] = [];
  const dirty: string[] = [];
  const repairCandidates: BkGameDoc[] = [];

  for (const id of BK_LEAGUE_IDS) {
    const info = seasons[id];
    const season = opts.seasonOverride?.[id] ?? info?.season;
    if (!season) continue;
    if (opts.only ? !opts.only.includes(id) : !isActive(info, nowMs)) continue;
    const cfg = BK_LEAGUE_CONFIG[id];

    const raw = await bkGet<RawGame[]>('/games', { league: id, season });
    calls++;
    result.leagues.push(id);
    const key = bkSeasonKey(id, season);
    const standings = cfg.fixedPhase ? null
      : (await store.get(`${BK_COL.standings}/${key}`)) as unknown as BkStandingsDoc | null;
    const phases = computePhases(raw, cfg, inferRegularGames(standings, raw));
    const docs = raw.map(g => mapGame(g, phases.get(g.id) ?? 'regular'));
    result.games.push(...docs);

    const fpPath = meta(`fp_${key}`);
    const prevFp = ((await store.get(fpPath)) ?? {}) as Record<string, string>;
    const nextFp: Record<string, string> = {};
    const writes: BkWrite[] = [];
    for (const d of docs) {
      const before = prevFp[d.id];
      // Games in play belong to the poller (fresher, every 15 s): leave them and
      // keep their old fingerprint, so the final row is written once they end.
      if (d.status === 'live') {
        if (before) nextFp[d.id] = before;
        continue;
      }
      const fp = shortHash(gameFingerprint(d));
      nextFp[d.id] = `${d.statusShort}:${fp}`;
      if (before === nextFp[d.id]) continue;
      if (opts.rows !== false) writes.push({ path: `${BK_COL.games}/${d.id}`, data: d as unknown as DocData });
      const wasFinal = before ? isFinalShort(before.split(':')[0]) : false;
      if (isFinalShort(d.statusShort) && !wasFinal && before) dirty.push(key);
    }
    const index = buildSeasonIndex(id, season, raw, phases);
    const indexHash = shortHash(index.games.join(';'));
    if (prevFp.__index !== indexHash) {
      writes.push({ path: `${BK_COL.seasonIndex}/${key}`, data: index as unknown as DocData });
      // The first build of a season also needs its standings.
      if (!prevFp.__index) dirty.push(key);
    }
    nextFp.__index = indexHash;
    await store.set(writes);
    // Fingerprints last: a crash before this line re-writes next time, never skips.
    await store.set([{ path: fpPath, data: nextFp, replace: true }]);
    result.rowsWritten += writes.length;

    for (const d of docs) {
      const ms = d.timestamp * 1000;
      if (ms >= nowMs - 6 * 3_600_000 && ms <= nowMs + DAY_MS) {
        gate.push([d.timestamp, id, season, d.id, d.statusShort].join(','));
      }
      if (opts.repair !== false && hasStats(id) && d.status === 'finished' && ms >= nowMs - 3 * DAY_MS) {
        repairCandidates.push(d);
      }
    }
  }

  if (!opts.seasonOverride) {
    await store.set([{ path: meta('liveGate'), data: { entries: gate.sort(), at: nowMs }, replace: true }]);
  }
  if (!opts.seasonOverride) await markStandingsDirty(store, [...new Set(dirty)]);

  if (repairCandidates.length) {
    const rows = await store.getAll(repairCandidates.map(d => `${BK_COL.games}/${d.id}`));
    // A final whose box never shows up (it happens in LNBP) is retried 6 times,
    // then left. Stored as "gameId:tries" strings: arrays are replaced on write,
    // so ids that left the 3-day window drop out.
    const misses = new Map(((((await store.get(meta('boxMisses')))?.list as string[] | undefined) ?? []))
      .map(x => x.split(':')).map(([k, v]) => [k, Number(v)] as [string, number]));
    const missing = repairCandidates.filter((d, i) => !rows[i]?.hasBox && (misses.get(d.id) ?? 0) < 6).slice(0, 40);
    const inWindow = new Set(repairCandidates.map(d => d.id));
    if (missing.length) {
      const r = await storeBoxes(store, missing, new Set(missing.map(d => d.id)));
      calls += r.calls;
      result.finalsRepaired = r.boxed;
      for (const d of missing) if (!r.boxed.includes(d.id)) misses.set(d.id, (misses.get(d.id) ?? 0) + 1);
      const list = [...misses].filter(([k]) => inWindow.has(k)).map(([k, v]) => `${k}:${v}`);
      await store.set([{ path: meta('boxMisses'), data: { list }, replace: true }]);
      if (r.boxed.length) logger.info('bk repaired box scores', { games: r.boxed });
      // B5 is not sent from a repair: the moment has passed.
    }
  }
  result.calls = calls;
  return result;
}

/**
 * Box scores of every finished game of a league-season that doesn't have one
 * (bkAdmin 'boxes'): fills bk_player_seasons / bk_team_seasons, and so the
 * leaders and player profiles, with the season played before switch-on.
 * 2 calls per 20 games: ~40 calls for an NBA season at mid-December.
 */
export async function backfillBoxes(store: BkStore, leagueId: string, season: string, limit = 600): Promise<{
  calls: number; boxed: number; missing: number;
}> {
  if (!hasStats(leagueId)) return { calls: 0, boxed: 0, missing: 0 };
  const index = (await store.get(`${BK_COL.seasonIndex}/${bkSeasonKey(leagueId, season)}`)) as { games?: string[] } | null;
  const finals = (index?.games ?? []).map(g => g.split(',')).filter(t => isFinalShort(t[6])).map(t => t[0]);
  const rows = (await store.getAll(finals.map(id => `${BK_COL.games}/${id}`))) as unknown as Array<BkGameDoc & { hasBox?: boolean } | null>;
  const todo = rows.filter((r): r is BkGameDoc => !!r && !r.hasBox && r.status === 'finished').slice(0, limit);
  let calls = 0;
  let boxed = 0;
  for (let i = 0; i < todo.length; i += 20) {
    const chunk = todo.slice(i, i + 20);
    const r = await storeBoxes(store, chunk, new Set(chunk.map(g => g.id)));
    calls += r.calls;
    boxed += r.boxed.length;
  }
  return { calls, boxed, missing: todo.length - boxed };
}
