/**
 * shared/football/feedStall.ts
 *
 * "The provider stopped covering this match": a fixture still reported as
 * Not Started (NS) well after its kickoff. API-Sports has no "delayed" status —
 * a real delay arrives as a NEW kickoff time (fbSyncFixtures picks it up within
 * 5 min) and a postponement as PST — so NS 10+ minutes after kickoff means the
 * live feed isn't following the match. Seen on the Liga MX Apertura 2026
 * quarter-finals (Pachuca–Chivas and León–Cruz Azul on 26-nov, Chivas–Pachuca on
 * 29-nov): played in full while the provider kept them at NS, so no score and
 * no push notifications.
 *
 * Shared by the server (alert in the logs, `fbPollLive`) and the app (the
 * "Sin datos en vivo" label instead of the kickoff time). Pure — no imports.
 */
/** Grace period after kickoff before a match still at NS counts as stalled. */
export declare const FEED_STALL_AFTER_SEC: number;
export interface FeedStallInput {
    statusShort?: string | null;
    /** Kickoff, unix seconds. */
    timestamp?: number | null;
}
/** Unix second from which `m` counts as stalled, or null if it never can. */
export declare function feedStallStartsAt(m: FeedStallInput): number | null;
/** True when the provider still says "not started" 10+ minutes after kickoff. */
export declare function isFeedStalled(m: FeedStallInput, nowSec: number): boolean;
