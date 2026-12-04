/**
 * f1/apisports.ts
 *
 * HTTP client for API-Sports formula-1 v1 (https://v1.formula-1.api-sports.io).
 *
 * - Its own subscription, apart from the other sports: Pro plan since
 *   1-dic-2026 (7,500 calls/day, 300/min; it expires 2-ene-2027 unless renewed).
 *   Every API-Sports sport keeps its own daily quota, even with one account key.
 *   The key lives in the Firebase secret APISPORTS_F1_KEY
 *   (`firebase functions:secrets:set APISPORTS_F1_KEY`). Every function
 *   that calls the provider lists it in `secrets: [...]`. Local scripts read the
 *   environment variable of the same name.
 * - Its own quota reading (from the response headers) and its own call counter,
 *   so the F1 jobs never spend another sport's budget.
 * - Retries 429 / 5xx / network errors with a short backoff (same as football).
 * - `f1CallHook` lets the local test script count and save every call.
 */

import { defineSecret } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import type { F1Envelope } from './apisports-types';

export const APISPORTS_F1_KEY = defineSecret('APISPORTS_F1_KEY');

const BASE_URL = 'https://v1.formula-1.api-sports.io';
const TIMEOUT_MS = 20_000;
const MAX_ATTEMPTS = 3;

/** Daily cap of the F1 plan (Pro). Used when headers are missing. */
export const F1_DAILY_CAP = 7_500;

/** Last quota reading seen by this instance (refreshed on every response). */
export const f1Quota = {
  limitDay: F1_DAILY_CAP,
  remainingDay: Number.POSITIVE_INFINITY,
  limitMinute: 0,
  remainingMinute: Number.POSITIVE_INFINITY,
  observedAt: 0,
  /** Calls made by this instance since it started. */
  callsThisInstance: 0,
};

/** Optional observer (local scripts): called after every HTTP response. */
export let f1CallHook: ((path: string, params: Record<string, string>, body: unknown) => void) | null = null;
export function setF1CallHook(fn: typeof f1CallHook): void {
  f1CallHook = fn;
}

function resolveKey(): string {
  try {
    const v = APISPORTS_F1_KEY.value();
    if (v) return v;
  } catch {
    // Outside a function context (local scripts) — fall through to env.
  }
  const fromEnv = process.env.APISPORTS_F1_KEY;
  if (fromEnv) return fromEnv;
  throw new Error(
    'APISPORTS_F1_KEY is not set. Bind the Firebase secret in ' +
    '`secrets: [APISPORTS_F1_KEY]` or export it for local scripts.',
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

export class F1ApiError extends Error {
  constructor(message: string, readonly status: number, readonly endpoint: string) {
    super(message);
    this.name = 'F1ApiError';
  }
}

/**
 * GET a formula-1 endpoint and return its `response`.
 *
 * @param path   e.g. '/races'
 * @param params query params (undefined / '' values are dropped)
 */
export async function f1Get<T>(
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
    // Per-minute limit of the plan (300): the long fills (history, whole season) slow down instead of failing.
    if (f1Quota.remainingMinute < 15 && Date.now() - f1Quota.observedAt < 60_000) {
      await sleep(Math.max(1_000, 61_000 - (Date.now() - f1Quota.observedAt)));
      f1Quota.remainingMinute = Number.POSITIVE_INFINITY;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url.toString(), {
        headers: { 'x-apisports-key': key, Accept: 'application/json' },
        signal: ctrl.signal,
      });
      f1Quota.callsThisInstance++;
      readQuotaHeaders(res.headers);

      if (res.status === 429 || res.status >= 500) {
        lastErr = new F1ApiError(`HTTP ${res.status}`, res.status, path);
        await sleep(attempt * 1_000);
        continue;
      }
      if (!res.ok) throw new F1ApiError(`HTTP ${res.status}`, res.status, path);

      const body = (await res.json()) as F1Envelope<T>;
      f1CallHook?.(path, sent, body);
      // Logical errors come back as HTTP 200 + a non-empty `errors`.
      const errors = body.errors;
      const hasErrors = Array.isArray(errors) ? errors.length > 0 : errors && Object.keys(errors).length > 0;
      if (hasErrors) {
        const msg = JSON.stringify(errors);
        if (/rate ?limit|too many/i.test(msg)) {
          lastErr = new F1ApiError(msg, 429, path);
          await sleep(attempt * 1_500);
          continue;
        }
        throw new F1ApiError(msg, 200, path);
      }
      return body.response;
    } catch (err) {
      if (err instanceof F1ApiError && err.status !== 429 && err.status < 500) throw err;
      lastErr = err;
      if (attempt < MAX_ATTEMPTS) await sleep(attempt * 1_000);
    } finally {
      clearTimeout(timer);
    }
  }
  logger.error(`F1 provider ${path} failed after ${MAX_ATTEMPTS} attempts`, { err: String(lastErr) });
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
  if (limitDay != null) f1Quota.limitDay = limitDay;
  if (remainingDay != null) f1Quota.remainingDay = remainingDay;
  if (limitMin != null) f1Quota.limitMinute = limitMin;
  if (remainingMin != null) f1Quota.remainingMinute = remainingMin;
  f1Quota.observedAt = Date.now();
}
