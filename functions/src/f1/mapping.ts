/**
 * f1/mapping.ts
 *
 * Pure functions: provider payloads → the documents of shared/f1/model.ts.
 * No Firestore, no network. Ported from the prototype (docs/prototipos/f1/prep.py,
 * f1h_prep.py and the calculations of app.js: dur, tableAt, season), so the app
 * shows the same numbers.
 */

import {
  F1_POINTS,
  F1_SESSION_MINUTES,
  encodeQualiLine,
  encodeRaceLine,
  parseQualiLine,
  parseRaceLine,
  pointsOf,
  type F1Circuit,
  type F1Driver,
  type F1DriverCareer,
  type F1DriverStats,
  type F1FastRow,
  type F1GpDoc,
  type F1GpResults,
  type F1GpRow,
  type F1GridRow,
  type F1HistoryIndexRow,
  type F1HistoryRace,
  type F1HistoryRaceRow,
  type F1HistorySeasonDoc,
  type F1PitRow,
  type F1QualiRow,
  type F1ResultRow,
  type F1SeasonDoc,
  type F1SessionDoc,
  type F1SessionKind,
  type F1SessionRef,
  type F1SessionState,
  type F1StandingDriver,
  type F1StandingTeam,
  type F1Table,
  type F1Team,
  type F1TeamStats,
} from '../shared/f1/model';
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
  BORN,
  CAR_NUMBER,
  DEFAULT_TEAM_COLOR,
  DRIVERS,
  ERA,
  NO_PHOTO,
  OUT_REASON,
  TEAMS,
  gpNames,
  historyTeamId,
} from './tables';

const S = (v: number | string | null | undefined): string => (v == null ? '' : String(v));

// ── Small parsers ─────────────────────────────────────────────────────────────

/** First number of a text («5.281 km» → 5.281). */
export function numOf(s: string | number | null | undefined): number | null {
  if (s == null) return null;
  if (typeof s === 'number') return Number.isFinite(s) ? s : null;
  const m = /[\d]+(?:\.\d+)?/.exec(s.replace(/,/g, ''));
  return m ? Number(m[0]) : null;
}

/** «1:23:58.209» / «1:22.557» / «38.503» / «+31.476» → seconds. */
export function clockSeconds(s: string | null | undefined): number | null {
  if (!s) return null;
  const t = s.trim().replace(/^\+/, '').replace(/s$/, '');
  if (!/^\d+(?::\d+){0,2}(?:\.\d+)?$/.test(t)) return null;
  return t.split(':').reduce((acc, p) => acc * 60 + Number(p), 0);
}

export function unix(iso: string): number {
  return Math.floor(Date.parse(iso) / 1000);
}

/** DNF / DNS / DSQ from a time text (prototype `out`: it starts with D). */
export function outOf(time: string | null | undefined): '' | 'DNF' | 'DNS' | 'DSQ' {
  const t = (time ?? '').trim().toUpperCase();
  if (!t.startsWith('D')) return '';
  return t.startsWith('DNS') ? 'DNS' : t.startsWith('DSQ') || t.startsWith('DQ') ? 'DSQ' : 'DNF';
}

const gridOf = (g: string | number | null | undefined): number => (/^\d+$/.test(S(g).trim()) ? Number(S(g).trim()) : 0);

// ── Sessions ──────────────────────────────────────────────────────────────────

/** Provider type → session kind and part (1-3 for the parts of a qualifying). */
export function kindOf(type: string): { k: F1SessionKind; part: number } | null {
  const n = /^(\d)/.exec(type)?.[1];
  if (/Shootout|Sprint Qualifying/i.test(type)) return { k: 'sq', part: Number(n) || 1 };
  if (/Qualifying/i.test(type)) return { k: 'q', part: Number(n) || 1 };
  if (/Practice/i.test(type)) return { k: (`fp${n || 1}`) as F1SessionKind, part: 1 };
  if (/^Sprint$/i.test(type.trim())) return { k: 'spr', part: 1 };
  if (/^Race$/i.test(type.trim())) return { k: 'race', part: 1 };
  return null;
}

/** Provider status → session state. Live values have not been measured yet: anything unknown after the start is live. */
export function stateOf(status: string, startIso: string, nowSec: number): F1SessionState {
  const s = status.trim().toLowerCase();
  if (s === 'completed' || s === 'finished') return 'done';
  if (s === 'cancelled' || s === 'canceled') return 'canc';
  if (s === 'scheduled' || s === 'postponed' || s === 'delayed' || s === 'tbd' || s === '') return 'sched';
  return nowSec >= unix(startIso) ? 'live' : 'sched';
}

/** Session length in seconds (prototype `dur`): the winner's time when known, else the usual length. */
export function durationSec(k: F1SessionKind, winnerTime: string | null | undefined): number {
  let m = F1_SESSION_MINUTES[k];
  const t = winnerTime ?? '';
  if ((k === 'race' || k === 'spr') && /^\d+:\d+:\d+/.test(t)) {
    const [h, mi] = t.split(':').map(Number);
    m = h * 60 + mi + 2;
  } else if (k === 'spr' && /^\d+:\d+\./.test(t)) m = Number(t.split(':')[0]) + 2;
  return m * 60;
}

export interface Weekend {
  comp: number;
  races: RawRace[];
}

/** One weekend = same competition and less than 6 days from its first session (Baréin appears twice in 2026). */
export function groupWeekends(races: RawRace[]): Weekend[] {
  const out: Weekend[] = [];
  for (const r of [...races].sort((a, b) => Date.parse(a.date) - Date.parse(b.date) || a.id - b.id)) {
    const w = out.find(g => g.comp === r.competition.id && Math.abs(Date.parse(r.date) - Date.parse(g.races[0].date)) < 6 * 86400e3);
    if (w) w.races.push(r);
    else out.push({ comp: r.competition.id, races: [r] });
  }
  return out.filter(w => w.races.some(r => kindOf(r.type)?.k === 'race'));
}

export const raceOfWeekend = (w: Weekend): RawRace => w.races.find(r => kindOf(r.type)?.k === 'race')!;

/** Sessions of a weekend in order, without tables (qualifying parts merged into one session). */
export function sessionSkeleton(w: Weekend, nowSec: number): F1SessionDoc[] {
  const out: F1SessionDoc[] = [];
  const quali: Partial<Record<'q' | 'sq', { doc: F1SessionDoc; parts: RawRace[] }>> = {};
  for (const r of w.races) {
    const kp = kindOf(r.type);
    if (!kp) continue;
    const st = stateOf(r.status, r.date, nowSec);
    if (kp.k === 'q' || kp.k === 'sq') {
      let q = quali[kp.k];
      if (!q) {
        q = { doc: { k: kp.k, id: String(r.id), d: r.date, st, end: 0, parts: [] }, parts: [] };
        quali[kp.k] = q;
        out.push(q.doc);
      }
      q.parts.push(r);
      q.doc.parts!.push({ id: String(r.id), d: r.date });
      continue;
    }
    const s: F1SessionDoc = { k: kp.k, id: String(r.id), d: r.date, st, end: unix(r.date) + durationSec(kp.k, null) };
    if (kp.k === 'race' || kp.k === 'spr') {
      if (r.laps.total) s.laps = r.laps.total;
      s.dist = numOf(r.distance);
      if (r.fastest_lap?.time && r.fastest_lap.driver?.id) s.fl = { d: String(r.fastest_lap.driver.id), time: r.fastest_lap.time };
    }
    out.push(s);
  }
  for (const q of Object.values(quali)) {
    if (!q) continue;
    const states = q.parts.map(p => stateOf(p.status, p.date, nowSec));
    q.doc.st = states.every(x => x === 'canc') ? 'canc'
      : states.some(x => x === 'live') ? 'live'
      : states[states.length - 1] === 'done' || states.every(x => x === 'done' || x === 'canc') ? 'done'
      : states.some(x => x === 'done') ? 'live' : 'sched';
    q.doc.end = unix(q.doc.d) + durationSec(q.doc.k, null);
  }
  return out;
}

/** End of a session with its results (winner's time). */
export function sessionEnd(s: Pick<F1SessionDoc, 'k' | 'd' | 'R'>): number {
  return unix(s.d) + durationSec(s.k, s.R?.[0]?.tm ?? null);
}

// ── Tables of a session ───────────────────────────────────────────────────────

/** Race / sprint / practice classification. */
export function mapResultRows(k: F1SessionKind, rows: RawRanking[]): F1ResultRow[] {
  const valid = rows.filter(x => x.driver?.id != null).sort((a, b) => (a.position ?? 99) - (b.position ?? 99));
  const isRace = k === 'race' || k === 'spr';
  const lead = isRace ? clockSeconds(valid[0]?.time) : null;
  const leadLaps = valid[0]?.laps ?? null;
  return valid.map((x, i) => {
    const r: F1ResultRow = { d: S(x.driver.id), t: x.team?.id != null ? S(x.team.id) : null, p: x.position ?? i + 1, tm: x.time ?? null, l: x.laps ?? null };
    if (isRace) {
      const o = outOf(x.time);
      if (o) r.o = o;
      r.g = gridOf(x.grid);
      r.pit = x.pits ?? null;
      r.pts = pointsOf(k as 'race' | 'spr', { p: r.p, o });
      const tm = (x.time ?? '').trim();
      const laps = /^\+?\s*(\d+)\s*laps?/i.exec(tm);
      if (laps) r.gl = Number(laps[1]);
      else if (i > 0 && tm.startsWith('+')) {
        const s = clockSeconds(tm);
        if (s != null) r.gs = Math.round(s * 1000) / 1000;
      } else if (i > 0 && lead != null && !o) {
        const s = clockSeconds(tm);
        if (s != null && s > lead) r.gs = Math.round((s - lead) * 1000) / 1000;
      }
      if (i > 0 && !o && r.gl == null && r.gs == null && leadLaps != null && x.laps != null && x.laps < leadLaps) r.gl = leadLaps - x.laps;
    } else {
      r.gap = x.gap ?? null;
    }
    return r;
  });
}

/** Q1/Q2/Q3 (or SQ1-SQ3) in one table (prototype `merged`): Q3 order, then the rest of Q2, then the rest of Q1. */
export function mergeQuali(parts: RawRanking[][]): F1QualiRow[] {
  const best = new Map<string, { t: string | null; q: [string | null, string | null, string | null] }>();
  const order: string[] = [];
  for (let n = parts.length - 1; n >= 0; n--) {
    const rows = parts[n].filter(x => x.driver?.id != null).sort((a, b) => (a.position ?? 99) - (b.position ?? 99));
    for (const x of rows) {
      const id = S(x.driver.id);
      let e = best.get(id);
      if (!e) { e = { t: x.team?.id != null ? S(x.team.id) : null, q: [null, null, null] }; best.set(id, e); }
      if (n < 3) e.q[n] = x.time ?? null;
      if (!order.includes(id)) order.push(id);
    }
  }
  return order.map((d, i) => ({ d, t: best.get(d)!.t, p: i + 1, q1: best.get(d)!.q[0], q2: best.get(d)!.q[1], q3: best.get(d)!.q[2] }));
}

export const mapGrid = (rows: RawGrid[]): F1GridRow[] => rows.filter(x => x.driver?.id != null)
  .map(x => ({ d: S(x.driver.id), t: x.team?.id != null ? S(x.team.id) : null, p: x.position, tm: x.time ?? null }));

export const mapFast = (rows: RawFastLap[]): F1FastRow[] => rows.filter(x => x.driver?.id != null)
  .map(x => ({ d: S(x.driver.id), p: x.position, lap: x.lap ?? null, tm: x.time ?? null, sp: numOf(x.avg_speed) }));

export const mapPits = (rows: RawPit[]): F1PitRow[] => rows.filter(x => x.driver?.id != null)
  .map(x => ({ d: S(x.driver.id), n: x.stops, lap: x.lap, tm: x.time ?? null, tot: x.total_time ?? null }));

/** Best time of a qualifying row (the pole time of the first row). */
export const qualiBest = (r: F1QualiRow): string | null => r.q3 ?? r.q2 ?? r.q1;

// ── Profiles ──────────────────────────────────────────────────────────────────

export function mapCircuit(c: RawCircuit | undefined, race?: RawRace): F1Circuit {
  return {
    laps: c?.laps ?? race?.laps.total ?? null,
    len: numOf(c?.length),
    dist: numOf(c?.race_distance) ?? numOf(race?.distance),
    rec: c?.lap_record?.time ? { time: c.lap_record.time, driver: S(c.lap_record.driver), year: S(c.lap_record.year) } : null,
    first: c?.first_grand_prix ?? null,
    cap: c?.capacity || null,
  };
}

/** Short name of a team in a season (own table, else the provider's name). */
export function teamShort(id: string, season: number, providerName?: string | null): string {
  const row = TEAMS[season]?.[Number(id)] ?? latestTeams()[Number(id)];
  return row?.[0] ?? providerName ?? `#${id}`;
}

function latestTeams(): Record<number, [string, string]> {
  const ys = Object.keys(TEAMS).map(Number).sort((a, b) => b - a);
  return TEAMS[ys[0]] ?? {};
}

export function teamColor(id: string, season: number): string {
  return (TEAMS[season]?.[Number(id)] ?? latestTeams()[Number(id)])?.[1] ?? DEFAULT_TEAM_COLOR;
}

export function mapCareer(d: RawDriver, season: number): F1DriverCareer {
  const born = BORN[d.id];
  return {
    born: born?.[0] ?? d.birthdate ?? null,
    place: born?.[1] ?? d.birthplace ?? null,
    gp: d.grands_prix_entered ?? 0,
    wc: d.world_championships ?? 0,
    pod: d.podiums ?? 0,
    pts: numOf(d.career_points) ?? 0,
    best: { p: d.highest_race_finish?.position ?? null, n: d.highest_race_finish?.number ?? null },
    grid: d.highest_grid_position ?? null,
    teams: (d.teams ?? []).filter(t => t.team?.id != null).sort((a, b) => b.season - a.season)
      .map(t => ({ y: t.season, t: S(t.team!.id), n: t.season === season ? teamShort(S(t.team!.id), season, t.team!.name) : S(t.team!.name) })),
  };
}

export function mapTeam(id: string, season: number, raw: RawTeam | undefined, ref?: { name: string | null; logo: string | null }): F1Team {
  return {
    n: teamShort(id, season, raw?.name ?? ref?.name),
    c: teamColor(id, season),
    full: raw?.name ?? ref?.name ?? teamShort(id, season),
    logo: raw?.logo ?? ref?.logo ?? null,
    base: raw?.base ?? null,
    first: raw?.first_team_entry ?? null,
    wc: raw?.world_championships ?? 0,
    best: { p: raw?.highest_race_finish?.position ?? null, n: raw?.highest_race_finish?.number ?? null },
    poles: raw?.pole_positions ?? 0,
    fl: raw?.fastest_laps ?? 0,
    pres: raw?.president ?? null,
    dir: raw?.director ?? null,
    tec: raw?.technical_manager ?? null,
    chassis: raw?.chassis ?? null,
    engine: raw?.engine ?? null,
  };
}

export function mapDriver(id: string, season: number, ref: Partial<RawDriverRef> | undefined, team: string | null, pf?: F1DriverCareer, cc?: string | null): F1Driver {
  const own = DRIVERS[Number(id)];
  const name = own?.[0] ?? S(ref?.name) ?? `#${id}`;
  const last = name.split(/\s+/).pop() ?? name;
  const out: F1Driver = {
    n: name,
    s: own?.[1] ?? last,
    a: own?.[2] ?? (ref?.abbr || last.slice(0, 3).toUpperCase()),
    cc: own?.[3] ?? cc ?? null,
    // Own table of the season when there is one (the provider keeps last year's numbers); else the provider's.
    num: CAR_NUMBER[season] ? CAR_NUMBER[season][Number(id)] ?? null : ref?.number ?? null,
    img: NO_PHOTO.has(Number(id)) ? null : ref?.image ?? `https://media.api-sports.io/formula-1/drivers/${id}.png`,
    t: team,
  };
  if (pf) out.pf = pf;
  return out;
}

// ── Grand Prix documents ──────────────────────────────────────────────────────

export interface WeekendTables {
  /** rankings/races by provider session id. */
  rankings: Record<string, RawRanking[] | undefined>;
  grid: Record<string, RawGrid[] | undefined>;
  fast: Record<string, RawFastLap[] | undefined>;
  pits: Record<string, RawPit[] | undefined>;
}

/** Fills the tables of a session from the provider payloads it has (results of a finished or live session). */
export function fillSession(s: F1SessionDoc, t: WeekendTables): F1SessionDoc {
  const out: F1SessionDoc = { ...s };
  if (s.k === 'q' || s.k === 'sq') {
    const parts = (s.parts ?? []).map(p => t.rankings[p.id]);
    if (parts.some(p => p && p.length)) out.Q = mergeQuali(parts.map(p => p ?? []));
  } else {
    const r = t.rankings[s.id];
    if (r && r.length) out.R = mapResultRows(s.k, r);
    const g = t.grid[s.id];
    if (g && g.length) out.grid = mapGrid(g);
    const f = t.fast[s.id];
    if (f && f.length) out.fast = mapFast(f);
    const p = t.pits[s.id];
    if (p && p.length) out.pits = mapPits(p);
  }
  if (out.R?.length && (s.k === 'race' || s.k === 'spr')) out.end = sessionEnd(out);
  return out;
}

/** Summary of a weekend for the calendar row: winner, podium, pole, fastest lap. */
export function gpSummary(sessions: F1SessionDoc[]): Pick<F1GpRow, 'win' | 'pod' | 'pole' | 'fast'> {
  const out: Pick<F1GpRow, 'win' | 'pod' | 'pole' | 'fast'> = {};
  const race = sessions.find(s => s.k === 'race');
  const q = sessions.find(s => s.k === 'q');
  if (race?.st === 'done' && race.R?.length) {
    out.win = { d: race.R[0].d, t: race.R[0].t };
    out.pod = race.R.slice(0, 3).map(r => r.d);
    if (race.fl) out.fast = race.fl;
  }
  if (q?.st === 'done' && q.Q?.length) out.pole = { d: q.Q[0].d, time: qualiBest(q.Q[0]) };
  return out;
}

export function sessionRef(s: F1SessionDoc): F1SessionRef {
  const r: F1SessionRef = { k: s.k, id: s.id, d: s.d, st: s.st === 'live' ? 'sched' : s.st, end: s.end };
  if (s.parts) r.parts = s.parts;
  if (s.laps) r.laps = s.laps;
  return r;
}

/**
 * Grand Prix document of a weekend. `prevSessions` are the sessions of the stored document: their tables are kept
 * when this run did not read them again.
 */
export function buildGpDoc(args: {
  season: number;
  w: Weekend;
  round: number | null;
  circuit: RawCircuit | undefined;
  tables: WeekendTables;
  stored: F1GpDoc | null;
  nowSec: number;
}): F1GpDoc {
  const { season, w, round, circuit, tables, stored, nowSec } = args;
  const race = raceOfWeekend(w);
  const names = gpNames(w.comp, season, race.circuit.id, race.circuit.name, { name: race.competition.name, city: race.competition.location.city });
  const prevById = new Map((stored?.s ?? []).map(s => [s.id, s]));
  const s = sessionSkeleton(w, nowSec).map(sk => {
    const old = prevById.get(sk.id);
    const keep: F1SessionDoc = old ? { ...sk, ...pickTables(old) } : sk;
    if (old?.st === 'live' && sk.st === 'sched') keep.st = 'live';
    if (old?.lap != null && keep.st === 'live') keep.lap = old.lap;
    if (old?.at) keep.at = old.at;
    const filled = fillSession(keep, tables);
    if (!filled.R?.length || !(filled.k === 'race' || filled.k === 'spr')) filled.end = sk.end;
    if (filled.R?.length && (filled.k === 'race' || filled.k === 'spr')) filled.end = sessionEnd(filled);
    if (filled.st !== 'live') delete filled.lap;
    return filled;
  });
  const cancelled = w.races.every(r => r.status.toLowerCase().startsWith('cancel'));
  const doc: F1GpDoc = {
    season: String(season),
    id: String(race.id),
    comp: String(w.comp),
    r: cancelled ? null : round,
    ...names,
    cid: String(race.circuit.id),
    circ: race.circuit.name,
    sprint: s.some(x => x.k === 'spr'),
    C: mapCircuit(circuit, race),
    s,
    ...gpSummary(s),
  };
  if (cancelled) doc.x = true;
  if (stored?.prev) doc.prev = stored.prev;
  if (stored?.H) doc.H = stored.H;
  if (stored?.hd) doc.hd = stored.hd;
  return doc;
}

function pickTables(s: F1SessionDoc): Partial<F1SessionDoc> {
  const out: Partial<F1SessionDoc> = {};
  for (const k of ['R', 'Q', 'grid', 'fast', 'pits', 'fl', 'dist'] as const) if (s[k] != null) (out as Record<string, unknown>)[k] = s[k];
  return out;
}

export function gpRow(g: F1GpDoc): F1GpRow {
  const row: F1GpRow = {
    id: g.id, comp: g.comp, r: g.r, n: g.n, full: g.full, fl: g.fl, city: g.city, cid: g.cid, circ: g.circ, sprint: g.sprint,
    s: g.s.map(sessionRef),
  };
  if (g.x) row.x = true;
  if (g.win) row.win = g.win;
  if (g.pod) row.pod = g.pod;
  if (g.pole) row.pole = g.pole;
  if (g.fast) row.fast = g.fast;
  return row;
}

/** Rounds: counted in order without cancelled weekends. */
export function roundsOf(weekends: Weekend[]): Array<number | null> {
  let r = 0;
  return weekends.map(w => (w.races.every(x => x.status.toLowerCase().startsWith('cancel')) ? null : ++r));
}

// ── Season document ───────────────────────────────────────────────────────────

const hasRes = (s: F1SessionDoc | undefined): s is F1SessionDoc =>
  !!s && s.st === 'done' && (!!s.R?.length || !!s.Q?.length);

/** Compact results of a weekend (race, sprint, qualifying order, fastest lap). */
export function gpResults(g: F1GpDoc): F1GpResults {
  const out: F1GpResults = {};
  for (const s of g.s) {
    if (!hasRes(s)) continue;
    if ((s.k === 'race' || s.k === 'spr') && s.R) {
      out[s.k] = s.R.map(r => encodeRaceLine({ d: r.d, t: r.t, p: r.p, o: r.o ?? '', g: r.g ?? 0, l: r.l ?? 0 }));
      if (s.k === 'race' && s.fl?.d) out.fl = s.fl.d;
    }
    if (s.k === 'q' && s.Q) out.q = s.Q.map(r => encodeQualiLine({ d: r.d, t: r.t, p: r.p }));
  }
  return out;
}

/** The championship computed with the results (prototype `tableAt` at "now"). */
export function computeTable(gps: F1GpDoc[], res: Record<string, F1GpResults>, official: { d: string[]; t: string[] }): F1Table {
  const dOrder = new Map(official.d.map((id, i) => [id, i]));
  const tOrder = new Map(official.t.map((id, i) => [id, i]));
  const d = new Map<string, { id: string; t: string | null; pts: number; wins: number; o: number }>();
  const tm = new Map<string, { id: string; pts: number; wins: number; o: number }>();
  for (const id of official.d) d.set(id, { id, t: null, pts: 0, wins: 0, o: dOrder.get(id)! });
  for (const id of official.t) tm.set(id, { id, pts: 0, wins: 0, o: tOrder.get(id)! });
  const strict = official.d.length > 0;
  let left = 0, leftT = 0, races = 0, done = 0;
  for (const g of gps) {
    if (g.x) continue;
    const rs = res[g.id] ?? {};
    let any = false;
    for (const s of g.s) {
      const pts = F1_POINTS[s.k];
      if (!pts || (s.k !== 'race' && s.k !== 'spr')) continue;
      const lines = rs[s.k];
      if (s.st !== 'done' || !lines?.length) {
        if (s.st === 'canc') continue;
        left += pts[0];
        leftT += pts[0] + pts[1];
        if (s.k === 'race') races++;
        continue;
      }
      any = true;
      for (const line of lines) {
        const r = parseRaceLine(line);
        let e = d.get(r.d);
        if (!e && !strict) { e = { id: r.d, t: null, pts: 0, wins: 0, o: 999 }; d.set(r.d, e); }
        const p = pointsOf(s.k, r);
        if (e) {
          if (r.t) e.t = r.t;
          e.pts += p;
          if (r.p === 1 && s.k === 'race' && !r.o) e.wins++;
        }
        if (r.t) {
          let te = tm.get(r.t);
          if (!te && !official.t.length) { te = { id: r.t, pts: 0, wins: 0, o: 999 }; tm.set(r.t, te); }
          if (te) { te.pts += p; if (r.p === 1 && s.k === 'race' && !r.o) te.wins++; }
        }
      }
    }
    if (any) done++;
  }
  const by = (a: { pts: number; wins: number; o: number }, b: { pts: number; wins: number; o: number }) => b.pts - a.pts || b.wins - a.wins || a.o - b.o;
  const dRows: F1StandingDriver[] = [...d.values()].filter(e => e.t || e.pts).sort(by).map((e, i) => ({ id: e.id, t: e.t, pts: e.pts, wins: e.wins, pos: i + 1 }));
  const tRows: F1StandingTeam[] = [...tm.values()].sort(by).map((e, i) => ({ id: e.id, pts: e.pts, wins: e.wins, pos: i + 1 }));
  const gapD = dRows.length > 1 ? dRows[0].pts - dRows[1].pts : 0;
  const gapT = tRows.length > 1 ? tRows[0].pts - tRows[1].pts : 0;
  return {
    d: dRows, t: tRows, left, leftT, races, done,
    decided: done > 0 && gapD > left, decidedT: done > 0 && gapT > leftT,
  };
}

/** Points per Grand Prix (matrix and evolution) and season stats (prototype `season()`). */
export function computeEvoStats(gps: F1GpDoc[], res: Record<string, F1GpResults>): Pick<F1SeasonDoc, 'evo' | 'stats'> {
  const withRes = gps.filter(g => !g.x && (res[g.id]?.race?.length || res[g.id]?.spr?.length));
  const evo: F1SeasonDoc['evo'] = { gps: withRes.map(g => g.id), d: {}, t: {} };
  const n = withRes.length;
  const row = (m: Record<string, number[]>, id: string) => (m[id] ??= new Array(n).fill(0));
  withRes.forEach((g, i) => {
    for (const k of ['spr', 'race'] as const) for (const line of res[g.id][k] ?? []) {
      const r = parseRaceLine(line);
      const p = pointsOf(k, r);
      row(evo.d, r.d)[i] += p;
      if (r.t) row(evo.t, r.t)[i] += p;
    }
  });
  const d: Record<string, F1DriverStats> = {};
  const t: Record<string, F1TeamStats> = {};
  const gd = (id: string) => (d[id] ??= { wins: 0, pods: 0, poles: 0, fl: 0, dnf: 0, races: 0, best: 99, gs: 0, gn: 0, fs: 0, fn: 0 });
  const gt = (id: string) => (t[id] ??= { wins: 0, pods: 0, poles: 0, fl: 0, one2: 0 });
  for (const g of gps) {
    if (g.x) continue;
    const rs = res[g.id];
    if (!rs) continue;
    if (rs.q?.length) {
      const q = parseQualiLine(rs.q[0]);
      gd(q.d).poles++;
      if (q.t) gt(q.t).poles++;
    }
    if (!rs.race?.length) continue;
    const race = rs.race.map(parseRaceLine);
    if (rs.fl) {
      gd(rs.fl).fl++;
      const r = race.find(x => x.d === rs.fl);
      if (r?.t) gt(r.t).fl++;
    }
    if (race[0].t && race[1] && race[0].t === race[1].t) gt(race[0].t).one2++;
    for (const r of race) {
      const e = gd(r.d);
      const te = r.t ? gt(r.t) : null;
      e.races++;
      if (r.o) { if (r.o !== 'DNS') e.dnf++; }
      else {
        e.best = Math.min(e.best, r.p);
        e.fs += r.p;
        e.fn++;
        if (r.p === 1) { e.wins++; if (te) te.wins++; }
        if (r.p <= 3) { e.pods++; if (te) te.pods++; }
      }
      if (r.g) { e.gs += r.g; e.gn++; }
    }
  }
  return { evo, stats: { d, t } };
}

export interface SeasonProfiles {
  drivers?: Record<string, { pf?: F1DriverCareer; cc?: string | null }>;
  teams?: Record<string, RawTeam>;
}

/** The whole season document from the Grand Prix documents. */
export function buildSeasonDoc(args: {
  season: number;
  gps: F1GpDoc[];
  refs: { drivers: Record<string, Partial<RawDriverRef>>; teams: Record<string, { name: string | null; logo: string | null }> };
  official: { d: string[]; t: string[] };
  profiles: SeasonProfiles;
}): F1SeasonDoc {
  const { season, gps, refs, official, profiles } = args;
  const res: Record<string, F1GpResults> = {};
  for (const g of gps) {
    const r = gpResults(g);
    if (Object.keys(r).length) res[g.id] = r;
  }
  const table = computeTable(gps, res, official);
  // Team of each driver: the table's (latest race / sprint), else the latest session row.
  const teamOf = new Map<string, string | null>();
  for (const g of gps) for (const s of g.s) for (const r of [...(s.R ?? []), ...(s.Q ?? [])]) if (r.t) teamOf.set(r.d, r.t);
  for (const e of table.d) if (e.t) teamOf.set(e.id, e.t);
  const driverIds = new Set<string>([...teamOf.keys(), ...official.d, ...Object.keys(refs.drivers)]);
  const drivers: Record<string, F1Driver> = {};
  for (const id of driverIds) {
    const p = profiles.drivers?.[id];
    drivers[id] = mapDriver(id, season, refs.drivers[id], teamOf.get(id) ?? null, p?.pf, p?.cc);
  }
  const teamIds = new Set<string>([...official.t, ...Object.keys(refs.teams), ...[...teamOf.values()].filter((x): x is string => !!x)]);
  const teams: Record<string, F1Team> = {};
  for (const id of teamIds) teams[id] = mapTeam(id, season, profiles.teams?.[id], refs.teams[id]);
  return {
    season: String(season),
    rounds: gps.filter(g => !g.x).length,
    gps: gps.map(gpRow),
    drivers,
    teams,
    res,
    table,
    ...computeEvoStats(gps, res),
    official,
  };
}

/** Drivers and teams as the rows of the provider name them (names, abbreviations, photos, logos). */
export function collectRefs(rows: Array<RawRanking | RawGrid | RawFastLap | RawPit | RawDriverStanding>, into: {
  drivers: Record<string, Partial<RawDriverRef>>; teams: Record<string, { name: string | null; logo: string | null }>;
}): void {
  for (const x of rows) {
    if (x.driver?.id != null) into.drivers[S(x.driver.id)] = { ...into.drivers[S(x.driver.id)], ...x.driver };
    if (x.team?.id != null) into.teams[S(x.team.id)] = { name: x.team.name ?? null, logo: x.team.logo ?? null };
  }
}

export function officialOrder(d: RawDriverStanding[], t: RawTeamStanding[]): { d: string[]; t: string[] } {
  return {
    d: [...d].sort((a, b) => a.position - b.position).filter(x => x.driver?.id != null).map(x => S(x.driver.id)),
    t: [...t].sort((a, b) => a.position - b.position).filter(x => x.team?.id != null).map(x => S(x.team.id)),
  };
}

// ── History ───────────────────────────────────────────────────────────────────

/** History points: 2021 sends half points as text ('395.5'). */
const histPts = (p: unknown): number => Number(p ?? 0) || 0;

function eraOf(t: number, y: number, currentSeason: number): { n: string; c: string; logo: boolean } {
  for (const [a, b, n, c] of ERA[t] ?? []) {
    if (a <= y && y <= b) return { n, c: c ?? teamColor(String(t), currentSeason), logo: c == null && !!TEAMS[currentSeason]?.[t] };
  }
  return { n: teamShort(String(t), currentSeason), c: teamColor(String(t), currentSeason), logo: false };
}

/** Prototype `estado`: classified place (0 = not classified) and the text in Spanish. */
export function historyState(x: RawRanking): [number, string] {
  const t = (x.time ?? '').trim();
  const p = x.position ?? 0;
  if (p === 1) return [1, t];
  const m = /^\+?\s*(\d+)\s*laps?\s*$/i.exec(t) ?? /^(\d+) Lap\1 Lap$/.exec(t);
  if (m) return [p, `+${m[1]} ${m[1] === '1' ? 'vuelta' : 'vueltas'}`];
  if (/^\+?[\d:.]+s?$/.test(t)) return [p, '+' + t.replace(/^\+/, '').replace(/s$/, '')];
  if (!t) return [p, ''];
  return [0, OUT_REASON[t.toLowerCase()] ?? 'Abandonó'];
}

/**
 * One finished season (prototype `temporada`). `current` is the current season document (short names and photos
 * of the drivers that still run).
 */
export function buildHistorySeason(args: {
  y: number;
  races: RawRace[];
  rd: RawDriverStanding[];
  rt: RawTeamStanding[];
  results: Record<string, RawRanking[] | undefined>;
  grids: Record<string, RawGrid[] | undefined>;
  current: { season: number; drivers: Record<string, Pick<F1Driver, 's' | 'a' | 'img'>> };
}): { doc: F1HistorySeasonDoc; index: F1HistoryIndexRow } {
  const { y, rd, rt, results, grids, current } = args;
  const races = args.races.filter(r => r.status === 'Completed' && kindOf(r.type)?.k === 'race')
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const D: F1HistorySeasonDoc['D'] = {};
  const T: F1HistorySeasonDoc['T'] = {};
  const wins = new Map<string, number>(), pods = new Map<string, number>(), tw = new Map<string, number>(), tp = new Map<string, number>();
  const last = new Map<string, string>();
  const inc = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  const driver = (d: RawDriverRef) => {
    if (d.id == null || D[S(d.id)]) return;
    const name = d.name || '?';
    const ap = name.split(/\s+/).pop() ?? name;
    const hoy = current.drivers[S(d.id)];
    D[S(d.id)] = { n: name, s: hoy?.s ?? ap, a: d.abbr || hoy?.a || ap.slice(0, 3).toUpperCase(), img: !!hoy?.img };
  };
  const team = (t: number) => { const id = String(historyTeamId(t, y)); T[id] ??= eraOf(Number(id), y, current.season); return id; };
  const G: F1HistoryRace[] = [];
  for (const r of races) {
    const names = gpNames(r.competition.id, y, r.circuit.id, r.circuit.name, { name: r.competition.name, city: r.competition.location.city });
    const rows: Array<F1HistoryRaceRow & { o: number }> = [];
    for (const x of results[String(r.id)] ?? []) {
      if (x.driver?.id == null) continue;
      driver(x.driver);
      const t = team(x.team?.id ?? 0);
      const [p, tx] = historyState(x);
      last.set(S(x.driver.id), t);
      rows.push({ d: S(x.driver.id), t, p, tm: tx, l: x.laps ?? 0, g: gridOf(x.grid), o: 0 });
    }
    rows.sort((a, b) => (a.p === 0 ? 1 : 0) - (b.p === 0 ? 1 : 0) || (a.p ? a.p : -a.l) - (b.p ? b.p : -b.l));
    if (!rows.length || rows[0].p !== 1) continue;
    inc(wins, rows[0].d); inc(tw, rows[0].t);
    for (const a of rows.slice(0, 3)) { inc(pods, a.d); inc(tp, a.t); }
    const grid = grids[String(r.id)] ?? [];
    const g1 = grid.find(x => x.position === 1)?.driver?.id;
    const poleD = g1 != null ? S(g1) : rows.find(a => a.g === 1)?.d ?? null;
    const poleT = grid.find(x => x.position === 1)?.time ?? null;
    const fd = r.fastest_lap?.driver?.id != null ? S(r.fastest_lap.driver.id) : null;
    G.push({
      id: String(r.id), comp: String(r.competition.id), ts: unix(r.date), ...names, cid: String(r.circuit.id), circ: r.circuit.name,
      laps: r.laps.total ?? 0,
      fast: fd && D[fd] ? { d: fd, time: r.fastest_lap.time ?? null } : null,
      pole: poleD && D[poleD] ? { d: poleD, time: poleT } : null,
      R: rows.map(({ o: _o, ...x }) => x),
    });
  }
  const RD: F1HistorySeasonDoc['RD'] = [];
  for (const s of [...rd].sort((a, b) => a.position - b.position)) {
    if (s.driver?.id == null) continue;
    driver(s.driver);
    const id = S(s.driver.id);
    const t = s.team?.id != null ? team(s.team.id) : last.get(id) ?? '';
    RD.push({ d: id, t, pts: histPts(s.points), w: wins.get(id) ?? 0, pod: pods.get(id) ?? 0 });
  }
  const RT: F1HistorySeasonDoc['RT'] = [...rt].sort((a, b) => a.position - b.position).filter(s => s.team?.id != null).map(s => {
    const id = team(s.team.id ?? 0);
    return { t: id, pts: histPts(s.points), w: tw.get(id) ?? 0, pod: tp.get(id) ?? 0 };
  });
  for (const row of RT) {
    const sum = RD.filter(r => r.t === row.t).reduce((a, r) => a + r.pts, 0);
    if (sum - row.pts === 0.5) row.pts = sum; // 2021: the constructors' table comes without Belgium's half points
  }
  const cd = RD[0], ct = RT[0];
  return {
    doc: { y: String(y), T, D, RD, RT, G },
    index: { y: String(y), cd: cd?.d ?? '', cdn: cd ? D[cd.d]?.n ?? '' : '', cdc: cd ? T[cd.t]?.c ?? DEFAULT_TEAM_COLOR : DEFAULT_TEAM_COLOR, ct: ct ? T[ct.t]?.n ?? '' : '' },
  };
}

/**
 * Last year at the same Grand Prix (podium and pole) and the winners at the circuit since 2012, from the history
 * documents (prototype prep.py `prev` and `H`). No calls.
 */
export function attachHistory(g: F1GpDoc, history: F1HistorySeasonDoc[], seasonDrivers: Record<string, unknown>): F1GpDoc {
  const season = Number(g.season);
  const out: F1GpDoc = { ...g };
  delete out.prev; delete out.H; delete out.hd;
  if (g.x) return out;
  const hd: Record<string, { n: string; s: string }> = {};
  const need = (id: string | null | undefined, h: F1HistorySeasonDoc) => {
    if (id && !seasonDrivers[id] && h.D[id]) hd[id] = { n: h.D[id].n, s: h.D[id].s };
  };
  const last = history.find(h => Number(h.y) === season - 1);
  // Baréin 2026 ran in Sepang: the prototype shows no «last year» for it.
  const lastRace = last?.G.find(r => r.comp === g.comp && r.cid === g.cid) ?? null;
  if (last && lastRace && lastRace.R.length >= 3) {
    out.prev = { y: season - 1, pod: lastRace.R.slice(0, 3).map(r => r.d), pole: lastRace.pole };
    for (const d of out.prev.pod) need(d, last);
    need(lastRace.pole?.d, last);
  }
  const H: string[] = [];
  for (const h of [...history].sort((a, b) => Number(b.y) - Number(a.y))) {
    if (Number(h.y) >= season) continue;
    // Newest first, also inside a season (Austria and Styria 2021 share the circuit).
    for (const r of [...h.G].sort((a, b) => b.ts - a.ts)) {
      if (r.cid !== g.cid || r.R.length < 3) continue;
      H.push([h.y, r.R[0].d, r.R[1].d, r.R[2].d, r.pole?.d ?? ''].join(','));
      for (const x of r.R.slice(0, 3)) need(x.d, h);
      need(r.pole?.d, h);
    }
  }
  if (H.length) out.H = H;
  if (Object.keys(hd).length) out.hd = hd;
  return out;
}
