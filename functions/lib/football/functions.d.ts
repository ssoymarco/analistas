/**
 * football/functions.ts
 *
 * Cloud Functions for the API-Sports football backend.
 *
 *   fbPollLive        every 1 min   live scores + push notifications (1-4 polls/min, adaptive)
 *   fbSyncFixtures    every 5 min   fixtures for yesterday … +14 days, all leagues
 *   fbSyncStandings   every 10 min  standings of leagues that just finished a match
 *   fbDailyLeagues    daily 04:17   league catalog + standings/top players sweep
 *   fbPlayerCareers   daily 06:37   closed seasons of popular players (capped, low priority)
 *   fbAdmin           callable      operator actions (gated by BACKFILL_TOKEN)
 *   fbOnDemand        callable      team / player / preview / calendars / search, cached in Firestore
 *   fbEstadio         callable      Modo Estadio for one match: start / stop / add delay (see estadio.ts)
 *
 * Every function that talks to API-Sports binds the APISPORTS_KEY secret.
 */
export declare const fbPollLive: import("firebase-functions/v2/scheduler").ScheduleFunction;
export declare const fbSyncFixtures: import("firebase-functions/v2/scheduler").ScheduleFunction;
export declare const fbSyncStandings: import("firebase-functions/v2/scheduler").ScheduleFunction;
export declare const fbDailyLeagues: import("firebase-functions/v2/scheduler").ScheduleFunction;
/**
 * Career pages ahead of time: the closed seasons of popular players, players
 * opened lately and the main leagues' scorers (see player-careers.ts). After
 * fbDailyLeagues (it uses that night's top scorers); capped at 400 calls.
 */
export declare const fbPlayerCareers: import("firebase-functions/v2/scheduler").ScheduleFunction;
/**
 * Operator actions. `{ adminToken, action, dates? }`:
 *   action 'fixtures' — sync the given dates (YYYY-MM-DD, max 15) or the default window
 *   action 'catalog'  — refresh the league catalog
 *   action 'tables'   — standings + top players sweep
 *   action 'details'  — re-fetch the full detail (events, lineups, stats) of finished
 *                       matches by id (`ids`, max 40): heals matches the provider
 *                       corrected late before late-finals.ts existed
 * Used right after the first deploy to populate Firestore without waiting
 * for the schedules.
 */
export declare const fbAdmin: import("firebase-functions/v2/https").CallableFunction<any, Promise<{
    dates: string[];
    fixtures: number;
    written: number;
    delays: number;
    failed: string[];
    ok: boolean;
    leagues?: undefined;
    stored?: undefined;
} | {
    ok: boolean;
    leagues: number;
    stored?: undefined;
} | {
    standings: number;
    topPlayers: number;
    ok: boolean;
    leagues?: undefined;
    stored?: undefined;
} | {
    ok: boolean;
    stored: number;
    leagues?: undefined;
}>, unknown>;
/**
 * Data the app asks for the first time a screen needs it (team, squad,
 * player, match preview, season calendars, minor-league tables, search). Every
 * answer is cached in Firestore with a TTL, so API-Sports is called once per
 * document no matter how many users open it. See on-demand.ts.
 *
 * Public on purpose: onboarding searches teams before the user has a session.
 * Inputs are validated, and a daily quota reserve keeps on-demand work from
 * ever starving the live poller.
 */
export declare const fbOnDemand: import("firebase-functions/v2/https").CallableFunction<any, Promise<{
    kind: import("../shared/football/model").FbOnDemandKind;
    data: unknown;
}>, unknown>;
/**
 * Modo Estadio for one match: the device asks to get that match's pushes a few
 * minutes late (`start`), to add delay (`bump`) or to go back to normal
 * (`stop`). See estadio.ts.
 *
 * Public like fbOnDemand: guests use it too, and the notification buttons call
 * it while the app is in the background, before any session is restored. The
 * FCM token in the request is the credential — it only ever affects the device
 * that owns it, and only for the match named.
 */
export declare const fbEstadio: import("firebase-functions/v2/https").CallableFunction<any, Promise<import("../shared/football/estadio").EstadioResponse>, unknown>;
