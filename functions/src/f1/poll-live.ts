/**
 * f1/poll-live.ts
 *
 * Live poller (f1PollLive): Cloud Scheduler fires it every minute.
 *
 * Each tick:
 *  1. Reads f1_meta/gate (written by f1Sync: the sessions from 6 h ago to 48 h ahead). No session near → nothing
 *     else, no call (out of season the gate is empty).
 *  2. M1 reminders 30 / 15 / 5 min before each session (no call).
 *  3. Sessions running (from 1 min before the start to 3 h after the estimated end, until the provider says
 *     Completed):
 *       - the status (`races?id=` of the session, or of the qualifying part that runs), every minute;
 *       - the classification (`rankings/races?race=`): 6 times a minute (every 10 s) in the race and the sprint,
 *         4 times (every 15 s) in practice and qualifying, until 30 min after the estimated end (owner decision of
 *         5-dic-2026: use the account to the limit). Each reading is written at once.
 *     The rows go to the session of f1_gp/{gpId} (st 'live'), the race positions to f1_flow/{gpId} («Flujo de la
 *     carrera»: the position of each driver when his lap count reaches each lap; pit stops when his count grows).
 *     M3 when the race leader completes a lap; M4 / M6 / M7 when a driver's time turns DNF / DNS / DSQ.
 *  4. When the provider says Completed: f1Sync's read runs at once (calendar + the session's final tables), the
 *     standings after a race (2 calls), and M2 / M5 / M6 / M7 from the final tables.
 *
 * What the provider gives while a session runs has NOT been measured yet (no session ran while this was written):
 * the status values and whether `rankings/races` fills during the session. See docs/F1_SERVIDOR.md.
 *
 * Budget: practice ≈ 90 min × 5 = 450, qualifying ≈ 450, race ≈ 150 min × 7 ≈ 1,050 calls; the busiest day
 * (sprint + qualifying, or the race) stays under 1,300 of the 7,500. Nothing out of season.
 * Quota guard: below 1,000 remaining calls one reading a minute, below 60 none (only the final read).
 */

import * as logger from 'firebase-functions/logger';
import {
  F1_COL,
  type F1FlowDoc,
  type F1GpDoc,
  type F1SeasonDoc,
  type F1SessionDoc,
  type F1SessionKind,
} from '../shared/f1/model';
import { f1Get, f1Quota } from './apisports';
import type { RawRace, RawRanking } from './apisports-types';
import { reminderEvents, remindersDue, resultEvents, retireEvents, startEvents, type F1Event } from './detect';
import { mapResultRows, mergeQuali, stateOf } from './mapping';
import { meta, remainingToday, saveQuota, type DocData, type F1Store, type F1Write } from './store';
import { rebuildSeason, syncSeason, syncStandings } from './sync';

export interface GateEntry {
  id: string;
  gpId: string;
  k: F1SessionKind;
  start: number;
  end: number;
  parts: Array<{ id: string; start: number }>;
  laps: number;
}

export function decodeGate(entries: unknown): GateEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries.flatMap(e => {
    const p = String(e).split('|');
    if (p.length !== 8) return [];
    const ids = p[5] ? p[5].split(';') : [];
    const starts = p[6] ? p[6].split(';').map(Number) : [];
    return [{
      id: p[0], gpId: p[1], k: p[2] as F1SessionKind, start: Number(p[3]), end: Number(p[4]),
      parts: ids.map((id, i) => ({ id, start: starts[i] ?? Number(p[3]) })), laps: Number(p[7]) || 0,
    }];
  });
}

/** What the poller remembers of a session between ticks (f1_meta/live). */
export interface LiveSession {
  /** sched → live → done (Completed seen) → over (results pushed or given up). */
  st: 'sched' | 'live' | 'done' | 'over';
  n: number;
  statusAt: number;
  /** Drivers already seen out (DNF / DNS / DSQ). */
  outs: string[];
  /** Pit stops seen per driver. */
  pits: Record<string, number>;
  /** Qualifying: rows of each part read so far, "d,t,p,time;…". */
  parts?: Record<string, string>;
  /** Unix s when Completed was seen. */
  doneAt?: number;
  /** Last status text of the provider (Live Activities: red flag). */
  rs?: string;
}

const fresh = (): LiveSession => ({ st: 'sched', n: 0, statusAt: 0, outs: [], pits: {} });

/** The part of a qualifying that runs now (the latest that started), else the session itself. */
export function currentPart(e: GateEntry, nowSec: number): string {
  if (!e.parts.length) return e.id;
  let id = e.parts[0].id;
  for (const p of e.parts) if (nowSec >= p.start - 60) id = p.id;
  return id;
}

/** Readings this minute (pure). */
export function readingsWanted(k: F1SessionKind, remaining: number, inside: boolean): number {
  if (remaining < 60) return 0;
  if (!inside) return 1;
  const want = k === 'race' || k === 'spr' ? 6 : 4;
  return remaining < 1_000 ? 1 : want;
}

/** Positions lap by lap from a reading (pure). Returns true when something changed. */
export function addFlowReading(flow: F1FlowDoc, rows: RawRanking[], prevPits: Record<string, number>): boolean {
  let changed = false;
  for (const x of rows) {
    if (x.driver?.id == null || x.position == null) continue;
    const d = String(x.driver.id);
    const arr = (flow.P[d] ??= new Array(flow.laps).fill(0));
    const L = x.laps ?? 0;
    if (L >= 1 && L <= flow.laps && !arr[L - 1] && !/^D/i.test(x.time ?? '')) { arr[L - 1] = x.position; changed = true; }
    const pits = x.pits ?? 0;
    if (pits > (prevPits[d] ?? 0)) {
      if (prevPits[d] != null || pits > 0) {
        flow.pits ??= {};
        (flow.pits[d] ??= []).push(Math.max(1, L));
        changed = true;
      }
      prevPits[d] = pits;
    }
  }
  return changed;
}

/** Laps not seen between two seen laps keep the previous position (the chart has no holes). */
export function fillFlowGaps(flow: F1FlowDoc): F1FlowDoc {
  const P: Record<string, number[]> = {};
  for (const [d, arr] of Object.entries(flow.P)) {
    const last = arr.reduce((a, v, i) => (v ? i : a), -1);
    P[d] = arr.map((v, i) => {
      if (v || i > last) return v;
      for (let j = i - 1; j >= 0; j--) if (arr[j]) return arr[j];
      return 0;
    });
  }
  return { ...flow, P };
}

const encParts = (rows: RawRanking[]) => rows.filter(x => x.driver?.id != null)
  .map(x => [x.driver.id, x.team?.id ?? '', x.position ?? '', (x.time ?? '').replace(/[,;]/g, '')].join(',')).join(';');
const decParts = (s: string): RawRanking[] => (s ? s.split(';') : []).map(l => {
  const [d, t, p, time] = l.split(',');
  return {
    race: { id: 0 }, driver: { id: Number(d), name: null, abbr: null, number: null, image: null },
    team: t ? { id: Number(t), name: null, logo: null } : null, position: p ? Number(p) : null, time: time || null,
    laps: null, grid: null, pits: null, gap: null,
  };
});

export interface PollResult {
  calls: number;
  active: string[];
  finished: string[];
  events: number;
}

export async function pollF1Live(
  store: F1Store,
  opts: {
    onEvents?: (e: F1Event[]) => Promise<void>;
    sleep?: (ms: number) => Promise<void>;
    /** Live Activities: a race or sprint before the lights (16 min), after each live reading and when it ends. */
    onSession?: (g: F1GpDoc, s: F1SessionDoc, status: string | null, names: Pick<F1SeasonDoc, 'drivers' | 'teams'>, first: boolean) => Promise<void>;
  } = {},
): Promise<PollResult> {
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>(r => setTimeout(r, ms)));
  const tickMs = store.now();
  const out: PollResult = { calls: 0, active: [], finished: [], events: 0 };
  const gate = decodeGate((await store.get(meta('gate')))?.entries);
  const nowSec = Math.floor(store.now() / 1000);
  const near = gate.filter(e => nowSec >= e.start - 31 * 60 && nowSec <= e.end + 6 * 3600);
  if (!near.length) return out;

  const [liveRaw, sentRaw] = await Promise.all([store.get(meta('live')), store.get(meta('sent'))]);
  const live: Record<string, LiveSession> = { ...((liveRaw as Record<string, LiveSession> | null) ?? {}) };
  const sent = new Set<string>((sentRaw?.ids as string[] | undefined) ?? []);
  const events: F1Event[] = [];
  const gps = new Map<string, F1GpDoc>();
  const seasons = new Map<string, F1SeasonDoc | null>();
  const gpOf = async (id: string) => {
    if (!gps.has(id)) gps.set(id, (await store.get(`${F1_COL.gp}/${id}`)) as unknown as F1GpDoc);
    return gps.get(id)!;
  };
  const namesOf = async (g: F1GpDoc) => {
    if (!seasons.has(g.season)) seasons.set(g.season, (await store.get(`${F1_COL.season}/${g.season}`)) as F1SeasonDoc | null);
    return seasons.get(g.season) ?? { drivers: {}, teams: {} };
  };
  const laSession = async (g: F1GpDoc | undefined, s: F1SessionDoc | undefined, status: string | null, first: boolean) => {
    if (!opts.onSession || !g || !s || (s.k !== 'race' && s.k !== 'spr')) return;
    try { await opts.onSession(g, s, status, await namesOf(g), first); } catch (err) { logger.warn('f1 onSession failed', { err: String(err) }); }
  };
  const push = (evs: F1Event[]) => { for (const e of evs) if (!sent.has(e.dedupId)) { sent.add(e.dedupId); events.push(e); } };
  const dirtyGps = new Set<string>();
  const flows = new Map<string, F1FlowDoc>();
  const dirtyFlows = new Set<string>();
  // The live rows go out after each reading, not at the end of the minute.
  const flushLive = async () => {
    const w: F1Write[] = [];
    for (const id of dirtyGps) w.push({ path: `${F1_COL.gp}/${id}`, data: { s: gps.get(id)!.s } as unknown as DocData });
    for (const id of dirtyFlows) w.push({ path: `${F1_COL.flow}/${id}`, data: fillFlowGaps(flows.get(id)!) as unknown as DocData, replace: true });
    dirtyGps.clear();
    dirtyFlows.clear();
    if (w.length) await store.set(w);
  };

  // M1 reminders.
  for (const e of near) {
    for (const lead of remindersDue(e.start, nowSec)) {
      if (sent.has(`f1:${e.id}:rem${lead}`)) continue;
      const g = await gpOf(e.gpId);
      const s = g?.s.find(x => x.id === e.id);
      if (s) push(reminderEvents(g, s, lead, await namesOf(g)));
    }
  }

  const remaining = await remainingToday(store, f1Quota.remainingDay);
  const finished: GateEntry[] = [];
  for (const e of near) {
    const ls = (live[e.id] ??= fresh());
    if (ls.st === 'over') continue;
    if (ls.st === 'done') { finished.push(e); continue; }
    if (nowSec < e.start - 60) {
      // Live Activities that start by themselves (15 min before the lights): no provider call.
      if (opts.onSession && (e.k === 'race' || e.k === 'spr') && nowSec >= e.start - 16 * 60) {
        const g = await gpOf(e.gpId);
        await laSession(g, g?.s.find(x => x.id === e.id), null, true);
      }
      continue;
    }
    if (nowSec > e.end + 3 * 3600) { ls.st = 'over'; logger.warn('f1 session never completed live; left to f1Sync', { id: e.id }); continue; }
    out.active.push(e.id);
    const part = currentPart(e, nowSec);
    const lastPart = e.parts.length ? e.parts[e.parts.length - 1].id : e.id;

    // Status.
    let status: string | null = null;
    let leaderLaps: number | null = null;
    if (remaining >= 20 && nowSec - ls.statusAt >= 50) {
      try {
        const [r] = await f1Get<RawRace[]>('/races', { id: part });
        out.calls++;
        ls.statusAt = nowSec;
        status = r?.status ?? null;
        if (status) ls.rs = status;
        leaderLaps = r?.laps?.current ?? null;
      } catch (err) {
        logger.warn('f1 status read failed', { id: part, err: String(err) });
      }
    }
    if (status === 'Completed' && part === lastPart) {
      ls.st = 'done';
      ls.doneAt = nowSec;
      finished.push(e);
      continue;
    }

    // Classification.
    const inside = nowSec >= e.start && nowSec <= e.end + 30 * 60;
    const n = nowSec <= e.end + 30 * 60 ? readingsWanted(e.k, remaining, inside) : 0;
    const every = Math.floor(60_000 / Math.max(1, n));
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        // Keep the rhythm from the start of the tick, whatever the calls took.
        const wait = tickMs + i * every - store.now();
        if (wait > 0) await sleep(wait);
      }
      let rows: RawRanking[];
      try {
        rows = await f1Get<RawRanking[]>('/rankings/races', { race: part });
        out.calls++;
      } catch (err) {
        logger.warn('f1 live rankings failed', { id: part, err: String(err) });
        break;
      }
      if (!rows.length || nowSec < e.start) continue;
      const g = await gpOf(e.gpId);
      const s = g?.s.find(x => x.id === e.id);
      if (!s) break;
      const names = await namesOf(g);
      const wasLive = ls.st === 'live';
      ls.st = 'live';
      s.st = 'live';
      s.at = Math.floor(store.now() / 1000);
      if (e.k === 'q' || e.k === 'sq') {
        (ls.parts ??= {})[part] = encParts(rows);
        s.Q = mergeQuali(e.parts.map(p => decParts(ls.parts?.[p.id] ?? '')));
      } else {
        s.R = mapResultRows(e.k, rows);
      }
      if (e.k === 'race' || e.k === 'spr') {
        const lead = Math.max(leaderLaps ?? 0, ...rows.map(x => x.laps ?? 0));
        s.lap = lead;
        if (e.k === 'race' && (lead >= 1 || (status != null && stateOf(status, s.d, nowSec) === 'live'))) push(startEvents(g, s, names));
        // Retirements; a cold start in the middle of the race takes the ones already out as known.
        const cold = !wasLive && ls.n === 0 && lead > 3;
        for (const r of s.R ?? []) {
          if (!r.o || ls.outs.includes(r.d)) continue;
          ls.outs.push(r.d);
          if (!cold) push(retireEvents(g, s, r, names));
        }
        if (e.k === 'race') {
          let flow = flows.get(e.gpId);
          if (!flow) {
            flow = ((await store.get(`${F1_COL.flow}/${e.gpId}`)) as F1FlowDoc | null)
              ?? { season: g.season, gpId: g.id, laps: e.laps || s.laps || Math.max(1, lead), P: {}, src: 'live', n: 0 };
            flows.set(e.gpId, flow);
          }
          addFlowReading(flow, rows, ls.pits);
          flow.n++;
          dirtyFlows.add(e.gpId);
        }
      }
      ls.n++;
      dirtyGps.add(e.gpId);
      await flushLive();
      await laSession(g, s, ls.rs ?? null, i === 0);
    }
  }
  await flushLive();
  const writes: F1Write[] = [];

  // Finished sessions: final tables, standings, M2 / M5 / M6 / M7.
  if (finished.length) {
    const justDone = finished.filter(e => live[e.id].doneAt === nowSec);
    if (justDone.length) {
      const r = await syncSeason(store, { force: true, limit: 40 });
      out.calls += r.calls;
      if (justDone.some(e => e.k === 'race' || e.k === 'spr') && remaining >= 60) {
        const season = (await gpOf(justDone[0].gpId))?.season;
        if (season) {
          out.calls += (await syncStandings(store, season)).calls;
          await rebuildSeason(store, season);
        }
      }
      for (const e of justDone) { gps.delete(e.gpId); seasons.clear(); }
    }
    for (const e of finished) {
      const ls = live[e.id];
      const g = await gpOf(e.gpId);
      const s: F1SessionDoc | undefined = g?.s.find(x => x.id === e.id);
      const has = s && s.st === 'done' && ((s.R?.length ?? 0) > 0 || (s.Q?.length ?? 0) > 0);
      if (has) {
        push(resultEvents(g, s!, await namesOf(g), ls.outs));
        await laSession(g, s, ls.rs ?? null, true);
        ls.st = 'over';
        out.finished.push(e.id);
      } else if (nowSec > (ls.doneAt ?? nowSec) + 6 * 3600) {
        ls.st = 'over';
      }
    }
  }

  // Bookkeeping: live states of the last two days, the last 4,000 push ids.
  for (const [id, ls] of Object.entries(live)) {
    const e = gate.find(x => x.id === id);
    if (!e && ls.st === 'over') delete live[id];
  }
  writes.push({ path: meta('live'), data: live as unknown as DocData, replace: true });
  if (events.length) writes.push({ path: meta('sent'), data: { ids: [...sent].slice(-4000) }, replace: true });
  await store.set(writes);
  await saveQuota(store, f1Quota);
  out.events = events.length;
  if (events.length && opts.onEvents) await opts.onEvents(events);
  return out;
}
