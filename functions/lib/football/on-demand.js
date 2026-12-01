"use strict";
/**
 * football/on-demand.ts
 *
 * Data fetched the first time somebody asks for it (the `fbOnDemand` callable)
 * instead of on a schedule: team pages, player pages, match previews, season
 * calendars, tables of leagues the scheduled sync doesn't cover, search.
 *
 * Contract with the app (shapes in shared/football/model.ts):
 *   1. the app reads the Firestore doc directly;
 *   2. only when it is missing or past `expiresAt` it calls the function;
 *   3. the function re-checks freshness itself (it is the authority), asks
 *      API-Sports, stores the doc with a TTL and returns it.
 *
 * So API-Sports is hit once per document per TTL no matter how many users
 * open the screen, and the provider key never leaves the server.
 *
 * QUOTA: on-demand work must never starve the live poller. Every fetch first
 * checks the day's remaining requests against a reserve sized for the rest of
 * the day's polling (see `onDemandReserve`). When the reserve is reached the
 * function serves the stale doc if there is one, or fails with
 * `resource-exhausted` — live scores and pushes keep working either way.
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
exports.TEAM_DETAILS_CAP = exports.CAREER_CALLS_PER_BUILD = exports.LOW_PRIORITY_MARGIN = void 0;
exports.onDemandReserve = onDemandReserve;
exports.budgetAllows = budgetAllows;
exports.normalizeSearch = normalizeSearch;
exports.ensureMatch = ensureMatch;
exports.ensureDay = ensureDay;
exports.ensureMatchPreview = ensureMatchPreview;
exports.ensureTeam = ensureTeam;
exports.ensureTeamFixtures = ensureTeamFixtures;
exports.ensureTeamStats = ensureTeamStats;
exports.ensurePlayer = ensurePlayer;
exports.ensurePlayerExtras = ensurePlayerExtras;
exports.planCareerSeasons = planCareerSeasons;
exports.ensurePlayerCareer = ensurePlayerCareer;
exports.planTeamDetails = planTeamDetails;
exports.ensureTeamDetails = ensureTeamDetails;
exports.ensureCoach = ensureCoach;
exports.ensureLeague = ensureLeague;
exports.ensureLeagueFixtures = ensureLeagueFixtures;
exports.ensureStandings = ensureStandings;
exports.ensureTopPlayers = ensureTopPlayers;
exports.ensureSearch = ensureSearch;
exports.mapLegacyPlayers = mapLegacyPlayers;
exports.handleOnDemand = handleOnDemand;
exports.toPlain = toPlain;
const https_1 = require("firebase-functions/v2/https");
const logger = __importStar(require("firebase-functions/logger"));
const admin_init_1 = require("../admin-init");
const freshness_1 = require("../shared/football/freshness");
const leagues_1 = require("../shared/football/leagues");
const legacyPlayerMap_json_1 = __importDefault(require("../shared/football/legacyPlayerMap.json"));
const legacy_1 = require("../shared/football/legacy");
const apisports_1 = require("./apisports");
const mapping_1 = require("./mapping");
const on_demand_mapping_1 = require("./on-demand-mapping");
const late_finals_1 = require("./late-finals");
const probable_lineup_1 = require("./probable-lineup");
const store_1 = require("./store");
const standings_repair_1 = require("./standings-repair");
const sync_fixtures_1 = require("./sync-fixtures");
const DAY_MS = 86_400_000;
/** Firestore caps a document at 1 MB; ~450 B per slim fixture row. */
const MAX_SEASON_FIXTURES = 1_400;
const LEGACY_PLAYER_MAP = legacyPlayerMap_json_1.default;
// ── Quota guard ──────────────────────────────────────────────────────────────
/**
 * Requests to keep untouched for the scheduled pipeline for the rest of the
 * UTC day: ~3 calls per remaining minute (live polls + enrichment + fixture
 * sync at a busy-evening rate) plus a fixed cushion. Early in the day this
 * leaves ~3,000 of the Pro plan's 7,500 for on-demand work; the share grows as
 * the day goes by and the real polling stays under the worst case.
 */
function onDemandReserve(nowMs) {
    const minuteOfDay = Math.floor((nowMs % DAY_MS) / 60_000);
    return Math.round((1440 - minuteOfDay) * 3) + 200;
}
function sameUtcDay(a, b) {
    return Math.floor(a / DAY_MS) === Math.floor(b / DAY_MS);
}
/** Requests left today as far as we know (Infinity when never observed). */
async function remainingToday(nowMs) {
    // This instance's own reading, when recent, is the freshest.
    if (apisports_1.quotaState.observedAt > 0 && nowMs - apisports_1.quotaState.observedAt < 120_000 && Number.isFinite(apisports_1.quotaState.remainingDay)) {
        return apisports_1.quotaState.remainingDay;
    }
    const q = await (0, store_1.loadQuota)().catch(() => null);
    if (!q)
        return Number.POSITIVE_INFINITY;
    // A reading from yesterday means nothing was spent yet today.
    return sameUtcDay(q.at, nowMs) ? q.remainingDay : (q.limitDay || Number.POSITIVE_INFINITY);
}
/** Calls kept free every minute for the live poller (the plan allows 300/min). */
const MINUTE_RESERVE = 80;
/** Extra headroom low-priority work (search) must leave for pages and matches. */
exports.LOW_PRIORITY_MARGIN = 500;
async function budgetAllows(cost, nowMs, margin = 0) {
    // Per-minute limit, shared with the poller: back off when this instance's
    // last reading (if recent) shows the minute is nearly spent.
    if (apisports_1.quotaState.observedAt > 0 && Date.now() - apisports_1.quotaState.observedAt < 60_000
        && Number.isFinite(apisports_1.quotaState.remainingMinute) && apisports_1.quotaState.remainingMinute - cost < MINUTE_RESERVE) {
        return false;
    }
    const remaining = await remainingToday(nowMs);
    return remaining - cost - margin >= onDemandReserve(nowMs);
}
// ── Single flight ────────────────────────────────────────────────────────────
/**
 * Requests for the same thing that arrive while one is being built (a big
 * match's preview expiring with thousands of people on it) share that one
 * build instead of each calling the provider. Per instance — enough, since an
 * instance serves many concurrent requests.
 */
const inflight = new Map();
function singleFlight(key, run) {
    const running = inflight.get(key);
    if (running)
        return running;
    const p = run().finally(() => { inflight.delete(key); });
    inflight.set(key, p);
    return p;
}
// ── Unknown ids ──────────────────────────────────────────────────────────────
/** How long an id the provider doesn't know is answered without asking again. */
const NOT_FOUND_TTL_MS = 6 * 3600_000;
const notFoundRef = (path) => admin_init_1.db.doc(`${store_1.COL.meta}/nf_${path.replace(/[^A-Za-z0-9_]/g, '_')}`);
async function isKnownMissing(path, nowMs) {
    const s = await notFoundRef(path).get().catch(() => null);
    return !!s?.exists && nowMs < Number(s.data()?.expiresAt ?? 0);
}
async function persistQuota() {
    if (apisports_1.quotaState.observedAt > 0 && Number.isFinite(apisports_1.quotaState.remainingDay)) {
        await (0, store_1.saveQuota)({ limitDay: apisports_1.quotaState.limitDay, remainingDay: apisports_1.quotaState.remainingDay, at: apisports_1.quotaState.observedAt })
            .catch(() => { });
    }
}
/**
 * Read-through cache for one Firestore document.
 *  - fresh doc → returned as is (no provider call);
 *  - otherwise `build` runs (if the quota reserve allows `cost` calls) and the
 *    result is stored with its TTL;
 *  - on a provider failure or an exhausted budget the stale doc is returned
 *    when there is one.
 */
function cached(path, nowMs, cost, build, margin = 0) {
    return singleFlight(path, () => buildCached(path, nowMs, cost, build, margin));
}
async function buildCached(path, nowMs, cost, build, margin) {
    const ref = admin_init_1.db.doc(path);
    const snap = await ref.get();
    const prev = (snap.exists ? snap.data() : null);
    if (prev && !(0, freshness_1.isExpired)(prev, nowMs))
        return prev;
    // An id the provider recently said it doesn't have: don't pay to hear it again.
    if (!prev && await isKnownMissing(path, nowMs))
        throw new https_1.HttpsError('not-found', 'Not found');
    if (!(await budgetAllows(cost, nowMs, margin))) {
        if (prev)
            return prev;
        logger.warn('fbOnDemand: quota reserve reached', { path, cost, reserve: onDemandReserve(nowMs) });
        throw new https_1.HttpsError('resource-exhausted', 'Daily data budget reached — try again later.');
    }
    let built;
    try {
        built = await build(prev);
    }
    catch (err) {
        await persistQuota();
        if (err instanceof https_1.HttpsError) {
            if (prev && err.code !== 'not-found' && err.code !== 'invalid-argument')
                return prev;
            if (!prev && err.code === 'not-found') {
                await notFoundRef(path).set({ path, at: nowMs, expiresAt: nowMs + NOT_FOUND_TTL_MS }).catch(() => { });
            }
            throw err;
        }
        if (prev) {
            logger.warn('fbOnDemand: provider failed, serving stale', { path, err: String(err) });
            return prev;
        }
        logger.error('fbOnDemand: provider failed', { path, err: String(err) });
        throw new https_1.HttpsError('unavailable', 'Could not load this right now.');
    }
    const doc = { ...built.doc, fetchedAt: nowMs, expiresAt: nowMs + built.ttlMs };
    await ref.set({ ...doc, updatedAt: admin_init_1.admin.firestore.Timestamp.now() });
    await persistQuota();
    return doc;
}
// ── Input validation ─────────────────────────────────────────────────────────
function idParam(v, name) {
    const n = typeof v === 'string' && /^\d{1,9}$/.test(v) ? Number(v) : v;
    if (typeof n !== 'number' || !Number.isInteger(n) || n <= 0 || n > 999_999_999) {
        throw new https_1.HttpsError('invalid-argument', `${name} must be a positive integer`);
    }
    return n;
}
function seasonParam(v, nowMs) {
    const n = idParam(v, 'season');
    const maxYear = new Date(nowMs).getUTCFullYear() + 1;
    if (n < 2008 || n > maxYear)
        throw new https_1.HttpsError('invalid-argument', 'season out of range');
    return n;
}
/** Lowercase ASCII letters/digits/spaces — the only characters API-Sports' search accepts. */
function normalizeSearch(raw) {
    if (typeof raw !== 'string')
        return '';
    return raw
        .normalize('NFKD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0, 40);
}
// ── League catalog (current season per league) ───────────────────────────────
let catalogCache = null;
async function loadCatalog(nowMs) {
    if (catalogCache && nowMs - catalogCache.at < 30 * 60_000)
        return catalogCache.leagues;
    const s = await admin_init_1.db.doc(`${store_1.COL.meta}/leagueCatalog`).get();
    const leagues = (s.exists ? s.data()?.leagues : undefined) ?? {};
    catalogCache = { at: nowMs, leagues };
    return leagues;
}
/** A season other than the league's current one is over: cache it for long. */
async function isPastSeason(leagueId, season, nowMs) {
    const cur = (await loadCatalog(nowMs))[String(leagueId)]?.s;
    return typeof cur === 'number' && season < cur;
}
async function readMatch(id) {
    const [m, d] = await admin_init_1.db.getAll(admin_init_1.db.doc(`${store_1.COL.matches}/${id}`), admin_init_1.db.doc(`${store_1.COL.details}/${id}`));
    return {
        match: (m.exists ? m.data() : null),
        detail: (d.exists ? d.data() : null),
    };
}
/**
 * Make sure `fb_matches/{id}` and `fb_match_details/{id}` exist and are as
 * fresh as the shared rules ask. Matches of priority leagues are enriched by
 * the live poller; this covers everything else (minor leagues, fixtures older
 * than the sync window, lineups before kickoff).
 */
function ensureMatch(id, nowMs) {
    return singleFlight(`match:${id}`, () => buildMatch(id, nowMs));
}
async function buildMatch(id, nowMs) {
    const cur = await readMatch(id);
    if (!(0, freshness_1.matchDetailNeedsFetch)(cur.match, cur.detail, nowMs))
        return cur;
    if (!cur.match && await isKnownMissing(`${store_1.COL.matches}/${id}`, nowMs))
        throw new https_1.HttpsError('not-found', 'Unknown fixture');
    // Said out loud (not a silent "nothing new") so the app backs off instead of
    // asking again every minute while the budget is spent.
    if (!(await budgetAllows(1, nowMs))) {
        throw new https_1.HttpsError('resource-exhausted', 'Daily data budget reached — try again later.');
    }
    let list;
    try {
        list = await (0, apisports_1.afGet)('/fixtures', { id });
    }
    catch (err) {
        logger.warn('fbOnDemand match: provider failed', { id, err: String(err) });
        await persistQuota();
        return cur;
    }
    const f = list[0];
    if (!f) {
        await persistQuota();
        if (!cur.match) {
            await notFoundRef(`${store_1.COL.matches}/${id}`).set({ at: nowMs, expiresAt: nowMs + NOT_FOUND_TTL_MS }).catch(() => { });
            throw new https_1.HttpsError('not-found', 'Unknown fixture');
        }
        return cur;
    }
    const nowSec = Math.floor(nowMs / 1000);
    const short = f.fixture.status.short;
    const row = (0, mapping_1.mapFixtureToMatch)(f, { nowSec, prevClock: cur.match?.liveClock ?? null });
    const detail = {
        ...(0, mapping_1.mapFixtureToDetail)(f, cur.detail?.pressure ?? null),
        fetchedAt: nowMs,
    };
    const batch = admin_init_1.db.batch();
    const stamp = admin_init_1.admin.firestore.Timestamp.now();
    batch.set(admin_init_1.db.doc(`${store_1.COL.details}/${id}`), { ...detail, updatedAt: stamp }, { merge: true });
    // The live poller owns the rows of matches in play (score, minute, clock
    // anchor); only write the row when it isn't live or doesn't exist yet.
    const writeRow = !cur.match || !(0, mapping_1.isLiveShort)(short);
    if (writeRow)
        batch.set(admin_init_1.db.doc(`${store_1.COL.matches}/${id}`), { ...row, updatedAt: stamp }, { merge: true });
    await batch.commit();
    await persistQuota();
    return { match: writeRow ? row : cur.match, detail };
}
/**
 * Store every fixture of a UTC date the scheduled sync doesn't cover (results
 * from before the window, fixtures further ahead than two weeks). One provider
 * call per date: past dates are final once fetched, future ones are refreshed
 * at most once a day. The rows land in `fb_matches`, so the app's listeners
 * pick them up.
 */
async function ensureDay(dateArg, nowMs) {
    if (typeof dateArg !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateArg) || Number.isNaN(Date.parse(`${dateArg}T00:00:00Z`))) {
        throw new https_1.HttpsError('invalid-argument', 'date must be YYYY-MM-DD');
    }
    const date = dateArg;
    const off = (0, freshness_1.utcDayOffset)(date, nowMs);
    if (off < -freshness_1.ON_DEMAND_DAY_RANGE.past || off > freshness_1.ON_DEMAND_DAY_RANGE.future) {
        throw new https_1.HttpsError('invalid-argument', 'date out of range');
    }
    // Inside the window the schedule owns the date.
    if (!(0, freshness_1.isOutsideSyncWindow)(date, nowMs))
        return { date, fixtures: 0, synced: false };
    return singleFlight(`day:${date}`, () => buildDay(date, off, nowMs));
}
async function buildDay(date, off, nowMs) {
    const ref = admin_init_1.db.doc(`${store_1.COL.meta}/day_${date}`);
    const snap = await ref.get();
    const prev = (snap.exists ? snap.data() : null);
    // Past days are final once fetched with data; an empty answer or a future
    // day is asked again after a day.
    const final = off < 0 && (prev?.fixtures ?? 0) > 0;
    const fresh = !!prev?.syncedAt && (final || nowMs - prev.syncedAt < DAY_MS);
    if (fresh)
        return { date, fixtures: prev?.fixtures ?? 0, synced: false };
    if (!(await budgetAllows(1, nowMs))) {
        throw new https_1.HttpsError('resource-exhausted', 'Daily data budget reached — try again later.');
    }
    const res = await (0, sync_fixtures_1.syncFootballFixtures)([date], nowMs);
    // A failed provider call must not mark the day as done (a past day is never
    // fetched again once marked).
    if (res.failed.length)
        throw new https_1.HttpsError('unavailable', 'Could not load that day — try again.');
    await ref.set({ syncedAt: nowMs, fixtures: res.fixtures });
    return { date, fixtures: res.fixtures, synced: true };
}
// ── matchPreview ─────────────────────────────────────────────────────────────
async function ensureVenue(venueId, nowMs) {
    if (!venueId)
        return null;
    try {
        const doc = await cached(`${store_1.COL.venues}/${venueId}`, nowMs, 1, async () => {
            const list = await (0, apisports_1.afGet)('/venues', { id: venueId });
            const v = (0, on_demand_mapping_1.mapVenue)(list[0]);
            if (!v)
                throw new https_1.HttpsError('not-found', 'Unknown venue');
            return { doc: v, ttlMs: freshness_1.FbTtl.venue };
        });
        const { fetchedAt: _f, expiresAt: _e, ...venue } = doc;
        return venue;
    }
    catch {
        return null; // a missing stadium card must not break the preview
    }
}
async function ensureMatchPreview(id, nowMs) {
    const path = `${store_1.COL.previews}/${id}`;
    // Cheap freshness check first — most calls end here without touching the match row.
    const existing = (await admin_init_1.db.doc(path).get()).data();
    if (existing && !(0, freshness_1.isExpired)(existing, nowMs))
        return existing;
    let { match } = await readMatch(id);
    if (!match)
        match = (await ensureMatch(id, nowMs)).match;
    if (!match)
        throw new https_1.HttpsError('not-found', 'Unknown fixture');
    const row = match;
    const homeId = Number(row.homeTeam.id);
    const awayId = Number(row.awayTeam.id);
    const started = (0, mapping_1.isLiveShort)(row.statusShort) || (0, mapping_1.isFinishedShort)(row.statusShort);
    // A preview that already exists is frozen once the ball rolls: no provider call.
    if (existing && started) {
        const frozen = { ...existing, expiresAt: nowMs + (0, freshness_1.matchPreviewTtlMs)(row, nowMs) };
        await admin_init_1.db.doc(path).set({ expiresAt: frozen.expiresAt }, { merge: true });
        return frozen;
    }
    // Form "as of now" is only meaningful around the match itself.
    const formRelevant = row.timestamp * 1000 > nowMs - 2 * DAY_MS;
    // 4 calls + at most 1 for the probable XIs' previous matches (usually 0).
    return cached(path, nowMs, 5, async (prev) => {
        const formFresh = !!prev && nowMs - (prev.formFetchedAt ?? 0) < 12 * 3_600_000;
        const wantForm = formRelevant && !formFresh;
        const [pred, injuries, homeLast, awayLast, venue] = await Promise.all([
            (0, apisports_1.afGet)('/predictions', { fixture: id }).catch(() => []),
            (0, apisports_1.afGet)('/injuries', { fixture: id }).catch(() => []),
            wantForm ? (0, apisports_1.afGet)('/fixtures', { team: homeId, last: 6 }).catch(() => null) : Promise.resolve(null),
            wantForm ? (0, apisports_1.afGet)('/fixtures', { team: awayId, last: 6 }).catch(() => null) : Promise.resolve(null),
            ensureVenue(row.venueId, nowMs),
        ]);
        const beforeThis = (list) => (list ?? []).filter(f => f.fixture.id !== id && f.fixture.timestamp < row.timestamp);
        const form = {
            home: homeLast ? (0, on_demand_mapping_1.mapForm)(beforeThis(homeLast), homeId) : (prev?.form.home ?? []),
            away: awayLast ? (0, on_demand_mapping_1.mapForm)(beforeThis(awayLast), awayId) : (prev?.form.away ?? []),
        };
        const absences = (0, on_demand_mapping_1.mapAbsences)(injuries, homeId);
        // Our probable XIs (the previous match's confirmed lineup) — only useful
        // before kick-off; afterwards the real lineup is there.
        const probable = started
            ? (prev?.probable ?? null)
            : await (0, probable_lineup_1.loadProbableLineups)(row, form, absences, () => budgetAllows(1, nowMs));
        return {
            doc: {
                matchId: String(id),
                homeTeamId: row.homeTeam.id,
                awayTeamId: row.awayTeam.id,
                h2h: (0, on_demand_mapping_1.mapH2H)(beforeThis(pred[0]?.h2h), id),
                absences,
                ...(probable ? { probable } : {}),
                prediction: (0, on_demand_mapping_1.mapPrediction)(pred[0]),
                form,
                formFetchedAt: homeLast || awayLast ? nowMs : (prev?.formFetchedAt ?? 0),
                venue,
            },
            ttlMs: (0, freshness_1.matchPreviewTtlMs)(row, nowMs),
        };
    });
}
// ── team ─────────────────────────────────────────────────────────────────────
async function ensureTeam(id, nowMs) {
    return cached(`${store_1.COL.teams}/${id}`, nowMs, 4, async () => {
        const [teams, squads, coaches, leagues] = await Promise.all([
            (0, apisports_1.afGet)('/teams', { id }),
            (0, apisports_1.afGet)('/players/squads', { team: id }).catch(() => []),
            (0, apisports_1.afGet)('/coachs', { team: id }).catch(() => []),
            (0, apisports_1.afGet)('/leagues', { team: id, current: 'true' }).catch(() => []),
        ]);
        if (!teams[0])
            throw new https_1.HttpsError('not-found', 'Unknown team');
        return { doc: (0, on_demand_mapping_1.mapTeam)(teams[0], squads[0], coaches, leagues, nowMs), ttlMs: freshness_1.FbTtl.team };
    });
}
async function ensureTeamFixtures(id, seasonArg, nowMs) {
    // The season that matters depends on the team's league (calendar-year vs
    // split-year), so it comes from the team doc unless the caller names one.
    const season = seasonArg ?? (await ensureTeam(id, nowMs)).season ?? new Date(nowMs).getUTCFullYear();
    return cached(`${store_1.COL.teamFixtures}/${id}_${season}`, nowMs, 1, async () => {
        const list = await (0, apisports_1.afGet)('/fixtures', { team: id, season });
        const nowSec = Math.floor(nowMs / 1000);
        const { rows } = (0, on_demand_mapping_1.capFixtures)(list.map(f => (0, on_demand_mapping_1.toFixtureLite)(f, true)), MAX_SEASON_FIXTURES, nowSec);
        const last = rows[rows.length - 1]?.timestamp ?? 0;
        const over = rows.length > 0 && rows.every(r => (0, mapping_1.isFinishedShort)(r.statusShort)) && nowSec - last > 45 * 86_400;
        return {
            doc: { teamId: String(id), season, fixtures: rows },
            ttlMs: over ? freshness_1.FbTtl.finishedSeason : rows.length ? freshness_1.FbTtl.teamFixtures : freshness_1.FbTtl.empty,
        };
    });
}
async function ensureTeamStats(id, leagueId, season, nowMs) {
    return cached(`${store_1.COL.teamStats}/${id}_${leagueId}_${season}`, nowMs, 1, async () => {
        // This endpoint answers with an object (or an empty array when it has nothing).
        const res = await (0, apisports_1.afGet)('/teams/statistics', { team: id, league: leagueId, season });
        if (Array.isArray(res) || !res?.team?.id)
            throw new https_1.HttpsError('not-found', 'No statistics for this team/league/season');
        const past = await isPastSeason(leagueId, season, nowMs);
        return { doc: (0, on_demand_mapping_1.mapTeamStats)(res), ttlMs: past ? freshness_1.FbTtl.finishedSeason : freshness_1.FbTtl.teamStats };
    });
}
// ── player / coach / venue ───────────────────────────────────────────────────
async function ensurePlayer(id, nowMs) {
    return cached(`${store_1.COL.players}/${id}`, nowMs, 3, async () => {
        // API-Sports labels a season by its starting year, so "this year and the
        // one before" always covers the running season of every league.
        const y = new Date(nowMs).getUTCFullYear();
        const seasons = [y, y - 1];
        const [cur, prevSeason, teams] = await Promise.all([
            (0, apisports_1.afGet)('/players', { id, season: seasons[0] }).catch(() => []),
            (0, apisports_1.afGet)('/players', { id, season: seasons[1] }).catch(() => []),
            (0, apisports_1.afGet)('/players/teams', { player: id }).catch(() => []),
        ]);
        const entries = [...cur, ...prevSeason];
        let profile = entries[0]?.player;
        if (!profile) {
            // No statistics in the last two seasons (retired, or a league without
            // player coverage) — the profile endpoint still knows who this is.
            const list = await (0, apisports_1.afGet)('/players/profiles', { player: id });
            profile = list[0]?.player;
        }
        const doc = (0, on_demand_mapping_1.mapPlayer)(entries, profile, teams, seasons);
        if (!doc)
            throw new https_1.HttpsError('not-found', 'Unknown player');
        return { doc, ttlMs: freshness_1.FbTtl.player };
    });
}
/** Honours, transfers and injuries: 3 calls, once a month. */
async function ensurePlayerExtras(id, nowMs) {
    return cached(`${store_1.COL.playerExtras}/${id}`, nowMs, 3, async () => {
        const [trophies, transfers, sidelined] = await Promise.all([
            (0, apisports_1.afGet)('/trophies', { player: id }),
            (0, apisports_1.afGet)('/transfers', { player: id }),
            (0, apisports_1.afGet)('/sidelined', { player: id }),
        ]);
        return {
            doc: { playerId: String(id), trophies: (0, on_demand_mapping_1.mapTrophies)(trophies), transfers: (0, on_demand_mapping_1.mapTransfers)(transfers), sidelined: (0, on_demand_mapping_1.mapSidelined)(sidelined) },
            ttlMs: freshness_1.FbTtl.playerExtras,
        };
    });
}
// ── player career (closed seasons, kept for good) ───────────────────────────
/** Provider calls one build may spend (one per season). */
exports.CAREER_CALLS_PER_BUILD = 10;
/**
 * Closed seasons still to load, newest first. "Closed" = older than the two
 * seasons `fb_players` keeps fresh (this year and the one before). Pure —
 * exported for tests.
 */
function planCareerSeasons(known, loaded, year, max) {
    const have = new Set(loaded);
    const missing = [...new Set(known)].filter(s => s < year - 1 && !have.has(s)).sort((a, b) => b - a);
    return { todo: missing.slice(0, Math.max(0, max)), pending: Math.max(0, missing.length - Math.max(0, max)) };
}
/**
 * Every closed season of a player, one /players?id&season call each, stored
 * for good in `fb_player_career/{id}`. A build loads up to `maxCalls`
 * seasons (newest first) and reports what is left in `pending`; the app asks
 * again while it reads the Carrera tab, and fbPlayerCareers fills popular
 * players at night. The doc expires on 1 January, when another season closes.
 */
async function ensurePlayerCareer(id, nowMs, maxCalls = exports.CAREER_CALLS_PER_BUILD, margin = 0) {
    return cached(`${store_1.COL.playerCareer}/${id}`, nowMs, maxCalls, async (prev) => {
        const year = new Date(nowMs).getUTCFullYear();
        let calls = maxCalls;
        // The seasons he has: from his teams when the profile is stored, else one call.
        const profile = await admin_init_1.db.doc(`${store_1.COL.players}/${id}`).get();
        let known = profile.exists
            ? (profile.data().career ?? []).flatMap(c => c.seasons)
            : [];
        if (!known.length) {
            known = await (0, apisports_1.afGet)('/players/seasons', { player: id });
            calls--;
        }
        known = [...new Set(known)].sort((a, b) => b - a);
        const seasons = { ...(prev?.seasons ?? {}) };
        const plan = planCareerSeasons(known, Object.keys(seasons).map(Number), year, calls);
        let failed = 0;
        for (let i = 0; i < plan.todo.length; i += 4) {
            await Promise.all(plan.todo.slice(i, i + 4).map(async (season) => {
                try {
                    const entries = await (0, apisports_1.afGet)('/players', { id, season });
                    seasons[String(season)] = (0, on_demand_mapping_1.mapCareerSeason)(entries[0]?.statistics ?? [], season);
                }
                catch (err) {
                    failed++;
                    logger.warn('fbOnDemand playerCareer: season failed', { id, season, err: String(err) });
                }
            }));
        }
        if (!plan.todo.length && !known.length)
            throw new https_1.HttpsError('not-found', 'No seasons for this player');
        const pending = plan.pending + failed;
        return {
            doc: { playerId: String(id), seasons, known, pending },
            // Pending → expired at once so the next ask continues; done → until a new season closes.
            ttlMs: pending ? 0 : Math.max(DAY_MS, Date.UTC(year + 1, 0, 1, 6) - nowMs),
        };
    }, margin);
}
// ── team season details (player pages' match lists) ─────────────────────────
/** Finished fixtures fetched per build: 3 calls of 20. More → `pending`, the app asks again. */
exports.TEAM_DETAILS_CAP = 60;
/**
 * Which finished fixtures still need their final detail, newest first, capped.
 * Pure — exported for tests. `stored` holds ids already known to be final.
 */
function planTeamDetails(fixtures, stored, cap = exports.TEAM_DETAILS_CAP) {
    const finished = fixtures.filter(f => (0, mapping_1.isFinishedShort)(f.statusShort)).sort((a, b) => b.timestamp - a.timestamp);
    const done = finished.filter(f => stored.has(f.id)).map(f => f.id);
    const missing = finished.filter(f => !stored.has(f.id)).map(f => f.id);
    return { done, todo: missing.slice(0, cap), pending: Math.max(0, missing.length - cap) };
}
/**
 * Every finished fixture of a team's season gets its final `fb_match_details`
 * (lineups, events, each player's line) and its `fb_matches` row, through
 * /fixtures?ids= (20 per call). Shared by every player of the team: the
 * second player of a squad costs nothing, and a final detail never expires.
 */
async function ensureTeamDetails(teamId, season, nowMs) {
    return cached(`${store_1.COL.teamDetails}/${teamId}_${season}`, nowMs, 1 + exports.TEAM_DETAILS_CAP / 20, async (prev) => {
        const cal = await ensureTeamFixtures(teamId, season, nowMs);
        const rows = cal.fixtures.map(f => ({ id: String(f.id), statusShort: f.statusShort, timestamp: f.timestamp }));
        const known = new Set(prev?.done ?? []);
        // Ids not confirmed yet may already be final (the live poller, late finals): one read each.
        const unknown = rows.filter(r => (0, mapping_1.isFinishedShort)(r.statusShort) && !known.has(r.id));
        for (let i = 0; i < unknown.length; i += 100) {
            const snaps = await admin_init_1.db.getAll(...unknown.slice(i, i + 100).map(r => admin_init_1.db.doc(`${store_1.COL.details}/${r.id}`)));
            snaps.forEach((snap, j) => {
                if ((0, late_finals_1.detailIsFinal)(snap.exists ? snap.data() : null))
                    known.add(unknown[i + j].id);
            });
        }
        const plan = planTeamDetails(rows, known);
        const stored = plan.todo.length ? await (0, late_finals_1.storeFinalDetailIds)(plan.todo, Math.floor(nowMs / 1000)) : [];
        const nowSec = Math.floor(nowMs / 1000);
        const last = Math.max(0, ...rows.map(r => r.timestamp));
        const over = rows.length > 0 && rows.every(r => (0, mapping_1.isFinishedShort)(r.statusShort)) && nowSec - last > 45 * 86_400;
        return {
            // A fixture the provider doesn't report as final yet is tried again next time.
            doc: { teamId: String(teamId), season, done: [...plan.done, ...stored], pending: plan.pending },
            ttlMs: plan.pending ? freshness_1.FbTtl.teamDetailsPending : over ? freshness_1.FbTtl.finishedSeason : freshness_1.FbTtl.teamDetails,
        };
    });
}
async function ensureCoach(id, nowMs) {
    return cached(`${store_1.COL.coaches}/${id}`, nowMs, 1, async () => {
        const list = await (0, apisports_1.afGet)('/coachs', { id });
        if (!list[0])
            throw new https_1.HttpsError('not-found', 'Unknown coach');
        return { doc: (0, on_demand_mapping_1.mapCoach)(list[0]), ttlMs: freshness_1.FbTtl.coach };
    });
}
// ── league ───────────────────────────────────────────────────────────────────
async function ensureLeague(id, nowMs) {
    return cached(`${store_1.COL.leagues}/${id}`, nowMs, 1, async () => {
        const list = await (0, apisports_1.afGet)('/leagues', { id });
        if (!list[0])
            throw new https_1.HttpsError('not-found', 'Unknown league');
        return { doc: (0, on_demand_mapping_1.mapLeague)(list[0]), ttlMs: freshness_1.FbTtl.league };
    });
}
async function ensureLeagueFixtures(id, season, nowMs) {
    return cached(`${store_1.COL.leagueFixtures}/${id}_${season}`, nowMs, 1, async () => {
        const list = await (0, apisports_1.afGet)('/fixtures', { league: id, season });
        const nowSec = Math.floor(nowMs / 1000);
        const { rows, truncated } = (0, on_demand_mapping_1.capFixtures)(list.map(f => (0, on_demand_mapping_1.toFixtureLite)(f, false)), MAX_SEASON_FIXTURES, nowSec);
        const past = await isPastSeason(id, season, nowMs);
        return {
            doc: { leagueId: String(id), season, fixtures: rows, truncated },
            ttlMs: past ? freshness_1.FbTtl.finishedSeason : rows.length ? freshness_1.FbTtl.leagueFixtures : freshness_1.FbTtl.empty,
        };
    });
}
/** Docs kept fresh by a schedule carry no `expiresAt`; trust them for a day. */
function scheduledDocFresh(doc, nowMs) {
    const ts = doc?.updatedAt;
    const at = typeof ts?.toMillis === 'function' ? ts.toMillis() : 0;
    return at > 0 && nowMs - at < 36 * 3_600_000;
}
async function ensureStandings(id, season, nowMs) {
    const path = `${store_1.COL.standings}/${id}_${season}`;
    const snap = await admin_init_1.db.doc(path).get();
    const prev = (snap.exists ? snap.data() : null);
    const cat = (await loadCatalog(nowMs))[String(id)];
    const scheduled = (leagues_1.LEAGUE_POPULARITY[id] ?? 0) >= 20 && cat?.s === season;
    if (prev && typeof prev.expiresAt === 'number' && prev.expiresAt > nowMs)
        return prev;
    // Tables of priority leagues are refreshed by fbSyncStandings / fbDailyLeagues.
    if (prev && scheduled && scheduledDocFresh(prev, nowMs))
        return prev;
    if (!(await budgetAllows(1, nowMs))) {
        if (prev)
            return prev;
        throw new https_1.HttpsError('resource-exhausted', 'Daily data budget reached — try again later.');
    }
    let doc;
    try {
        const res = await (0, apisports_1.afGet)('/standings', { league: id, season });
        doc = res[0] ? (0, mapping_1.mapStandings)(res[0]) : { leagueId: String(id), season, groups: [] };
        // A row can come without its team id (provider glitch): identify the team.
        doc = await (0, standings_repair_1.repairStandings)(doc, prev);
    }
    catch (err) {
        await persistQuota();
        if (prev)
            return prev;
        logger.warn('fbOnDemand standings: provider failed', { id, season, err: String(err) });
        throw new https_1.HttpsError('unavailable', 'Could not load this right now.');
    }
    const past = typeof cat?.s === 'number' && season < cat.s;
    const ttl = past ? freshness_1.FbTtl.finishedSeason : doc.groups.length ? freshness_1.FbTtl.standings : freshness_1.FbTtl.empty;
    const out = { ...doc, fetchedAt: nowMs, expiresAt: nowMs + ttl };
    await admin_init_1.db.doc(path).set({ ...out, updatedAt: admin_init_1.admin.firestore.Timestamp.now() });
    await persistQuota();
    return out;
}
async function ensureTopPlayers(id, season, nowMs) {
    const path = `${store_1.COL.topscorers}/${id}_${season}`;
    const snap = await admin_init_1.db.doc(path).get();
    const prev = (snap.exists ? snap.data() : null);
    const cat = (await loadCatalog(nowMs))[String(id)];
    const scheduled = (leagues_1.LEAGUE_POPULARITY[id] ?? 0) >= 50 && cat?.s === season;
    if (prev && typeof prev.expiresAt === 'number' && prev.expiresAt > nowMs)
        return prev;
    if (prev && scheduled && scheduledDocFresh(prev, nowMs))
        return prev;
    if (!(await budgetAllows(3, nowMs))) {
        if (prev)
            return prev;
        throw new https_1.HttpsError('resource-exhausted', 'Daily data budget reached — try again later.');
    }
    let body;
    try {
        const [scorers, assists, yellows] = await Promise.all([
            (0, apisports_1.afGet)('/players/topscorers', { league: id, season }),
            (0, apisports_1.afGet)('/players/topassists', { league: id, season }).catch(() => []),
            (0, apisports_1.afGet)('/players/topyellowcards', { league: id, season }).catch(() => []),
        ]);
        body = {
            leagueId: String(id), season,
            scorers: (0, mapping_1.mapTopPlayers)(scorers, 'goals'),
            assists: (0, mapping_1.mapTopPlayers)(assists, 'assists'),
            yellowCards: (0, mapping_1.mapTopPlayers)(yellows, 'yellow'),
        };
    }
    catch (err) {
        await persistQuota();
        if (prev)
            return prev;
        logger.warn('fbOnDemand topPlayers: provider failed', { id, season, err: String(err) });
        throw new https_1.HttpsError('unavailable', 'Could not load this right now.');
    }
    const past = typeof cat?.s === 'number' && season < cat.s;
    const empty = !body.scorers.length && !body.assists.length && !body.yellowCards.length;
    const ttl = past ? freshness_1.FbTtl.finishedSeason : empty ? freshness_1.FbTtl.empty : freshness_1.FbTtl.topPlayers;
    const out = { ...body, fetchedAt: nowMs, expiresAt: nowMs + ttl };
    await admin_init_1.db.doc(path).set({ ...out, updatedAt: admin_init_1.admin.firestore.Timestamp.now() });
    await persistQuota();
    return out;
}
// ── search ───────────────────────────────────────────────────────────────────
async function ensureSearch(rawQuery, nowMs) {
    const q = normalizeSearch(rawQuery);
    if (q.length < 3)
        throw new https_1.HttpsError('invalid-argument', 'search needs at least 3 letters');
    const key = q.replace(/ /g, '_');
    // Lowest priority: search only spends what pages and matches won't need.
    return cached(`${store_1.COL.search}/${key}`, nowMs, 2, async () => {
        const tokens = q.split(' ').filter(t => t.length >= 3);
        // API-Sports matches players by surname: search the last usable word and
        // rank by how many of the other words also appear in the full name.
        const playerTerm = tokens[tokens.length - 1] ?? q;
        const [teams, players] = await Promise.all([
            (0, apisports_1.afGet)('/teams', { search: q }).catch(() => []),
            (0, apisports_1.afGet)('/players/profiles', { search: playerTerm }).catch(() => []),
        ]);
        const words = q.split(' ');
        const score = (e) => {
            const full = normalizeSearch(`${e.player.firstname ?? ''} ${e.player.lastname ?? ''} ${e.player.name ?? ''}`);
            return words.filter(w => full.includes(w)).length;
        };
        const ranked = players
            .map((e, i) => ({ e, i, s: score(e) }))
            .filter(x => x.s > 0)
            .sort((a, b) => b.s - a.s || a.i - b.i)
            .map(x => x.e);
        // Team search also matches the country ("mexico" → every Mexican club):
        // name matches first, the rest in API order.
        const byName = (e) => (normalizeSearch(e.team.name).includes(q) ? 0 : 1);
        const teamRows = [...teams].sort((a, b) => byName(a) - byName(b));
        const doc = { q, teams: (0, on_demand_mapping_1.mapSearchTeams)(teamRows), players: (0, on_demand_mapping_1.mapSearchPlayers)(ranked) };
        const empty = !doc.teams.length && !doc.players.length;
        return { doc, ttlMs: empty ? freshness_1.FbTtl.empty : freshness_1.FbTtl.search };
    }, exports.LOW_PRIORITY_MARGIN);
}
function asciiWords(s) {
    return normalizeSearch(s ?? '').split(' ').filter(w => w.length >= 3);
}
/**
 * Find the API-Sports player for a Sportmonks player id, using the Sportmonks
 * profile archived in Firestore `players/{id}` (surname + date of birth; the
 * current club's squad as a tie-breaker). Returns null when there is no
 * confident match — a wrong player would be worse than none.
 */
async function resolveLegacyPlayer(smId) {
    const snap = await admin_init_1.db.doc(`players/${smId}`).get();
    const raw = (snap.exists ? snap.data()?.raw : null);
    if (!raw)
        return { afId: null, name: null };
    const name = raw.display_name || raw.common_name || raw.name || null;
    const dob = (raw.date_of_birth ?? '').slice(0, 10);
    const surnameWords = asciiWords(raw.lastname).length ? asciiWords(raw.lastname) : asciiWords(raw.name).slice(-1);
    const firstWords = asciiWords(raw.firstname);
    if (!surnameWords.length)
        return { afId: null, name };
    const matches = (p) => {
        if (dob && p.birth?.date)
            return p.birth.date === dob;
        return false;
    };
    if (dob) {
        for (const term of [...new Set([surnameWords[0], surnameWords[surnameWords.length - 1]])]) {
            for (let page = 1; page <= 3; page++) {
                const list = await (0, apisports_1.afGet)('/players/profiles', { search: term, page })
                    .catch(() => []);
                const hits = list.filter(e => matches(e.player));
                if (hits.length === 1)
                    return { afId: String(hits[0].player.id), name };
                if (hits.length > 1) {
                    // Same surname and birthday (twins, namesakes): the first name decides.
                    const byFirst = hits.filter(e => asciiWords(e.player.firstname ?? '').some(w => firstWords.includes(w)));
                    if (byFirst.length === 1)
                        return { afId: String(byFirst[0].player.id), name };
                    return { afId: null, name };
                }
                if (list.length < 250)
                    break;
            }
        }
    }
    // No birthday match: look for the surname in his current club's squad.
    const today = new Date().toISOString().slice(0, 10);
    const club = (raw.teams ?? []).find(t => t.team?.type !== 'national' && (t.active === true || !t.end || t.end > today));
    const afTeam = club?.team_id ? (0, legacy_1.mapLegacyTeamId)(club.team_id) : undefined;
    if (afTeam) {
        const squads = await (0, apisports_1.afGet)('/players/squads', { team: afTeam }).catch(() => []);
        const hits = (squads[0]?.players ?? []).filter(p => {
            const words = asciiWords(p.name);
            return surnameWords.some(w => words.includes(w));
        });
        if (hits.length === 1)
            return { afId: String(hits[0].id), name };
    }
    return { afId: null, name };
}
/** Time one legacyPlayers request may spend on provider lookups. */
const LEGACY_LOOKUP_BUDGET_MS = 15_000;
async function mapLegacyPlayers(idsArg, nowMs) {
    if (!Array.isArray(idsArg) || idsArg.length === 0 || idsArg.length > 40) {
        throw new https_1.HttpsError('invalid-argument', 'ids must be 1-40 player ids');
    }
    const ids = [...new Set(idsArg.map(v => String(idParam(v, 'id'))))];
    const out = {};
    const pending = [];
    for (const id of ids) {
        const fixed = LEGACY_PLAYER_MAP[id];
        if (fixed)
            out[id] = String(fixed);
        else
            pending.push(id);
    }
    if (pending.length) {
        const snaps = await admin_init_1.db.getAll(...pending.map(id => admin_init_1.db.doc(`${store_1.COL.legacyPlayers}/${id}`)));
        const todo = [];
        snaps.forEach((s, i) => {
            const d = (s.exists ? s.data() : null);
            // Failed lookups are retried after a week (the provider adds players over time).
            if (d && (d.afId || nowMs - d.resolvedAt < 7 * DAY_MS))
                out[pending[i]] = d.afId;
            else
                todo.push(pending[i]);
        });
        const startedAt = Date.now();
        for (const id of todo) {
            // Up to 7 calls each (two surname searches of three pages + a squad). The
            // rest is left for a later launch when the budget or the caller's
            // patience (its request times out at 25 s) runs short.
            if (Date.now() - startedAt > LEGACY_LOOKUP_BUDGET_MS)
                break;
            if (!(await budgetAllows(7, nowMs, exports.LOW_PRIORITY_MARGIN)))
                break;
            let res;
            try {
                res = await resolveLegacyPlayer(id);
            }
            catch (err) {
                logger.warn('fbOnDemand legacyPlayers: lookup failed', { id, err: String(err) });
                continue;
            }
            const doc = { smId: id, afId: res.afId, name: res.name, resolvedAt: nowMs };
            await admin_init_1.db.doc(`${store_1.COL.legacyPlayers}/${id}`).set(doc);
            out[id] = res.afId;
        }
        await persistQuota();
    }
    return out;
}
// ── Dispatcher ───────────────────────────────────────────────────────────────
const KINDS = new Set([
    'match', 'matchPreview', 'day', 'team', 'teamFixtures', 'teamStats', 'player', 'playerExtras', 'playerCareer', 'teamDetails', 'coach', 'venue',
    'league', 'leagueFixtures', 'standings', 'topPlayers', 'search', 'legacyPlayers',
]);
/** Route one request. Always resolves to `{ kind, data }` or throws an HttpsError. */
async function handleOnDemand(req, nowMs = Date.now()) {
    const kind = req?.kind;
    if (typeof kind !== 'string' || !KINDS.has(kind))
        throw new https_1.HttpsError('invalid-argument', 'unknown kind');
    const r = req;
    const season = () => seasonParam(r.season, nowMs);
    switch (kind) {
        case 'match':
            return { kind, data: await ensureMatch(idParam(r.id, 'id'), nowMs) };
        case 'matchPreview':
            return { kind, data: await ensureMatchPreview(idParam(r.id, 'id'), nowMs) };
        case 'day':
            return { kind, data: await ensureDay(r.date, nowMs) };
        case 'team':
            return { kind, data: await ensureTeam(idParam(r.id, 'id'), nowMs) };
        case 'teamFixtures':
            return { kind, data: await ensureTeamFixtures(idParam(r.id, 'id'), r.season === undefined || r.season === null ? undefined : season(), nowMs) };
        case 'teamStats':
            return { kind, data: await ensureTeamStats(idParam(r.id, 'id'), idParam(r.leagueId, 'leagueId'), season(), nowMs) };
        case 'player':
            return { kind, data: await ensurePlayer(idParam(r.id, 'id'), nowMs) };
        case 'playerExtras':
            return { kind, data: await ensurePlayerExtras(idParam(r.id, 'id'), nowMs) };
        case 'playerCareer':
            return { kind, data: await ensurePlayerCareer(idParam(r.id, 'id'), nowMs) };
        case 'teamDetails':
            return { kind, data: await ensureTeamDetails(idParam(r.id, 'id'), season(), nowMs) };
        case 'coach':
            return { kind, data: await ensureCoach(idParam(r.id, 'id'), nowMs) };
        case 'venue': {
            const v = await ensureVenue(idParam(r.id, 'id'), nowMs);
            if (!v)
                throw new https_1.HttpsError('not-found', 'Unknown venue');
            return { kind, data: v };
        }
        case 'league':
            return { kind, data: await ensureLeague(idParam(r.id, 'id'), nowMs) };
        case 'leagueFixtures':
            return { kind, data: await ensureLeagueFixtures(idParam(r.id, 'id'), season(), nowMs) };
        case 'standings':
            return { kind, data: await ensureStandings(idParam(r.id, 'id'), season(), nowMs) };
        case 'topPlayers':
            return { kind, data: await ensureTopPlayers(idParam(r.id, 'id'), season(), nowMs) };
        case 'search':
            return { kind, data: await ensureSearch(r.q, nowMs) };
        case 'legacyPlayers':
            return { kind, data: await mapLegacyPlayers(r.ids, nowMs) };
    }
}
/** Callable results must be plain JSON: drop Firestore Timestamps (`updatedAt`). */
function toPlain(value) {
    return JSON.parse(JSON.stringify(value, (k, v) => (k === 'updatedAt' ? undefined : v)));
}
//# sourceMappingURL=on-demand.js.map