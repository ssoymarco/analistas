/**
 * shared/pace.ts
 *
 * Live polling pace (NBA and NFL; owner decision of 5-dic-2026: «llevemos al límite las peticiones disponibles de
 * la API»). Instead of a fixed 4 polls a minute, each tick spends today's remaining calls evenly over the game
 * time still left today, up to `max` polls a minute. The provider's daily count resets at 00:00 UTC, so «today»
 * is the UTC day: games after midnight are paid by tomorrow's count.
 *
 * Pure functions.
 */

/** Minutes from now to the next 00:00 UTC (≥ 1). */
export function minutesToUtcMidnight(nowSec: number): number {
  return Math.max(1, Math.ceil((86400 - (nowSec % 86400)) / 60));
}

/**
 * Minutes of polling window left today: the union of [start − before, start + span] of each game, cut to
 * [now, next 00:00 UTC]. At least 1.
 */
export function windowMinutesLeft(starts: number[], nowSec: number, beforeSec: number, spanSec: number): number {
  const end = nowSec + minutesToUtcMidnight(nowSec) * 60;
  const ranges = starts
    .map(ts => [Math.max(nowSec, ts - beforeSec), Math.min(end, ts + spanSec)] as const)
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  let total = 0;
  let curA = -1;
  let curB = -1;
  for (const [a, b] of ranges) {
    if (a > curB) {
      if (curB > curA) total += curB - curA;
      curA = a;
      curB = b;
    } else if (b > curB) curB = b;
  }
  if (curB > curA) total += curB - curA;
  return Math.max(1, Math.ceil(total / 60));
}

export interface PaceInput {
  /** Calls left today (provider header). */
  remaining: number;
  /** Calls kept for everything else today (calendar, standings, odds, finals, other users of the account). */
  reserve: number;
  /** Minutes of game window left today (windowMinutesLeft). */
  minutesLeft: number;
  /** Calls per poll (one per date in the window). */
  callsPerPoll: number;
  /** Other live calls per minute (statistics, plays). */
  extraPerMin: number;
  min: number;
  max: number;
}

/** Polls a minute that use today's budget to the end without running out (pure). */
export function pacePolls(p: PaceInput): number {
  const budget = p.remaining - p.reserve - p.extraPerMin * p.minutesLeft;
  const per = Math.floor(budget / (Math.max(1, p.minutesLeft) * Math.max(1, p.callsPerPoll)));
  return Math.max(p.min, Math.min(p.max, per));
}
