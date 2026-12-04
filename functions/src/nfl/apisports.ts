/**
 * nfl/apisports.ts
 *
 * HTTP client for API-Sports american-football v1 (https://v1.american-football.api-sports.io).
 *
 * - Its own subscription, apart from football and basketball: Pro plan since
 *   2-dic-2026 (7,500 calls/day, 300/min; it expires 2-ene-2027 unless renewed).
 *   Every API-Sports sport keeps its own daily quota, even with one account key.
 *   The key lives in the Firebase secret APISPORTS_NFL_KEY
 *   (`firebase functions:secrets:set APISPORTS_NFL_KEY`). Every function
 *   that calls the provider lists it in `secrets: [...]`. Local scripts read the
 *   environment variable of the same name.
 * - Its own quota reading (from the response headers) and its own call counter,
 *   so the NFL jobs never spend another sport's budget.
 * - Retries 429 / 5xx / network errors with a short backoff (same as football).
 * - `nflCallHook` lets the local test script count and save every call.
 */

import { defineSecret } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import type { NflEnvelope } from './apisports-types';

export const APISPORTS_NFL_KEY = defineSecret('APISPORTS_NFL_KEY');

const BASE_URL = 'https://v1.american-football.api-sports.io';
const TIMEOUT_MS = 20_000;
const MAX_ATTEMPTS = 3;

/** Daily cap of the NFL plan (Pro). Used when headers are missing. */
export const NFL_DAILY_CAP = 7_500;

/** Last quota reading seen by this instance (refreshed on every response). */
export const nflQuota = {
  limitDay: NFL_DAILY_CAP,
  remainingDay: Number.POSITIVE_INFINITY,
  limitMinute: 0,
  remainingMinute: Number.POSITIVE_INFINITY,
  observedAt: 0,
  /** Calls made by this instance since it started. */
  callsThisInstance: 0,
};

/** Optional observer (local scripts): called after every HTTP response. */
export let nflCallHook: ((path: string, params: Record<string, string>, body: unknown) => void) | null = null;
export function setNflCallHook(fn: typeof nflCallHook): void {
  nflCallHook = fn;
}

function resolveKey(): string {
  try {
    const v = APISPORTS_NFL_KEY.value();
    if (v) return v;
  } catch {
    // Outside a function context (local scripts) — fall through to env.
  }
  const fromEnv = process.env.APISPORTS_NFL_KEY;
  if (fromEnv) return fromEnv;
  throw new Error(
    'APISPORTS_NFL_KEY is not set. Bind the Firebase secret in ' +
    '`secrets: [APISPORTS_NFL_KEY]` or export it for local scripts.',
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

export class NflApiError extends Error {
  constructor(message: string, readonly status: number, readonly endpoint: string) {
    super(message);
    this.name = 'NflApiError';
  }
}

/**
 * GET an american-football endpoint and return its `response`.
 *
 * @param path   e.g. '/games'
 * @param params query params (undefined / '' values are dropped)
 */
export async function nflGet<T>(
  path: string,
  params: Record<string, string | number | undefined> = {},
): Promise<T> {
  const url = new URL(BASE_URL + path);
  const sent: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      url.searchParams.set(k, String(v));
      sent[k] = String(v);
    }
  }
  const key = resolveKey();

  let lastErr: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url.toString(), {
        headers: { 'x-apisports-key': key, Accept: 'application/json' },
        signal: ctrl.signal,
      });
      nflQuota.callsThisInstance++;
      readQuotaHeaders(res.headers);

      if (res.status === 429 || res.status >= 500) {
        lastErr = new NflApiError(`HTTP ${res.status}`, res.status, path);
        await sleep(attempt * 1_000);
        continue;
      }
      if (!res.ok) throw new NflApiError(`HTTP ${res.status}`, res.status, path);

      const body = (await res.json()) as NflEnvelope<T>;
      nflCallHook?.(path, sent, body);
      // Logical errors come back as HTTP 200 + a non-empty `errors`.
      const errors = body.errors;
      const hasErrors = Array.isArray(errors) ? errors.length > 0 : errors && Object.keys(errors).length > 0;
      if (hasErrors) {
        const msg = JSON.stringify(errors);
        if (/rate ?limit|too many/i.test(msg)) {
          lastErr = new NflApiError(msg, 429, path);
          await sleep(attempt * 1_500);
          continue;
        }
        throw new NflApiError(msg, 200, path);
      }
      return body.response;
    } catch (err) {
      if (err instanceof NflApiError && err.status !== 429 && err.status < 500) throw err;
      lastErr = err;
      if (attempt < MAX_ATTEMPTS) await sleep(attempt * 1_000);
    } finally {
      clearTimeout(timer);
    }
  }
  logger.error(`NFL provider ${path} failed after ${MAX_ATTEMPTS} attempts`, { err: String(lastErr) });
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

function readQuotaHeaders(h: Headers): void {
  const num = (name: string): number | null => {
    const v = h.get(name);
    if (v == null || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const limitDay = num('x-ratelimit-requests-limit');
  const remainingDay = num('x-ratelimit-requests-remaining');
  const limitMin = num('x-ratelimit-limit');
  const remainingMin = num('x-ratelimit-remaining');
  if (limitDay != null) nflQuota.limitDay = limitDay;
  if (remainingDay != null) nflQuota.remainingDay = remainingDay;
  if (limitMin != null) nflQuota.limitMinute = limitMin;
  if (remainingMin != null) nflQuota.remainingMinute = remainingMin;
  nflQuota.observedAt = Date.now();
}
