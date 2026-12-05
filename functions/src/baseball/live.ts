/**
 * baseball/live.ts — the live rules (pure; the poller and the offline replay use the same code).
 *
 * Measured on 2-dic-2026 (docs/prototipos/f1/mediciones/bb_lmp_1202, one reading every 30 s):
 *  1. Stale copies. The provider sometimes serves an old copy for about a minute: hits or a cell go back and then
 *     return. A reading that goes back is held; it is accepted only if it lasts more than 5 minutes (then it is
 *     the scorer's correction). Any reading that doesn't go back drops the held one.
 *  2. Extra innings. The provider marks «FT» as soon as the 9th ends even when the game is tied, and keeps filling
 *     the «extra» cell. Live we can't look ahead like the prototype, so an «FT» reading is:
 *       - tied → still in play, extra innings (st 10);
 *       - with extra innings and the home team ahead → final (a walk-off ends it right away);
 *       - with extra innings and the visitor ahead, or the home team not batting in the 9th while behind → final
 *         only after the reading stays the same for 20 minutes (the home team may still bat);
 *       - otherwise → final.
 *  3. Every accepted reading is stored (bb_game_details.readings, the prototype's row format) and the half-inning
 *     summary is rebuilt from them (port of bb.js › lvAt): runs, hits, errors, start and end of each half.
 */

import { encodeInnings, encodeReading, decodeInnings, parseReading, type BbReading, type BbSeg } from '../shared/baseball/model';
import { filled, total, type Snap } from './mapping';

export const STALE_SEC = 5 * 60;
export const FT_CONFIRM_SEC = 20 * 60;

export function behind(x: Snap, ok: Snap): boolean {
  return x.st < ok.st || filled(x.a) < filled(ok.a) || filled(x.h) < filled(ok.h)
    || x.aH < ok.aH || x.hH < ok.hH || x.aE < ok.aE || x.hE < ok.hE
    || total(x, 'a') < total(ok, 'a') || total(x, 'h') < total(ok, 'h');
}

/** Everything but the time: same key = nothing changed. */
export const snapKey = (x: Snap) => [x.st, encodeInnings(x.a), encodeInnings(x.h), x.aH, x.aE, x.hH, x.hE, x.ax ?? '', x.hx ?? ''].join(',');

export function snapFromKey(k: string): Snap {
  const p = k.split(',');
  const n = (s: string) => (s === '' ? null : Number(s));
  return {
    st: Number(p[0]), a: decodeInnings(p[1]), h: decodeInnings(p[2]), aH: Number(p[3]), aE: Number(p[4]), hH: Number(p[5]),
    hE: Number(p[6]), ax: n(p[7]), hx: n(p[8]),
  };
}

/** What the poller keeps per game for these rules (inside bb_meta/liveSnapshot). */
export interface LiveRuleMem {
  /** Last accepted reading (snapKey, raw st: before the extra-innings rule). */
  ok?: string;
  /** Since when the provider keeps serving a reading that goes back. */
  pend?: number;
  /** «FT» waiting for confirmation: since when, and the reading. */
  ftAt?: number;
  ftK?: string;
}

export interface RuleOut {
  /** The reading to use now (null = ignore this one: stale copy). Its st already has the extra-innings rule. */
  use: Snap | null;
  mem: LiveRuleMem;
  stale?: boolean;
}

/** Apply the stale filter and the extra-innings rule to one raw reading. */
export function applyRules(raw: Snap, mem: LiveRuleMem, nowSec: number): RuleOut {
  const next: LiveRuleMem = { ...mem };
  const ok = mem.ok ? snapFromKey(mem.ok) : null;
  if (ok && raw.st >= 0 && behind(raw, ok)) {
    if (mem.pend == null) next.pend = nowSec;
    if (nowSec - (next.pend ?? nowSec) <= STALE_SEC) return { use: null, mem: next, stale: true };
    // It lasted more than 5 minutes: a correction.
  }
  delete next.pend;
  if (raw.st >= 0) next.ok = snapKey(raw);
  const x: Snap = { ...raw };
  if (x.st === 99) {
    const a = total(x, 'a');
    const h = total(x, 'h');
    const extras = x.ax != null || x.hx != null;
    const k = snapKey(x);
    if (a === h) {
      x.st = 10;
      delete next.ftAt; delete next.ftK;
    } else if ((extras && a > h) || (!extras && a > h && x.h[8] == null)) {
      if (next.ftK !== k) { next.ftK = k; next.ftAt = nowSec; }
      if (nowSec - (next.ftAt ?? nowSec) < FT_CONFIRM_SEC) x.st = extras ? 10 : 9;
    } else {
      delete next.ftAt; delete next.ftK;
    }
  } else {
    delete next.ftAt; delete next.ftK;
  }
  return { use: x, mem: next };
}

// ── Readings ──────────────────────────────────────────────────────────────────

export function readingOf(x: Snap, tSec: number): BbReading {
  const r: BbReading = [tSec, x.st, encodeInnings(x.a), encodeInnings(x.h), x.aH, x.aE, x.hH, x.hE];
  if (x.ax != null || x.hx != null) r.push(x.ax ?? 0, x.hx ?? 0);
  return r;
}

/** The reading text, or null when it repeats the last one (time aside). */
export function nextReading(x: Snap, tSec: number, last?: string): string | null {
  const s = encodeReading(readingOf(x, tSec));
  if (last && last.slice(last.indexOf(',')) === s.slice(s.indexOf(','))) return null;
  return s;
}

// ── Half innings (port of bb.js › lvAt) ───────────────────────────────────────

export interface LiveView {
  st: 'sched' | 'live' | 'final';
  segs: BbSeg[];
  /** The readings started with the game already in play. */
  partial: boolean;
  /** Half in play (null when not live). */
  cur: BbSeg | null;
  tot: [number, number];
  /** Time and side of the last run. */
  runT?: number;
  runS?: 0 | 1;
}

const cnt = (a: Array<number | null>) => a.filter(q => q != null).length;
const sum = (a: Array<number | null>) => a.reduce<number>((n, v) => n + (v ?? 0), 0);

export function liveView(readings: string[]): LiveView {
  const v: LiveView = { st: 'sched', segs: [], partial: false, cur: null, tot: [0, 0] };
  const ix = new Map<string, BbSeg>();
  const get = (i: number | 'x', half: 0 | 1 | 2, t: number | null): BbSeg => {
    const key = `${i}|${half}`;
    let s = ix.get(key);
    if (!s) { s = { i, half, t0: t, t1: null, H: [0, 0], C: [0, 0], E: [0, 0] }; ix.set(key, s); v.segs.push(s); }
    return s;
  };
  const lastBat = (k: 0 | 1) => [...v.segs].reverse().find(s => s.half === k || s.half === 2);
  type X = { t: number; inn: number; c: [Array<number | null>, Array<number | null>]; H: [number, number]; E: [number, number]; X: [number, number]; tot: [number, number] };
  let pv: X | null = null;
  let cur: BbSeg | null = null;
  for (const raw of readings) {
    const r = parseReading(raw);
    const x: X = {
      t: r[0], inn: r[1], c: [decodeInnings(r[2]), decodeInnings(r[3])], H: [r[4], r[6]], E: [r[5], r[7]],
      X: [Number(r[8] ?? 0), Number(r[9] ?? 0)], tot: [0, 0],
    };
    x.tot = [sum(x.c[0]) + x.X[0], sum(x.c[1]) + x.X[1]];
    if (x.inn === 0) { pv = x; continue; }
    if (!pv && (x.inn > 1 || x.tot[0] + x.tot[1] + x.H[0] + x.H[1] + x.E[0] + x.E[1] > 0)) {
      // The readings start with the game in progress: what came before goes into its cells, without times.
      v.partial = true;
      for (const k of [0, 1] as const) x.c[k].forEach((q, j) => { if (q != null) get(j + 1, k, null).C[k] = q; });
    } else if (!pv) {
      pv = { t: x.t, inn: 0, c: [[], []], H: [0, 0], E: [0, 0], X: [0, 0], tot: [0, 0] };
    }
    if (x.inn !== 99) {
      const i: number | 'x' = x.inn > 9 ? 'x' : x.inn;
      const half: 0 | 1 | 2 = x.inn > 9 ? 2 : cnt(x.c[1]) < cnt(x.c[0]) ? 0 : 1;
      if (!cur || cur.i !== i || cur.half !== half) {
        if (cur) cur.t1 = x.t;
        cur = get(i, half, x.t);
        if (cur.t0 == null) cur.t0 = x.t;
      }
    }
    if (pv) {
      for (const k of [0, 1] as const) {
        const dH = x.H[k] - pv.H[k];
        const dE = x.E[k] - pv.E[k];
        let dC = 0;
        for (let j = 0; j < 9; j++) {
          const d = (x.c[k][j] ?? 0) - (pv.c[k][j] ?? 0);
          if (d > 0) { get(j + 1, k, x.t).C[k] += d; dC += d; }
        }
        if (x.X[k] > pv.X[k]) { get('x', 2, x.t).C[k] += x.X[k] - pv.X[k]; dC += x.X[k] - pv.X[k]; }
        // A hit of the side not batting arrived late: it belongs to its previous half. An error is the fielding side's.
        const c = cur as BbSeg | null;
        if (dH > 0) { const s = c && (c.half === k || c.half === 2) ? c : lastBat(k) ?? c; if (s) s.H[k] += dH; }
        if (dE > 0) { const s = c && (c.half === 1 - k || c.half === 2) ? c : lastBat((1 - k) as 0 | 1) ?? c; if (s) s.E[k] += dE; }
        if (dC > 0) { v.runT = x.t; v.runS = k; }
      }
    }
    if (x.inn === 99 && (!pv || pv.inn !== 99)) {
      if (cur) cur.t1 = x.t;
      cur = null;
    }
    pv = x;
  }
  if (pv && pv.inn !== 0) {
    v.st = pv.inn === 99 ? 'final' : 'live';
    v.cur = cur;
    v.tot = pv.tot;
  }
  v.segs.sort((a, b) => (a.i === 'x' ? 99 : a.i) - (b.i === 'x' ? 99 : b.i) || a.half - b.half);
  return v;
}
