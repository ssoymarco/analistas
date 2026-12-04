/**
 * f1/scripts/dry-run.ts
 *
 * Local test of the Formula 1 backend, writing the documents as JSON files — never to Firestore. Two modes:
 *
 *   offline  (F1_MODE=offline): the provider is replaced by saved responses, 0 calls:
 *              F1_RAW    real answers read on 4-dic-2026 (calendar 2026, teams, circuits, standings, Qatar's and the
 *                        last sprint's tables, Abu Dhabi practices, one driver);
 *              F1_PROTO  docs/prototipos/f1/proto — every other 2026 session is rebuilt from the prototype's data.json
 *                        (qualifying parts rebuilt from the merged table), and the comparison targets;
 *              F1_HIST   the prototype's history answers (docs/prototipos/f1/f1h_api.tar.gz, unpacked).
 *            Runs the whole pipeline (history, calendar + every result, standings, profiles, rebuild), compares the
 *            documents with what the prototype shows, then simulates a live race (Qatar 2026, positions of
 *            proto/flow.json) through the poller: reminders, lights out, retirements, flow, final read, pushes.
 *   live     (default): the REAL provider with a small budget (~70 calls): calendar, the last two weekends' tables,
 *            standings, three driver profiles, one history season, a poller pass.
 *
 *   cd functions
 *   npx tsc --outDir /tmp/f1build
 *   F1_MODE=offline F1_OUT=/some/dir F1_RAW=… F1_PROTO=../docs/prototipos/f1/proto F1_HIST=… node /tmp/f1build/f1/scripts/dry-run.js
 *
 * Every provider call is logged to <F1_OUT>/calls.log; the documents end up in <F1_OUT>/docs/<collection>/<id>.json
 * and the comparison in <F1_OUT>/summary.json.
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  F1_COL,
  parseHistoryLine,
  type F1FlowDoc,
  type F1GpDoc,
  type F1HistoryIndexDoc,
  type F1HistorySeasonDoc,
  type F1SeasonDoc,
} from '../../shared/f1/model';
import { f1Quota, setF1CallHook } from '../apisports';
import type { F1Event } from '../detect';
import { pollF1Live } from '../poll-live';
import { meta } from '../store';
import { loadState, rebuildSeason, refreshGpHistory, syncHistory, syncProfiles, syncSeason, syncStandings } from '../sync';
import { JsonStore } from './json-store';

const OUT = process.env.F1_OUT;
if (!OUT) {
  console.error('Set F1_OUT to the output directory.');
  process.exit(1);
}
const MODE = process.env.F1_MODE ?? 'live';
const store = new JsonStore(path.join(OUT, 'docs'));
const calls: string[] = [];
const summary: Record<string, unknown> = { mode: MODE };
const events: F1Event[] = [];
const readJson = <T>(f: string): T | null => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) as T; } catch { return null; } };

if (MODE !== 'offline') setF1CallHook((p, params, body) => {
  const results = (body as { results?: number })?.results;
  calls.push(`${new Date().toISOString()} ${p}?${new URLSearchParams(params)} results=${results} remaining=${f1Quota.remainingDay}`);
});

// ── Offline provider ────────────────────────────────────────────────────────

type Row = Array<number | string | null>;
interface ProtoSession { k: string; id: number; d: string; st: string; R?: Row[]; ids?: number[]; grid?: Row[]; fast?: Row[]; pits?: Row[] }
interface ProtoGp { k: number; r: number | null; x?: number; n: string; full: string; fl: string; city: string; cid: number; circ: string; prev?: { y: number; pod: number[]; pole: [number, string] | null }; H?: Row[]; S: ProtoSession[] }
interface Proto {
  D: Record<string, { n: string; s: string; a: string; cc: string | null; img: number; num?: number; pf?: { born: string; place: string; gp: number; wc: number; pod: number; pts: string; best: [number, number]; grid: number; teams: Array<[number, number, string]> } }>;
  T: Record<string, { n: string; c: string; full: string }>;
  G: ProtoGp[];
  ST: { d: Row[]; t: Row[] };
}

/** Live race simulation state (offline). */
const sim: { id: string | null; lap: number | null; done: boolean; P: Record<string, number[]> } = { id: null, lap: null, done: false, P: {} };

function installOfflineProvider(): Proto {
  const RAW = process.env.F1_RAW!, PROTO = process.env.F1_PROTO!, HIST = process.env.F1_HIST!;
  const proto = readJson<Proto>(path.join(PROTO, 'data.json'))!;
  const raw = (f: string) => readJson<{ response: unknown[] }>(path.join(RAW, `${f}.json`))?.response ?? null;
  const hist = (f: string) => {
    const j = readJson<{ response?: unknown[] } | unknown[]>(path.join(HIST, `${f}.json`));
    return j == null ? null : Array.isArray(j) ? j : j.response ?? null;
  };
  const season = raw('races_season_2026') as Array<{ id: number; status: string; laps: { current: number | null } }>;
  const sessions = new Map<number, { s: ProtoSession; part: number }>();
  for (const g of proto.G) for (const s of g.S) {
    sessions.set(s.id, { s, part: -1 });
    (s.ids ?? []).forEach((id, n) => sessions.set(id, { s, part: n }));
  }
  const dref = (id: number) => ({ id, name: proto.D[id]?.n ?? `Driver ${id}`, abbr: proto.D[id]?.a ?? null, number: proto.D[id]?.num ?? null, image: `https://media.api-sports.io/formula-1/drivers/${id}.png` });
  const tref = (id: number | null) => (id == null ? null : { id, name: proto.T[id]?.full ?? `Team ${id}`, logo: `https://media.api-sports.io/formula-1/teams/${id}.png` });
  const synthRankings = (raceId: number): unknown[] | null => {
    const e = sessions.get(raceId);
    if (!e || !e.s.R) return null;
    if (e.part >= 0) {
      return e.s.R.filter(r => e.part === 0 || r[3 + e.part] != null).map((r, i) => ({
        race: { id: raceId }, driver: dref(Number(r[0])), team: tref(r[1] as number), position: i + 1, time: r[3 + e.part], laps: null, grid: null, pits: null, gap: null,
      }));
    }
    return e.s.R.map(r => ({
      race: { id: raceId }, driver: dref(Number(r[0])), team: tref(r[1] as number), position: r[2], time: r[3], gap: r[4], laps: r[5],
      grid: r[6] == null ? null : String(r[6]), pits: r[7],
    }));
  };
  const liveRows = (raceId: number, lap: number): unknown[] => {
    const ids = Object.keys(sim.P);
    return ids.map(d => {
      const arr = sim.P[d];
      const L = Math.min(lap, arr.length);
      let last = 0;
      for (let i = 0; i < L; i++) if (arr[i]) last = i + 1;
      const out = last < L - 3 && lap > 4;
      return { race: { id: raceId }, driver: dref(Number(d)), team: tref(Number(proto.D[d] ? teamOfDriver(proto, d) : 0)), position: out ? 99 : arr[L - 1] || 99, time: out ? 'DNF' : null, laps: out ? last : L, grid: null, pits: Math.floor(L / 20), gap: null };
    }).sort((a, b) => (a.position as number) - (b.position as number)).map((x, i) => ({ ...x, position: i + 1 }));
  };
  process.env.APISPORTS_F1_KEY ??= 'offline';
  globalThis.fetch = (async (input: string | URL) => {
    const u = new URL(String(input));
    const q = Object.fromEntries(u.searchParams);
    let body: unknown[] | null = null;
    let src = '';
    const live = sim.id != null && q.race === sim.id && !sim.done && sim.lap != null;
    switch (u.pathname) {
      case '/races':
        if (q.id) {
          body = season.filter(r => String(r.id) === q.id).map(r => (String(r.id) === sim.id
            ? { ...r, status: sim.done ? 'Completed' : sim.lap != null ? 'Live' : 'Scheduled', laps: { ...r.laps, current: sim.lap } } : r));
          src = 'season';
        } else if (q.season === '2026') {
          body = season.map(r => (String(r.id) === sim.id && !sim.done ? { ...r, status: 'Scheduled' } : r));
          src = 'raw';
        } else if (q.season === '2027') { body = []; src = 'none'; }
        else { body = hist(`races_${q.season}`); src = 'hist'; }
        break;
      case '/rankings/races':
        if (live) { body = liveRows(Number(q.race), sim.lap!); src = 'sim'; break; }
        body = raw(`rankings_races_race_${q.race}`) ?? hist(`res_${q.race}`) ?? synthRankings(Number(q.race));
        src = body ? 'raw/hist/proto' : 'none';
        break;
      case '/rankings/startinggrid': {
        body = raw(`rankings_startinggrid_race_${q.race}`) ?? hist(`grid_${q.race}`);
        const e = sessions.get(Number(q.race));
        if (!body && e?.s.grid) body = e.s.grid.map(r => ({ race: { id: Number(q.race) }, driver: dref(Number(r[0])), team: tref(r[1] as number), position: r[2], time: r[3] }));
        break;
      }
      case '/rankings/fastestlaps': {
        body = raw(`rankings_fastestlaps_race_${q.race}`);
        const e = sessions.get(Number(q.race));
        if (!body && e?.s.fast) body = e.s.fast.map(r => ({ race: { id: Number(q.race) }, driver: dref(Number(r[0])), team: null, position: r[1], lap: r[2], time: r[3], avg_speed: r[4] == null ? null : String(r[4]) }));
        break;
      }
      case '/pitstops': {
        body = raw(`pitstops_race_${q.race}`);
        const e = sessions.get(Number(q.race));
        if (!body && e?.s.pits) body = e.s.pits.map(r => ({ race: { id: Number(q.race) }, driver: dref(Number(r[0])), team: null, stops: r[1], lap: r[2], time: r[3], total_time: r[4] }));
        break;
      }
      case '/rankings/drivers': body = q.season === '2026' ? raw('rankings_drivers_season_2026') : hist(`rd_${q.season}`); break;
      case '/rankings/teams': body = q.season === '2026' ? raw('rankings_teams_season_2026') : hist(`rt_${q.season}`); break;
      case '/teams': body = raw('teams'); break;
      case '/circuits': body = raw('circuits'); break;
      case '/seasons': body = hist('seasons'); break;
      case '/drivers': {
        body = raw(`drivers_id_${q.id}`);
        const p = proto.D[q.id];
        if (!body && p?.pf) body = [{
          id: Number(q.id), name: p.n, abbr: p.a, image: null, nationality: null, country: { name: null, code: p.cc }, birthdate: p.pf.born, birthplace: p.pf.place,
          number: null, grands_prix_entered: p.pf.gp, world_championships: p.pf.wc, podiums: p.pf.pod, highest_race_finish: { position: p.pf.best[0], number: p.pf.best[1] },
          highest_grid_position: p.pf.grid, career_points: p.pf.pts, teams: p.pf.teams.map(([y, t, n]) => ({ season: y, team: { id: t, name: n, logo: null } })),
        }];
        break;
      }
      default: break;
    }
    const env = { get: u.pathname, parameters: q, errors: [], results: body?.length ?? 0, response: body ?? [] };
    calls.push(`offline ${u.pathname}?${u.searchParams} ${src} results=${env.results}`);
    return new Response(JSON.stringify(env), {
      status: 200, headers: { 'content-type': 'application/json', 'x-ratelimit-requests-remaining': '7000', 'x-ratelimit-remaining': '299' },
    });
  }) as typeof fetch;
  return proto;
}

function teamOfDriver(proto: Proto, d: string): number {
  const st = proto.ST.d.find(r => String(r[0]) === d);
  return Number(st?.[1] ?? 0);
}

// ── Comparisons with the prototype ──────────────────────────────────────────

const getDoc = async <T>(p: string) => (await store.get(p)) as unknown as T;

async function compareSeason(proto: Proto): Promise<Record<string, unknown>> {
  const doc = await getDoc<F1SeasonDoc>(`${F1_COL.season}/2026`);
  const out: Record<string, unknown> = {};
  const bad: string[] = [];
  // Championship: points of every driver and team of the provider's table (ST).
  for (const r of proto.ST.d) {
    const e = doc.table.d.find(x => x.id === String(r[0]));
    if (!e || e.pts !== Number(r[2] ?? 0) || e.wins !== Number(r[3] ?? 0)) bad.push(`driver ${r[0]}: proto ${r[2]}/${r[3]} vs ${e?.pts}/${e?.wins}`);
  }
  for (const r of proto.ST.t) {
    const e = doc.table.t.find(x => x.id === String(r[0]));
    if (!e || e.pts !== Number(r[1] ?? 0)) bad.push(`team ${r[0]}: proto ${r[1]} vs ${e?.pts}`);
  }
  out.table = { drivers: doc.table.d.length, teams: doc.table.t.length, left: doc.table.left, leftT: doc.table.leftT, races: doc.table.races, done: doc.table.done, decided: doc.table.decided, mismatches: bad };
  // Calendar.
  const cal: string[] = [];
  proto.G.forEach((g, i) => {
    const m = doc.gps[i];
    if (!m) { cal.push(`missing ${g.n}`); return; }
    for (const [k, a, b] of [['n', g.n, m.n], ['full', g.full, m.full], ['fl', g.fl, m.fl], ['city', g.city, m.city], ['r', g.r, m.r], ['x', !!g.x, !!m.x], ['cid', String(g.cid), m.cid], ['circ', g.circ, m.circ], ['comp', String(g.k), m.comp]] as const) {
      if (a !== b) cal.push(`${g.n} ${k}: proto ${a} vs ${b}`);
    }
    const ks = g.S.map(s => `${s.k}:${s.id}`).join(' '), ms = m.s.map(s => `${s.k}:${s.id}`).join(' ');
    if (ks !== ms) cal.push(`${g.n} sessions: proto ${ks} vs ${ms}`);
  });
  if (doc.gps.length !== proto.G.length) cal.push(`weekends: proto ${proto.G.length} vs ${doc.gps.length}`);
  out.calendar = { weekends: doc.gps.length, rounds: doc.rounds, mismatches: cal };
  // Every session table.
  const tab: string[] = [];
  let compared = 0;
  for (const g of proto.G) {
    const gp = await getDoc<F1GpDoc>(`${F1_COL.gp}/${g.S.find(s => s.k === 'race')!.id}`);
    for (const s of g.S) {
      const m = gp.s.find(x => x.id === String(s.id));
      if (!s.R?.length) continue;
      compared++;
      if (s.k === 'q' || s.k === 'sq') {
        const a = s.R.map(r => [r[0], r[1], r[2], r[3], r[4], r[5]].join(',')).join(';');
        const b = (m?.Q ?? []).map(r => [r.d, r.t, r.p, r.q1, r.q2, r.q3].join(',')).join(';');
        if (a !== b) tab.push(`${g.n} ${s.k}`);
      } else {
        const a = s.R.map(r => [r[0], r[1], r[2], r[3], r[5], s.k === 'race' || s.k === 'spr' ? r[6] ?? 0 : '', s.k === 'race' || s.k === 'spr' ? r[7] : ''].join(',')).join(';');
        const b = (m?.R ?? []).map(r => [r.d, r.t, r.p, r.tm, r.l, s.k === 'race' || s.k === 'spr' ? r.g : '', s.k === 'race' || s.k === 'spr' ? r.pit : ''].join(',')).join(';');
        if (a !== b) tab.push(`${g.n} ${s.k}`);
      }
      if (s.grid && JSON.stringify(s.grid.map(r => [String(r[0]), r[2], r[3]])) !== JSON.stringify((m?.grid ?? []).map(r => [r.d, r.p, r.tm]))) tab.push(`${g.n} ${s.k} grid`);
      if (s.fast && JSON.stringify(s.fast.map(r => [String(r[0]), r[1], r[2], r[3]])) !== JSON.stringify((m?.fast ?? []).map(r => [r.d, r.p, r.lap, r.tm]))) tab.push(`${g.n} ${s.k} fast`);
      if (s.pits && JSON.stringify(s.pits.map(r => [String(r[0]), r[1], r[2]])) !== JSON.stringify((m?.pits ?? []).map(r => [r.d, r.n, r.lap]))) tab.push(`${g.n} ${s.k} pits`);
    }
    // Last year and winners at the circuit.
    if (g.prev) {
      const a = JSON.stringify([g.prev.y, g.prev.pod.map(String), g.prev.pole ? [String(g.prev.pole[0]), g.prev.pole[1]] : null]);
      const b = JSON.stringify(gp.prev ? [gp.prev.y, gp.prev.pod, gp.prev.pole ? [gp.prev.pole.d, gp.prev.pole.time] : null] : null);
      if (a !== b) tab.push(`${g.n} prev: proto ${a} vs ${b}`);
    } else if (gp.prev) tab.push(`${g.n} prev: proto none vs ${JSON.stringify(gp.prev)}`);
    // The prototype leaves the pole empty when the provider has no starting grid; the server takes the driver who
    // started first from the results (as the history does): only those cells may differ.
    const hm = (gp.H ?? []).map(parseHistoryLine);
    (g.H ?? []).forEach((h, i) => {
      const m = hm[i];
      const same = m && m.y === h[0] && m.w === String(h[1]) && m.p2 === String(h[2]) && m.p3 === String(h[3]) && (h[4] == null || m.pole === String(h[4]));
      if (!same) tab.push(`${g.n} H ${h.join(',')} vs ${m ? [m.y, m.w, m.p2, m.p3, m.pole].join(',') : 'none'}`);
    });
    if ((g.H ?? []).length !== hm.length) tab.push(`${g.n} H: proto ${(g.H ?? []).length} vs ${hm.length}`);
  }
  out.tables = { sessionsCompared: compared, mismatches: tab };
  // Drivers.
  const drv: string[] = [];
  for (const [id, p] of Object.entries(proto.D)) {
    const m = doc.drivers[id];
    if (!m) continue;
    if (m.n !== p.n || m.s !== p.s || m.a !== p.a || (p.num ?? null) !== m.num || !!p.img !== !!m.img) drv.push(`${id}: proto ${p.n}/${p.s}/${p.a}/${p.num}/${p.img} vs ${m.n}/${m.s}/${m.a}/${m.num}/${m.img ? 1 : 0}`);
    if (p.pf && m.pf && (p.pf.gp !== m.pf.gp || Number(p.pf.pts) !== m.pf.pts || p.pf.born !== m.pf.born)) drv.push(`${id} pf`);
  }
  out.drivers = { count: Object.keys(doc.drivers).length, withProfile: Object.values(doc.drivers).filter(d => d.pf).length, mismatches: drv };
  const tm: string[] = [];
  for (const [id, p] of Object.entries(proto.T)) {
    const m = doc.teams[id];
    if (!m || m.n !== p.n || m.c !== p.c || m.full !== p.full) tm.push(`${id}: proto ${p.n}/${p.c}/${p.full} vs ${m?.n}/${m?.c}/${m?.full}`);
  }
  out.teams = { count: Object.keys(doc.teams).length, mismatches: tm };
  out.sizeKB = Math.round(JSON.stringify(doc).length / 1024);
  return out;
}

async function compareHistory(): Promise<Record<string, unknown>> {
  const PROTO = process.env.F1_PROTO!;
  const idxP = readJson<{ f1: Row[] }>(path.join(PROTO, 'f1h.json'))!.f1.filter(r => r[0] != null);
  const idx = await getDoc<F1HistoryIndexDoc>(`${F1_COL.history}/index`);
  const bad: string[] = [];
  for (const r of idxP) {
    const m = idx?.seasons.find(s => s.y === String(r[0]));
    if (!m || m.cd !== String(r[2]) || m.cdn !== r[3] || m.cdc !== r[4] || m.ct !== r[5]) bad.push(`index ${r[0]}: proto ${r.slice(2).join('/')} vs ${m ? [m.cd, m.cdn, m.cdc, m.ct].join('/') : 'none'}`);
  }
  let sizes = 0, races = 0;
  for (const r of idxP) {
    const y = String(r[0]);
    const p = readJson<{ T: Record<string, [string, string, number]>; D: Record<string, [string, string, string, number]>; RD: Row[]; RT: Row[]; G: Row[] }>(path.join(PROTO, `f1h_${y}.json`))!;
    const m = await getDoc<F1HistorySeasonDoc>(`${F1_COL.history}/${y}`);
    if (!m) { bad.push(`${y} missing`); continue; }
    sizes = Math.max(sizes, JSON.stringify(m).length);
    races += m.G.length;
    for (const [id, t] of Object.entries(p.T)) if (!m.T[id] || m.T[id].n !== t[0] || m.T[id].c !== t[1] || m.T[id].logo !== !!t[2]) bad.push(`${y} team ${id}: ${t.join('/')} vs ${JSON.stringify(m.T[id])}`);
    for (const [id, d] of Object.entries(p.D)) if (!m.D[id] || m.D[id].n !== d[0] || m.D[id].s !== d[1] || m.D[id].a !== d[2] || m.D[id].img !== !!d[3]) bad.push(`${y} driver ${id}: ${d.join('/')} vs ${JSON.stringify(m.D[id])}`);
    const rd = JSON.stringify(p.RD.map(x => x.map(String))), rdm = JSON.stringify(m.RD.map(x => [x.d, x.t, x.pts, x.w, x.pod].map(String)));
    if (rd !== rdm) bad.push(`${y} RD`);
    const rt = JSON.stringify(p.RT.map(x => x.map(String))), rtm = JSON.stringify(m.RT.map(x => [x.t, x.pts, x.w, x.pod].map(String)));
    if (rt !== rtm) bad.push(`${y} RT`);
    if (p.G.length !== m.G.length) bad.push(`${y} races ${p.G.length} vs ${m.G.length}`);
    p.G.forEach((g, i) => {
      const x = m.G[i];
      if (!x) return;
      const head = JSON.stringify([String(g[0]), g[1], g[2], g[3], g[4], g[5], g[6], g[7]]), headm = JSON.stringify([x.id, x.ts, x.n, x.full, x.fl, x.city, x.circ, x.laps]);
      if (head !== headm) bad.push(`${y} race ${g[0]} head: ${head} vs ${headm}`);
      const fp = JSON.stringify([g[8] ? (g[8] as unknown as Row).map(String) : null, g[9] == null ? null : String(g[9])]);
      const fm = JSON.stringify([x.fast ? [x.fast.d, String(x.fast.time)] : null, x.pole?.d ?? null]);
      if (fp !== fm) bad.push(`${y} race ${g[0]} fast/pole: ${fp} vs ${fm}`);
      const rows = JSON.stringify((g[10] as unknown as Row[]).map(r => r.map(String))), rowsm = JSON.stringify(x.R.map(r => [r.d, r.t, r.p, r.tm, r.l, r.g].map(String)));
      if (rows !== rowsm) bad.push(`${y} race ${g[0]} rows`);
    });
  }
  return { seasons: idx?.seasons.length ?? 0, races, biggestKB: Math.round(sizes / 1024), mismatches: bad.slice(0, 40), mismatchCount: bad.length };
}

// ── Live race simulation (offline) ──────────────────────────────────────────

async function simulateRace(proto: Proto): Promise<Record<string, unknown>> {
  const PROTO = process.env.F1_PROTO!;
  const flowP = readJson<Record<string, { laps: number; P: Record<string, number[]> }>>(path.join(PROTO, 'flow.json'))!;
  const g = proto.G.find(x => x.n === 'Qatar')!;
  const race = g.S.find(s => s.k === 'race')!;
  const key = g.S[0].d.slice(0, 10);
  const fp = flowP[key];
  const gpId = String(race.id);
  // Forget the race: as if it had not run yet.
  const fetched = { ...((await store.get(meta('fetched_2026'))) ?? {}) };
  delete fetched[gpId];
  await store.set([{ path: meta('fetched_2026'), data: fetched, replace: true }]);
  const gp = await getDoc<F1GpDoc>(`${F1_COL.gp}/${gpId}`);
  gp.s = gp.s.map(s => (s.id === gpId ? { k: s.k, id: s.id, d: s.d, st: 'sched', end: Date.parse(s.d) / 1000 + 105 * 60, laps: s.laps } : s));
  await store.set([{ path: `${F1_COL.gp}/${gpId}`, data: gp as unknown as Record<string, unknown>, replace: true }]);
  sim.id = gpId; sim.P = fp.P; sim.lap = null; sim.done = false;
  const start = Date.parse(race.d);
  store.setNow(start - 40 * 60e3);
  await syncSeason(store, { force: true });
  const evs: F1Event[] = [];
  const onEvents = async (e: F1Event[]) => { evs.push(...e); };
  const sleep = async (ms: number) => { store.setNow(store.now() + ms); sim.lap = lapAt(store.now()); };
  const lapMs = (90 * 60e3) / fp.laps;
  const lapAt = (t: number) => (t < start ? null : Math.min(fp.laps, Math.floor((t - start) / lapMs) + 1));
  let ticks = 0, callsN = 0;
  for (let t = start - 32 * 60e3; t <= start + 100 * 60e3; t += 60e3) {
    store.setNow(t);
    sim.lap = lapAt(t);
    if (t >= start + 92 * 60e3) sim.done = true;
    const r = await pollF1Live(store, { onEvents, sleep });
    ticks++; callsN += r.calls;
    if (sim.done && r.finished.includes(gpId)) break;
  }
  const flow = await getDoc<F1FlowDoc>(`${F1_COL.flow}/${gpId}`);
  let same = 0, total = 0;
  for (const [d, arr] of Object.entries(fp.P)) arr.forEach((v, i) => { total++; if ((flow?.P[d]?.[i] ?? 0) === v) same++; });
  const by: Record<string, number> = {};
  for (const e of evs) by[e.rule] = (by[e.rule] ?? 0) + 1;
  events.push(...evs);
  const after = await getDoc<F1GpDoc>(`${F1_COL.gp}/${gpId}`);
  const rs = after.s.find(s => s.id === gpId)!;
  return {
    gp: g.n, ticks, calls: callsN, flowLaps: flow?.laps, flowReadings: flow?.n, flowCellsEqual: `${same}/${total}`,
    eventsByRule: by, finalRows: rs.R?.length ?? 0, finalState: rs.st, sample: evs.filter((e, i, a) => a.findIndex(x => x.rule === e.rule) === i)
      .map(e => `${e.rule} · ${e.title} · ${e.body} · ${e.condition}`),
  };
}

// ── Main ────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  if (MODE === 'offline') {
    const proto = installOfflineProvider();
    store.setNow(Date.parse('2026-12-04T22:50:00Z'));
    await store.set([{ path: meta('state'), data: { season: '2026' } }]);
    // The order of docs/F1_SERVIDOR.md §7: season, standings, profiles, history.
    const s = await syncSeason(store, { force: true, limit: 1000 });
    summary.sync = { calls: s.calls, read: s.sessionsRead.length, gps: s.gpsWritten.length };
    summary.standings = await syncStandings(store, '2026');
    summary.profiles = await syncProfiles(store, '2026');
    await rebuildSeason(store, '2026');
    summary.history = await syncHistory(store, {});
    await rebuildSeason(store, '2026');
    await refreshGpHistory(store, '2026');
    summary.compareSeason = await compareSeason(proto);
    summary.compareHistory = await compareHistory();
    // A second sync right away: nothing new to read, nothing to write.
    const again = await syncSeason(store, {});
    summary.syncAgain = { calls: again.calls, read: again.sessionsRead.length, gps: again.gpsWritten.length };
    // Off-season: after Abu Dhabi, the poller makes no call and f1Sync only the next calendar once a day.
    summary.gateNow = ((await store.get(meta('gate')))?.entries as string[] | undefined)?.length ?? 0;
    summary.simulation = await simulateRace(proto);
    store.setNow(Date.parse('2026-12-20T12:00:00Z'));
    const st = await loadState(store);
    const off1 = await syncSeason(store, {});
    store.setNow(Date.parse('2026-12-20T12:30:00Z'));
    const off2 = await syncSeason(store, {});
    const offPoll = await pollF1Live(store, {});
    summary.offSeason = { season: st.season, firstRunCalls: off1.calls, secondRunCalls: off2.calls, pollCalls: offPoll.calls };
  } else {
    process.env.APISPORTS_F1_KEY ??= 'dummy';
    await store.set([{ path: meta('state'), data: { season: '2026' } }]);
    // Only the last two weekends are read (the others are marked as read already).
    const cal = await syncSeason(store, { force: true, limit: 0 });
    const gps = (await store.query(F1_COL.gp, 'season', '2026')) as unknown as F1GpDoc[];
    gps.sort((a, b) => Date.parse(a.s[0].d) - Date.parse(b.s[0].d));
    const keep = new Set(gps.slice(-2).flatMap(g => g.s.flatMap(s => [s.id, ...(s.parts ?? []).map(p => p.id)])));
    const fetched: Record<string, string> = {};
    for (const g of gps) for (const s of g.s) for (const id of [s.id, ...(s.parts ?? []).map(p => p.id)]) if (!keep.has(id)) fetched[id] = '3,0';
    await store.set([{ path: meta('fetched_2026'), data: fetched, replace: true }]);
    const s = await syncSeason(store, { force: true, limit: 40 });
    summary.sync = { calendarCalls: cal.calls, calls: s.calls, read: s.sessionsRead };
    summary.standings = await syncStandings(store, '2026');
    const doc = await getDoc<F1SeasonDoc>(`${F1_COL.season}/2026`);
    summary.profiles = await syncProfiles(store, '2026', { only: doc.table.d.slice(0, 3).map(d => d.id) });
    summary.history = await syncHistory(store, { years: ['2025'] });
    await rebuildSeason(store, '2026');
    summary.poll = await pollF1Live(store, {});
    summary.table = (await getDoc<F1SeasonDoc>(`${F1_COL.season}/2026`)).table.d.slice(0, 5);
  }
  summary.calls = calls.filter(c => !c.startsWith('offline')).length;
  summary.offlineCalls = calls.filter(c => c.startsWith('offline')).length;
  summary.events = events.length;
  summary.docs = store.dump();
  fs.writeFileSync(path.join(OUT!, 'calls.log'), calls.join('\n') + '\n');
  fs.writeFileSync(path.join(OUT!, 'summary.json'), JSON.stringify(summary, null, 1));
  fs.writeFileSync(path.join(OUT!, 'events.json'), JSON.stringify(events, null, 1));
  console.log(JSON.stringify(summary, null, 1));
}

main().catch(err => { console.error(err); process.exit(1); });
