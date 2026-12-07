/**
 * navigationRef.ts
 *
 * Singleton navigation ref — allows navigating from outside the React tree
 * (e.g., push-notification tap handlers in App.tsx / fcmInit.ts).
 *
 * Usage:
 *   1. Attach to NavigationContainer: <NavigationContainer ref={navigationRef}>
 *   2. Call navigateToMatch(match) from any module (including effects/handlers).
 *   3. On NavigationContainer onReady, call flushPendingMatchNavigation() so a
 *      cold-start tap that arrived before the navigator mounted still lands.
 */

import { createNavigationContainerRef } from '@react-navigation/native';
import type { PartidosStackParamList } from '../navigation/AppNavigator';
import type { Match } from '../data/types';
import { ANALYTICS_EVENTS, logEvent } from '../services/analytics';

export const navigationRef = createNavigationContainerRef<PartidosStackParamList>();

// ── Cold-start queue + tap dedup ──────────────────────────────────────────────
// A notification tapped while the app is KILLED fires its handler before the
// NavigationContainer mounts. navigateToMatch() can't navigate yet, so it stashes
// the target here; flushPendingMatchNavigation() (called from onReady) replays it.
type PushTarget =
  | { key: string; name: 'MatchDetail'; params: { match: Match } }
  | { key: string; name: 'BkMatch' | 'NflMatch'; params: { gameId: number } }
  | { key: string; name: 'BbMatch'; params: { gameId: string } }
  | { key: string; name: 'F1Gp'; params: { gpId: string; tab?: string } };
let pendingTarget: PushTarget | null = null;

// On iOS a single tap can surface through BOTH the expo-notifications response
// listener AND the RNFB onNotificationOpenedApp/getInitialNotification handlers.
// Dedup by target within a short window so we navigate exactly once.
let lastNavKey = '';
let lastNavAtMs = 0;
const DEDUP_WINDOW_MS = 3000;

function navigateToTarget(target: PushTarget): void {
  const now = Date.now();
  if (target.key && target.key === lastNavKey && now - lastNavAtMs < DEDUP_WINDOW_MS) {
    return; // duplicate tap from a second delivery path — ignore
  }
  if (navigationRef.isReady()) {
    lastNavKey = target.key;
    lastNavAtMs = now;
    if (target.name === 'MatchDetail') navigationRef.navigate('MatchDetail', target.params);
    else if (target.name === 'F1Gp') navigationRef.navigate('F1Gp', target.params);
    else if (target.name === 'BbMatch') navigationRef.navigate('BbMatch', target.params);
    else navigationRef.navigate(target.name, target.params);
  } else {
    pendingTarget = target;
  }
}

/**
 * Navigate to MatchDetailScreen from outside React. If the navigator isn't
 * mounted yet (cold start), the target is queued and replayed on onReady.
 */
export function navigateToMatch(match: Match): void {
  navigateToTarget({ key: match.id, name: 'MatchDetail', params: { match } });
}

/** Replay a queued cold-start navigation once the navigator is ready. */
export function flushPendingMatchNavigation(): void {
  if (pendingTarget && navigationRef.isReady()) {
    const t = pendingTarget;
    pendingTarget = null;
    navigateToTarget(t);
  }
}

/**
 * Lo que abre tocar un aviso de básquetbol, NFL, béisbol o Motor (`data.sport`):
 * el partido (BkMatch / NflMatch / BbMatch, `gameId`) o el Gran Premio en la sesión del
 * aviso (F1Gp, `gp` + `k` = tipo de sesión). Null si no es de esos deportes.
 */
export function sportPushTarget(data: Record<string, unknown> | null | undefined): PushTarget | null {
  if (!data || typeof data !== 'object') return null;
  const sport = typeof data.sport === 'string' ? data.sport : '';
  if (sport === 'basketball' || sport === 'nfl') {
    const gameId = Number(data.gameId);
    if (!Number.isFinite(gameId) || gameId <= 0) return null;
    return { key: `${sport}:${gameId}`, name: sport === 'nfl' ? 'NflMatch' : 'BkMatch', params: { gameId } };
  }
  // Béisbol: `gameId` es texto (functions/src/baseball: {sport:'baseball', type:'bb_*', gameId, leagueId}).
  if (sport === 'baseball') {
    const gameId = String(data.gameId ?? '');
    if (!/^\d+$/.test(gameId)) return null;
    return { key: `baseball:${gameId}`, name: 'BbMatch', params: { gameId } };
  }
  if (sport === 'f1') {
    const gpId = typeof data.gp === 'string' ? data.gp : '';
    if (!gpId) return null;
    const tab = typeof data.k === 'string' && data.k ? data.k : undefined;
    return { key: `f1:${gpId}:${typeof data.session === 'string' ? data.session : ''}`, name: 'F1Gp', params: tab ? { gpId, tab } : { gpId } };
  }
  return null;
}

/** Abre el partido de NBA / NFL o el Gran Premio (mismos datos que un aviso), sin contarlo como aviso abierto. */
export function openSportTarget(data: Record<string, unknown>): boolean {
  const target = sportPushTarget(data);
  if (target) navigateToTarget(target);
  return !!target;
}

/**
 * Tocar un aviso: los de básquetbol, NFL y Motor abren su pantalla; los de
 * fútbol, el partido (buildMatchStubFromPayload). Las tres vías de entrega
 * (expo-notifications, onNotificationOpenedApp, getInitialNotification) pasan por aquí.
 */
export function openPushNotification(data: Record<string, unknown> | null | undefined): void {
  const target = sportPushTarget(data);
  if (target) {
    const type = typeof data?.type === 'string' ? data.type : String(data?.sport ?? '');
    trackPushOpen(type, target.key);
    navigateToTarget(target);
    return;
  }
  const match = buildMatchStubFromPayload(data);
  if (match) navigateToMatch(match);
}

/**
 * Build a minimal Match stub from a notification's `data` payload so we can
 * navigate to MatchDetailScreen. The screen immediately loads the real fixture
 * via useFixtureDetail(match.id), so the stub only needs `id` plus enough to
 * render the header for the first frame.
 *
 * Accepts the RAW notification data record (both expo-notifications and RNFB
 * hand us `Record<string, string>` — every value is a string, so numeric
 * fields are coerced here). Returns null when there's no usable matchId/type.
 */
// Every tap on a notification goes through buildMatchStubFromPayload (three
// delivery paths can report the same tap), so the "opened" event is counted
// here, once per notification.
let lastOpenKey = '';
let lastOpenAtMs = 0;
function trackPushOpen(type: string, matchId: string): void {
  const key = `${type}:${matchId}`;
  const now = Date.now();
  if (key === lastOpenKey && now - lastOpenAtMs < DEDUP_WINDOW_MS) return;
  lastOpenKey = key;
  lastOpenAtMs = now;
  logEvent(ANALYTICS_EVENTS.PUSH_OPEN, { push_type: type, match_id: matchId }).catch(() => {});
}

export function buildMatchStubFromPayload(
  data: Record<string, unknown> | null | undefined,
): Match | null {
  if (!data || typeof data !== 'object') return null;

  const matchId = data.matchId != null ? String(data.matchId) : '';
  const type    = typeof data.type === 'string' ? data.type : '';
  if (!matchId || !type) return null;
  trackPushOpen(type, matchId);

  const toNum = (v: unknown): number => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };

  const homeName = data.homeTeam != null ? String(data.homeTeam) : '';
  const awayName = data.awayTeam != null ? String(data.awayTeam) : '';
  const homeScore = toNum(data.homeScore);
  const awayScore = toNum(data.awayScore);

  const base = {
    homeTeam: { id: '', name: homeName, shortName: homeName, logo: '' },
    awayTeam: { id: '', name: awayName, shortName: awayName, logo: '' },
    league:   typeof data.league === 'string' ? data.league : '',
    leagueId: data.leagueId != null ? String(data.leagueId) : '',
    date:     new Date().toISOString().slice(0, 10),
    isFavorite: false,
  };

  // Map the event type to a sensible placeholder status for the first frame.
  switch (type) {
    case 'matchEnd':
    case 'finalResult':
      return { ...base, id: matchId, homeScore, awayScore, status: 'finished', time: 'FT' };

    case 'matchStart':
    case 'matchReminder':
    case 'lineups':
      return {
        ...base, id: matchId, homeScore, awayScore, status: 'scheduled', time: '',
        startingAtUtc: typeof data.kickoffUtc === 'string' ? data.kickoffUtc : undefined,
      };

    // goal, goalCancelled, halftime, redCard, yellowCard, substitution,
    // regulationEnd, extraTimeStart, penaltiesStart, matchSuspended → match is in progress.
    default:
      return {
        ...base, id: matchId, homeScore, awayScore, status: 'live',
        time: data.minute != null ? `${toNum(data.minute)}'` : '',
      };
  }
}
