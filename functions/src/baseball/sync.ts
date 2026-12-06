/**
 * baseball/sync.ts — calendar sync (bbSync, every 15 min) and season refresh (bbDaily).
 *
 *  - Seasons: `/leagues?id=` per league (4 calls a day) → bb_meta/seasons.
 *  - Calendar: `/games?league=&season=` returns the WHOLE season in one call (≈2,470 MLB games). Rows whose
 *    fingerprint changed go to bb_games; the season index (with the series) is rewritten when anything changed,
 *    and then the standings are recomputed (no call: standings.ts).
 *  - Games the live poller owns are left alone: in play, or not yet declared final by it (an «FT» the poller
 *    is still confirming, a tied «FT» that is really extra innings).
 *  - Live gate: games from 8 h ago to 24 h ahead → bb_meta/liveGate, so the poller knows every minute, with one
 *    read, whether there is anything to read.
 * Leagues out of season are not fetched by bbSync; bbDaily still refreshes their window.
 */

import { BB_COL, bbSeasonKey, type BbGameDoc } from '../shared/baseball/model';
import { bbGet } from './apisports';
import type { RawGame, RawLeague } from './apisports-types';
import { BB_LEAGUE_CONFIG, BB_LEAGUE_IDS, resolveSeason } from './leagues';
import { buildSeasonIndex, gameFingerprint, mapSeason, snapOf, total } from './mapping';
import { syncStandings } from './standings';
import { markStandingsDirty, meta, shortHash, type BbStore, type BbWrite, type DocData } from './store';

const DAY_MS = 86_400_000;

export interface SeasonInfo {
  season: string;
  start: string;
  end: string;
}

export type SeasonMap = Record<string, SeasonInfo>;

export async function refreshSeasons(store: BbStore): Promise<{ seasons: SeasonMap; calls: number }> {
  const today = new Date(store.now()).toISOString().slice(0, 10);
  const seasons: SeasonMap = {};
  let calls = 0;
  for (const id of BB_LEAGUE_IDS) {
    const res = await bbGet<RawLeague[]>('/leagues', { id });
    calls++;
    const s = resolveSeason(res[0]?.seasons ?? [], today, BB_LEAGUE_CONFIG[id].tailDays);
    if (s) seasons[id] = { season: String(s.season), start: s.start, end: s.end };
  }
  await store.set([{ path: meta('seasons'), data: { leagues: seasons, at: store.now() }, replace: true }]);
  return { seasons, calls };
}

export async function loadSeasons(store: BbStore): Promise<{ seasons: SeasonMap; calls: number }> {
  const doc = await store.get(meta('seasons'));
  const at = (doc?.at as number | undefined) ?? 0;
  if (doc?.leagues && store.now() - at < 2 * DAY_MS) return { seasons: doc.leagues as SeasonMap, calls: 0 };
  return refreshSeasons(store);
}

/** In season: 3 days before the start to `tailDays` after the end (LMP playoffs come after the provider's end). */
export function isActive(leagueId: string, s: SeasonInfo | undefined, nowMs: number): boolean {
  if (!s) return false;
  const tail = BB_LEAGUE_CONFIG[leagueId]?.tailDays ?? 3;
  const from = Date.parse(`${s.start}T00:00:00Z`) - 3 * DAY_MS;
  const to = Date.parse(`${s.end}T23:59:59Z`) + tail * DAY_MS;
  return nowMs >= from && nowMs <= to;
}

export interface SyncResult {
  calls: number;
  leagues: string[];
  rowsWritten: number;
  games: BbGameDoc[];
}

export async function syncCalendar(
  store: BbStore,
  /** `rows`: false writes no game rows (an old season); 'all' writes every row, whatever the fingerprints say. */
  opts: { only?: string[]; seasonOverride?: Record<string, string>; rows?: boolean | 'all' } = {},
): Promise<SyncResult> {
  const nowMs = store.now();
  const nowSec = Math.floor(nowMs / 1000);
  const { seasons, calls: seasonCalls } = await loadSeasons(store);
  const result: SyncResult = { calls: seasonCalls, leagues: [], rowsWritten: 0, games: [] };
  const gate: string[] = [];
  const dirty: string[] = [];
  const snapDoc = opts.seasonOverride ? null : await store.get(meta('liveSnapshot'));
  const live = (snapDoc?.games ?? {}) as Record<string, { st?: string; fin?: 1 }>;

  for (const id of BB_LEAGUE_IDS) {
    const info = seasons[id];
    const season = opts.seasonOverride?.[id] ?? info?.season;
    if (!season) continue;
    if (opts.only ? !opts.only.includes(id) : !isActive(id, info, nowMs)) continue;

    const raw = await bbGet<RawGame[]>('/games', { league: id, season });
    result.calls++;
    result.leagues.push(id);
    const key = bbSeasonKey(id, season);
    const { docs, sr } = mapSeason(raw, id, season, nowSec);
    const rawById = new Map(raw.map(g => [String(g.id), g]));
    result.games.push(...docs);

    const fpPath = meta(`fp_${key}`);
    const prevFp = ((await store.get(fpPath)) ?? {}) as Record<string, string>;
    const nextFp: Record<string, string> = {};
    const writes: BbWrite[] = [];
    for (const d of docs) {
      const before = prevFp[d.id];
      if (pollerOwns(d, rawById.get(d.id)!, live[d.id], nowSec)) {
        if (before) nextFp[d.id] = before;
        continue;
      }
      nextFp[d.id] = `${d.statusShort}:${shortHash(gameFingerprint(d))}`;
      if (before === nextFp[d.id] && opts.rows !== 'all') continue;
      if (opts.rows !== false) writes.push({ path: `${BB_COL.games}/${d.id}`, data: d as unknown as DocData });
    }
    const index = buildSeasonIndex(id, season, docs, sr);
    const indexHash = shortHash(index.games.join(';') + index.series.join(';'));
    if (prevFp.__index !== indexHash) {
      writes.push({ path: `${BB_COL.seasonIndex}/${key}`, data: index as unknown as DocData, replace: true });
      if (BB_LEAGUE_CONFIG[id].standings) dirty.push(key);
    }
    nextFp.__index = indexHash;
    await store.set(writes);
    // Fingerprints last: a crash before this line re-writes next time, never skips.
    await store.set([{ path: fpPath, data: nextFp, replace: true }]);
    result.rowsWritten += writes.length;

    for (const d of docs) {
      const ms = d.timestamp * 1000;
      if (ms >= nowMs - 8 * 3_600_000 && ms <= nowMs + DAY_MS && !d.tentative) {
        gate.push([d.timestamp, id, season, d.id, d.statusShort].join(','));
      }
    }
  }

  if (!opts.seasonOverride) {
    await store.set([{ path: meta('liveGate'), data: { entries: gate.sort(), at: nowMs }, replace: true }]);
    await markStandingsDirty(store, [...new Set(dirty)]);
    if (dirty.length) await syncStandings(store);
  }
  return result;
}

/** The live poller decides these rows: in play, or a recent final it hasn't confirmed yet. */
export function pollerOwns(d: BbGameDoc, raw: RawGame, mem: { st?: string; fin?: 1 } | undefined, nowSec: number): boolean {
  if (d.status === 'live') return true;
  if (mem && !mem.fin && mem.st && mem.st !== 'NS' && d.status === 'finished') return true;
  if (d.status === 'finished' && d.timestamp > nowSec - 8 * 3600) {
    const x = snapOf(raw);
    // A tied «FT» is extra innings in play.
    if (total(x, 'a') === total(x, 'h')) return true;
  }
  return false;
}
