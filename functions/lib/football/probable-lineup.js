"use strict";
/**
 * football/probable-lineup.ts
 *
 * Our own "probable lineup". API-Sports publishes no predicted XIs, only the
 * confirmed lineup about an hour before kick-off. Until then the app shows the
 * confirmed XI of each team's PREVIOUS match, labelled with where it comes
 * from ("según su último partido · vs Atlas, 28 nov").
 *
 * Built inside the match preview (fbOnDemand kind 'matchPreview'), which already
 * knows each team's last results (the form rows carry the fixture ids):
 *  - the previous match's fb_match_details doc is reused → 0 provider calls;
 *  - when it is missing (a match nobody opened, a league the poller doesn't
 *    enrich) both teams' previous fixtures are fetched with ONE
 *    /fixtures?ids=a-b call, stored like a late final, and reused by everyone.
 *
 * Rules (owner, 1-dic-2026):
 *  - only when that previous match is at most 21 days before this one
 *    (after a long break the old XI says little → nothing is shown);
 *  - a player on the provider's absence list for THIS match is flagged;
 *  - a player sent off in that previous match is flagged as probably
 *    suspended (our own rule — API-Sports reports no Liga MX absences).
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
exports.PROBABLE_MAX_AGE_DAYS = void 0;
exports.pickSourceMatch = pickSourceMatch;
exports.detailUsable = detailUsable;
exports.buildProbableLineup = buildProbableLineup;
exports.loadProbableLineups = loadProbableLineups;
const logger = __importStar(require("firebase-functions/logger"));
const admin_init_1 = require("../admin-init");
const late_finals_1 = require("./late-finals");
const mapping_1 = require("./mapping");
const store_1 = require("./store");
exports.PROBABLE_MAX_AGE_DAYS = 21;
const DAY_SEC = 86_400;
/** The previous match the probable XI is taken from, or null. Pure. */
function pickSourceMatch(form, kickoffSec) {
    const earlier = (form ?? [])
        .filter(r => r.timestamp < kickoffSec)
        .sort((a, b) => b.timestamp - a.timestamp);
    const last = earlier[0];
    if (!last)
        return null;
    return kickoffSec - last.timestamp <= exports.PROBABLE_MAX_AGE_DAYS * DAY_SEC ? last : null;
}
function lineupOf(detail, teamId) {
    if (!detail?.lineups)
        return null;
    for (const l of [detail.lineups.home, detail.lineups.away]) {
        if (l && String(l.teamId) === String(teamId))
            return l;
    }
    return null;
}
/** Does this stored detail already answer the question (lineup there, or final without one)? Pure. */
function detailUsable(detail, teamId) {
    if (!detail)
        return false;
    const l = lineupOf(detail, teamId);
    if (l && (l.starters?.length ?? 0) >= 11)
        return true;
    // A final doc without a lineup: the provider has none — asking again won't help.
    return (0, mapping_1.isFinishedShort)(detail.statusShort ?? '');
}
/**
 * The probable XI for `teamId` from its previous match's detail doc. Pure.
 * Match facts (rating, cards, goals, subs) are dropped: only who started where.
 */
function buildProbableLineup(teamId, source, detail, absences = []) {
    const l = lineupOf(detail, teamId);
    if (!l || (l.starters?.length ?? 0) < 11)
        return null;
    // Docs stored before the accent fix carry "Sepulveda"; the ratings rows of the
    // same doc have "Á. Sepúlveda" under the same id.
    const ratingName = new Map();
    for (const r of [...(detail?.playerRatings?.home ?? []), ...(detail?.playerRatings?.away ?? [])]) {
        ratingName.set(String(r.playerId), r.name);
    }
    const absent = new Map(absences.map(a => [String(a.playerId), a]));
    const starters = l.starters.map((p) => {
        const rn = ratingName.get(p.id);
        const shortName = rn && rn !== p.name ? (0, mapping_1.displaySurname)(rn, p.name) : p.shortName;
        const out = {
            id: p.id,
            name: p.name,
            shortName,
            number: p.number,
            position: p.position,
            positionShort: p.positionShort,
            x: p.x,
            y: p.y,
        };
        if (p.formationRow != null)
            out.formationRow = p.formationRow;
        if (p.formationCol != null)
            out.formationCol = p.formationCol;
        if (p.formationRowSize != null)
            out.formationRowSize = p.formationRowSize;
        if (p.isCaptain)
            out.isCaptain = true;
        if (p.imageUrl)
            out.imageUrl = p.imageUrl;
        const a = absent.get(p.id);
        if (a)
            out.unavailable = { type: a.type, reason: a.reason, source: 'provider' };
        else if (p.redCard)
            out.unavailable = { type: 'suspension', reason: 'Red Card', source: 'redCard' };
        return out;
    });
    const lineup = {
        teamId: String(teamId),
        formation: l.formation,
        starters,
        coach: l.coach ?? '',
        source: {
            matchId: source.matchId,
            timestamp: source.timestamp,
            opponent: source.opponent,
            isHome: source.isHome,
            goalsFor: source.goalsFor,
            goalsAgainst: source.goalsAgainst,
            league: source.league,
        },
    };
    if (l.coachId)
        lineup.coachId = l.coachId;
    if (l.coachImageUrl)
        lineup.coachImageUrl = l.coachImageUrl;
    return lineup;
}
/**
 * Both probable XIs for `match`. Reads the previous matches' detail docs and,
 * only if one is missing or incomplete AND `mayFetch` allows it, fetches them
 * in a single provider call. Never throws (a preview must not fail over this).
 */
async function loadProbableLineups(match, form, absences, mayFetch) {
    const sides = [
        { key: 'home', teamId: String(match.homeTeam.id), src: pickSourceMatch(form.home, match.timestamp) },
        { key: 'away', teamId: String(match.awayTeam.id), src: pickSourceMatch(form.away, match.timestamp) },
    ];
    const result = { home: null, away: null };
    try {
        const wanted = sides.filter(s => s.src);
        if (!wanted.length)
            return result;
        const read = async () => {
            const snaps = await admin_init_1.db.getAll(...wanted.map(s => admin_init_1.db.doc(`${store_1.COL.details}/${s.src.matchId}`)));
            return new Map(wanted.map((s, i) => [s.key, snaps[i].exists ? snaps[i].data() : null]));
        };
        let docs = await read();
        const missing = [...new Set(wanted.filter(s => !detailUsable(docs.get(s.key), s.teamId)).map(s => s.src.matchId))];
        if (missing.length && await mayFetch()) {
            await (0, late_finals_1.storeFinalDetails)(missing); // one call for both (≤20 ids per call)
            docs = await read();
        }
        for (const s of wanted) {
            result[s.key] = buildProbableLineup(s.teamId, s.src, docs.get(s.key), absences[s.key]);
        }
    }
    catch (err) {
        logger.warn('probable lineup failed', { matchId: match.id, err: String(err) });
    }
    return result;
}
//# sourceMappingURL=probable-lineup.js.map