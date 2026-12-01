"use strict";
/**
 * football/late-finals.ts
 *
 * Matches the live poller never saw being played. When the provider leaves a
 * fixture at "NS" during the whole match (feed-stall.ts) and corrects it hours
 * later straight to FT, only fbSyncFixtures notices — and the date endpoint it
 * reads carries no events, lineups or statistics. Before this module the
 * corrected match got its final score but its detail stayed frozen at the last
 * pre-kickoff fetch: 0 goals, 0 cards, no lineups (Liga MX quarter-finals,
 * 26 and 29-nov-2026), until some user happened to open it.
 *
 * fbSyncFixtures hands over every priority fixture whose status jumped to a
 * final one since its previous run. Those whose detail doc is already final
 * (the poller handled the match normally — the common case) are skipped with
 * one Firestore read each; the rest are re-fetched via /fixtures?ids= (20 per
 * call, events + lineups + statistics + players) and stored: detail doc, the
 * row's event lines/cards, and the league is marked for a standings refresh.
 *
 * No push is sent: a "final" hours after the whistle would be noise.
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
exports.LATE_FINAL_MIN_POPULARITY = void 0;
exports.isLateFinalTransition = isLateFinalTransition;
exports.detailIsFinal = detailIsFinal;
exports.storeFinalDetails = storeFinalDetails;
exports.storeFinalDetailIds = storeFinalDetailIds;
exports.healLateFinals = healLateFinals;
const logger = __importStar(require("firebase-functions/logger"));
const admin_init_1 = require("../admin-init");
const apisports_1 = require("./apisports");
const mapping_1 = require("./mapping");
const store_1 = require("./store");
/** Same bar as the poller's detail enrichment (it only enriches these). */
exports.LATE_FINAL_MIN_POPULARITY = 20;
/** Safety cap per run: 3 provider calls. */
const MAX_PER_RUN = 60;
/**
 * Did this fixture just become final without the poller? Pure — exported for
 * tests. `prevShort` is the status the sync stored on its previous run
 * (undefined on the first sighting: nothing to compare, so no).
 */
function isLateFinalTransition(prevShort, short, popularity) {
    if (!prevShort || popularity < exports.LATE_FINAL_MIN_POPULARITY)
        return false;
    return (0, mapping_1.isFinishedShort)(short) && !(0, mapping_1.isFinishedShort)(prevShort);
}
/** Detail doc already holds the final picture → nothing to do. Pure — exported for tests. */
function detailIsFinal(d) {
    return !!d && (0, mapping_1.isFinishedShort)(d.statusShort ?? '');
}
/** Fetch + store the final detail of `ids` (no check). Returns how many were stored. */
async function storeFinalDetails(ids, nowSec = Math.floor(Date.now() / 1000)) {
    return (await storeFinalDetailIds(ids, nowSec)).length;
}
/**
 * Same, returning the ids stored: only fixtures the provider reports as final
 * are written (a fixture it still has as live or postponed is left alone).
 */
async function storeFinalDetailIds(ids, nowSec = Math.floor(Date.now() / 1000)) {
    const fixtures = [];
    for (let i = 0; i < ids.length; i += 20) {
        fixtures.push(...await (0, apisports_1.afGet)('/fixtures', { ids: ids.slice(i, i + 20).join('-') }));
    }
    const writes = [];
    const stored = [];
    for (const f of fixtures) {
        if (!(0, mapping_1.isFinishedShort)(f.fixture.status.short))
            continue;
        writes.push((0, store_1.detailWrite)((0, mapping_1.mapFixtureToDetail)(f, null)));
        // Full row: scorers / red cards / last event lines that the date endpoint can't give.
        writes.push((0, store_1.matchWrite)((0, mapping_1.mapFixtureToMatch)(f, { nowSec })));
        stored.push(String(f.fixture.id));
    }
    if (writes.length)
        await (0, store_1.commitSets)(writes);
    return stored;
}
/** Called by fbSyncFixtures with this run's late-final candidates. Never throws. */
async function healLateFinals(candidates, nowSec) {
    if (!candidates.length)
        return;
    try {
        const unique = [...new Map(candidates.map(c => [c.id, c])).values()].slice(0, MAX_PER_RUN);
        const snaps = await admin_init_1.db.getAll(...unique.map(c => admin_init_1.db.doc(`${store_1.COL.details}/${c.id}`)));
        const todo = unique.filter((_, i) => !detailIsFinal(snaps[i].exists ? snaps[i].data() : null));
        if (!todo.length)
            return;
        const stored = await storeFinalDetails(todo.map(c => c.id), nowSec);
        await (0, store_1.markStandingsDirty)([...new Set(todo.map(c => c.leagueId))]);
        logger.warn(`Final tardío: detalle completo guardado para ${stored} partido(s) que el poller no vio en vivo`, {
            matchIds: todo.map(c => c.id),
        });
    }
    catch (err) {
        logger.error('healLateFinals failed', { err: String(err) });
    }
}
//# sourceMappingURL=late-finals.js.map