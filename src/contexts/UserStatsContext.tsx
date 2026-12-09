// ── User Stats Context ───────────────────────────────────────────────────────
// Tracks user engagement metrics: matches viewed and news read, with
// time-windowed stats (last 7 / 30 days) and a yearly Wrapped aggregate.
// All data persists via AsyncStorage.
// La racha diaria se quitó por decisión del dueño (9-dic-2026): lo que guardó
// en el teléfono se borra al abrir la app (`LEGACY_STREAK_KEYS`).

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── AsyncStorage keys ────────────────────────────────────────────────────────

const KEYS = {
  matchesViewed: 'analistas_matches_viewed',
  newsRead: 'analistas_news_read',
  viewedMatchIds: 'analistas_viewed_match_ids',
  readNewsIds: 'analistas_read_news_ids',
  // New keys
  goalsFromFavorites: '@analistas_goals_from_favorites',
  liveMatchesViewed: '@analistas_live_matches_viewed',
  matchEvents: '@analistas_match_events',
  newsEvents: '@analistas_news_events',
};

/** Lo que guardaba la racha: ya no se usa y se borra del teléfono. */
const LEGACY_STREAK_KEYS = [
  'analistas_streak_days',
  'analistas_last_active_date',
  'analistas_active_dates',
  'analistas_streak_recoveries_used',
  'analistas_streak_recovery_month',
  'analistas_streak_notify',
  '@analistas_longest_streak',
];

function wrappedKey(year: number): string {
  return `@analistas_wrapped_${year}`;
}

// ── Event types ──────────────────────────────────────────────────────────────

type MatchEvent = {
  ts: number;
  teamIds: string[];
  isLive: boolean;
  leagueId: string;
};

type NewsEvent = {
  ts: number;
  tags: string[];
};

// ── Wrapped yearly stats ─────────────────────────────────────────────────────

type WrappedYearStats = {
  year: number;
  matchesViewed: number;
  matchesFromFavorites: number;
  liveMatchesViewed: number;
  goalsFromFavorites: number;
  newsRead: number;
  worldCupMatches: number;
  firstOpenDate: string; // ISO date
};

// '1' = FIFA World Cup in the data source; the names are legacy sample ids.
const WORLD_CUP_LEAGUE_IDS = new Set(['1', 'copa_del_mundo', 'world_cup', 'fifa_world_cup']);

// ── Constants ────────────────────────────────────────────────────────────────

const MAX_EVENTS = 500;
const PURGE_DAYS = 90;

// ── Date helpers ─────────────────────────────────────────────────────────────

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function currentYear(): number {
  return new Date().getFullYear();
}

function isWithinDays(ts: number, days: number): boolean {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return ts >= cutoff;
}

function purgeOldEvents<T extends { ts: number }>(events: T[]): T[] {
  const cutoff = Date.now() - PURGE_DAYS * 24 * 60 * 60 * 1000;
  return events.filter(e => e.ts >= cutoff);
}

function appendEvent<T extends { ts: number }>(events: T[], event: T): T[] {
  const next = [...events, event];
  // Purge old entries first, then cap at MAX_EVENTS (drop oldest)
  const purged = purgeOldEvents(next);
  if (purged.length > MAX_EVENTS) {
    return purged.slice(purged.length - MAX_EVENTS);
  }
  return purged;
}

function computeWindowedCounts(
  matchEvents: MatchEvent[],
  newsEvents: NewsEvent[],
) {
  const matchesThisWeek = matchEvents.filter(e => isWithinDays(e.ts, 7)).length;
  const matchesThisMonth = matchEvents.filter(e => isWithinDays(e.ts, 30)).length;
  const newsThisWeek = newsEvents.filter(e => isWithinDays(e.ts, 7)).length;
  const newsThisMonth = newsEvents.filter(e => isWithinDays(e.ts, 30)).length;
  return { matchesThisWeek, matchesThisMonth, newsThisWeek, newsThisMonth };
}

// ── Default empty Wrapped stats ──────────────────────────────────────────────

function emptyWrapped(year: number): WrappedYearStats {
  return {
    year,
    matchesViewed: 0,
    matchesFromFavorites: 0,
    liveMatchesViewed: 0,
    goalsFromFavorites: 0,
    newsRead: 0,
    worldCupMatches: 0,
    firstOpenDate: todayISO(),
  };
}

// ── Context type ─────────────────────────────────────────────────────────────

interface UserStatsContextType {
  // ── Existing (backward-compatible) ──────────────────────────────────────
  matchesViewed: number;
  newsRead: number;
  incrementMatchesViewed: (matchId: string) => void;
  incrementNewsRead: (articleId: string) => void;
  resetStats: () => Promise<void>;
  // ── New computed values ──────────────────────────────────────────────────
  matchesThisWeek: number;
  matchesThisMonth: number;
  newsThisWeek: number;
  newsThisMonth: number;
  goalsFromFavorites: number;
  liveMatchesViewed: number;
  // ── New tracking functions ───────────────────────────────────────────────
  trackMatchOpened: (params: { teamIds: string[]; isLive: boolean; leagueId: string }) => Promise<void>;
  trackNewsOpened: (params: { tags?: string[] }) => Promise<void>;
  trackGoalFromFavorite: (teamId: string) => Promise<void>;
}

// ── Default context value ────────────────────────────────────────────────────

const UserStatsContext = createContext<UserStatsContextType>({
  matchesViewed: 0,
  newsRead: 0,
  incrementMatchesViewed: () => {},
  incrementNewsRead: () => {},
  resetStats: async () => {},
  matchesThisWeek: 0,
  matchesThisMonth: 0,
  newsThisWeek: 0,
  newsThisMonth: 0,
  goalsFromFavorites: 0,
  liveMatchesViewed: 0,
  trackMatchOpened: async () => {},
  trackNewsOpened: async () => {},
  trackGoalFromFavorite: async () => {},
});

export const useUserStats = () => useContext(UserStatsContext);

// ── Provider ─────────────────────────────────────────────────────────────────

export const UserStatsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Existing state
  const [matchesViewed, setMatchesViewed] = useState(0);
  const [newsRead, setNewsRead] = useState(0);
  const [viewedMatchIds, setViewedMatchIds] = useState<Set<string>>(new Set());
  const [readNewsIds, setReadNewsIds] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);

  // New state
  const [matchesThisWeek, setMatchesThisWeek] = useState(0);
  const [matchesThisMonth, setMatchesThisMonth] = useState(0);
  const [newsThisWeek, setNewsThisWeek] = useState(0);
  const [newsThisMonth, setNewsThisMonth] = useState(0);
  const [goalsFromFavorites, setGoalsFromFavorites] = useState(0);
  const [liveMatchesViewed, setLiveMatchesViewed] = useState(0);

  // Internal refs to keep latest event arrays without triggering re-renders
  // during rapid sequential tracking calls
  const matchEventsRef = useRef<MatchEvent[]>([]);
  const newsEventsRef = useRef<NewsEvent[]>([]);
  const wrappedRef = useRef<WrappedYearStats>(emptyWrapped(currentYear()));

  // ── Load persisted stats on mount ────────────────────────────────────────

  useEffect(() => {
    (async () => {
      try {
        const year = currentYear();
        const results = await AsyncStorage.multiGet([
          KEYS.matchesViewed,
          KEYS.newsRead,
          KEYS.viewedMatchIds,
          KEYS.readNewsIds,
          KEYS.goalsFromFavorites,
          KEYS.liveMatchesViewed,
          KEYS.matchEvents,
          KEYS.newsEvents,
          wrappedKey(year),
        ]);
        AsyncStorage.multiRemove(LEGACY_STREAK_KEYS).catch(() => {});

        const savedMatches = parseInt(results[0][1] ?? '0', 10) || 0;
        const savedNews = parseInt(results[1][1] ?? '0', 10) || 0;
        const savedViewedIds: string[] = results[2][1] ? JSON.parse(results[2][1]) : [];
        const savedReadIds: string[] = results[3][1] ? JSON.parse(results[3][1]) : [];
        const savedGoalsFromFavorites = parseInt(results[4][1] ?? '0', 10) || 0;
        const savedLiveMatchesViewed = parseInt(results[5][1] ?? '0', 10) || 0;
        let savedMatchEvents: MatchEvent[] = results[6][1] ? JSON.parse(results[6][1]) : [];
        let savedNewsEvents: NewsEvent[] = results[7][1] ? JSON.parse(results[7][1]) : [];
        const savedWrapped: WrappedYearStats = results[8][1]
          ? JSON.parse(results[8][1])
          : emptyWrapped(year);

        // ── Purge old events (90-day rolling window) ──
        savedMatchEvents = purgeOldEvents(savedMatchEvents);
        savedNewsEvents = purgeOldEvents(savedNewsEvents);
        // Persist pruned arrays back if anything was removed
        await AsyncStorage.multiSet([
          [KEYS.matchEvents, JSON.stringify(savedMatchEvents)],
          [KEYS.newsEvents, JSON.stringify(savedNewsEvents)],
        ]);

        // ── Compute windowed counts ──
        const windowed = computeWindowedCounts(savedMatchEvents, savedNewsEvents);

        // ── Sync refs ──
        matchEventsRef.current = savedMatchEvents;
        newsEventsRef.current = savedNewsEvents;
        wrappedRef.current = savedWrapped;

        // ── Set state ──
        setMatchesViewed(savedMatches);
        setNewsRead(savedNews);
        setViewedMatchIds(new Set(savedViewedIds));
        setReadNewsIds(new Set(savedReadIds));
        setGoalsFromFavorites(savedGoalsFromFavorites);
        setLiveMatchesViewed(savedLiveMatchesViewed);
        setMatchesThisWeek(windowed.matchesThisWeek);
        setMatchesThisMonth(windowed.matchesThisMonth);
        setNewsThisWeek(windowed.newsThisWeek);
        setNewsThisMonth(windowed.newsThisMonth);

        setReady(true);
      } catch {
        setReady(true);
      }
    })();
  }, []);

  // ── Existing tracking functions (backward compatible) ────────────────────

  const incrementMatchesViewed = useCallback((matchId: string) => {
    setViewedMatchIds(prev => {
      if (prev.has(matchId)) return prev;
      const next = new Set(prev);
      next.add(matchId);

      const newCount = next.size;
      setMatchesViewed(newCount);

      AsyncStorage.setItem(KEYS.matchesViewed, String(newCount));
      AsyncStorage.setItem(KEYS.viewedMatchIds, JSON.stringify([...next]));

      return next;
    });
  }, []);

  const incrementNewsRead = useCallback((articleId: string) => {
    setReadNewsIds(prev => {
      if (prev.has(articleId)) return prev;
      const next = new Set(prev);
      next.add(articleId);

      const newCount = next.size;
      setNewsRead(newCount);

      AsyncStorage.setItem(KEYS.newsRead, String(newCount));
      AsyncStorage.setItem(KEYS.readNewsIds, JSON.stringify([...next]));

      return next;
    });
  }, []);

  // ── New tracking: match opened ───────────────────────────────────────────

  const trackMatchOpened = useCallback(async (params: {
    teamIds: string[];
    isLive: boolean;
    leagueId: string;
  }) => {
    const event: MatchEvent = {
      ts: Date.now(),
      teamIds: params.teamIds,
      isLive: params.isLive,
      leagueId: params.leagueId,
    };

    const updatedEvents = appendEvent(matchEventsRef.current, event);
    matchEventsRef.current = updatedEvents;

    // Update windowed state
    const windowed = computeWindowedCounts(updatedEvents, newsEventsRef.current);
    setMatchesThisWeek(windowed.matchesThisWeek);
    setMatchesThisMonth(windowed.matchesThisMonth);

    // Update live matches count
    if (params.isLive) {
      setLiveMatchesViewed(prev => {
        const next = prev + 1;
        AsyncStorage.setItem(KEYS.liveMatchesViewed, String(next));
        return next;
      });
    }

    // Update Wrapped yearly stats
    const year = currentYear();
    const wrapped = { ...wrappedRef.current };
    if (wrapped.year !== year) {
      // New year — reset wrapped
      wrappedRef.current = emptyWrapped(year);
      Object.assign(wrapped, wrappedRef.current);
    }
    wrapped.matchesViewed += 1;
    if (params.isLive) wrapped.liveMatchesViewed += 1;
    if (WORLD_CUP_LEAGUE_IDS.has(params.leagueId)) wrapped.worldCupMatches += 1;
    wrappedRef.current = wrapped;

    // Persist
    await AsyncStorage.multiSet([
      [KEYS.matchEvents, JSON.stringify(updatedEvents)],
      [wrappedKey(year), JSON.stringify(wrapped)],
    ]);
  }, []);

  // ── New tracking: news opened ────────────────────────────────────────────

  const trackNewsOpened = useCallback(async (params: { tags?: string[] }) => {
    const event: NewsEvent = {
      ts: Date.now(),
      tags: params.tags ?? [],
    };

    const updatedEvents = appendEvent(newsEventsRef.current, event);
    newsEventsRef.current = updatedEvents;

    // Update windowed state
    const windowed = computeWindowedCounts(matchEventsRef.current, updatedEvents);
    setNewsThisWeek(windowed.newsThisWeek);
    setNewsThisMonth(windowed.newsThisMonth);

    // Update Wrapped yearly stats
    const year = currentYear();
    const wrapped = { ...wrappedRef.current };
    if (wrapped.year !== year) {
      wrappedRef.current = emptyWrapped(year);
      Object.assign(wrapped, wrappedRef.current);
    }
    wrapped.newsRead += 1;
    wrappedRef.current = wrapped;

    // Persist
    await AsyncStorage.multiSet([
      [KEYS.newsEvents, JSON.stringify(updatedEvents)],
      [wrappedKey(year), JSON.stringify(wrapped)],
    ]);
  }, []);

  // ── New tracking: goal from favorite team ────────────────────────────────

  const trackGoalFromFavorite = useCallback(async (_teamId: string) => {
    setGoalsFromFavorites(prev => {
      const next = prev + 1;
      AsyncStorage.setItem(KEYS.goalsFromFavorites, String(next));

      // Update Wrapped yearly stats
      const year = currentYear();
      const wrapped = { ...wrappedRef.current };
      if (wrapped.year !== year) {
        wrappedRef.current = emptyWrapped(year);
        Object.assign(wrapped, wrappedRef.current);
      }
      wrapped.goalsFromFavorites += 1;
      wrappedRef.current = wrapped;
      AsyncStorage.setItem(wrappedKey(year), JSON.stringify(wrapped));

      return next;
    });
  }, []);

  // ── Reset all stats ──────────────────────────────────────────────────────

  const resetStats = useCallback(async () => {
    setMatchesViewed(0);
    setNewsRead(0);
    setViewedMatchIds(new Set());
    setReadNewsIds(new Set());
    setMatchesThisWeek(0);
    setMatchesThisMonth(0);
    setNewsThisWeek(0);
    setNewsThisMonth(0);
    setGoalsFromFavorites(0);
    setLiveMatchesViewed(0);

    matchEventsRef.current = [];
    newsEventsRef.current = [];
    wrappedRef.current = emptyWrapped(currentYear());

    const year = currentYear();
    await AsyncStorage.multiRemove([
      ...Object.values(KEYS),
      ...LEGACY_STREAK_KEYS,
      wrappedKey(year),
    ]);
  }, []);

  // ── Render ───────────────────────────────────────────────────────────────

  // Suppress unused variable warning — `ready` is used to gate renders in
  // future UI work but the provider always renders children immediately.
  void ready;

  return (
    <UserStatsContext.Provider value={{
      // Existing
      matchesViewed,
      newsRead,
      incrementMatchesViewed,
      incrementNewsRead,
      resetStats,
      // New
      matchesThisWeek,
      matchesThisMonth,
      newsThisWeek,
      newsThisMonth,
      goalsFromFavorites,
      liveMatchesViewed,
      trackMatchOpened,
      trackNewsOpened,
      trackGoalFromFavorite,
    }}>
      {children}
    </UserStatsContext.Provider>
  );
};
