/**
 * nfl/odds.ts
 *
 * Market reading of the upcoming games (nflSyncOdds, twice a day): for every
 * regular-season or post-season game not started yet and kicking off within
 * 7 days, `/odds?game=` (1 call per game, ~16 a week day → ~32 calls a day).
 * Mapped as the prototype reads it (mapping.mapOdds): win probability, spread
 * and total at the balanced line, quarterbacks' passing yards and the likely
 * touchdown scorers. No bookmaker is ever named. Each reading of ph / spread /
 * total is kept in `history` (the market's movement, last 20).
 */

import { NFL_COL, parseIndexGame, parseRound, type NflOddsDoc, type NflSeasonIndexDoc } from '../shared/nfl/model';
import { nflGet } from './apisports';
import type { RawOdds } from './apisports-types';
import { mapOdds } from './mapping';
import type { DocData, NflStore, NflWrite } from './store';
import { loadWindow } from './sync';

export async function syncOdds(store: NflStore, opts: { days?: number; limit?: number } = {}): Promise<{ calls: number; games: string[] }> {
  const { season } = await loadWindow(store);
  const index = (await store.get(`${NFL_COL.seasonIndex}/${season}`)) as unknown as NflSeasonIndexDoc | null;
  if (!index?.games) return { calls: 0, games: [] };
  const stages = index.rounds.map(r => parseRound(r).stage);
  const nowSec = Math.floor(store.now() / 1000);
  const horizon = nowSec + (opts.days ?? 7) * 86_400;
  const ids = index.games.map(parseIndexGame)
    .filter(t => t[7] === 'NS' && t[1] > nowSec && t[1] <= horizon && stages[t[2]] !== 'pre')
    .slice(0, opts.limit ?? 40)
    .map(t => t[0]);
  if (!ids.length) return { calls: 0, games: [] };
  const prev = await store.getAll(ids.map(id => `${NFL_COL.odds}/${id}`));
  const writes: NflWrite[] = [];
  const done: string[] = [];
  let calls = 0;
  for (const [i, id] of ids.entries()) {
    const raw = (await nflGet<RawOdds[]>('/odds', { game: id })) ?? [];
    calls++;
    const o = mapOdds(raw[0]);
    if (!o) continue;
    const before = prev[i] as unknown as NflOddsDoc | null;
    const reading = [nowSec, o.ph ?? '', o.spread ?? '', o.total ?? ''].join(',');
    const last = before?.history?.[before.history.length - 1];
    const same = last && last.split(',').slice(1).join(',') === reading.split(',').slice(1).join(',');
    const history = [...(before?.history ?? []), ...(same ? [] : [reading])].slice(-20);
    const doc: NflOddsDoc = { gameId: id, ...o, history, fetchedAt: store.now() };
    writes.push({ path: `${NFL_COL.odds}/${id}`, data: doc as unknown as DocData, replace: true });
    done.push(id);
  }
  await store.set(writes);
  return { calls, games: done };
}
