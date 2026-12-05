/**
 * basketball/poll-live.ts
 *
 * Live poller (bkPollLive): Cloud Scheduler fires it every minute and it reads
 * the provider up to 12 times, evenly spread over the minute (every 5 s). How
 * many depends on the day's remaining calls and the game time still left today
 * (shared/pace.ts; owner decision of 5-dic-2026: use the account to the limit).
 *
 * Each tick:
 *  1. Reads bk_meta/liveGate (written by bkSync) and bk_meta/liveSnapshot.
 *     Games "in the window" = tip-off ≤ 20 min from now, ≥ 5 h ago, not final
 *     in the snapshot (a game marked postponed stays 90 min after its time). None → returns without calling the provider.
 *  2. Each poll: `/games?league=&season=&date=` per (league, UTC date) in the
 *     window — 1 call for a whole NBA night. Rows that changed go to bk_games,
 *     a score reading is appended to bk_game_details.timeline (the «impulso»),
 *     and the events of detect.ts are collected.
 *  3. Every 30 s: team + player statistics of the games in play, `ids=` up to
 *     20 games per call (2 calls).
 *  4. When a game turns final: its final box score right away (2 calls for all
 *     the finals of that poll), season lines, `hasBox`, the season index row
 *     patched and the standings marked dirty.
 *  5. B1 reminders from the gate (no provider call).
 *
 * Quota guard (separate account, 7,500/day): the pace keeps BK_PACE.reserve
 * calls for the rest of the day; below 800 remaining at most 2 polls, nothing
 * below 20; statistics stop below 300.
 */

import * as logger from 'firebase-functions/logger';
import {
  BK_COL,
  bkSeasonKey,
  encodeIndexGame,
  parseIndexGame,
  type BkGameDoc,
  type BkPhase,
  type BkSeasonIndexDoc,
} from '../shared/basketball/model';
import { bkGet, bkQuota } from './apisports';
import type { RawGame } from './apisports-types';
import { hasStats, storeBoxes } from './boxes';
import {
  detectGameEvents,
  markSent,
  reminderEvent,
  remindersDue,
  type BkEvent,
  type LiveState,
} from './detect';
import { isFinalShort, mapGame, scoreSample, utcDate } from './mapping';
import { markStandingsDirty, meta, remainingToday, saveQuota, type BkStore, type BkWrite, type DocData } from './store';
import { pacePolls, windowMinutesLeft } from '../shared/pace';

/** Live pace: window before tip-off, game length for the budget, calls kept for the rest, polls a minute. */
export const BK_PACE = { beforeSec: 20 * 60, spanSec: 150 * 60, reserve: 600, statsPerMin: 4, min: 1, max: 12 };

export interface GateEntry {
  ts: number;
  leagueId: string;
  season: string;
  gameId: string;
  statusShort: string;
}

export function decodeGate(entries: unknown): GateEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries.flatMap(e => {
    const p = String(e).split(',');
    return p.length === 5 ? [{ ts: Number(p[0]), leagueId: p[1], season: p[2], gameId: p[3], statusShort: p[4] }] : [];
  });
}

/** Ceiling of polls this minute, given today's remaining calls (pure). */
export function decidePolls(remaining: number, minuteOfDay: number, wanted = BK_PACE.max): number {
  if (remaining < 20) return 0;
  if (remaining < 100) return minuteOfDay % 2 === 0 ? 1 : 0;
  if (remaining < 300) return 1;
  if (remaining < 800) return Math.min(wanted, 2);
  return wanted;
}

/** (league, season, UTC date) pairs to poll right now (pure). */
export function activeKeys(gate: GateEntry[], snapshot: Record<string, LiveState>, nowSec: number): Array<{
  leagueId: string; season: string; date: string;
}> {
  const keys = new Map<string, { leagueId: string; season: string; date: string }>();
  for (const e of gate) {
    if (e.ts > nowSec + BK_PACE.beforeSec || e.ts < nowSec - 5 * 3600) continue;
    const st = snapshot[e.gameId]?.st ?? e.statusShort;
    if (isFinalShort(st) || ['CANC', 'ABD', 'AWD'].includes(st)) continue;
    // «Aplazado» puede ser un error pasajero del proveedor (pasó el 4-dic-2026 con un cuarto de final de la NBA
    // Cup que sí se jugó): se sigue consultando hasta 90 min después de la hora; si empieza, deja de ser POST.
    if (st === 'POST' && nowSec > e.ts + 90 * 60) continue;
    const date = utcDate(e.ts);
    keys.set(`${e.leagueId}|${e.season}|${date}`, { leagueId: e.leagueId, season: e.season, date });
  }
  return [...keys.values()];
}

export interface PollOptions {
  polls?: number;
  intervalMs?: number;
  sleep?: (ms: number) => Promise<void>;
  /** Called with the events of each poll (the function sends them; the script prints them). */
  onEvents?: (events: BkEvent[]) => Promise<void> | void;
  /** Called after each poll with every game it read (Live Activities; `first` = first poll of the minute). */
  onPoll?: (games: BkGameDoc[], first: boolean) => Promise<void> | void;
}

export interface PollResult {
  polls: number;
  calls: number;
  changedRows: number;
  samples: number;
  events: BkEvent[];
  finals: string[];
  rows: BkGameDoc[];
}

const defaultSleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export async function pollBasketballLive(store: BkStore, opts: PollOptions = {}): Promise<PollResult> {
  const res: PollResult = { polls: 0, calls: 0, changedRows: 0, samples: 0, events: [], finals: [], rows: [] };
  const [gateDoc, snapDoc] = await store.getAll([meta('liveGate'), meta('liveSnapshot')]);
  const gate = decodeGate(gateDoc?.entries);
  const snapshot: Record<string, LiveState> = { ...((snapDoc?.games as Record<string, LiveState> | undefined) ?? {}) };
  const nowSec = () => Math.floor(store.now() / 1000);

  // B1 reminders (30 / 15 / 5 min, one per lead): from the gate, no provider call. They need team names → the bk_games rows.
  const remind = gate.filter(e => e.statusShort === 'NS' && remindersDue(e.ts, nowSec(), snapshot[e.gameId]?.rem).length > 0);
  if (remind.length) {
    const rows = await store.getAll(remind.map(e => `${BK_COL.games}/${e.gameId}`));
    const evs: BkEvent[] = [];
    remind.forEach((e, i) => {
      const row = rows[i] as unknown as BkGameDoc | null;
      if (!row) return;
      const prev = snapshot[e.gameId] ?? { ts: e.ts, lg: e.leagueId, st: 'NS', h: null, a: null, p: null, m: null };
      const due = remindersDue(e.ts, nowSec(), prev.rem);
      snapshot[e.gameId] = { ...prev, rem: markSent(prev.rem, due) };
      evs.push(...due.map(m => reminderEvent(row, m)));
    });
    res.events.push(...evs);
    await opts.onEvents?.(evs);
  }

  const keys = activeKeys(gate, snapshot, nowSec());
  if (!keys.length) {
    if (remind.length) await saveSnapshot(store, snapshot, nowSec());
    return res;
  }

  const remaining = await remainingToday(store, bkQuota.remainingDay);
  const minuteOfDay = Math.floor(store.now() / 60_000) % 1440;
  const max = opts.polls ?? BK_PACE.max;
  const pending = gate.filter(e => {
    const st = snapshot[e.gameId]?.st ?? e.statusShort;
    return !isFinalShort(st) && !['CANC', 'ABD', 'AWD', 'POST'].includes(st);
  });
  const pace = pacePolls({
    remaining,
    reserve: BK_PACE.reserve,
    minutesLeft: windowMinutesLeft(pending.map(e => e.ts), nowSec(), BK_PACE.beforeSec, BK_PACE.spanSec),
    callsPerPoll: keys.length,
    extraPerMin: BK_PACE.statsPerMin,
    min: BK_PACE.min,
    max,
  });
  const polls = Math.min(pace, decidePolls(remaining, minuteOfDay, max));
  const sleep = opts.sleep ?? defaultSleep;
  // Spread over the minute; statistics every 30 s.
  const intervalMs = opts.intervalMs ?? Math.floor(60_000 / Math.max(1, polls));
  const statsEvery = Math.max(1, Math.round(30_000 / intervalMs));

  // Phase of each game, from the season index (one read per league-season).
  const seasonKeys = [...new Set(keys.map(k => bkSeasonKey(k.leagueId, k.season)))];
  const indexDocs = await store.getAll(seasonKeys.map(k => `${BK_COL.seasonIndex}/${k}`));
  const phaseOf = new Map<string, BkPhase>();
  indexDocs.forEach(d => {
    for (const raw of ((d as unknown as BkSeasonIndexDoc | null)?.games ?? [])) {
      const t = parseIndexGame(raw);
      phaseOf.set(t[0], t[7]);
    }
  });

  const startMs = store.now();
  for (let i = 0; i < polls; i++) {
    if (i > 0) {
      // Keep the rhythm from the start of the tick, whatever the calls took.
      const wait = startMs + i * intervalMs - store.now();
      if (wait > 0) await sleep(wait);
    }
    res.polls++;
    const raw: RawGame[] = [];
    for (const k of keys) {
      raw.push(...await bkGet<RawGame[]>('/games', { league: k.leagueId, season: k.season, date: k.date }));
      res.calls++;
    }
    const writes: BkWrite[] = [];
    const appends: Array<{ id: string; sample: string }> = [];
    const pollEvents: BkEvent[] = [];
    const newFinals: BkGameDoc[] = [];
    const live: BkGameDoc[] = [];
    const seen: BkGameDoc[] = [];

    for (const g of raw) {
      const doc = mapGame(g, phaseOf.get(String(g.id)) ?? 'regular');
      seen.push(doc);
      const prev = snapshot[doc.id];
      const state: LiveState = {
        ...(prev ?? {}),
        ts: doc.timestamp, lg: doc.leagueId, st: doc.statusShort,
        h: doc.homeScore, a: doc.awayScore, p: doc.period, m: doc.clockMinute,
      };
      const changed = !prev || prev.st !== state.st || prev.h !== state.h || prev.a !== state.a
        || prev.p !== state.p || prev.m !== state.m;
      if (changed) {
        writes.push({ path: `${BK_COL.games}/${doc.id}`, data: doc as unknown as DocData });
        res.rows.push(doc);
        res.changedRows++;
        const sample = scoreSample(doc, prev?.last, nowSec());
        if (sample) {
          appends.push({ id: doc.id, sample });
          state.last = sample;
        }
        pollEvents.push(...detectGameEvents(prev, doc, state));
        if (doc.status === 'finished' && !state.box) newFinals.push(doc);
      }
      if (doc.status === 'live') live.push(doc);
      snapshot[doc.id] = state;
    }

    await store.set(writes);
    for (const a of appends) await store.appendToArray(`${BK_COL.details}/${a.id}`, 'timeline', [a.sample]);
    res.samples += appends.length;

    // Statistics: live games every 30 s; finals right away.
    const statsGames = [
      ...(i % statsEvery === 0 && remaining >= 300 ? live.filter(g => hasStats(g.leagueId)) : []),
      ...newFinals.filter(g => hasStats(g.leagueId)),
    ];
    if (statsGames.length) {
      const finals = new Set(newFinals.map(g => g.id));
      const r = await storeBoxes(store, statsGames, finals);
      res.calls += r.calls;
      for (const id of r.boxed) snapshot[id] = { ...snapshot[id], box: 1 };
      pollEvents.push(...r.events);
    }
    if (newFinals.length) {
      res.finals.push(...newFinals.map(g => g.id));
      await patchIndex(store, newFinals);
      await markStandingsDirty(store, [...new Set(newFinals.map(g => bkSeasonKey(g.leagueId, g.season)))]);
    }

    res.events.push(...pollEvents);
    if (pollEvents.length) await opts.onEvents?.(pollEvents);
    await saveSnapshot(store, snapshot, nowSec());
    await saveQuota(store, bkQuota);
    if (opts.onPoll) {
      try { await opts.onPoll(seen, i === 0); } catch (err) { logger.warn('bk onPoll failed', { err: String(err) }); }
    }

    // Everything in the window finished → stop early.
    if (activeKeys(gate, snapshot, nowSec()).length === 0) break;
  }
  logger.info('bk poll', { pace: polls, polls: res.polls, calls: res.calls, changed: res.changedRows, finals: res.finals.length });
  return res;
}

async function saveSnapshot(store: BkStore, snapshot: Record<string, LiveState>, nowSec: number): Promise<void> {
  // Keep 12 h of games; older ones can't come back to life.
  const games: Record<string, LiveState> = {};
  for (const [id, s] of Object.entries(snapshot)) if (s.ts >= nowSec - 12 * 3600) games[id] = s;
  // Replaced as a whole: merge:true on a nested map would keep the old ids.
  await store.set([{ path: meta('liveSnapshot'), data: { games, at: nowSec }, replace: true }]);
}

/** Final score of these games into their season index rows (sync rewrites it fully every 30 min). */
async function patchIndex(store: BkStore, finals: BkGameDoc[]): Promise<void> {
  const byKey = new Map<string, BkGameDoc[]>();
  for (const g of finals) {
    const k = bkSeasonKey(g.leagueId, g.season);
    byKey.set(k, [...(byKey.get(k) ?? []), g]);
  }
  for (const [k, games] of byKey) {
    const path = `${BK_COL.seasonIndex}/${k}`;
    const doc = (await store.get(path)) as unknown as BkSeasonIndexDoc | null;
    if (!doc?.games) continue;
    const byId = new Map(games.map(g => [g.id, g]));
    const next = doc.games.map(raw => {
      const t = parseIndexGame(raw);
      const g = byId.get(t[0]);
      if (!g) return raw;
      return encodeIndexGame([t[0], t[1], t[2], t[3], g.homeScore ?? 0, g.awayScore ?? 0, g.statusShort, t[7]]);
    });
    await store.set([{ path, data: { games: next } }]);
  }
}

