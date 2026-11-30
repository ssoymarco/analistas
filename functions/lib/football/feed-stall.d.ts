/**
 * football/feed-stall.ts
 *
 * Alert when the provider is not following an important match: kickoff was
 * 10+ minutes ago and API-Sports still says Not Started (rule in
 * shared/football/feedStall.ts). Without this the failure is silent — the
 * poller faithfully mirrors "NS", so no score and no push ever goes out, and
 * the owner finds out from a user (Liga MX quarter-finals, 26 and 29-nov-2026).
 *
 * Runs once per minute from fbPollLive (whose gate keeps it alive from 20 min
 * before to 150 min after any kickoff). Cost: one Firestore query, no API call.
 *
 *   new stall   → logger.error  "FEED STALL: …"            (once per match)
 *   recovered   → logger.warn   "FEED STALL recuperado: …"
 *
 * Open stalls live in `fb_meta/feedStalls` (server-only write) so each one is
 * reported once across invocations. To be told at once, create a log-based
 * alert on the text "FEED STALL:" (docs/MIGRACION_API_SPORTS.md).
 */
import type { FbMatchDoc } from '../shared/football/model';
/** Leagues worth an alert: same bar as the poller's "priority" cadence (Liga MX = 100). */
export declare const FEED_STALL_MIN_POPULARITY = 20;
export interface OpenStall {
    /** Kickoff, unix seconds. */
    ts: number;
    /** When we first reported it, unix seconds. */
    at: number;
    /** "Liga MX · Guadalajara Chivas vs CF Pachuca". */
    label: string;
}
type StallRow = Pick<FbMatchDoc, 'id' | 'timestamp' | 'status' | 'statusShort' | 'popularity' | 'league' | 'homeTeam' | 'awayTeam'>;
/**
 * Pure diff (exported for tests). `rows` are the fb_matches rows with kickoff in
 * the lookback window; `open` the stalls already reported.
 */
export declare function diffFeedStalls(open: Record<string, OpenStall>, rows: StallRow[], nowSec: number): {
    opened: Array<[string, OpenStall]>;
    recovered: Array<[string, OpenStall, string]>;
    next: Record<string, OpenStall>;
};
export declare function checkFeedStalls(nowSec: number): Promise<void>;
export {};
