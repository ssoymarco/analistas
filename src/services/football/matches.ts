/**
 * football/matches.ts
 *
 * Matches as the app reads them from Firestore (`fb_matches`,
 * `fb_match_details`, `fb_match_previews` — written by the Cloud Functions in
 * functions/src/football). Real-time where it matters (lists, live scores, an
 * open match), one-shot elsewhere.
 *
 * A day is the DEVICE-LOCAL day: fixtures are selected by kickoff `timestamp`
 * between local midnight and the next, never by the UTC `date` field.
 *
 * The day list is loaded in two tiers so an ordinary app open doesn't download
 * every fixture on the planet:
 *   - curated leagues (popularity ≥ CURATED_MIN_POPULARITY) — subscribed at once;
 *   - every other league — subscribed only when the user gets that far.
 */

import {
  collection,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type QueryConstraint,
  type Unsubscribe,
} from 'firebase/firestore';
import { isLiveFresh, peekCache, putCache } from '../docCache';
import { db } from '../firebase';
import { isOutsideSyncWindow, matchDetailNeedsFetch } from '../../../functions/src/shared/football/freshness';
import { getFootballLeague } from '../../../functions/src/shared/football/leagues';
import type {
  FbMatchDetailDoc, FbMatchDoc, FbMatchPreviewDoc,
} from '../../../functions/src/shared/football/model';
import type { League, Match, MatchDetail } from '../../data/types';
import { localDayRange, localTimeOf } from './base';
import { detailFromFb, matchFromFb } from './mappers';
import { callOnDemand, loadCached } from './onDemand';

const MATCHES = 'fb_matches';
const DETAILS = 'fb_match_details';
const PREVIEWS = 'fb_match_previews';

/** Curated leagues score 5-100; the heuristic for the rest tops out at 4. */
export const CURATED_MIN_POPULARITY = 5;

// ── Grouping ─────────────────────────────────────────────────────────────────

export interface LeagueWithMatches extends League {
  matches: Match[];
  /** False for the ~1,200 leagues outside the curated catalog. */
  curated?: boolean;
}

/** Group matches by league, keeping the order in which leagues first appear. */
export function groupMatchesByLeague(matches: Match[]): LeagueWithMatches[] {
  const leagues: LeagueWithMatches[] = [];
  const byId = new Map<string, LeagueWithMatches>();
  for (const m of matches) {
    let lw = byId.get(m.leagueId);
    if (!lw) {
      const config = getFootballLeague(m.leagueId);
      lw = {
        id: m.leagueId,
        name: m.league,
        country: config?.country ?? m.leagueCountry ?? '',
        logo: m.leagueLogo || config?.flag || '⚽',
        curated: !!config,
        matches: [],
      };
      byId.set(m.leagueId, lw);
      leagues.push(lw);
    }
    lw.matches.push(m);
  }
  return leagues;
}

// ── Local cache (instant first paint) ────────────────────────────────────────
//
// The last list per query is kept on the phone (services/docCache) and painted
// immediately; the listener then replaces it.

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const listKey = (key: string) => `fb:list:${key}`;

/** Only days around today are mirrored: browsing the calendar must not grow storage without bound. */
function isCacheableDay(localDate: string): boolean {
  const { start } = localDayRange(localDate);
  return Math.abs(start - Date.now() / 1000) <= 2 * 86_400;
}

/** Live rule: a live match saved a while ago is shown as before kick-off (teams and time), without its score. */
function calm(m: Match): Match {
  if (m.status !== 'live' && m.status !== 'interrupted') return m;
  return {
    ...m, status: 'scheduled', statusShort: 'NS', time: m.timestamp ? localTimeOf(m.timestamp) : '',
    homeScore: 0, awayScore: 0, minute: undefined, stateLabel: undefined, liveClock: undefined,
    lastEvent: undefined, homeEvents: undefined, awayEvents: undefined, liveStats: undefined,
    homeScoreHT: undefined, awayScoreHT: undefined, homeRedCards: undefined, awayRedCards: undefined,
    homeYellowCards: undefined, awayYellowCards: undefined,
  };
}

/** The saved list of a query, with the live rule applied (null: nothing usable). */
function readMatchCache(key: string): Match[] | null {
  const hit = peekCache<Match[]>(listKey(key));
  if (!hit || !Array.isArray(hit.data) || Date.now() - hit.at > CACHE_TTL_MS) return null;
  return isLiveFresh(hit.at) ? hit.data : hit.data.map(calm);
}

// ── Day lists ────────────────────────────────────────────────────────────────

/**
 * Without a connection the SDK eventually answers a new listener from its
 * local cache — empty, on a cold start. That means "unknown", not "there are
 * no matches": it must neither replace what is on screen nor be persisted.
 */
const isOfflineEmpty = (snap: { empty: boolean; metadata: { fromCache: boolean } }) =>
  snap.empty && snap.metadata.fromCache;

type Tier = 'curated' | 'other';

const inTier = (m: Match, tier: Tier) =>
  tier === 'curated' ? (m.popularity ?? 0) >= CURATED_MIN_POPULARITY : (m.popularity ?? 0) < CURATED_MIN_POPULARITY;

/**
 * The tier queries filter on two fields (kickoff range + popularity), which
 * needs the composite index declared in firestore.indexes.json. If it is
 * missing or still building, Firestore rejects them with `failed-precondition`;
 * from then on (this session) each tier reads the whole day through the
 * always-available single-field index and filters on the device. Slower, but
 * the match list never depends on an index deploy.
 */
let tierIndexUnavailable = false;

function dayQuery(localDate: string, tier: Tier | null) {
  const { start, end } = localDayRange(localDate);
  const constraints: QueryConstraint[] = [where('timestamp', '>=', start), where('timestamp', '<', end)];
  if (tier === 'curated') constraints.push(where('popularity', '>=', CURATED_MIN_POPULARITY));
  if (tier === 'other') constraints.push(where('popularity', '<', CURATED_MIN_POPULARITY));
  constraints.push(orderBy('timestamp', 'asc'));
  return query(collection(db, MATCHES), ...constraints);
}

function subscribeDayTier(
  localDate: string,
  tier: Tier,
  onChange: (matches: Match[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  // The mirror exists for an instant first paint, which only the curated tier
  // of the days around today needs (the rest is loaded on request anyway).
  const useCache = tier === 'curated' && isCacheableDay(localDate);
  const cacheKey = `day:${localDate}:${tier}`;
  let live = false;
  let painted = false;
  let closed = false;
  let unsub: Unsubscribe = () => {};
  const cached = useCache ? readMatchCache(cacheKey) : null;
  if (cached) {
    // After the caller has its unsubscribe, before the first frame.
    Promise.resolve().then(() => { if (!live && !closed) { painted = true; onChange(cached); } });
  }

  const listen = (indexed: boolean) => {
    unsub = onSnapshot(
      dayQuery(localDate, indexed ? tier : null),
      snap => {
        if (isOfflineEmpty(snap)) {
          // Let the screen leave its loading state, unless the saved copy is showing.
          if (!painted && !live) onChange([]);
          return;
        }
        live = true;
        let matches = snap.docs.map(d => matchFromFb(d.data() as FbMatchDoc));
        if (!indexed) matches = matches.filter(m => inTier(m, tier));
        onChange(matches);
        if (useCache) putCache(listKey(cacheKey), matches);
      },
      err => {
        const code = (err as { code?: string }).code;
        if (indexed && code === 'failed-precondition' && !closed) {
          tierIndexUnavailable = true;
          console.warn('[matches] tier index unavailable — reading the whole day instead:', err.message);
          listen(false);
          return;
        }
        onError?.(err);
      },
    );
  };
  listen(!tierIndexUnavailable);

  return () => { closed = true; unsub(); };
}

/** Real-time fixtures of a local day in the curated leagues. */
export function subscribeFixturesByDate(
  localDate: string,
  onChange: (matches: Match[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  return subscribeDayTier(localDate, 'curated', onChange, onError);
}

/** Real-time fixtures of a local day in every league outside the curated catalog. */
export function subscribeOtherFixturesByDate(
  localDate: string,
  onChange: (matches: Match[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  return subscribeDayTier(localDate, 'other', onChange, onError);
}

/** How many fixtures a local day has in all leagues (one aggregate read, no documents). */
export async function countFixturesByDate(localDate: string): Promise<number> {
  const { start, end } = localDayRange(localDate);
  const snap = await getCountFromServer(query(
    collection(db, MATCHES),
    where('timestamp', '>=', start),
    where('timestamp', '<', end),
  ));
  return snap.data().count;
}

/**
 * A local day outside the window the backend keeps synced (results from
 * further back than yesterday, fixtures more than two weeks ahead) may not be
 * stored — or only partly: ask the backend, which fetches it once and answers
 * from a marker afterwards. The rows arrive through the day listeners.
 * Resolves to true when the backend stored something new.
 */
export async function requestDayIfUnsynced(localDate: string): Promise<boolean> {
  const utcDates = unsyncedUtcDates(localDate);
  if (!utcDates.length) return false;
  const results = await Promise.all(utcDates.map(async date => {
    try {
      const res = await callOnDemand<{ synced?: boolean }>({ kind: 'day', date });
      requestedDays.add(date);
      return !!res?.synced;
    } catch { return false; }       // offline / budget: asked again next time
  }));
  return results.some(Boolean);
}

/** UTC dates already confirmed with the backend in this session. */
const requestedDays = new Set<string>();

/** The UTC dates a local day overlaps that the schedule doesn't cover and
 *  haven't been confirmed yet (empty for the ordinary yesterday … +14 days). */
function unsyncedUtcDates(localDate: string): string[] {
  const { start, end } = localDayRange(localDate);
  const now = Date.now();
  return [...new Set([start, end - 1].map(sec => new Date(sec * 1000).toISOString().slice(0, 10)))]
    .filter(d => isOutsideSyncWindow(d, now) && !requestedDays.has(d));
}

/** True when opening this local day needs a round-trip to the backend first. */
export function dayNeedsRequest(localDate: string): boolean {
  return unsyncedUtcDates(localDate).length > 0;
}

/** One-shot: every fixture of a local day, all leagues. */
export async function getFixturesByDate(localDate: string): Promise<Match[]> {
  const { start, end } = localDayRange(localDate);
  const snap = await getDocs(query(
    collection(db, MATCHES),
    where('timestamp', '>=', start),
    where('timestamp', '<', end),
    orderBy('timestamp', 'asc'),
  ));
  return snap.docs.map(d => matchFromFb(d.data() as FbMatchDoc));
}

// ── Team fixtures inside the synced window ───────────────────────────────────

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/**
 * Fixtures of the given teams with kickoff in [fromSec, toSec), from
 * `fb_matches` (yesterday … +14 days are always there, live scores included).
 * Two queries per 30 teams (home side, away side).
 */
export async function getTeamsFixturesBetween(teamIds: string[], fromSec: number, toSec: number): Promise<Match[]> {
  const ids = [...new Set(teamIds.map(String))].filter(Boolean);
  if (!ids.length) return [];
  const byId = new Map<string, Match>();
  await Promise.all(chunk(ids, 30).flatMap(group =>
    (['homeTeam.id', 'awayTeam.id'] as const).map(async field => {
      const snap = await getDocs(query(
        collection(db, MATCHES),
        where(field, 'in', group),
        where('timestamp', '>=', fromSec),
        where('timestamp', '<', toSec),
        orderBy('timestamp', 'asc'),
      ));
      for (const d of snap.docs) {
        const m = matchFromFb(d.data() as FbMatchDoc);
        byId.set(m.id, m);
      }
    })));
  return [...byId.values()].sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
}

/** Fixtures of the given teams on a local day (covers followed teams in non-curated leagues). */
export function getTeamsFixturesByDate(teamIds: string[], localDate: string): Promise<Match[]> {
  const { start, end } = localDayRange(localDate);
  return getTeamsFixturesBetween(teamIds, start, end);
}

/**
 * Real-time version of `getTeamsFixturesByDate`: the day's matches of the
 * followed teams, whatever their league — so a followed club of a league
 * outside the curated tier keeps its score and clock live in the day list.
 * Two listeners per 30 teams.
 */
export function subscribeTeamsFixturesByDate(
  teamIds: string[],
  localDate: string,
  onChange: (matches: Match[]) => void,
): Unsubscribe {
  const ids = [...new Set(teamIds.map(String))].filter(Boolean);
  if (!ids.length) { onChange([]); return () => {}; }
  const { start, end } = localDayRange(localDate);
  const parts = new Map<string, Match[]>();
  let emitted = false;
  const emit = () => {
    emitted = true;
    const byId = new Map<string, Match>();
    for (const list of parts.values()) for (const m of list) byId.set(m.id, m);
    onChange([...byId.values()].sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0)));
  };
  // A day with none of these teams can arrive first as an empty copy from the cache and then never again
  // (the server's answer is identical, so no new snapshot fires). Listening to metadata changes delivers the
  // server's confirmation; the timer is the last resort (offline), so the screen never stays loading.
  const fallback = setTimeout(() => { if (!emitted) emit(); }, 4000);
  const unsubs = chunk(ids, 30).flatMap((group, gi) =>
    (['homeTeam.id', 'awayTeam.id'] as const).map(field => onSnapshot(
      query(
        collection(db, MATCHES),
        where(field, 'in', group),
        where('timestamp', '>=', start),
        where('timestamp', '<', end),
        orderBy('timestamp', 'asc'),
      ),
      { includeMetadataChanges: true },
      snap => {
        if (isOfflineEmpty(snap)) return;
        parts.set(`${gi}:${field}`, snap.docs.map(d => matchFromFb(d.data() as FbMatchDoc)));
        emit();
      },
      () => { if (!emitted) emit(); /* the curated tier still shows the day */ },
    )));
  return () => { clearTimeout(fallback); unsubs.forEach(u => u()); };
}

/** Fixtures of one league with kickoff in [fromSec, toSec) — the fresh overlay for a cached season calendar. */
export async function getLeagueFixturesBetween(leagueId: string | number, fromSec: number, toSec: number): Promise<Match[]> {
  const snap = await getDocs(query(
    collection(db, MATCHES),
    where('leagueId', '==', String(leagueId)),
    where('timestamp', '>=', fromSec),
    where('timestamp', '<', toSec),
    orderBy('timestamp', 'asc'),
    limit(400),
  ));
  return snap.docs.map(d => matchFromFb(d.data() as FbMatchDoc));
}

// ── Live ─────────────────────────────────────────────────────────────────────

const LIVE_STATUSES = ['live', 'interrupted'];

/** One-shot: matches in play right now, all leagues. */
export async function getLivescores(): Promise<Match[]> {
  const snap = await getDocs(query(collection(db, MATCHES), where('status', 'in', LIVE_STATUSES)));
  return snap.docs.map(d => matchFromFb(d.data() as FbMatchDoc));
}

/** How far back a match of the league can have kicked off and still be in play (extra time, a long stoppage). */
const LIVE_BACK_SEC = 6 * 3600;
/** Matches that kick off while the screen stays open are picked up too. */
const LIVE_AHEAD_SEC = 12 * 3600;

/**
 * Real-time: the matches of ONE league in play right now (the live table and
 * the league calendar only need their own league). Listens to the league's
 * matches around now — a handful of documents, with the index the calendar
 * already uses — instead of every live match in the world.
 */
export function subscribeLeagueLivescores(
  leagueId: string | number,
  onChange: (matches: Match[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const now = Math.floor(Date.now() / 1000);
  return onSnapshot(
    query(
      collection(db, MATCHES),
      where('leagueId', '==', String(leagueId)),
      where('timestamp', '>=', now - LIVE_BACK_SEC),
      where('timestamp', '<', now + LIVE_AHEAD_SEC),
      orderBy('timestamp', 'asc'),
    ),
    snap => {
      if (isOfflineEmpty(snap)) return;
      onChange(snap.docs
        .map(d => matchFromFb(d.data() as FbMatchDoc))
        .filter(m => LIVE_STATUSES.includes(m.status)));
    },
    err => onError?.(err),
  );
}

// ── Match detail ─────────────────────────────────────────────────────────────

export interface MatchDetailSubscription {
  /** The match row (score, status, clock). Null until the row is known. */
  match: Match | null;
  /** Events, lineups, statistics, H2H… assembled from whatever has arrived so far. */
  detail: MatchDetail | null;
  /** True once the row snapshot arrived (the screen can stop showing a skeleton). */
  ready: boolean;
}

/** While a match without poller coverage is open and in play, re-check its detail this often. */
const LIVE_RECHECK_MS = 60_000;
/** After a failed request (offline, budget reached), stay quiet this long. */
const FETCH_BACKOFF_MS = 4 * 60_000;

/**
 * Everything behind the match screen, in real time:
 *   fb_matches/{id}          score · status · clock      (server pushes every change)
 *   fb_match_details/{id}    events · lineups · stats     (poller for big leagues; fetched
 *                                                          on demand for the rest)
 *   fb_match_previews/{id}   H2H · absences · form · prediction · stadium (on demand)
 *
 * The callback fires whenever any of the three changes. The on-demand fetches
 * are triggered here following the shared freshness rules, so opening a match
 * of a league the poller doesn't enrich still fills in — once for everybody.
 */
export function subscribeMatchDetail(
  matchId: string,
  onChange: (sub: MatchDetailSubscription) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  let row: FbMatchDoc | null = null;
  let rowKnown = false;
  let detail: FbMatchDetailDoc | null = null;
  let detailKnown = false;
  let preview: FbMatchPreviewDoc | null = null;
  let closed = false;
  let fetching = false;
  let lastFetchAt = 0;
  let previewRequested = false;

  // What the phone already has of this match paints at once. A live match saved
  // a while ago is not shown: the screen keeps what the card gave it until the
  // fresh row arrives.
  const savedRow = peekCache<FbMatchDoc | null>(`${MATCHES}/${matchId}`);
  const savedLive = !!savedRow?.data && (LIVE_STATUSES as string[]).includes(savedRow.data.status);
  let seeded = false;
  if (savedRow?.data && !(savedLive && !isLiveFresh(savedRow.at))) {
    row = savedRow.data;
    detail = peekCache<FbMatchDetailDoc | null>(`${DETAILS}/${matchId}`)?.data ?? null;
    preview = peekCache<FbMatchPreviewDoc | null>(`${PREVIEWS}/${matchId}`)?.data ?? null;
    seeded = true;
    Promise.resolve().then(() => { if (!rowKnown) emit(); });
  }

  const emit = () => {
    if (closed || !(rowKnown || seeded)) return;
    const match = row ? matchFromFb(row) : null;
    onChange({
      match,
      detail: match ? detailFromFb(match, row, detail, preview) : null,
      ready: true,
    });
  };

  const maybeFetchDetail = () => {
    if (closed || fetching || !rowKnown || !detailKnown) return;
    const now = Date.now();
    if (now - lastFetchAt < 20_000) return; // never hammer the function
    if (!matchDetailNeedsFetch(row, detail, now)) return;
    fetching = true;
    lastFetchAt = now;
    // The function writes the docs; the snapshots above deliver them.
    callOnDemand({ kind: 'match', id: matchId })
      // Offline or the data budget is spent: keep what we have and wait a few
      // minutes before asking again.
      .catch(() => { lastFetchAt = Date.now() + FETCH_BACKOFF_MS; })
      .finally(() => { fetching = false; });
  };

  const maybeLoadPreview = () => {
    if (closed || previewRequested || !row) return;
    previewRequested = true;
    loadCached<FbMatchPreviewDoc>(`${PREVIEWS}/${matchId}`, { kind: 'matchPreview', id: matchId }, {
      onStale: stale => { if (!closed) { preview = stale; emit(); } },
    })
      .then(doc => { if (!closed) { preview = doc; emit(); } })
      .catch(() => { /* preview is optional */ });
  };

  const unsubRow = onSnapshot(
    doc(db, MATCHES, matchId),
    snap => {
      // Offline with nothing in the SDK's cache reads as "does not exist": keep what was saved.
      if (!snap.exists() && snap.metadata.fromCache && seeded) return;
      row = snap.exists() ? (snap.data() as FbMatchDoc) : null;
      if (row) putCache(`${MATCHES}/${matchId}`, row);
      rowKnown = true;
      emit();
      maybeFetchDetail();
      maybeLoadPreview();
    },
    err => onError?.(err),
  );
  const unsubDetail = onSnapshot(
    doc(db, DETAILS, matchId),
    snap => {
      if (!snap.exists() && snap.metadata.fromCache && seeded) return;
      detail = snap.exists() ? (snap.data() as FbMatchDetailDoc) : null;
      if (detail) putCache(`${DETAILS}/${matchId}`, detail);
      detailKnown = true;
      emit();
      maybeFetchDetail();
    },
    () => { detailKnown = true; maybeFetchDetail(); },
  );
  const timer = setInterval(maybeFetchDetail, LIVE_RECHECK_MS);

  return () => {
    closed = true;
    clearInterval(timer);
    unsubRow();
    unsubDetail();
  };
}
