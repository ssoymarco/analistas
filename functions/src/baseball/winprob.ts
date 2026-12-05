/**
 * baseball/winprob.ts — home win probability by inning, half and lead, from the provider's history
 * (port of bb_prep.py › WP). Admin action only (bbAdmin 'winprob'): one call per season — MLB from 2010
 * (17 calls), LMB from 2009 (18), LMP from 2010 (17). Written to bb_winprob/{lg}; the app's «probabilidad de
 * ganar» reads it. Rebuilt once a year at most.
 */

import { BB_COL, type BbWinProbDoc } from '../shared/baseball/model';
import { bbGet } from './apisports';
import type { RawGame } from './apisports-types';
import type { BbStore, DocData } from './store';

const clamp = (d: number) => Math.max(-8, Math.min(8, d));

/** The table from finished games (pure). Needs more than 3,000 games, like the prototype. */
export function buildWinProb(lg: BbWinProbDoc['lg'], games: RawGame[], y0: number): BbWinProbDoc | null {
  const N = new Map<string, number>();
  const W = new Map<string, number>();
  const inc = (m: Map<string, number>, k: string, v = 1) => m.set(k, (m.get(k) ?? 0) + v);
  let n = 0;
  for (const g of games) {
    const a = g.scores?.away;
    const h = g.scores?.home;
    if (g.status?.short !== 'FT' || !a || !h || a.total == null || h.total == null || a.total === h.total) continue;
    if (a.innings?.['1'] == null || a.innings?.['7'] == null) continue;
    const seven = a.innings['8'] == null && h.innings['8'] == null; // 7-inning game: the 7th weighs like the 9th
    n++;
    let lead = 0;
    const hw = h.total > a.total ? 1 : 0;
    for (let i = 1; i <= 9; i++) {
      for (const [half, side] of [[0, a], [1, h]] as const) {
        const v = side.innings[String(i)];
        if (v == null) continue;
        lead += half ? v : -v;
        const k = `${seven ? i + 2 : i}|${half}|${clamp(lead)}`;
        inc(N, k); inc(W, k, hw);
      }
    }
  }
  if (n <= 3000) return null;
  const t: Record<string, number[]> = {};
  for (let i = 1; i <= 9; i++) {
    for (const half of [0, 1]) {
      const row: number[] = [];
      for (let d = -8; d <= 8; d++) {
        let num = 0;
        let den = 0;
        for (const [dd, wt] of [[d, 1], [d - 1, 0.25], [d + 1, 0.25]] as const) {
          const kk = `${i}|${half}|${dd}`;
          const nn = N.get(kk) ?? 0;
          if (nn && (dd === d || (N.get(`${i}|${half}|${d}`) ?? 0) < 60)) { num += (W.get(kk) ?? 0) * wt; den += nn * wt; }
        }
        row.push(den ? Math.round((num / den) * 1000) / 1000 : d > 0 ? 1 : 0);
      }
      for (let k = 1; k < 17; k++) row[k] = Math.max(row[k], row[k - 1]); // more lead never gives less
      t[`${i}${half}`] = row;
    }
  }
  return { lg, n, y0, t };
}

const FROM: Record<BbWinProbDoc['lg'], [string, number]> = { mlb: ['1', 2010], lmb: ['21', 2009], lmp: ['22', 2010] };

export async function rebuildWinProb(store: BbStore, lg: BbWinProbDoc['lg'], toSeason: number): Promise<{ calls: number; n: number }> {
  const [leagueId, y0] = FROM[lg];
  const all: RawGame[] = [];
  let calls = 0;
  for (let y = y0; y <= toSeason; y++) {
    all.push(...await bbGet<RawGame[]>('/games', { league: leagueId, season: y }));
    calls++;
  }
  const doc = buildWinProb(lg, all, y0);
  if (doc) await store.set([{ path: `${BB_COL.winprob}/${lg}`, data: doc as unknown as DocData, replace: true }]);
  return { calls, n: doc?.n ?? 0 };
}
