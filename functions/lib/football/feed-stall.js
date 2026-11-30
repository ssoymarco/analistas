"use strict";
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
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.FEED_STALL_MIN_POPULARITY = void 0;
exports.diffFeedStalls = diffFeedStalls;
exports.checkFeedStalls = checkFeedStalls;
const logger = __importStar(require("firebase-functions/logger"));
const admin_init_1 = require("../admin-init");
const feedStall_1 = require("../shared/football/feedStall");
const store_1 = require("./store");
/** Leagues worth an alert: same bar as the poller's "priority" cadence (Liga MX = 100). */
exports.FEED_STALL_MIN_POPULARITY = 20;
/** How far back to look: the poller's gate keeps running until kickoff + 150 min. */
const LOOKBACK_SEC = 150 * 60;
const DOC = `${store_1.COL.meta}/feedStalls`;
function labelOf(d) {
    return `${d.league} · ${d.homeTeam?.name ?? '?'} vs ${d.awayTeam?.name ?? '?'}`;
}
/**
 * Pure diff (exported for tests). `rows` are the fb_matches rows with kickoff in
 * the lookback window; `open` the stalls already reported.
 */
function diffFeedStalls(open, rows, nowSec) {
    const next = {};
    const opened = [];
    const recovered = [];
    const seen = new Set();
    for (const d of rows) {
        const id = String(d.id);
        seen.add(id);
        const stalled = (d.popularity ?? 0) >= exports.FEED_STALL_MIN_POPULARITY && (0, feedStall_1.isFeedStalled)(d, nowSec);
        if (stalled) {
            const prev = open[id];
            if (prev)
                next[id] = prev;
            else {
                const s = { ts: d.timestamp, at: nowSec, label: labelOf(d) };
                next[id] = s;
                opened.push([id, s]);
            }
        }
        else if (open[id]) {
            recovered.push([id, open[id], String(d.statusShort ?? '')]);
        }
    }
    // Entries that left the window: keep them a day so a late recovery inside the
    // window isn't re-reported, then forget them.
    for (const [id, s] of Object.entries(open)) {
        if (!seen.has(id) && nowSec - s.ts < 24 * 3600)
            next[id] = s;
    }
    return { opened, recovered, next };
}
async function checkFeedStalls(nowSec) {
    const snap = await admin_init_1.db.collection(store_1.COL.matches)
        .where('timestamp', '>=', nowSec - LOOKBACK_SEC)
        .where('timestamp', '<=', nowSec - feedStall_1.FEED_STALL_AFTER_SEC)
        .get();
    const rows = snap.docs.map(d => d.data());
    const ref = admin_init_1.db.doc(DOC);
    const cur = await ref.get();
    const open = ((cur.exists ? cur.data()?.open : undefined) ?? {});
    const { opened, recovered, next } = diffFeedStalls(open, rows, nowSec);
    for (const [id, s] of opened) {
        const mins = Math.round((nowSec - s.ts) / 60);
        logger.error(`FEED STALL: ${s.label} (partido ${id}) — API-Sports sigue en "No iniciado" ${mins} min después del inicio. ` +
            'Sin marcador ni notificaciones hasta que el proveedor lo actualice.', { matchId: id, kickoff: new Date(s.ts * 1000).toISOString(), minutesLate: mins });
    }
    for (const [id, s, short] of recovered) {
        logger.warn(`FEED STALL recuperado: ${s.label} (partido ${id}) — el proveedor ya lo reporta como ${short}.`, {
            matchId: id, stalledMinutes: Math.round((nowSec - s.at) / 60) + feedStall_1.FEED_STALL_AFTER_SEC / 60,
        });
    }
    const changed = opened.length > 0 || recovered.length > 0
        || Object.keys(next).length !== Object.keys(open).length;
    if (changed)
        await ref.set({ open: next, updatedAt: nowSec });
}
//# sourceMappingURL=feed-stall.js.map