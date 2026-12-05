/**
 * baseball/mapping.ts — provider game → our documents (pure; no Firestore, no network).
 *
 *  - snapOf: the reading the live rules work with (cells 1–9, extra, hits, errors, inning), as in the prototype
 *    (bb_live_prep.py › snap).
 *  - mapGame: bb_games row. The live layer may pass the status it decided (a tied «FT» is IN10: extra innings).
 *  - computeSeries: series of the season (bb_prep.py): regular season = consecutive games against the same rival in
 *    the same park (< 3.2 days apart); postseason = same round label and pairing (< 6 days apart). The provider's
 *    labels are wrong in MLB (wild cards and World Series both come as «Final»): the order of dates decides.
 *  - buildSeasonIndex: every game of the season in one document (home by day, team calendar, search, series).
 */

import {
  BB_LEAGUES,
  bbIsPost,
  bbSeasonLabel,
  bbSeriesBest,
  encodeIndexGame,
  encodeInnings,
  type BbGameDoc,
  type BbKind,
  type BbLg,
  type BbSeasonIndexDoc,
  type BbSeriesRef,
  type BbStatus,
  type BbTeamRef,
} from '../shared/baseball/model';
import { bbProfileId, bbTeamInfo } from '../shared/baseball/teams';
import type { RawGame, RawSide } from './apisports-types';
import { bbLgOf } from './leagues';

const DAY = 86_400;

// ── Readings ──────────────────────────────────────────────────────────────────

/** st: 0 not started · 1–9 inning · 10 extra innings · 99 final · −1 anything else (postponed, canceled…). */
export interface Snap {
  st: number;
  a: Array<number | null>;
  h: Array<number | null>;
  ax: number | null;
  hx: number | null;
  aH: number;
  aE: number;
  hH: number;
  hE: number;
}

const cells = (s: RawSide | undefined) => Array.from({ length: 9 }, (_, i) => {
  const v = s?.innings?.[String(i + 1)];
  return v == null ? null : Number(v);
});

export function snapOf(g: RawGame): Snap {
  const s = g.scores ?? ({} as RawGame['scores']);
  const short = g.status?.short ?? '';
  const ax = s.away?.innings?.extra ?? null;
  const hx = s.home?.innings?.extra ?? null;
  let st = short === 'NS' ? 0 : short === 'FT' ? 99 : /^IN\d+$/.test(short) ? Number(short.slice(2)) : -1;
  // Extra innings come with the 9th still in the status: the «extra» cell tells.
  if (st === 9 && (ax != null || hx != null)) st = 10;
  if (st > 10 && st < 99) st = 10;
  return {
    st, a: cells(s.away), h: cells(s.home), ax: ax == null ? null : Number(ax), hx: hx == null ? null : Number(hx),
    aH: s.away?.hits ?? 0, aE: s.away?.errors ?? 0, hH: s.home?.hits ?? 0, hE: s.home?.errors ?? 0,
  };
}

export const filled = (c: Array<number | null>) => c.reduce<number>((n, v) => n + (v != null ? 1 : 0), 0);
export const total = (x: Snap, side: 'a' | 'h') =>
  x[side].reduce<number>((n, v) => n + (v ?? 0), 0) + ((side === 'a' ? x.ax : x.hx) ?? 0);

/** Top (0) / bottom (1) / extras (2): the visitor's cell N fills when inning N starts, the home's when the bottom starts. */
export function halfOf(x: Snap): 0 | 1 | 2 | null {
  if (x.st < 1 || x.st > 10) return null;
  if (x.st === 10) return 2;
  return filled(x.h) < filled(x.a) ? 0 : 1;
}

// ── Status ────────────────────────────────────────────────────────────────────

export function statusOf(short: string): BbStatus {
  if (short === 'NS' || short === 'TBD') return 'scheduled';
  if (/^IN\d+$/.test(short)) return 'live';
  if (short === 'FT' || short === 'AWD') return 'finished';
  if (short === 'POST') return 'postponed';
  if (short === 'INTR') return 'suspended';
  return 'canceled'; // CANC, ABD
}

export const isFinalShort = (s: string) => s === 'FT' || s === 'AWD';
export const isOverShort = (s: string) => isFinalShort(s) || s === 'CANC' || s === 'ABD';

/** LMP: a «canceled» game with a future date is a game the provider hasn't activated yet → scheduled (prototype rule). */
export function isTentative(g: Pick<RawGame, 'timestamp' | 'status' | 'league'>, nowSec: number): boolean {
  return g.status?.short === 'CANC' && String(g.league?.id) === '22' && g.timestamp > nowSec;
}

export const utcDate = (tsSec: number) => new Date(tsSec * 1000).toISOString().slice(0, 10);

// ── Game row ──────────────────────────────────────────────────────────────────

export function teamRef(lg: BbLg, t: { id: number; name: string; logo: string }): BbTeamRef {
  const id = bbProfileId(lg === 'mlbst' ? 'mlb' : lg, String(t.id));
  const info = bbTeamInfo(lg === 'mlbst' ? 'mlb' : lg, id, t.name);
  return {
    id, ...(info.club ? { club: info.club } : {}), name: info.name, shortName: info.short, code: info.code, colorHex: info.color, logo: t.logo ?? '',
    ...(info.noLogo ? { noLogo: true as const } : {}),
  };
}

const trim = (c: Array<number | null>) => {
  const v = [...c];
  while (v.length && v[v.length - 1] == null) v.pop();
  return v;
};

export interface MapOptions {
  kind?: BbKind;
  series?: BbSeriesRef;
  nowSec?: number;
  /** The live layer's decision (stale filter, extra-innings rule). */
  snap?: Snap;
}

const SHORT_OF_ST = (st: number) => (st === 0 ? 'NS' : st === 99 ? 'FT' : `IN${st}`);

export function mapGame(g: RawGame, opts: MapOptions = {}): BbGameDoc {
  const leagueId = String(g.league?.id ?? '');
  const lg = bbLgOf(leagueId);
  const raw = snapOf(g);
  const x = opts.snap ?? raw;
  const nowSec = opts.nowSec ?? Math.floor(Date.now() / 1000);
  let short = x.st >= 0 ? SHORT_OF_ST(x.st) : (g.status?.short ?? 'NS');
  const tentative = isTentative(g, nowSec);
  if (tentative) short = 'NS';
  const status = statusOf(short);
  const started = x.st > 0 || status === 'finished';
  const as = started ? total(x, 'a') : null;
  const hs = started ? total(x, 'h') : null;
  const home = teamRef(lg, g.teams.home);
  const away = teamRef(lg, g.teams.away);
  const info = bbTeamInfo(lg === 'mlbst' ? 'mlb' : lg, home.id, g.teams.home.name);
  const venue = [info.venue, info.city].filter(Boolean).join(' · ');
  // «Finished» with no score: a ghost game of the provider.
  const ghost = status === 'finished' && g.scores?.home?.total == null && !opts.snap;
  const doc: BbGameDoc = {
    id: String(g.id), leagueId, lg, season: String(g.league?.season ?? ''),
    seasonLabel: bbSeasonLabel(leagueId, g.league?.season ?? ''), timestamp: g.timestamp,
    status: ghost ? 'canceled' : status, statusShort: ghost ? 'CANC' : short,
    inning: status === 'live' ? Math.min(10, Math.max(1, x.st)) : null,
    half: status === 'live' ? halfOf(x) : null,
    home, away,
    homeScore: ghost ? null : hs, awayScore: ghost ? null : as,
    homeInnings: started ? trim(x.h) : [], awayInnings: started ? trim(x.a) : [],
    homeExtra: started ? x.hx : null, awayExtra: started ? x.ax : null,
    homeHits: started ? x.hH : null, awayHits: started ? x.aH : null,
    homeErrors: started ? x.hE : null, awayErrors: started ? x.aE : null,
    winner: status === 'finished' && hs != null && as != null && hs !== as ? (hs > as ? 'home' : 'away') : null,
    kind: opts.kind ?? (lg === 'mlbst' ? 'pre' : 'r'),
    ...(opts.series ? { series: opts.series } : {}),
    ...(venue ? { venue } : {}),
    ...(tentative ? { tentative: true as const } : {}),
  };
  return doc;
}

/** What makes a stored row stale (for the calendar sync's fingerprints). */
export function gameFingerprint(d: BbGameDoc): string {
  return JSON.stringify([d.timestamp, d.statusShort, d.homeScore, d.awayScore, d.homeInnings, d.awayInnings, d.homeExtra,
    d.awayExtra, d.homeHits, d.awayHits, d.homeErrors, d.awayErrors, d.kind, d.series?.id, d.series?.n, d.series?.of,
    d.home.id, d.away.id, d.tentative ?? false]);
}

// ── Series ────────────────────────────────────────────────────────────────────

export interface SeriesOut {
  kind: BbKind;
  games: string[];
}

export interface SeriesResult {
  series: SeriesOut[];
  /** gameId → [series index, kind]. */
  of: Map<string, [number, BbKind]>;
}

const allStar = (lg: BbLg, id: string) => !!bbTeamInfo(lg === 'mlbst' ? 'mlb' : lg, id).allStar;

export function computeSeries(raw: RawGame[], leagueId: string): SeriesResult {
  const lg = bbLgOf(leagueId);
  const games = [...raw].filter(g => g.status?.short !== 'CANC').sort((a, b) => a.timestamp - b.timestamp || a.id - b.id);
  const out: Array<SeriesOut & { t0: number }> = [];

  // Regular season (and spring training): per team calendar, same rival in the same park.
  const reg = games.filter(g => !g.week);
  const byTeam = new Map<number, RawGame[]>();
  for (const g of reg) {
    for (const id of [g.teams.home.id, g.teams.away.id]) byTeam.set(id, [...(byTeam.get(id) ?? []), g]);
  }
  for (const [team, list] of byTeam) {
    let cur: { key: string; games: string[]; last: number; reg: boolean } | null = null;
    for (const g of list) {
      const key = `${g.teams.away.id}-${g.teams.home.id}`;
      if (cur && cur.key === key && g.timestamp - cur.last < 3.2 * DAY) {
        cur.games.push(String(g.id));
        cur.last = g.timestamp;
      } else {
        cur = { key, games: [String(g.id)], last: g.timestamp, reg: g.teams.home.id === team };
        // Registered once, from the home team's calendar.
        if (cur.reg) {
          const asg = allStar(lg, String(g.teams.home.id)) || allStar(lg, String(g.teams.away.id));
          out.push(Object.assign(cur, { kind: (asg ? 'asg' : lg === 'mlbst' ? 'pre' : 'r') as BbKind, t0: g.timestamp }));
        }
      }
    }
  }

  // Postseason: round label + pairing.
  const groups: Array<{ wk: string; pair: string; t0: number; list: RawGame[] }> = [];
  for (const g of games.filter(x => !!x.week)) {
    const pair = [g.teams.home.id, g.teams.away.id].sort((a, b) => a - b).join('-');
    let grp = null as (typeof groups)[number] | null;
    for (let i = groups.length - 1; i >= 0; i--) {
      const k = groups[i];
      if (k.wk === g.week && k.pair === pair && g.timestamp - k.list[k.list.length - 1].timestamp < 6 * DAY) { grp = k; break; }
    }
    if (!grp) { grp = { wk: g.week!, pair, t0: g.timestamp, list: [] }; groups.push(grp); }
    grp.list.push(g);
  }
  const firstQf = Math.min(...groups.filter(k => k.wk === 'Quarter-finals').map(k => k.t0), Number.POSITIVE_INFINITY);
  for (const k of groups) {
    const [p0, p1] = k.pair.split('-');
    let kind: BbKind;
    if (allStar(lg, p0) || allStar(lg, p1)) kind = 'asg';
    else if (lg === 'mlb') kind = k.wk === 'Quarter-finals' ? 'ds' : k.wk === 'Semi-finals' ? 'cs' : k.t0 < firstQf ? 'wc' : 'ws';
    else if (lg === 'lmb') {
      const playedBefore = (t: string) => groups.some(o => o !== k && o.wk === 'Quarter-finals' && o.pair.split('-').includes(t)
        && o.list[o.list.length - 1].timestamp < k.t0);
      kind = k.wk === 'Semi-finals' ? 'p3' : k.wk === 'Final' ? 'p4' : playedBefore(p0) && playedBefore(p1) ? 'p2' : 'p1';
    } else kind = k.wk === 'Semi-finals' ? 'q2' : k.wk === 'Final' ? 'q3' : 'q1';
    out.push({ kind, games: k.list.map(g => String(g.id)), t0: k.t0 });
  }

  out.sort((a, b) => a.t0 - b.t0 || Number(a.games[0]) - Number(b.games[0]));
  const of = new Map<string, [number, BbKind]>();
  out.forEach((s, i) => s.games.forEach(id => of.set(id, [i, s.kind])));
  return { series: out.map(({ kind, games: g }) => ({ kind, games: g })), of };
}

export function seriesRef(sr: SeriesResult, leagueId: string, season: string, gameId: string): BbSeriesRef | undefined {
  const hit = sr.of.get(gameId);
  if (!hit) return undefined;
  const s = sr.series[hit[0]];
  return {
    id: `${leagueId}_${season}_${hit[0]}`, kind: s.kind, n: s.games.indexOf(gameId) + 1, of: s.games.length,
    ...(bbIsPost(s.kind) ? { best: bbSeriesBest(s.kind) } : {}), games: s.games,
  };
}

/** Map a whole season (calendar sync, on-demand past season). */
export function mapSeason(raw: RawGame[], leagueId: string, season: string, nowSec: number): { docs: BbGameDoc[]; sr: SeriesResult } {
  const sr = computeSeries(raw, leagueId);
  const docs = raw.map(g => {
    const id = String(g.id);
    return mapGame(g, { kind: sr.of.get(id)?.[1], series: seriesRef(sr, leagueId, season, id), nowSec });
  });
  return { docs, sr };
}

// ── Season index ──────────────────────────────────────────────────────────────

export function buildSeasonIndex(leagueId: string, season: string, docs: BbGameDoc[], sr: SeriesResult): BbSeasonIndexDoc {
  const lg = bbLgOf(leagueId);
  const sorted = [...docs].sort((a, b) => a.timestamp - b.timestamp || Number(a.id) - Number(b.id));
  const teams = new Map<string, string>();
  const games = sorted.map(d => {
    for (const t of [d.home, d.away]) {
      if (teams.has(t.id)) continue;
      const info = bbTeamInfo(lg === 'mlbst' ? 'mlb' : lg, t.id);
      const group = lg === 'lmb' ? info.conf : info.conf ? `${info.conf} ${info.div}` : '';
      teams.set(t.id, [t.id, t.code, t.shortName, t.name, group, t.club ?? ''].map(s => String(s).replace(/,/g, ' ')).join(','));
    }
    return encodeIndexGame({
      id: d.id, ts: d.timestamp, away: d.away.id, home: d.home.id, st: d.statusShort, as: d.awayScore, hs: d.homeScore,
      kind: d.kind, series: sr.of.get(d.id)?.[0] ?? -1,
      ai: d.status === 'finished' ? encodeInnings(d.awayInnings) : '', hi: d.status === 'finished' ? encodeInnings(d.homeInnings) : '',
      ax: d.status === 'finished' ? d.awayExtra : null, hx: d.status === 'finished' ? d.homeExtra : null,
      aH: d.status === 'finished' ? d.awayHits : null, aE: d.status === 'finished' ? d.awayErrors : null,
      hH: d.status === 'finished' ? d.homeHits : null, hE: d.status === 'finished' ? d.homeErrors : null,
    });
  });
  return {
    leagueId, season, seasonLabel: bbSeasonLabel(leagueId, season), games,
    series: sr.series.map(s => `${s.kind}:${bbIsPost(s.kind) ? bbSeriesBest(s.kind) : 0}:${s.games.join(' ')}`),
    teams: [...teams.values()],
  };
}

export const leagueName = (leagueId: string) =>
  Object.values(BB_LEAGUES).find(l => l.id === leagueId)?.short ?? 'Béisbol';
