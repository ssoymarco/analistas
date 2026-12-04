/**
 * f1/sync.ts
 *
 * Scheduled reads of the F1 backend (f1Sync, f1Daily, f1Admin):
 *
 *   syncSeason     the calendar of the season (`races?season=`, 1 call) and the results of every session that
 *                  finished and was not read yet (rankings of each session or qualifying part; race: + starting
 *                  grid + fastest laps + pit stops; sprint: + starting grid). Each finished session is read again
 *                  3 h and 24 h after its end (repairs: penalties, disqualifications). Writes f1_gp/{gpId} of the
 *                  weekends that changed, the season document, f1_meta/gate and f1_meta/state.
 *   syncStandings  the provider's championship order (2 calls): tie-break of equal points and a check.
 *   syncProfiles   teams (1), circuits (1) and each driver of the season (1 per driver): «Trayectoria» and team sheet.
 *   syncHistory    previous seasons (about 45 calls per season) → f1_history; then «last year» and «winners at this
 *                  circuit» of the current Grand Prix documents (no calls).
 *   rebuildSeason  the season document from the stored Grand Prix documents (no calls).
 *
 * Out of season (from the last race to 30 days before the next season's first session) the only call is the
 * next season's calendar, once a day; nothing else reads the provider.
 */

import * as logger from 'firebase-functions/logger';
import {
  F1_COL,
  type F1CurrentDoc,
  type F1GpDoc,
  type F1HistoryIndexDoc,
  type F1HistoryIndexRow,
  type F1HistorySeasonDoc,
  type F1SeasonDoc,
  type F1SessionDoc,
} from '../shared/f1/model';
import { f1Get, f1Quota } from './apisports';
import type {
  RawCircuit,
  RawDriver,
  RawDriverRef,
  RawDriverStanding,
  RawFastLap,
  RawGrid,
  RawPit,
  RawRace,
  RawRanking,
  RawTeam,
  RawTeamStanding,
} from './apisports-types';
import {
  attachHistory,
  buildGpDoc,
  buildHistorySeason,
  buildSeasonDoc,
  collectRefs,
  durationSec,
  groupWeekends,
  kindOf,
  mapCareer,
  officialOrder,
  raceOfWeekend,
  roundsOf,
  unix,
  type SeasonProfiles,
  type WeekendTables,
} from './mapping';
import { meta, type DocData, type F1Store, type F1Write } from './store';

const H = 3600;
const DAY = 86400;

// ── State ─────────────────────────────────────────────────────────────────────

export interface F1State {
  /** Season the jobs work on (= f1_season/current). */
  season: string;
  /** Unix s of the last calendar read of `season`, and of the next season's. */
  calendarAt: number;
  nextAt: number;
  /** "gpId|firstStartSec|raceEndSec" of every weekend of `season` (cancelled ones excluded). */
  wk: string[];
  profilesAt: number;
  standingsAt: number;
  /** Previous seasons already in f1_history. */
  historyDone: string[];
  /** A season that ended and still has no history document. */
  historyPending?: string;
}

export async function loadState(store: F1Store): Promise<F1State> {
  const s = (await store.get(meta('state'))) as Partial<F1State> | null;
  const y = new Date(store.now()).getUTCFullYear();
  return {
    season: s?.season ?? String(y),
    calendarAt: s?.calendarAt ?? 0,
    nextAt: s?.nextAt ?? 0,
    wk: s?.wk ?? [],
    profilesAt: s?.profilesAt ?? 0,
    standingsAt: s?.standingsAt ?? 0,
    historyDone: s?.historyDone ?? [],
    ...(s?.historyPending ? { historyPending: s.historyPending } : {}),
  };
}

const saveState = (store: F1Store, st: F1State) => store.set([{ path: meta('state'), data: st as unknown as DocData, replace: true }]);

function weekendsOf(st: F1State): Array<{ gpId: string; first: number; end: number }> {
  return st.wk.map(e => { const [gpId, a, b] = e.split('|'); return { gpId, first: Number(a), end: Number(b) }; });
}

/** A Grand Prix weekend is running (from a day before its first session to a day after its race). */
export function weekendActive(st: F1State, nowSec: number): boolean {
  return weekendsOf(st).some(w => nowSec >= w.first - DAY && nowSec <= w.end + DAY);
}

/** The season is over: its last race ended more than a day ago. */
export function seasonOver(st: F1State, nowSec: number): boolean {
  const w = weekendsOf(st);
  return w.length > 0 && nowSec > Math.max(...w.map(x => x.end)) + DAY;
}

/** In season: from 30 days before the first session to 7 days after the last race. */
export function inSeason(st: F1State, nowSec: number): boolean {
  const w = weekendsOf(st);
  if (!w.length) return false;
  return nowSec >= Math.min(...w.map(x => x.first)) - 30 * DAY && nowSec <= Math.max(...w.map(x => x.end)) + 7 * DAY;
}

// ── Season ────────────────────────────────────────────────────────────────────

/** "n,atSec": how many times the results of a session (or qualifying part) were read, and when. */
type Fetched = Record<string, string>;

interface Refs { drivers: Record<string, Partial<RawDriverRef>>; teams: Record<string, { name: string | null; logo: string | null }> }

export interface SyncResult {
  calls: number;
  season: string;
  calendar: boolean;
  sessionsRead: string[];
  gpsWritten: string[];
  rebuilt: boolean;
  switchedTo?: string;
}

/** Results to read now: never read, or the repairs (+3 h, +24 h after the end). */
export function resultsDue(r: RawRace, fetched: Fetched, nowSec: number): boolean {
  if (r.status !== 'Completed') return false;
  const kp = kindOf(r.type);
  if (!kp) return false;
  const end = unix(r.date) + durationSec(kp.k === 'q' || kp.k === 'sq' ? 'fp1' : kp.k, null);
  const [n, at] = (fetched[String(r.id)] ?? '0,0').split(',').map(Number);
  if (n === 0) return true;
  if (n === 1) return nowSec >= end + 3 * H && nowSec - at >= H;
  if (n === 2) return nowSec >= end + 24 * H && nowSec - at >= H;
  return false;
}

/** Reads the tables of one finished session (or qualifying part). Returns the calls made. */
export async function readSessionTables(r: RawRace, tables: WeekendTables, refs: Refs): Promise<number> {
  const id = String(r.id);
  const k = kindOf(r.type)?.k;
  let calls = 1;
  const rows = await f1Get<RawRanking[]>('/rankings/races', { race: id });
  tables.rankings[id] = rows;
  collectRefs(rows, refs);
  if (k === 'race' || k === 'spr') {
    calls++;
    const g = await f1Get<RawGrid[]>('/rankings/startinggrid', { race: id });
    tables.grid[id] = g;
    collectRefs(g, refs);
  }
  if (k === 'race') {
    // The sprint has neither fastest laps nor pit stops at the provider (measured: empty answers).
    calls += 2;
    tables.fast[id] = await f1Get<RawFastLap[]>('/rankings/fastestlaps', { race: id });
    tables.pits[id] = await f1Get<RawPit[]>('/pitstops', { race: id });
  }
  return calls;
}

const emptyTables = (): WeekendTables => ({ rankings: {}, grid: {}, fast: {}, pits: {} });

export async function syncSeason(store: F1Store, opts: { force?: boolean; season?: string; limit?: number } = {}): Promise<SyncResult> {
  const nowSec = Math.floor(store.now() / 1000);
  const st = await loadState(store);
  const season = opts.season ?? st.season;
  const out: SyncResult = { calls: 0, season, calendar: false, sessionsRead: [], gpsWritten: [], rebuilt: false };
  const working = season === st.season;

  // Next season: once a day once this one is over (the only call out of season).
  if (working && !opts.season && seasonOver(st, nowSec)) {
    if (opts.force || nowSec - st.nextAt >= DAY) {
      const next = String(Number(season) + 1);
      const races = await f1Get<RawRace[]>('/races', { season: next });
      out.calls++;
      st.nextAt = nowSec;
      const first = races.length ? Math.min(...races.map(r => unix(r.date))) : 0;
      if (first && nowSec >= first - 30 * DAY) {
        // The new season takes over: the finished one goes to the history.
        st.historyPending = season;
        st.season = next;
        st.calendarAt = 0;
        st.wk = [];
        out.switchedTo = next;
        await saveState(store, st);
        const r = await syncSeason(store, { force: true });
        r.calls += out.calls;
        r.switchedTo = next;
        return r;
      }
      await saveState(store, st);
    }
    if (!opts.force) return out;
  }

  const due = opts.force || !working || st.calendarAt === 0 || weekendActive(st, nowSec) || nowSec - st.calendarAt >= 6 * H;
  if (!due) return out;

  const races = await f1Get<RawRace[]>('/races', { season });
  out.calls++;
  out.calendar = true;
  const weekends = groupWeekends(races);
  const rounds = roundsOf(weekends);
  const gpIds = weekends.map(w => String(raceOfWeekend(w).id));

  const fetchedPath = meta(`fetched_${season}`);
  const refsPath = meta(`refs_${season}`);
  const [storedRaw, fetchedRaw, refsRaw, profilesRaw] = await Promise.all([
    store.getAll(gpIds.map(id => `${F1_COL.gp}/${id}`)),
    store.get(fetchedPath),
    store.get(refsPath),
    store.get(meta('profiles')),
  ]);
  const fetched = { ...(fetchedRaw as Fetched | null ?? {}) };
  const refs: Refs = { drivers: { ...((refsRaw?.drivers as Refs['drivers']) ?? {}) }, teams: { ...((refsRaw?.teams as Refs['teams']) ?? {}) } };
  let circuits = (profilesRaw?.circuits as Record<string, RawCircuit> | undefined) ?? undefined;
  if (!circuits || !Object.keys(circuits).length) {
    const list = await f1Get<RawCircuit[]>('/circuits');
    out.calls++;
    circuits = Object.fromEntries(list.map(c => [String(c.id), c]));
    await store.set([{ path: meta('profiles'), data: { circuits } }]);
  }

  // Results of the finished sessions.
  const limit = opts.limit ?? 80;
  const tablesByGp = new Map<string, WeekendTables>();
  for (const [i, w] of weekends.entries()) {
    for (const r of w.races) {
      if (out.calls >= limit) break;
      if (!resultsDue(r, fetched, nowSec)) continue;
      const t = tablesByGp.get(gpIds[i]) ?? emptyTables();
      tablesByGp.set(gpIds[i], t);
      try {
        out.calls += await readSessionTables(r, t, refs);
      } catch (err) {
        logger.warn('f1 results read failed', { session: r.id, err: String(err) });
        continue;
      }
      const [n] = (fetched[String(r.id)] ?? '0,0').split(',').map(Number);
      fetched[String(r.id)] = `${n + 1},${nowSec}`;
      out.sessionsRead.push(String(r.id));
    }
  }

  // Grand Prix documents.
  const gps: F1GpDoc[] = [];
  const writes: F1Write[] = [];
  let created = 0;
  for (const [i, w] of weekends.entries()) {
    const stored = (storedRaw[i] as F1GpDoc | null) ?? null;
    const doc = buildGpDoc({
      season: Number(season), w, round: rounds[i], circuit: circuits[String(raceOfWeekend(w).circuit.id)],
      tables: tablesByGp.get(gpIds[i]) ?? emptyTables(), stored, nowSec,
    });
    gps.push(doc);
    if (!stored) created++;
    if (!stored || JSON.stringify(strip(stored as unknown as DocData)) !== JSON.stringify(strip(doc as unknown as DocData))) {
      writes.push({ path: `${F1_COL.gp}/${doc.id}`, data: doc as unknown as DocData, replace: true });
      out.gpsWritten.push(doc.id);
    }
  }
  writes.push({ path: fetchedPath, data: fetched as DocData, replace: true });
  writes.push({ path: refsPath, data: refs as unknown as DocData, replace: true });
  await store.set(writes);

  if (out.gpsWritten.length || opts.force) {
    await rebuildSeason(store, season, gps);
    out.rebuilt = true;
  }

  if (working) {
    st.calendarAt = nowSec;
    st.wk = gps.filter(g => !g.x).map(g => {
      const first = Math.min(...g.s.map(s => unix(s.d)));
      const race = g.s.find(s => s.k === 'race');
      return `${g.id}|${first}|${race?.end ?? first}`;
    });
    await saveState(store, st);
    await writeGate(store, gps, nowSec);
    await writeCurrent(store, st);
  }
  // New weekends get «last year» and «winners at this circuit» from the history already stored (no calls).
  if (created && st.historyDone.length) await refreshGpHistory(store, season);
  return out;
}

function strip(d: DocData): DocData {
  const { updatedAt: _u, ...rest } = d;
  return rest;
}

/**
 * f1_meta/gate: the sessions (and qualifying parts) from 6 h ago to 48 h ahead, read every minute by the poller.
 * "sessionId|gpId|kind|startSec|endSec|partIds|partStarts|laps"
 */
export async function writeGate(store: F1Store, gps: F1GpDoc[], nowSec: number): Promise<void> {
  const entries: string[] = [];
  for (const g of gps) {
    if (g.x) continue;
    for (const s of g.s) {
      if (s.st === 'canc') continue;
      const start = unix(s.d);
      if (s.end < nowSec - 6 * H || start > nowSec + 48 * H) continue;
      entries.push([
        s.id, g.id, s.k, start, s.end,
        (s.parts ?? []).map(p => p.id).join(';'), (s.parts ?? []).map(p => unix(p.d)).join(';'), s.laps ?? 0,
      ].join('|'));
    }
  }
  await store.set([{ path: meta('gate'), data: { entries, at: nowSec }, replace: true }]);
}

async function writeCurrent(store: F1Store, st: F1State): Promise<void> {
  const prev = String(Number(st.season) - 1);
  const hasPrev = !!(await store.get(`${F1_COL.season}/${prev}`));
  const doc: F1CurrentDoc = { season: st.season, prev: hasPrev ? prev : null };
  await store.set([{ path: `${F1_COL.season}/current`, data: doc as unknown as DocData, replace: true }]);
}

/** The season document from the Grand Prix documents (no calls). */
export async function rebuildSeason(store: F1Store, season: string, gpsIn?: F1GpDoc[]): Promise<F1SeasonDoc> {
  let gps = gpsIn;
  if (!gps) {
    gps = ((await store.query(F1_COL.gp, 'season', season)) as unknown as F1GpDoc[])
      .sort((a, b) => Date.parse(a.s[0]?.d ?? '') - Date.parse(b.s[0]?.d ?? ''));
  }
  const [refsRaw, officialRaw, profilesRaw] = await Promise.all([
    store.get(meta(`refs_${season}`)), store.get(meta(`official_${season}`)), store.get(meta('profiles')),
  ]);
  const refs: Refs = { drivers: (refsRaw?.drivers as Refs['drivers']) ?? {}, teams: (refsRaw?.teams as Refs['teams']) ?? {} };
  const official = { d: (officialRaw?.d as string[]) ?? [], t: (officialRaw?.t as string[]) ?? [] };
  const profiles: SeasonProfiles = {
    drivers: (profilesRaw?.drivers as SeasonProfiles['drivers']) ?? {},
    teams: (profilesRaw?.teams as SeasonProfiles['teams']) ?? {},
  };
  const doc = buildSeasonDoc({ season: Number(season), gps, refs, official, profiles });
  await store.set([{ path: `${F1_COL.season}/${season}`, data: doc as unknown as DocData, replace: true }]);
  return doc;
}

// ── Standings and profiles ────────────────────────────────────────────────────

export async function syncStandings(store: F1Store, season: string): Promise<{ calls: number }> {
  const [d, t] = await Promise.all([
    f1Get<RawDriverStanding[]>('/rankings/drivers', { season }),
    f1Get<RawTeamStanding[]>('/rankings/teams', { season }),
  ]);
  const refsPath = meta(`refs_${season}`);
  const refsRaw = await store.get(refsPath);
  const refs: Refs = { drivers: { ...((refsRaw?.drivers as Refs['drivers']) ?? {}) }, teams: { ...((refsRaw?.teams as Refs['teams']) ?? {}) } };
  collectRefs(d, refs);
  for (const x of t) if (x.team?.id != null) refs.teams[String(x.team.id)] = { name: x.team.name ?? null, logo: x.team.logo ?? null };
  await store.set([
    { path: meta(`official_${season}`), data: officialOrder(d, t) as unknown as DocData, replace: true },
    { path: refsPath, data: refs as unknown as DocData, replace: true },
  ]);
  const st = await loadState(store);
  if (season === st.season) { st.standingsAt = Math.floor(store.now() / 1000); await saveState(store, st); }
  return { calls: 2 };
}

/** Teams, circuits and the drivers of the season (`only`: just those drivers). */
export async function syncProfiles(store: F1Store, season: string, opts: { only?: string[] } = {}): Promise<{ calls: number; drivers: number }> {
  let calls = 0;
  const cur = (await store.get(meta('profiles'))) ?? {};
  const out: DocData = {};
  if (!opts.only) {
    const [teams, circuits] = await Promise.all([f1Get<RawTeam[]>('/teams'), f1Get<RawCircuit[]>('/circuits')]);
    calls += 2;
    out.teams = Object.fromEntries(teams.map(t => [String(t.id), t]));
    out.circuits = Object.fromEntries(circuits.map(c => [String(c.id), c]));
  }
  const seasonDoc = (await store.get(`${F1_COL.season}/${season}`)) as F1SeasonDoc | null;
  const ids = opts.only ?? Object.entries(seasonDoc?.drivers ?? {}).filter(([, d]) => d.t).map(([id]) => id);
  const drivers: Record<string, { pf: ReturnType<typeof mapCareer>; cc: string | null }> = { ...((cur.drivers as Record<string, never>) ?? {}) };
  for (const id of ids) {
    try {
      const [raw] = await f1Get<RawDriver[]>('/drivers', { id });
      calls++;
      if (raw) drivers[id] = { pf: mapCareer(raw, Number(season)), cc: raw.country?.code ?? null };
    } catch (err) {
      logger.warn('f1 driver profile failed', { id, err: String(err) });
    }
  }
  out.drivers = drivers;
  await store.set([{ path: meta('profiles'), data: out }]);
  const st = await loadState(store);
  if (!opts.only && season === st.season) { st.profilesAt = Math.floor(store.now() / 1000); await saveState(store, st); }
  return { calls, drivers: ids.length };
}

// ── History ───────────────────────────────────────────────────────────────────

export async function syncHistory(store: F1Store, opts: { years?: string[]; limit?: number } = {}): Promise<{ calls: number; built: string[]; left: string[] }> {
  const st = await loadState(store);
  const limit = opts.limit ?? 700;
  let calls = 0;
  let years = opts.years;
  if (!years) {
    const seasons = await f1Get<number[]>('/seasons');
    calls++;
    years = seasons.map(String).filter(y => Number(y) < Number(st.season) && Number(y) >= 2012 && !st.historyDone.includes(y))
      .sort((a, b) => Number(b) - Number(a));
  }
  const cur = (await store.get(`${F1_COL.season}/${st.season}`)) as F1SeasonDoc | null;
  const current = { season: Number(st.season), drivers: cur?.drivers ?? {} };
  const built: string[] = [];
  const left: string[] = [];
  const index = ((await store.get(`${F1_COL.history}/index`)) as F1HistoryIndexDoc | null)?.seasons ?? [];
  const rows = new Map<string, F1HistoryIndexRow>(index.map(r => [r.y, r]));
  for (const y of years) {
    if (calls + 50 > limit) { left.push(y); continue; }
    const [races, rd, rt] = await Promise.all([
      f1Get<RawRace[]>('/races', { season: y, type: 'Race' }),
      f1Get<RawDriverStanding[]>('/rankings/drivers', { season: y }),
      f1Get<RawTeamStanding[]>('/rankings/teams', { season: y }),
    ]);
    calls += 3;
    const results: Record<string, RawRanking[]> = {};
    const grids: Record<string, RawGrid[]> = {};
    for (const r of races.filter(x => x.status === 'Completed' && x.type === 'Race')) {
      results[String(r.id)] = await f1Get<RawRanking[]>('/rankings/races', { race: r.id });
      grids[String(r.id)] = await f1Get<RawGrid[]>('/rankings/startinggrid', { race: r.id });
      calls += 2;
    }
    const { doc, index: row } = buildHistorySeason({ y: Number(y), races, rd, rt, results, grids, current });
    rows.set(y, row);
    await store.set([{ path: `${F1_COL.history}/${y}`, data: doc as unknown as DocData, replace: true }]);
    built.push(y);
    if (!st.historyDone.includes(y)) st.historyDone.push(y);
    if (st.historyPending === y) delete st.historyPending;
  }
  const seasons = [...rows.values()].sort((a, b) => Number(b.y) - Number(a.y));
  await store.set([{ path: `${F1_COL.history}/index`, data: { seasons } as unknown as DocData, replace: true }]);
  await saveState(store, st);
  if (built.length) await refreshGpHistory(store, st.season);
  return { calls, built, left };
}

/** «Last year» and «winners at this circuit» of every Grand Prix of the season, from f1_history (no calls). */
export async function refreshGpHistory(store: F1Store, season: string): Promise<number> {
  const st = await loadState(store);
  const years = st.historyDone.filter(y => Number(y) < Number(season));
  const history = (await store.getAll(years.map(y => `${F1_COL.history}/${y}`))).filter(Boolean) as unknown as F1HistorySeasonDoc[];
  const gps = (await store.query(F1_COL.gp, 'season', season)) as unknown as F1GpDoc[];
  const seasonDoc = (await store.get(`${F1_COL.season}/${season}`)) as F1SeasonDoc | null;
  const writes: F1Write[] = gps.map(g => {
    const { updatedAt: _u, ...rest } = g as unknown as DocData;
    return { path: `${F1_COL.gp}/${g.id}`, data: attachHistory(rest as unknown as F1GpDoc, history, seasonDoc?.drivers ?? {}) as unknown as DocData, replace: true };
  });
  await store.set(writes);
  return writes.length;
}

export function quotaLeft(): number {
  return f1Quota.remainingDay;
}

/** Sessions of a stored weekend that the live poller follows. */
export const sessionById = (g: F1GpDoc, id: string): F1SessionDoc | undefined => g.s.find(s => s.id === id);
