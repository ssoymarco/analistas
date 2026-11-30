"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.FEED_STALL_AFTER_SEC = void 0;
exports.feedStallStartsAt = feedStallStartsAt;
exports.isFeedStalled = isFeedStalled;
/** Grace period after kickoff before a match still at NS counts as stalled. */
exports.FEED_STALL_AFTER_SEC = 10 * 60;
/** Provider codes for "kickoff known, not started" (TBD has no reliable time). */
const NOT_STARTED = new Set(['NS']);
/** Unix second from which `m` counts as stalled, or null if it never can. */
function feedStallStartsAt(m) {
    const ts = Number(m.timestamp);
    if (!Number.isFinite(ts) || ts <= 0)
        return null;
    // No status code at all → we can't tell; never flag it.
    if (!m.statusShort || !NOT_STARTED.has(m.statusShort))
        return null;
    return ts + exports.FEED_STALL_AFTER_SEC;
}
/** True when the provider still says "not started" 10+ minutes after kickoff. */
function isFeedStalled(m, nowSec) {
    const at = feedStallStartsAt(m);
    return at !== null && nowSec >= at;
}
//# sourceMappingURL=feedStall.js.map