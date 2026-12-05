/**
 * baseball/poll-live.ts — live poller (bbPollLive). Cloud Scheduler fires it every minute; it reads the provider
 * twice, 30 s apart (the rhythm of the 2-dic-2026 measurement), while games are on.
 *
 * Each tick:
 *  1. Reads bb_meta/liveGate (written by bbSync) and bb_meta/liveSnapshot. Games in the window = first pitch
 *     ≤ 20 min from now and ≥ 8 h ago, not final for the server (a postponed game stays 90 min after its time).
 *     None → returns without calling the provider.
 *  2. Each read: `/games?date=` per UTC date in the window — ONE call brings every league of that day (MLB,
 *     LMB and LMP together). Each game goes through live.ts (stale copies held up to 5 min, an «FT» checked
 *     against extra innings); every accepted reading is appended to bb_game_details with the half-inning summary
 *     rebuilt; rows that changed go to bb_games; the events of detect.ts are collected.
 *  3. When a game turns final: its season index row is patched and the standings recomputed (no call).
 *  4. E1 reminders from the gate (no call).
 * Quota guard (own account, 7,500/day, not shared with production): BB_PACE.reserve calls kept for the rest of
 * the day; below 300 remaining one read a minute, nothing below 20.
 */

import * as logger from 'firebase-functions/logger';
import {
  BB_COL,
  bbSeasonKey,
  encodeIndexGame,
  encodeInnings,
  encodeSeg,
  parseIndexGame,
  type BbGameDetailDoc,
  type BbGameDoc,
  type BbSeasonIndexDoc,
} from '../shared/baseball/model';
import { pacePolls, windowMinutesLeft } from '../shared/pace';
import { bbGet, bbQuota } from './apisports';
import type { RawGame } from './apisports-types';
import {
  detectGameEvents,
  markSent,
  reminderEvent,
  remindersDue,
  type BbEvent,
  type LiveMem,
  type SeriesCount,
} from './detect';
import { BB_LEAGUE_CONFIG } from './leagues';
import { applyRules, liveView, nextReading } from './live';
import { isOverShort, mapGame, snapOf, utcDate } from './mapping';
import { syncStandings } from './standings';
import { markStandingsDirty, meta, remainingToday, saveQuota, type BbStore, type BbWrite, type DocData } from './store';

/** Window before the first pitch, game length for the budget, calls kept, reads a minute (every 30 s). */
export const BB_PACE = { beforeSec: 20 * 60, spanSec: 210 * 60, backSec: 8 * 3600, reserve: 400, min: 1, max: 2 };

export interface GateEntry { ts: number; leagueId: string; season: string; gameId: string; statusShort: string }

export function decodeGate(entries: unknown): GateEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries.flatMap(e => {
    const p = String(e).split(',');
    return p.length === 5 ? [{ ts: Number(p[0]), leagueId: p[1], season: p[2], gameId: p[3], statusShort: p[4] }] : [];
  });
}

export function decidePolls(remaining: number, minuteOfDay: number, wanted = BB_PACE.max): number {
  if (remaining < 20) return 0;
  if (remaining < 100) return minuteOfDay % 2 === 0 ? 1 : 0;
  if (remaining < 300) return 1;
  return wanted;
}

const doneFor = (st: string, mem?: LiveMem) => !!mem?.fin || isOverShort(st);

/** UTC dates to read right now (pure). */
export function activeDates(gate: GateEntry[], snapshot: Record<string, LiveMem>, nowSec: number): string[] {
  const dates = new Set<string>();
  for (const e of gate) {
    if (e.ts > nowSec + BB_PACE.beforeSec || e.ts < nowSec - BB_PACE.backSec) continue;
    const mem = snapshot[e.gameId];
    const st = mem?.st ?? e.statusShort;
    if (doneFor(st, mem) || st === 'TBD') continue;
    if (st === 'POST' && nowSec > e.ts + 90 * 60) continue;
    dates.add(utcDate(e.ts));
  }
  return [...dates].sort();
}

export interface PollOptions {
  polls?: number;
  intervalMs?: number;
  sleep?: (ms: number) => Promise<void>;
  onEvents?: (events: BbEvent[]) => Promise<void> | void;
  /** After each read with every game it saw (Live Activities; `first` = first read of the minute). */
  onPoll?: (games: BbGameDoc[], first: boolean) => Promise<void> | void;
  /** Tests: the provider's answer for a date. */
  fetchDate?: (date: string) => Promise<RawGame[]>;
}

export interface PollResult {
  polls: number;
  calls: number;
  changedRows: number;
  readings: number;
  stale: number;
  events: BbEvent[];
  finals: string[];
  rows: BbGameDoc[];
}

const defaultSleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export async function pollBaseballLive(store: BbStore, opts: PollOptions = {}): Promise<PollResult> {
  const res: PollResult = { polls: 0, calls: 0, changedRows: 0, readings: 0, stale: 0, events: [], finals: [], rows: [] };
  const [gateDoc, snapDoc] = await store.getAll([meta('liveGate'), meta('liveSnapshot')]);
  const gate = decodeGate(gateDoc?.entries);
  const snapshot: Record<string, LiveMem> = { ...((snapDoc?.games as Record<string, LiveMem> | undefined) ?? {}) };
  const nowSec = () => Math.floor(store.now() / 1000);

  // E1 reminders from the gate (no provider call); they need the names → the bb_games rows.
  const remind = gate.filter(e => e.statusShort === 'NS' && remindersDue(e.ts, nowSec(), snapshot[e.gameId]?.rem).length > 0);
  if (remind.length) {
    const rows = await store.getAll(remind.map(e => `${BB_COL.games}/${e.gameId}`));
    const evs: BbEvent[] = [];
    remind.forEach((e, i) => {
      const row = rows[i] as unknown as BbGameDoc | null;
      if (!row) return;
      const prev = snapshot[e.gameId] ?? { ts: e.ts, lg: e.leagueId, st: 'NS', as: null, hs: null };
      const due = remindersDue(e.ts, nowSec(), prev.rem);
      snapshot[e.gameId] = { ...prev, rem: markSent(prev.rem, due) };
      evs.push(...due.map(m => reminderEvent(row, m)));
    });
    res.events.push(...evs);
    await opts.onEvents?.(evs);
  }

  const dates = activeDates(gate, snapshot, nowSec());
  if (!dates.length) {
    if (remind.length) await saveSnapshot(store, snapshot, nowSec());
    return res;
  }

  const remaining = await remainingToday(store, bbQuota.remainingDay);
  const minuteOfDay = Math.floor(store.now() / 60_000) % 1440;
  const max = opts.polls ?? BB_PACE.max;
  const pending = gate.filter(e => !doneFor(snapshot[e.gameId]?.st ?? e.statusShort, snapshot[e.gameId]));
  const pace = pacePolls({
    remaining, reserve: BB_PACE.reserve,
    minutesLeft: windowMinutesLeft(pending.map(e => e.ts), nowSec(), BB_PACE.beforeSec, BB_PACE.spanSec),
    callsPerPoll: dates.length, extraPerMin: 0, min: BB_PACE.min, max,
  });
  const polls = Math.min(pace, decidePolls(remaining, minuteOfDay, max));
  const sleep = opts.sleep ?? defaultSleep;
  const intervalMs = opts.intervalMs ?? Math.floor(60_000 / Math.max(1, polls));

  // Kind, series and venue of the games in the window come from their bb_games rows (written by bbSync).
  const inGate = new Set(gate.map(e => e.gameId));
  const known = new Map<string, BbGameDoc>();
  const gateIds = [...inGate];
  (await store.getAll(gateIds.map(id => `${BB_COL.games}/${id}`))).forEach((d, i) => { if (d) known.set(gateIds[i], d as unknown as BbGameDoc); });

  const startMs = store.now();
  for (let i = 0; i < polls; i++) {
    if (i > 0) {
      const wait = startMs + i * intervalMs - store.now();
      if (wait > 0) await sleep(wait);
    }
    res.polls++;
    const raw: RawGame[] = [];
    for (const date of dates) {
      raw.push(...(opts.fetchDate ? await opts.fetchDate(date) : await bbGet<RawGame[]>('/games', { date })));
      res.calls++;
    }
    const now = nowSec();
    const writes: BbWrite[] = [];
    const pollEvents: BbEvent[] = [];
    const newFinals: BbGameDoc[] = [];
    const seen: BbGameDoc[] = [];
    const readingsOf = new Map<string, string>();

    for (const g of raw) {
      const id = String(g.id);
      if (!BB_LEAGUE_CONFIG[String(g.league?.id)] || !inGate.has(id)) continue;
      const prev = snapshot[id];
      const base: LiveMem = prev ?? { ts: g.timestamp, lg: String(g.league.id), st: 'NS', as: null, hs: null };
      const rawSnap = snapOf(g);
      const k = known.get(id);
      let doc: BbGameDoc;
      let mem: LiveMem;
      let reading: string | null = null;
      if (rawSnap.st < 0) {
        doc = mapGame(g, { kind: k?.kind, series: k?.series, nowSec: now });
        mem = { ...base, ts: doc.timestamp, st: doc.statusShort };
      } else {
        const r = applyRules(rawSnap, base, now);
        if (!r.use) {
          res.stale++;
          snapshot[id] = { ...base, ...r.mem };
          if (k) seen.push(k);
          continue;
        }
        doc = mapGame(g, { kind: k?.kind, series: k?.series, nowSec: now, snap: r.use });
        mem = { ...base, ...r.mem, ts: doc.timestamp, st: doc.statusShort, as: doc.awayScore, hs: doc.homeScore };
        if (!r.mem.ftK) { delete mem.ftK; delete mem.ftAt; }
        if (!r.mem.pend) delete mem.pend;
        reading = nextReading(r.use, now, base.last);
        if (reading) { readingsOf.set(id, reading); mem.last = reading; }
      }
      const changed = !prev || prev.st !== mem.st || !!reading;
      if (changed) {
        doc.liveAt = now;
        writes.push({ path: `${BB_COL.games}/${id}`, data: doc as unknown as DocData });
        res.rows.push(doc);
        res.changedRows++;
        const series = doc.status === 'finished' ? await seriesCount(store, doc) : null;
        pollEvents.push(...detectGameEvents(prev, doc, mem, series));
        if (doc.status === 'finished' && !prev?.fin) newFinals.push(doc);
      }
      known.set(id, doc);
      seen.push(doc);
      snapshot[id] = mem;
    }

    await store.set(writes);
    // Every accepted reading, and the half innings rebuilt from all of them.
    if (readingsOf.size) {
      const ids = [...readingsOf.keys()];
      const cur = await store.getAll(ids.map(id => `${BB_COL.details}/${id}`));
      const dw: BbWrite[] = ids.map((id, j) => {
        const readings = [...(((cur[j] as unknown as BbGameDetailDoc | null)?.readings) ?? []), readingsOf.get(id)!];
        const v = liveView(readings);
        const doc: BbGameDetailDoc = { id, readings, segs: v.segs.map(encodeSeg), ...(v.partial ? { partial: true as const } : {}) };
        return { path: `${BB_COL.details}/${id}`, data: doc as unknown as DocData, replace: true };
      });
      await store.set(dw);
      res.readings += ids.length;
    }
    if (newFinals.length) {
      res.finals.push(...newFinals.map(g => g.id));
      await patchIndex(store, newFinals);
      const keys = [...new Set(newFinals.filter(g => BB_LEAGUE_CONFIG[g.leagueId]?.standings).map(g => bbSeasonKey(g.leagueId, g.season)))];
      await markStandingsDirty(store, keys);
      if (keys.length) await syncStandings(store);
    }

    res.events.push(...pollEvents);
    if (pollEvents.length) await opts.onEvents?.(pollEvents);
    await saveSnapshot(store, snapshot, now);
    await saveQuota(store, bbQuota);
    if (opts.onPoll) {
      try { await opts.onPoll(seen, i === 0); } catch (err) { logger.warn('bb onPoll failed', { err: String(err) }); }
    }
    if (activeDates(gate, snapshot, nowSec()).length === 0) break;
  }
  logger.info('bb poll', { pace: polls, polls: res.polls, calls: res.calls, changed: res.changedRows, stale: res.stale, finals: res.finals.length });
  return res;
}

async function saveSnapshot(store: BbStore, snapshot: Record<string, LiveMem>, nowSec: number): Promise<void> {
  const games: Record<string, LiveMem> = {};
  for (const [id, s] of Object.entries(snapshot)) if (s.ts >= nowSec - 12 * 3600) games[id] = s;
  await store.set([{ path: meta('liveSnapshot'), data: { games, at: nowSec }, replace: true }]);
}

/** Wins of each side in the series after this game (from the series' rows; this game as it is now). */
export async function seriesCount(store: BbStore, g: BbGameDoc): Promise<SeriesCount | null> {
  if (!g.series || g.series.games.length < 1) return null;
  const others = g.series.games.filter(id => id !== g.id);
  const rows = (await store.getAll(others.map(id => `${BB_COL.games}/${id}`))) as unknown as Array<BbGameDoc | null>;
  const c: SeriesCount = { away: 0, home: 0 };
  for (const r of [...rows, g]) {
    if (!r || r.status !== 'finished' || !r.winner) continue;
    const winnerId = r.winner === 'home' ? r.home.id : r.away.id;
    if (winnerId === g.away.id) c.away++; else if (winnerId === g.home.id) c.home++;
  }
  return c;
}

/** Final of these games into their season index rows (bbSync rewrites it fully every 15 min). */
async function patchIndex(store: BbStore, finals: BbGameDoc[]): Promise<void> {
  const byKey = new Map<string, BbGameDoc[]>();
  for (const g of finals) {
    const k = bbSeasonKey(g.leagueId, g.season);
    byKey.set(k, [...(byKey.get(k) ?? []), g]);
  }
  for (const [k, games] of byKey) {
    const path = `${BB_COL.seasonIndex}/${k}`;
    const doc = (await store.get(path)) as unknown as BbSeasonIndexDoc | null;
    if (!doc?.games) continue;
    const byId = new Map(games.map(g => [g.id, g]));
    const next = doc.games.map(raw => {
      const t = parseIndexGame(raw);
      const g = byId.get(t.id);
      if (!g) return raw;
      return encodeIndexGame({
        ...t, st: g.statusShort, as: g.awayScore, hs: g.homeScore, ai: encodeInnings(g.awayInnings), hi: encodeInnings(g.homeInnings),
        ax: g.awayExtra, hx: g.homeExtra, aH: g.awayHits, aE: g.awayErrors, hH: g.homeHits, hE: g.homeErrors,
      });
    });
    await store.set([{ path, data: { games: next } }]);
  }
}
