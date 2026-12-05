/**
 * nfl/poll-live.ts
 *
 * Live poller (nflPollLive): Cloud Scheduler fires it every minute and it reads
 * the scores up to 12 times, evenly spread over the minute (every 5 s). How
 * many depends on the day's remaining calls and the game time still left today
 * (shared/pace.ts; owner decision of 5-dic-2026: use the account to the limit).
 *
 * Each tick:
 *  1. Reads nfl_meta/liveGate (written by nflSync) and nfl_meta/liveSnapshot.
 *     Games "in the window" = kick-off ≤ 20 min from now, ≥ 5 h 30 min ago, not
 *     final in the snapshot. None → no score call.
 *  2. Before kick-off (no call unless due): N1 reminders from the gate; between
 *     120 and 60 min before kick-off, the injury report of both teams every
 *     10 minutes (2 calls) → nfl_injuries + N2 when the inactives appear.
 *  3. Each poll: `/games?league=1&date=` per UTC date in the window — 1 call
 *     for every game of that date. Rows that changed go to nfl_games, a score
 *     reading is appended to nfl_game_details.timeline, and the status events
 *     of detect.ts are collected.
 *  4. When a game's score changed: its scoring plays (1 call) → N4 / N7. The
 *     plays can lag the score: up to 8 more reads, 15 s apart, wait for them.
 *  5. Live statistics, on the first poll of the minute: team statistics every
 *     minute (1 call per game, also a reading for the pressure index) and
 *     player statistics every 2 minutes (1 call per game); every 2 and 4
 *     minutes when the day's budget can't pay that and 4 score polls a minute.
 *  6. When a game turns final: its final detail (3 calls), season lines, N8,
 *     the season index row patched, standings and aggregates marked dirty.
 *
 * Quota guard (NFL account, 7,500/day, also used by the prototype's scripts):
 * the pace keeps NFL_PACE.reserve calls for the rest of the day; below 800
 * remaining at most 2 polls, nothing below 20; team statistics stop below 600 remaining,
 * player statistics below 1,200, the pre-game injury reads below 1,500.
 */

import * as logger from 'firebase-functions/logger';
import {
  NFL_COL,
  encodeIndexGame,
  parseIndexGame,
  type NflGameDoc,
  type NflSeasonIndexDoc,
} from '../shared/nfl/model';
import { nflGet, nflQuota } from './apisports';
import type { RawGame } from './apisports-types';
import { fetchPlayers, fetchPlays, fetchTeamStats, storeFinalDetail } from './details';
import {
  bigGameEvents,
  detectGameEvents,
  inactivesEvent,
  playEvents,
  markSent,
  reminderEvent,
  remindersDue,
  type LiveState,
  type NflEvent,
} from './detect';
import { inactivesOf, isFinalShort, mapGame, playableGames, scoreSample, utcDate, type VenueMap } from './mapping';
import { markDirty, meta, remainingToday, saveQuota, type DocData, type NflStore, type NflWrite } from './store';
import { currentRoundKey, syncInjuries } from './sync';
import { pacePolls, windowMinutesLeft } from '../shared/pace';

/** Live pace: window before kick-off, game length for the budget, calls kept for the rest, polls a minute. */
export const NFL_PACE = { beforeSec: 20 * 60, spanSec: 210 * 60, reserve: 1_000, playsPerGameMin: 0.3, min: 1, max: 12 };

export interface GateEntry {
  ts: number;
  season: string;
  gameId: string;
  statusShort: string;
  homeId: string;
  awayId: string;
}

export function decodeGate(entries: unknown): GateEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries.flatMap(e => {
    const p = String(e).split(',');
    return p.length === 6 ? [{ ts: Number(p[0]), season: p[1], gameId: p[2], statusShort: p[3], homeId: p[4], awayId: p[5] }] : [];
  });
}

/** Ceiling of polls this minute, given today's remaining calls (pure). */
export function decidePolls(remaining: number, minuteOfDay: number, wanted = NFL_PACE.max): number {
  if (remaining < 20) return 0;
  if (remaining < 100) return minuteOfDay % 2 === 0 ? 1 : 0;
  if (remaining < 300) return 1;
  if (remaining < 800) return Math.min(wanted, 2);
  return wanted;
}

const GAME_WINDOW_SEC = 5.5 * 3600;

/** UTC dates to poll right now (pure). */
export function activeDates(gate: GateEntry[], snapshot: Record<string, LiveState>, nowSec: number): string[] {
  const dates = new Set<string>();
  for (const e of gate) {
    if (e.ts > nowSec + NFL_PACE.beforeSec || e.ts < nowSec - GAME_WINDOW_SEC) continue;
    const st = snapshot[e.gameId]?.st ?? e.statusShort;
    if (isFinalShort(st) || ['PST', 'CANC', 'SUSP'].includes(st)) continue;
    dates.add(utcDate(e.ts));
  }
  return [...dates];
}

export interface PollOptions {
  polls?: number;
  intervalMs?: number;
  sleep?: (ms: number) => Promise<void>;
  /** Called with the events of each step (the function sends them; the script prints them). */
  onEvents?: (events: NflEvent[]) => Promise<void> | void;
  /** Called after each poll with every game it read (Live Activities; `first` = first poll of the minute). */
  onPoll?: (games: NflGameDoc[], first: boolean) => Promise<void> | void;
}

export interface PollResult {
  polls: number;
  calls: number;
  changedRows: number;
  samples: number;
  events: NflEvent[];
  finals: string[];
  rows: NflGameDoc[];
}

const defaultSleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const blank = (e: GateEntry): LiveState => ({ ts: e.ts, st: e.statusShort, h: null, a: null, q: null, c: null });

export async function pollNflLive(store: NflStore, opts: PollOptions = {}): Promise<PollResult> {
  const res: PollResult = { polls: 0, calls: 0, changedRows: 0, samples: 0, events: [], finals: [], rows: [] };
  const [gateDoc, snapDoc] = await store.getAll([meta('liveGate'), meta('liveSnapshot')]);
  const gate = decodeGate(gateDoc?.entries);
  if (!gate.length) return res;
  const snapshot: Record<string, LiveState> = { ...((snapDoc?.games as Record<string, LiveState> | undefined) ?? {}) };
  const nowSec = () => Math.floor(store.now() / 1000);
  const minuteOfDay = Math.floor(store.now() / 60_000) % 1440;
  const emit = async (evs: NflEvent[]) => {
    if (!evs.length) return;
    res.events.push(...evs);
    await opts.onEvents?.(evs);
  };
  let touched = false;
  const remaining = await remainingToday(store, nflQuota.remainingDay);

  // N1 reminders and the pre-game injury reads need the rows (names).
  const remind = gate.filter(e => e.statusShort === 'NS' && remindersDue(e.ts, nowSec(), snapshot[e.gameId]?.rem).length > 0);
  const pregame = minuteOfDay % 10 === 0 && remaining >= 1_500
    ? gate.filter(e => e.statusShort === 'NS' && e.ts - nowSec() > 60 * 60 && e.ts - nowSec() <= 120 * 60 && (snapshot[e.gameId]?.ina ?? 0) < 3)
    : [];
  const preIds = [...new Set([...remind, ...pregame].map(e => e.gameId))];
  if (preIds.length) {
    const rows = new Map((await store.getAll(preIds.map(id => `${NFL_COL.games}/${id}`)))
      .filter((r): r is DocData => !!r).map(r => [String(r.id), r as unknown as NflGameDoc]));
    for (const e of remind) {
      const row = rows.get(e.gameId);
      if (!row) continue;
      const prev = snapshot[e.gameId] ?? blank(e);
      const due = remindersDue(e.ts, nowSec(), prev.rem);
      snapshot[e.gameId] = { ...prev, rem: markSent(prev.rem, due) };
      await emit(due.map(m => reminderEvent(row, m)));
      touched = true;
    }
    if (pregame.length) {
      const index = (await store.get(`${NFL_COL.seasonIndex}/${pregame[0].season}`)) as unknown as NflSeasonIndexDoc | null;
      const round = currentRoundKey(index, nowSec());
      for (const e of pregame) {
        const row = rows.get(e.gameId);
        if (!row) continue;
        const state = snapshot[e.gameId] ?? blank(e);
        const teams = [e.homeId, e.awayId].filter((_, i) => !((state.ina ?? 0) & (i === 0 ? 1 : 2)));
        const r = await syncInjuries(store, teams, round);
        res.calls += r.calls;
        const fromDate = utcDate(e.ts - 86_400);
        for (const t of teams) {
          const ina = inactivesOf(r.reports[t] ?? [], fromDate);
          if (!ina.length) continue;
          state.ina = (state.ina ?? 0) | (t === e.homeId ? 1 : 2);
          await emit([inactivesEvent(row, t, ina)]);
        }
        snapshot[e.gameId] = state;
        touched = true;
      }
    }
  }

  const dates = activeDates(gate, snapshot, nowSec());
  if (!dates.length) {
    if (touched) await saveSnapshot(store, snapshot, nowSec());
    if (res.calls) await saveQuota(store, nflQuota);
    return res;
  }

  // Pace: games still to play today, and the ones in play now (each with its statistics and plays).
  const max = opts.polls ?? NFL_PACE.max;
  const pending = gate.filter(e => {
    const st = snapshot[e.gameId]?.st ?? e.statusShort;
    return !isFinalShort(st) && !['PST', 'CANC', 'SUSP'].includes(st);
  });
  const inPlay = pending.filter(e => e.ts <= nowSec() && e.ts > nowSec() - GAME_WINDOW_SEC).length;
  const paceWith = (teamEvery: number, playerEvery: number) => pacePolls({
    remaining,
    reserve: NFL_PACE.reserve,
    minutesLeft: windowMinutesLeft(pending.map(e => e.ts), nowSec(), NFL_PACE.beforeSec, NFL_PACE.spanSec),
    callsPerPoll: dates.length,
    extraPerMin: inPlay * (1 / teamEvery + 1 / playerEvery + NFL_PACE.playsPerGameMin),
    min: NFL_PACE.min,
    max,
  });
  // Statistics every 1 and 2 minutes if the day still pays 4 score polls a minute with them; if not, 2 and 4.
  const fastStats = paceWith(1, 2) >= 4;
  const teamEvery = fastStats ? 1 : 2;
  const playerEvery = fastStats ? 2 : 4;
  const polls = Math.min(paceWith(teamEvery, playerEvery), decidePolls(remaining, minuteOfDay, max));
  const sleep = opts.sleep ?? defaultSleep;
  // Spread over the minute; the scoring plays of a game that scored, every 15 s.
  const intervalMs = opts.intervalMs ?? Math.floor(60_000 / Math.max(1, polls));
  const playsEvery = Math.max(1, Math.round(15_000 / intervalMs));

  // Usual venues (neutral-site flag) from the season index: one read per season.
  const seasons = [...new Set(gate.map(e => e.season))];
  const venues: VenueMap = {};
  for (const d of await store.getAll(seasons.map(s => `${NFL_COL.seasonIndex}/${s}`))) {
    for (const [id, t] of Object.entries((d as unknown as NflSeasonIndexDoc | null)?.teams ?? {})) {
      if (t.venue) venues[id] = { venue: t.venue, city: t.city };
    }
  }

  const startMs = store.now();
  for (let i = 0; i < polls; i++) {
    if (i > 0) {
      const wait = startMs + i * intervalMs - store.now();
      if (wait > 0) await sleep(wait);
    }
    res.polls++;
    const raw: RawGame[] = [];
    for (const date of dates) {
      raw.push(...((await nflGet<RawGame[]>('/games', { league: '1', date })) ?? []));
      res.calls++;
    }
    const writes: NflWrite[] = [];
    const appends: Array<{ id: string; sample: string }> = [];
    const pollEvents: NflEvent[] = [];
    const scored: NflGameDoc[] = [];
    const newFinals: NflGameDoc[] = [];
    const live: NflGameDoc[] = [];
    const seen: NflGameDoc[] = [];

    for (const g of playableGames(raw)) {
      const doc = mapGame(g, venues);
      seen.push(doc);
      const prev = snapshot[doc.id];
      const state: LiveState = {
        ...(prev ?? {}),
        ts: doc.timestamp, st: doc.statusShort, h: doc.homeScore, a: doc.awayScore, q: doc.quarter, c: doc.clock,
      };
      const changed = !prev || prev.st !== state.st || prev.h !== state.h || prev.a !== state.a
        || prev.q !== state.q || prev.c !== state.c;
      if (changed) {
        writes.push({ path: `${NFL_COL.games}/${doc.id}`, data: doc as unknown as DocData });
        res.rows.push(doc);
        res.changedRows++;
        const sample = scoreSample(doc, prev?.last, nowSec());
        if (sample) {
          appends.push({ id: doc.id, sample });
          state.last = sample;
        }
        pollEvents.push(...detectGameEvents(prev, doc, state));
        if (doc.status === 'finished' && !state.det) newFinals.push(doc);
      }
      // Kick-off seen by this poller: every scoring play from now on is new. A game
      // first seen already in play gets its known plays as a baseline (no pushes).
      if (prev && prev.st === 'NS' && doc.status === 'live') state.np = 0;
      const scoreChanged = !!prev && (prev.h !== state.h || prev.a !== state.a) && (state.h ?? 0) + (state.a ?? 0) > 0;
      if (scoreChanged) state.ep = 8;
      if ((state.ep ?? 0) > 0 && doc.status === 'live' && (scoreChanged || i % playsEvery === 0)) scored.push(doc);
      if (doc.status === 'live') live.push(doc);
      snapshot[doc.id] = state;
    }

    await store.set(writes);
    for (const a of appends) await store.appendToArray(`${NFL_COL.details}/${a.id}`, 'timeline', [a.sample]);
    res.samples += appends.length;

    // Scoring plays of the games whose score moved (they can lag one or two readings).
    for (const g of scored) {
      const st = snapshot[g.id];
      const plays = await fetchPlays(store, g);
      res.calls++;
      const known = st.np;
      if (known == null) st.np = plays.length;
      else if (plays.length > known) {
        pollEvents.push(...playEvents(g, plays, known));
        st.np = plays.length;
      }
      const last = plays[plays.length - 1];
      st.ep = last && last.home === g.homeScore && last.away === g.awayScore ? 0 : (st.ep ?? 1) - 1;
    }

    // Live statistics on the first poll of the minute.
    if (i === 0) {
      for (const g of live) {
        if (minuteOfDay % teamEvery === 0 && remaining >= 600) {
          await fetchTeamStats(store, g, true);
          res.calls++;
        }
        if (minuteOfDay % playerEvery === 0 && remaining >= 1_200) {
          await fetchPlayers(store, g);
          res.calls++;
        }
      }
    }

    // Finals: the full detail right away (the plays of the final score too).
    for (const g of newFinals) {
      const st = snapshot[g.id];
      const r = await storeFinalDetail(store, g);
      res.calls += r.calls;
      if (st.np != null && r.plays.length > st.np) pollEvents.push(...playEvents(g, r.plays, st.np));
      st.np = r.plays.length;
      if (r.ok) {
        st.det = 1;
        pollEvents.push(...bigGameEvents(g, r.players));
      }
      res.finals.push(g.id);
    }
    if (newFinals.length) {
      await patchIndex(store, newFinals);
      await markDirty(store, 'standingsDirty', [...new Set(newFinals.map(g => g.season))]);
    }

    await emit(pollEvents);
    await saveSnapshot(store, snapshot, nowSec());
    await saveQuota(store, nflQuota);
    if (opts.onPoll) {
      try { await opts.onPoll(seen, i === 0); } catch (err) { logger.warn('nfl onPoll failed', { err: String(err) }); }
    }

    // Everything in the window finished → stop early.
    if (activeDates(gate, snapshot, nowSec()).length === 0) break;
  }
  logger.info('nfl poll', { pace: polls, fastStats, polls: res.polls, calls: res.calls, changed: res.changedRows, finals: res.finals.length });
  return res;
}

async function saveSnapshot(store: NflStore, snapshot: Record<string, LiveState>, nowSec: number): Promise<void> {
  // Keep 12 h of games; older ones can't come back to life.
  const games: Record<string, LiveState> = {};
  for (const [id, s] of Object.entries(snapshot)) if (s.ts >= nowSec - 12 * 3600) games[id] = s;
  await store.set([{ path: meta('liveSnapshot'), data: { games, at: nowSec }, replace: true }]);
}

/** Final score of these games into their season index rows (the sync rewrites it fully every 30 min). */
async function patchIndex(store: NflStore, finals: NflGameDoc[]): Promise<void> {
  const bySeason = new Map<string, NflGameDoc[]>();
  for (const g of finals) bySeason.set(g.season, [...(bySeason.get(g.season) ?? []), g]);
  for (const [season, games] of bySeason) {
    const path = `${NFL_COL.seasonIndex}/${season}`;
    const doc = (await store.get(path)) as unknown as NflSeasonIndexDoc | null;
    if (!doc?.games) continue;
    const byId = new Map(games.map(g => [g.id, g]));
    const next = doc.games.map(raw => {
      const t = parseIndexGame(raw);
      const g = byId.get(t[0]);
      if (!g) return raw;
      return encodeIndexGame([t[0], t[1], t[2], t[3], t[4], g.homeScore ?? 0, g.awayScore ?? 0, g.statusShort, t[8], g.homeQuarters, g.awayQuarters]);
    });
    await store.set([{ path, data: { games: next } }]);
  }
}
