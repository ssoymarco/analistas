/**
 * basketball/odds.ts
 *
 * bkSyncOdds (4 times a day): one call `/odds?league=&season=` returns every
 * game of the league that has prices (~3 MB). For games not started yet a
 * market reading is added to bk_odds/{gameId}: home win probability, main
 * spread and total, and how many bookmakers were averaged. The first reading
 * is kept, so the app can show «movimiento del mercado».
 *
 * Seen in December 2026: the provider publishes NBA prices about a day before
 * tip-off (a game two days away had none), so a game gets 2–5 readings.
 * Bookmaker names are never stored (owner decision).
 */

import { BK_COL, type BkOddsDoc } from '../shared/basketball/model';
import { bkGet } from './apisports';
import type { RawOddsGame } from './apisports-types';
import { BK_LEAGUE_CONFIG } from './leagues';
import { mergeOdds, oddsReading } from './mapping';
import type { BkStore, BkWrite, DocData } from './store';
import { isActive, loadSeasons } from './sync';

export async function syncOdds(store: BkStore): Promise<{ calls: number; games: string[]; docs: BkOddsDoc[] }> {
  const nowMs = store.now();
  const { seasons, calls: seasonCalls } = await loadSeasons(store);
  let calls = seasonCalls;
  const games: string[] = [];
  const docs: BkOddsDoc[] = [];
  for (const [id, cfg] of Object.entries(BK_LEAGUE_CONFIG)) {
    const info = seasons[id];
    if (!cfg.odds || !info || !isActive(info, nowMs)) continue;
    const raw = await bkGet<RawOddsGame[]>('/odds', { league: id, season: info.season });
    calls++;
    const upcoming = raw.filter(o => {
      const g = o.game as RawOddsGame['game'] & { status?: { short?: string } };
      return (g.status?.short ?? 'NS') === 'NS' && (g.timestamp ?? Infinity) * 1000 > nowMs;
    });
    if (!upcoming.length) continue;
    const prev = await store.getAll(upcoming.map(o => `${BK_COL.odds}/${o.game.id}`));
    const writes: BkWrite[] = [];
    upcoming.forEach((o, i) => {
      const r = oddsReading(o, Math.floor(nowMs / 1000));
      if (!r) return;
      const doc = mergeOdds(String(o.game.id), prev[i] as unknown as BkOddsDoc | null, r);
      writes.push({ path: `${BK_COL.odds}/${o.game.id}`, data: doc as unknown as DocData });
      games.push(String(o.game.id));
      docs.push(doc);
    });
    await store.set(writes);
  }
  return { calls, games, docs };
}
