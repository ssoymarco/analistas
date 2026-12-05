/**
 * baseball/odds.ts — market reading on game day, until the first pitch (bbSyncOdds, every 30 min).
 *
 * The provider publishes baseball prices only on game day and deletes them a week later. One call
 * `/odds?league=&season=` per league with a game still to start in the next 16 h (MLB and LMP; LMB has none).
 * For games not started a reading is added to bb_odds/{gameId}: the read_odds of the prototype (bb_prep.py):
 * home win %, total runs and its split, run line ±1.5 (the provider always writes it from the home side),
 * first 5 innings, a run in the 1st inning, extra innings. Bookmaker names are never stored (owner decision).
 */

import { BB_COL, type BbOddsDoc, type BbOddsReading } from '../shared/baseball/model';
import { bbGet } from './apisports';
import type { RawOddsGame } from './apisports-types';
import { BB_LEAGUE_CONFIG } from './leagues';
import type { BbStore, BbWrite, DocData } from './store';
import { meta } from './store';
import { decodeGate } from './poll-live';
import { isActive, loadSeasons } from './sync';

/** Average of the books, without their margin (pure). */
export function readOdds(o: RawOddsGame, at: number): BbOddsReading | null {
  const bets = new Map<string, Array<Record<string, number>>>();
  for (const bk of o.bookmakers ?? []) {
    for (const bt of bk.bets ?? []) {
      const v: Record<string, number> = {};
      for (const x of bt.values ?? []) v[x.value] = Number(x.odd);
      bets.set(bt.name, [...(bets.get(bt.name) ?? []), v]);
    }
  }
  const list = (name: string) => bets.get(name) ?? [];
  const fair = (pairs: Array<[number, number]>) => {
    const ps = pairs.filter(([a, b]) => a > 1 && b > 1).map(([a, b]) => (1 / a) / (1 / a + 1 / b));
    return ps.length ? ps.reduce((s, p) => s + p, 0) / ps.length : null;
  };
  const ml = fair(list('Home/Away').filter(v => v.Home && v.Away).map(v => [v.Home, v.Away]));
  if (ml == null) return null;
  const r: BbOddsReading = { at, ph: Math.round(ml * 100), books: (o.bookmakers ?? []).length };
  const lines = new Map<number, number>();
  for (const v of list('Over/Under')) {
    for (const k of Object.keys(v)) {
      const u = `Under ${k.slice(5)}`;
      if (k.startsWith('Over ') && v[u] && Math.abs(v[k] - v[u]) < 0.35) lines.set(Number(k.slice(5)), (lines.get(Number(k.slice(5))) ?? 0) + 1);
    }
  }
  if (lines.size) {
    const t = [...lines.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
    const ex = ml * 2 - 1;
    r.tot = t;
    r.th = Math.round((t / 2 + ex * 1.2) * 10) / 10;
    r.ta = Math.round((t / 2 - ex * 1.2) * 10) / 10;
  }
  const ah = list('Asian Handicap');
  const rl = ml >= 0.5
    ? fair(ah.filter(v => v['Home -1.5'] && v['Away -1.5']).map(v => [v['Home -1.5'], v['Away -1.5']]))
    : fair(ah.filter(v => v['Home +1.5'] && v['Away +1.5']).map(v => [v['Away +1.5'], v['Home +1.5']]));
  if (rl != null) r.rl = [ml >= 0.5 ? 'h' : 'a', Math.round(rl * 100)];
  const f5 = list('1x2 (1st 5 Innings)').filter(v => v.Home && v.Away);
  if (f5.length) r.f5 = Math.round((f5.map(v => (1 / v.Home) / (1 / v.Home + 1 / v.Away)).reduce((s, p) => s + p, 0) / f5.length) * 100);
  const r1 = fair(list('Over/Under (1st Inning)').filter(v => v['Over 0.5'] && v['Under 0.5']).map(v => [v['Over 0.5'], v['Under 0.5']]));
  if (r1 != null) r.r1 = Math.round(r1 * 100);
  const xi = fair(list('Extra Innings').filter(v => v.Yes && v.No).map(v => [v.Yes, v.No]));
  if (xi != null) r.xi = Math.round(xi * 100);
  return r;
}

export function mergeOdds(gameId: string, prev: BbOddsDoc | null, r: BbOddsReading): BbOddsDoc {
  const history = [...(prev?.history ?? []), r].slice(-24);
  return { gameId, first: prev?.first ?? r, latest: r, history };
}

export async function syncOdds(store: BbStore): Promise<{ calls: number; games: string[] }> {
  const nowMs = store.now();
  const nowSec = Math.floor(nowMs / 1000);
  const { seasons, calls: seasonCalls } = await loadSeasons(store);
  let calls = seasonCalls;
  const games: string[] = [];
  // Only leagues with a game still to start soon (the gate covers the next 24 h).
  const gate = decodeGate((await store.get(meta('liveGate')))?.entries);
  const soon = new Set(gate.filter(e => e.statusShort === 'NS' && e.ts > nowSec && e.ts < nowSec + 16 * 3600).map(e => e.leagueId));
  for (const [id, cfg] of Object.entries(BB_LEAGUE_CONFIG)) {
    const info = seasons[id];
    if (!cfg.odds || !info || !isActive(id, info, nowMs) || !soon.has(id)) continue;
    const raw = await bbGet<RawOddsGame[]>('/odds', { league: id, season: info.season });
    calls++;
    const upcoming = raw.filter(o => (o.game.status?.short ?? 'NS') === 'NS' && (o.game.timestamp ?? Infinity) > nowSec);
    if (!upcoming.length) continue;
    const prev = await store.getAll(upcoming.map(o => `${BB_COL.odds}/${o.game.id}`));
    const writes: BbWrite[] = [];
    upcoming.forEach((o, i) => {
      const r = readOdds(o, nowSec);
      if (!r) return;
      const doc = mergeOdds(String(o.game.id), prev[i] as unknown as BbOddsDoc | null, r);
      writes.push({ path: `${BB_COL.odds}/${o.game.id}`, data: doc as unknown as DocData, replace: true });
      games.push(String(o.game.id));
    });
    await store.set(writes);
  }
  return { calls, games };
}
