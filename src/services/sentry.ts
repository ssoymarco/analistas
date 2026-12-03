/**
 * Sentry – crash reporting & performance monitoring
 *
 * HOW TO GET YOUR DSN:
 *   1. Go to https://sentry.io → Create account → Create Project → React Native
 *   2. Copy the DSN from: Settings → Projects → Analistas → Client Keys (DSN)
 *   3. Replace the placeholder below with your real DSN
 *   4. (Optional) Store it in .env and read via expo-constants
 *
 * IMPORTANT: Disabled in development by default so your local sessions
 * don't pollute production error counts.
 */

import * as Sentry from '@sentry/react-native';
import { IS_BETA } from '../config/variant';

// In-memory rate-limit counter — resets on each app launch.
const _sentryEventCounts = new Map<string, number>();

const SENTRY_DSN: string = 'https://4b909e1e1c12141e4efc1c001335f321@o4511302084460544.ingest.us.sentry.io/4511302091407360';

export function initSentry(): void {
  // Don't crash the app if DSN hasn't been set yet
  if (!SENTRY_DSN || SENTRY_DSN === 'YOUR_SENTRY_DSN_HERE') {
    if (__DEV__) {
      console.warn('[Sentry] DSN not configured. Set SENTRY_DSN in src/services/sentry.ts');
    }
    return;
  }

  Sentry.init({
    dsn: SENTRY_DSN,

    // Send 20% of transactions for performance monitoring.
    // Start low; increase once you confirm the data is useful.
    tracesSampleRate: 0.2,

    // Turn off in development — logs to console instead.
    enabled: !__DEV__,

    // Tag every event with environment so you can filter in the dashboard.
    // La app de pruebas (Beta) va aparte para no mezclar sus fallos con los de la tienda.
    environment: __DEV__ ? 'development' : IS_BETA ? 'beta' : 'production',

    // Attach native stack frames to JS errors (very useful for RN crashes).
    attachStacktrace: true,

    // Log Sentry SDK activity in dev (remove if too noisy).
    debug: false,

    // ── beforeSend: noise filter + per-type rate limiter ─────────────────
    // Goals:
    //   1. Drop known-benign errors that are already handled in code.
    //   2. Cap repeated errors so one flapping issue can't burn the monthly quota.
    //   3. Never drop genuine crashes (fatal = level 'fatal' or unhandled).
    beforeSend(event) {
      const ex   = event.exception?.values?.[0];
      const type  = ex?.type  ?? '';
      const value = ex?.value ?? '';

      // ── 1. Always let fatal / unhandled crashes through ───────────────
      // These are the events we actually need to investigate.
      const isFatal = event.level === 'fatal' ||
        event.exception?.values?.some(e => e.mechanism?.handled === false);
      if (isFatal) return event;

      // ── 2. Drop AbortError ────────────────────────────────────────────
      // Intentional fetch aborts via AbortController (timeouts in
      // useUserCountry + sportmonks). Non-fatal, already caught + handled.
      if (type === 'AbortError') return null;

      // ── 3. Drop Firebase offline / permission noise ───────────────────
      // These fire on every session where the device is offline or a
      // public Firestore read races with auth init. Both cases are handled
      // gracefully in the data layer (fallback to cache / retry).
      if (value.includes('client is offline')) return null;
      if (value.includes('Missing or insufficient permissions')) return null;
      if (value.includes('Failed to get document because')) return null;

      // ── 4. Drop FCM native SDK noise ──────────────────────────────────
      // RNFB native layer emits "fcm-init result" events from an anonymous
      // callback (~9k/mo, ~1.3k users). Internal init callbacks, not actionable.
      if (value.includes('fcm-init result') || value.includes('fcm-init:')) return null;

      // ── 5. Drop generic network errors ───────────────────────────────
      // RN's fetch throws TypeError("Network request failed") on any
      // connectivity blip. Our API layer already retries / shows offline
      // banner. No actionable info for us here.
      if (type === 'TypeError' && value.includes('Network request failed')) return null;

      // ── 6. Drop FCM infrastructure errors ────────────────────────────
      // [messaging/unknown] covers: getToken timeouts (REACT-NATIVE-C),
      // Android service connection failures / IOException (REACT-NATIVE-D).
      // All transient infra noise — self-resolve on next launch.
      if (value.includes('messaging/unknown')) return null;
      // expo-notifications Keychain error on iOS 26 (REACT-NATIVE-15).
      // Upstream SDK bug, no fix on our side.
      if (value.includes('getRegistrationInfoAsync')) return null;

      // ── 7. Drop upstream 5xx API errors ──────────────────────────────
      // SportMonks 503/502 = their infra down, not our bug.
      if (value.includes('SportMonks API error 5')) return null;

      // ── 8. Drop non-error captureMessage calls ────────────────────────
      // captureMessage events have no exception (event.message instead of
      // event.exception). The type/value checks above miss them entirely.
      // Only keep messages we explicitly mark as 'error' or 'fatal'.
      if (!ex && event.level !== 'error' && event.level !== 'fatal') return null;

      // ── 9. Per-type rate limit: max 25 events per session ─────────────
      // Prevents a single flapping error from consuming the whole quota.
      // captureMessage events now get their own bucket keyed by message
      // text — previously all shared key "::" and one noisy source could
      // exhaust the 25-cap for every other message in the session.
      const key = ex
        ? `${type}::${value.substring(0, 80)}`
        : `msg::${(event.message ?? '').substring(0, 80)}`;
      const count = (_sentryEventCounts.get(key) ?? 0) + 1;
      _sentryEventCounts.set(key, count);
      if (count > 25) return null;

      return event;
    },

    ignoreErrors: [
      /AbortError/i,
      /client is offline/i,
      /Missing or insufficient permissions/i,
      /Network request failed/i,
    ],
  });
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Tag the current user so errors show their ID in the Sentry dashboard.
 * Call this right after login / auth state restored.
 */
export function identifyUser(userId: string, username?: string): void {
  Sentry.setUser({ id: userId, username });
}

/**
 * Clear the user tag on logout.
 */
export function clearUser(): void {
  Sentry.setUser(null);
}

/**
 * Log a handled error without crashing.
 * Use this in catch blocks for non-fatal errors you still want tracked.
 *
 * @example
 *   try { await fetchData() }
 *   catch (err) { captureError(err, { screen: 'PartidosScreen' }) }
 */
export function captureError(error: unknown, context?: Record<string, unknown>): void {
  if (context) {
    Sentry.withScope(scope => {
      Object.entries(context).forEach(([k, v]) => scope.setExtra(k, v));
      Sentry.captureException(error);
    });
  } else {
    Sentry.captureException(error);
  }
}

/**
 * Reporta un rechazo de escritura Firestore SIN pasar por los filtros de ruido.
 *
 * ⚠️ Este helper existe por el bug de favoritos del 3 jul 2026: las reglas
 * rechazaban todas las escrituras de favoritos durante SEMANAS y fue invisible
 * porque (a) el cliente los tragaba con catch(() => {}) y (b) beforeSend +
 * ignoreErrors filtran el string "Missing or insufficient permissions" — que
 * captureException incluiría. Por eso aquí se usa captureMessage con un string
 * PROPIO (el código de error, no el mensaje crudo), que sí pasa los filtros.
 * Úsalo en TODO catch de escritura a Firestore que antes fuera silencioso.
 */
export function captureFirestoreRejection(op: string, error: unknown): void {
  try {
    const code = (error as { code?: string })?.code ?? 'unknown';
    // 'unavailable' = el SDK está offline (sin red) — esperado y no accionable,
    // NO un bug de reglas. Reportarlo solo infla Sentry sin ayudar (visto el
    // 4 jul 2026: favorites.reconcile [unavailable], ruido puro).
    if (code === 'unavailable') return;
    Sentry.withScope(scope => {
      scope.setTag('firestore_op', op);
      scope.setExtra('code', code);
      scope.setExtra('message', String((error as Error)?.message ?? error));
      Sentry.captureMessage(`firestore_write_rejected: ${op} [${code}]`, 'error');
    });
  } catch {
    // el reporting jamás debe romper al caller
  }
}

/**
 * Add a breadcrumb — a breadcrumb trail that appears before a crash.
 * Helps understand WHAT the user did before the error.
 *
 * @example
 *   addBreadcrumb('navigation', 'Navigated to MatchDetail', { matchId });
 */
export function addBreadcrumb(
  category: string,
  message: string,
  data?: Record<string, unknown>,
): void {
  Sentry.addBreadcrumb({ category, message, data, level: 'info' });
}

// Re-export the Sentry namespace so screens can use Sentry.wrap() etc.
export { Sentry };
