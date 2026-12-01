"use strict";
/**
 * football/player-careers.ts — fbPlayerCareers, once a night.
 *
 * Loads the closed seasons of the players people are most likely to open, so
 * their Carrera tab is complete without waiting (each season is one provider
 * call and is kept for good, see `ensurePlayerCareer`). Capped per night and
 * low priority: it stops at the cap, at the quota reserve (with the extra
 * margin search uses) or near the function's time limit.
 *
 * Order: the curated popular players → players opened in the last two weeks
 * (their profile was fetched) → top scorers and assisters of the main leagues.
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CAREER_NIGHTLY_CAP = void 0;
exports.careerCandidates = careerCandidates;
exports.syncPlayerCareers = syncPlayerCareers;
const logger = __importStar(require("firebase-functions/logger"));
const admin_init_1 = require("../admin-init");
const freshness_1 = require("../shared/football/freshness");
const leagues_1 = require("../shared/football/leagues");
const legacyPlayerMap_json_1 = __importDefault(require("../shared/football/legacyPlayerMap.json"));
const on_demand_1 = require("./on-demand");
const store_1 = require("./store");
/** Provider calls a night may spend (~5% of the daily plan). */
exports.CAREER_NIGHTLY_CAP = 400;
/** Leagues whose top scorers / assisters are prefetched. */
const MAIN_LEAGUE_MIN_POPULARITY = 60;
const RECENT_DAYS = 14;
/** Leave room under the 540 s timeout. */
const TIME_BUDGET_MS = 420_000;
/**
 * Candidates in priority order, without repeats. Pure — exported for tests.
 */
function careerCandidates(popular, recent, leaders) {
    const out = [];
    const seen = new Set();
    for (const id of [...popular, ...recent, ...leaders]) {
        const k = String(id);
        if (!/^\d+$/.test(k) || seen.has(k))
            continue;
        seen.add(k);
        out.push(k);
    }
    return out;
}
async function recentPlayers(nowMs) {
    const snap = await admin_init_1.db.collection(store_1.COL.players)
        .where('fetchedAt', '>=', nowMs - RECENT_DAYS * 86_400_000)
        .orderBy('fetchedAt', 'desc').limit(300).select().get();
    return snap.docs.map(d => d.id);
}
async function leagueLeaders() {
    const cat = await admin_init_1.db.doc(`${store_1.COL.meta}/leagueCatalog`).get();
    const leagues = ((cat.exists ? cat.data()?.leagues : undefined) ?? {});
    const main = Object.entries(leagues_1.LEAGUE_POPULARITY)
        .filter(([, p]) => p >= MAIN_LEAGUE_MIN_POPULARITY)
        .sort((a, b) => b[1] - a[1])
        .map(([id]) => id)
        .filter(id => typeof leagues[id]?.s === 'number');
    if (!main.length)
        return [];
    const snaps = await admin_init_1.db.getAll(...main.map(id => admin_init_1.db.doc(`${store_1.COL.topscorers}/${id}_${leagues[id].s}`)));
    const out = [];
    for (const s of snaps) {
        const d = (s.exists ? s.data() : null);
        if (!d)
            continue;
        out.push(...d.scorers.slice(0, 10).map(p => p.playerId), ...d.assists.slice(0, 5).map(p => p.playerId));
    }
    return out;
}
async function syncPlayerCareers(nowMs = Date.now(), cap = exports.CAREER_NIGHTLY_CAP) {
    const startedAt = Date.now();
    const [recent, leaders] = await Promise.all([
        recentPlayers(nowMs).catch(err => { logger.warn('fbPlayerCareers: recent players failed', { err: String(err) }); return []; }),
        leagueLeaders().catch(err => { logger.warn('fbPlayerCareers: league leaders failed', { err: String(err) }); return []; }),
    ]);
    const popular = Object.values(legacyPlayerMap_json_1.default).map(String);
    const candidates = careerCandidates(popular, recent, leaders);
    let spent = 0;
    let players = 0;
    let complete = 0;
    let stoppedBy = 'end of list';
    for (const id of candidates) {
        if (spent >= cap) {
            stoppedBy = 'nightly cap';
            break;
        }
        if (Date.now() - startedAt > TIME_BUDGET_MS) {
            stoppedBy = 'time';
            break;
        }
        const snap = await admin_init_1.db.doc(`${store_1.COL.playerCareer}/${id}`).get();
        const prev = (snap.exists ? snap.data() : null);
        if (prev && prev.pending === 0 && !(0, freshness_1.isExpired)(prev, nowMs)) {
            complete++;
            continue;
        }
        const calls = Math.min(on_demand_1.CAREER_CALLS_PER_BUILD, cap - spent);
        if (!(await (0, on_demand_1.budgetAllows)(calls, nowMs, on_demand_1.LOW_PRIORITY_MARGIN))) {
            stoppedBy = 'quota reserve';
            break;
        }
        // A player may need several rounds (10 seasons each); keep going while he has some left.
        let doc = prev;
        for (let round = 0; round < 4 && spent < cap; round++) {
            const before = Object.keys(doc?.seasons ?? {}).length;
            try {
                doc = await (0, on_demand_1.ensurePlayerCareer)(Number(id), nowMs, Math.min(on_demand_1.CAREER_CALLS_PER_BUILD, cap - spent), on_demand_1.LOW_PRIORITY_MARGIN);
            }
            catch (err) {
                logger.warn('fbPlayerCareers: player failed', { id, err: String(err) });
                break;
            }
            // One call per season loaded (+1 when the season list had to be asked for).
            const loaded = Object.keys(doc.seasons ?? {}).length - before;
            spent += loaded + (prev ? 0 : 1);
            if (!doc.pending || loaded === 0)
                break;
        }
        players++;
    }
    logger.info('fbPlayerCareers: done', {
        candidates: candidates.length, players, alreadyComplete: complete, callsApprox: spent, stoppedBy,
    });
}
//# sourceMappingURL=player-careers.js.map