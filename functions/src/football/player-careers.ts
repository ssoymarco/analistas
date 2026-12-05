/**
 * football/player-careers.ts — fbPlayerCareers, once a night.
 *
 * Loads the closed seasons of the players people are most likely to open, so
 * their Carrera tab is complete without waiting (each season is one provider
 * call and is kept for good, see `ensurePlayerCareer`). Capped per night and
 * low priority: it stops at the cap, at the quota reserve (with the extra
 * margin search uses) or near the function's time limit.
 *
 * Order: the curated popular players → players opened in the last two weeks
 * (their profile was fetched) → top scorers and assisters of the main leagues.
 */

import * as logger from 'firebase-functions/logger';
import { db } from '../admin-init';
import { isExpired } from '../shared/football/freshness';
import { LEAGUE_POPULARITY } from '../shared/football/leagues';
import legacyPlayerMap from '../shared/football/legacyPlayerMap.json';
import type { FbCatalogEntry, FbPlayerCareerDoc, FbTopPlayersDoc } from '../shared/football/model';
import { budgetAllows, CAREER_CALLS_PER_BUILD, ensurePlayerCareer, LOW_PRIORITY_MARGIN } from './on-demand';
import { COL } from './store';

/** Provider calls a night may spend (~5% of the daily plan). */
export const CAREER_NIGHTLY_CAP = 400;
/** Leagues whose top scorers / assisters are prefetched. */
const MAIN_LEAGUE_MIN_POPULARITY = 60;
const RECENT_DAYS = 14;
/** Leave room under the 540 s timeout. */
const TIME_BUDGET_MS = 420_000;

/**
 * Candidates in priority order, without repeats. Pure — exported for tests.
 */
export function careerCandidates(popular: string[], recent: string[], leaders: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of [...popular, ...recent, ...leaders]) {
    const k = String(id);
    if (!/^\d+$/.test(k) || seen.has(k)) continue;
    seen.add(k);
    out.push(k);
  }
  return out;
}

async function recentPlayers(nowMs: number): Promise<string[]> {
  const snap = await db.collection(COL.players)
    .where('fetchedAt', '>=', nowMs - RECENT_DAYS * 86_400_000)
    .orderBy('fetchedAt', 'desc').limit(300).select().get();
  return snap.docs.map(d => d.id);
}

async function leagueLeaders(): Promise<string[]> {
  const cat = await db.doc(`${COL.meta}/leagueCatalog`).get();
  const leagues = ((cat.exists ? cat.data()?.leagues : undefined) ?? {}) as Record<string, FbCatalogEntry>;
  const main = Object.entries(LEAGUE_POPULARITY)
    .filter(([, p]) => p >= MAIN_LEAGUE_MIN_POPULARITY)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id)
    .filter(id => typeof leagues[id]?.s === 'number');
  if (!main.length) return [];
  const snaps = await db.getAll(...main.map(id => db.doc(`${COL.topscorers}/${id}_${leagues[id].s}`)));
  const out: string[] = [];
  for (const s of snaps) {
    const d = (s.exists ? s.data() : null) as FbTopPlayersDoc | null;
    if (!d) continue;
    out.push(...d.scorers.slice(0, 10).map(p => p.playerId), ...d.assists.slice(0, 5).map(p => p.playerId));
  }
  return out;
}

export async function syncPlayerCareers(nowMs = Date.now(), cap = CAREER_NIGHTLY_CAP): Promise<void> {
  const startedAt = Date.now();
  const [recent, leaders] = await Promise.all([
    recentPlayers(nowMs).catch(err => { logger.warn('fbPlayerCareers: recent players failed', { err: String(err) }); return [] as string[]; }),
    leagueLeaders().catch(err => { logger.warn('fbPlayerCareers: league leaders failed', { err: String(err) }); return [] as string[]; }),
  ]);
  const popular = Object.values(legacyPlayerMap as Record<string, number>).map(String);
  const candidates = careerCandidates(popular, recent, leaders);

  let spent = 0;
  let players = 0;
  let complete = 0;
  let stoppedBy = 'end of list';
  for (const id of candidates) {
    if (spent >= cap) { stoppedBy = 'nightly cap'; break; }
    if (Date.now() - startedAt > TIME_BUDGET_MS) { stoppedBy = 'time'; break; }
    const snap = await db.doc(`${COL.playerCareer}/${id}`).get();
    const prev = (snap.exists ? snap.data() : null) as FbPlayerCareerDoc | null;
    if (prev && prev.pending === 0 && !isExpired(prev, nowMs)) { complete++; continue; }
    const calls = Math.min(CAREER_CALLS_PER_BUILD, cap - spent);
    if (!(await budgetAllows(calls, nowMs, LOW_PRIORITY_MARGIN))) { stoppedBy = 'quota reserve'; break; }
    // A player may need several rounds (10 seasons each); keep going while he has some left.
    let doc = prev;
    for (let round = 0; round < 4 && spent < cap; round++) {
      const before = Object.keys(doc?.seasons ?? {}).length;
      try {
        doc = await ensurePlayerCareer(Number(id), nowMs, Math.min(CAREER_CALLS_PER_BUILD, cap - spent), LOW_PRIORITY_MARGIN);
      } catch (err) {
        logger.warn('fbPlayerCareers: player failed', { id, err: String(err) });
        break;
      }
      // One call per season loaded (+1 when the season list had to be asked for).
      const loaded = Object.keys(doc.seasons ?? {}).length - before;
      spent += loaded + (prev ? 0 : 1);
      if (!doc.pending || loaded === 0) break;
    }
    players++;
  }
  logger.info('fbPlayerCareers: done', {
    candidates: candidates.length, players, alreadyComplete: complete, callsApprox: spent, stoppedBy,
  });
}
