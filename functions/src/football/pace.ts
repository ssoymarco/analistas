/**
 * football/pace.ts
 *
 * How the day's 7,500 calls are shared between the live poller and the rest
 * (owner decision of 5-dic-2026: use the account to the limit for live
 * notifications). Pure functions.
 *
 *  - The poller (poll-live.ts) polls at least as often as it always did and
 *    faster when the day allows: `pacedPolls` spends what is left over the
 *    match time still to come today (UTC day: the provider's count resets at
 *    00:00 UTC), after keeping 1.5 calls a minute for everything else (app
 *    requests, fixtures sync, standings), 1 a minute of enrichment during the
 *    matches and a safety margin.
 *  - The app's on-demand requests (on-demand.ts) stop at `onDemandLine`: what
 *    the poller needs at its old cadence for the match time left, plus the
 *    enrichment and the sync. The poller never goes below that line plus the
 *    margin, so the app keeps its share all day.
 */

import { minutesToUtcMidnight, windowMinutesLeft } from '../shared/pace';
import type { GateEntry } from './store';

export const FB_PACE = {
  /** Match window: 20 min before kick-off to 150 min after (as the poller's gate). */
  beforeSec: 20 * 60,
  spanSec: 150 * 60,
  /** Kept for everything else, per minute left in the day. */
  otherPerMin: 1.5,
  /** Enrichment (details, lineups) per match minute. */
  enrichPerMin: 1,
  safety: 500,
  /** Polls a minute at most: top (every 5 s), priority (10 s), minor (15 s). */
  maxTop: 12,
  maxPriority: 6,
  maxMinor: 4,
};

function todaysStarts(gate: GateEntry[], nowSec: number): number[] {
  const dayEnd = nowSec + minutesToUtcMidnight(nowSec) * 60;
  return gate.map(g => g[0]).filter(ts => ts + FB_PACE.spanSec > nowSec && ts - FB_PACE.beforeSec < dayEnd);
}

/** Match minutes left today (0 when none). */
export function matchMinutesLeft(gate: GateEntry[], nowSec: number): number {
  const starts = todaysStarts(gate, nowSec);
  return starts.length ? windowMinutesLeft(starts, nowSec, FB_PACE.beforeSec, FB_PACE.spanSec) : 0;
}

/**
 * Calls the app's on-demand requests leave untouched: what the scheduled
 * pipeline really spends per match minute at the old cadence (measured on
 * 6-dic-2026: 2,141 calls in the first 484 minutes of a day with matches all
 * along, 4.4 a minute with the sync included), the sync for the rest of the
 * day (0.5 a minute) and a cushion. The earlier line (5 a match minute) was
 * above what the account has left on a full match day, so every profile
 * request was refused from the first hour.
 */
export const ON_DEMAND_PER_MATCH_MIN = 4.2;
export function onDemandLine(gate: GateEntry[], nowSec: number): number {
  return Math.round(ON_DEMAND_PER_MATCH_MIN * matchMinutesLeft(gate, nowSec) + 0.5 * minutesToUtcMidnight(nowSec) + 200);
}

/** Polls a minute the day's remaining calls pay for (0 = unknown or tight: the old cadence). */
export function pacedPolls(o: { nowSec: number; gate: GateEntry[]; remainingDay: number }): number {
  const { nowSec, gate, remainingDay } = o;
  if (!Number.isFinite(remainingDay)) return 0;
  if (remainingDay - onDemandLine(gate, nowSec) < FB_PACE.safety) return 0;
  const liveMin = Math.max(30, matchMinutesLeft(gate, nowSec));
  const keep = 200 + FB_PACE.safety + FB_PACE.otherPerMin * minutesToUtcMidnight(nowSec) + FB_PACE.enrichPerMin * liveMin;
  return Math.max(0, Math.floor((remainingDay - keep) / liveMin));
}

// ── Matches someone is watching on a Live Activity ──────────────────────────

/** A watched match without statistics (many small leagues have none) is asked again this much later. */
export const WATCH_QUIET_SEC = 15 * 60;

/**
 * Live matches below the priority bar that have an open Live Activity and are
 * due for their statistics (possession, shots on target, corners: the strip of
 * the card). Priority matches already get them from the enrichment pass.
 * At most 20: one call.
 */
export function watchedDue(opts: {
  watched: Iterable<string>;
  matches: Record<string, { st: string; pp?: number; g?: number }>;
  enrichedAt: Record<string, number>;
  nowSec: number;
  everySec: number;
  priority: number;
  isLive: (statusShort: string) => boolean;
}): string[] {
  const out: string[] = [];
  for (const id of new Set(opts.watched)) {
    const e = opts.matches[id];
    if (!e || (e.pp ?? 0) >= opts.priority || !opts.isLive(e.st) || e.g !== undefined) continue;
    if (opts.nowSec - (opts.enrichedAt[id] ?? 0) >= opts.everySec) out.push(id);
  }
  return out.slice(0, 20);
}

// ── Matches that left the live feed while the provider still has them in play ──

/** A match that just left the feed is most likely over: its «Final» is looked for this often… */
export const GONE_FAST_EVERY_SEC = 15;
/** …for this long. Arsenal–Real Madrid (9-dic-2026): the row had the final at 21:57 and the «Final» went out at
 *  22:01, when the only re-check of the old rule (one every 5 minutes) came round. */
export const GONE_FAST_SEC = 4 * 60;
/** Then once a minute up to here (a late final, a short stoppage)… */
export const GONE_MID_SEC = 15 * 60;
/** …and every 5 minutes after that (a suspended match). */
export const GONE_SLOW_EVERY_SEC = 300;

/**
 * Is a match missing from the live feed due for a re-fetch by id? `g`: since when it is missing
 * (unset: it has just left); `gc`: its last re-check. Past the first minutes only the first poll of
 * a minute asks.
 */
export function goneRecheckDue(e: { g?: number; gc?: number }, nowSec: number, firstOfMinute: boolean): boolean {
  if (!e.g) return true;
  const last = nowSec - (e.gc ?? 0);
  const gone = nowSec - e.g;
  if (gone < GONE_FAST_SEC) return last >= GONE_FAST_EVERY_SEC;
  // 45 s, not 60: the first poll of a minute does not start on the same second every time.
  return firstOfMinute && last >= (gone < GONE_MID_SEC ? 45 : GONE_SLOW_EVERY_SEC);
}
