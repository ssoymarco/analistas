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

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  collection, doc, getCountFromServer, getDoc, getDocs, limit, onSnapshot, orderBy, query, where,
  type QueryConstraint, type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import { isOutsideSyncWindow, matchDetailNeedsFetch } from '../../../functions/src/shared/football/freshness';
import { getFootballLeague } from '../../../functions/src/shared/football/leagues';
import type {
  FbMatchDetailDoc, FbMatchDoc, FbMatchPreviewDoc,
} from '../../../functions/src/shared/football/model';
import type { League, Match, MatchDetail } from '../../data/types';
import { localDayRange } from './base';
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
// The Firebase web SDK has no persistent cache on React Native, so a cold
// start would wait for the network before showing anything. We mirror the
// last list per query in AsyncStorage and paint it immediately.

const CACHE_PREFIX = 'cache:fb:matches:';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_WRITE_INTERVAL_MS = 20_000;

/** Only days around today are mirrored: browsing the calendar must not grow storage without bound. */
function isCacheableDay(localDate: string): boolean {
  const { start } = localDayRange(localDate);
  return Math.abs(start - Date.now() / 1000) <= 2 * 86_400;
}

let pruned = false;
/** Once per session: drop day mirrors that are no longer around today. */
function pruneDayCaches(): void {
  if (pruned) return;
  pruned = true;
  AsyncStorage.getAllKeys()
    .then(keys => {
      const stale = keys.filter(k => {
        if (!k.startsWith(`${CACHE_PREFIX}day:`)) return false;
        const date = k.slice(`${CACHE_PREFIX}day:`.length).split(':')[0];
        return !isCacheableDay(date);
      });
      return stale.length ? AsyncStorage.multiRemove(stale) : undefined;
    })
    .catch(() => {});
}

async function readMatchCache(key: string): Promise<Match[] | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: Match[]; at: number };
    if (typeof parsed?.at !== 'number' || Date.now() - parsed.at > CACHE_TTL_MS) return null;
    return Array.isArray(parsed.data) ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Throttled writer: live lists change every few seconds; persisting each change would thrash storage. */
function makeCacheWriter(key: string): { write: (data: Match[]) => void; flush: () => void } {
  let lastWrite = 0;
  let pending: Match[] | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const persist = () => {
    timer = null;
    if (!pending) return;
    const data = pending;
    pending = null;
    lastWrite = Date.now();
    AsyncStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ data, at: lastWrite })).catch(() => {});
  };
  return {
    write: data => {
      pending = data;
      if (timer) return;
      const wait = Math.max(0, CACHE_WRITE_INTERVAL_MS - (Date.now() - lastWrite));
      timer = setTimeout(persist, wait);
    },
    flush: () => {
      if (timer) { clearTimeout(timer); timer = null; }
      persist();
    },
  };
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
  const cache = useCache ? makeCacheWriter(cacheKey) : null;
  let live = false;
  let painted = false;
  let closed = false;
  let unsub: Unsubscribe = () => {};
  pruneDayCaches();
  if (useCache) {
    readMatchCache(cacheKey).then(cached => {
      if (cached && !live && !closed) { painted = true; onChange(cached); }
    });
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
        cache?.write(matches);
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

  return () => { closed = true; unsub(); cache?.flush(); };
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

/** Real-time: matches in play right now, all leagues. */
export function subscribeLivescores(
  onChange: (matches: Match[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const cache = makeCacheWriter('live');
  let live = false;
  let painted = false;
  readMatchCache('live').then(cached => { if (cached && !live) { painted = true; onChange(cached); } });
  const unsub = onSnapshot(
    query(collection(db, MATCHES), where('status', 'in', LIVE_STATUSES)),
    snap => {
      if (isOfflineEmpty(snap)) {
        if (!painted && !live) onChange([]);
        return;
      }
      live = true;
      const matches = snap.docs.map(d => matchFromFb(d.data() as FbMatchDoc));
      onChange(matches);
      cache.write(matches);
    },
    err => onError?.(err),
  );
  return () => { unsub(); cache.flush(); };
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

  const emit = () => {
    if (closed || !rowKnown) return;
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
      row = snap.exists() ? (snap.data() as FbMatchDoc) : null;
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
      detail = snap.exists() ? (snap.data() as FbMatchDetailDoc) : null;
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

/** One-shot match row (deep links, notification taps). Fetches it on demand when it isn't stored. */
export async function getMatch(matchId: string): Promise<Match | null> {
  try {
    const snap = await getDoc(doc(db, MATCHES, String(matchId)));
    if (snap.exists()) return matchFromFb(snap.data() as FbMatchDoc);
  } catch { /* fall through to the function */ }
  try {
    const res = await callOnDemand<{ match: FbMatchDoc | null }>({ kind: 'match', id: matchId });
    return res.match ? matchFromFb(res.match) : null;
  } catch {
    return null;
  }
}
