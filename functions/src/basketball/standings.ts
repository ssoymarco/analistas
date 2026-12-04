/**
 * basketball/standings.ts
 *
 * bkSyncStandings (every 10 min): refreshes only the league-seasons marked
 * dirty (a game ended, or the season index was built for the first time).
 * One call `/standings?league=&season=` each, enriched with home / away,
 * last 10, streak and games behind from bk_season_index.
 *
 * bkDaily also rebuilds the leaders (bk_leaders) from bk_player_seasons.
 */

import { BK_COL, bkSeasonKey, parseIndexGame, type BkPhase, type BkPlayerSeasonDoc, type BkSeasonIndexDoc } from '../shared/basketball/model';
import { bkGet } from './apisports';
import type { RawStandingRow } from './apisports-types';
import { BK_LEAGUE_CONFIG } from './leagues';
import { buildLeaders, buildStandings } from './mapping';
import { meta, type BkStore, type DocData } from './store';

export async function syncStandings(store: BkStore, opts: { keys?: string[] } = {}): Promise<{ calls: number; keys: string[] }> {
  const dirty = opts.keys ?? (((await store.get(meta('standingsDirty')))?.keys as string[] | undefined) ?? []);
  let calls = 0;
  const done: string[] = [];
  for (const key of dirty) {
    const [leagueId, season] = splitKey(key);
    if (!BK_LEAGUE_CONFIG[leagueId]?.standings) {
      done.push(key);
      continue;
    }
    const raw = await bkGet<RawStandingRow[][]>('/standings', { league: leagueId, season });
    calls++;
    const index = (await store.get(`${BK_COL.seasonIndex}/${key}`)) as unknown as BkSeasonIndexDoc | null;
    const doc = buildStandings(leagueId, season, raw, index);
    if (doc.groups.length) {
      // Replace: a group renamed by the provider must not linger.
      await store.set([{ path: `${BK_COL.standings}/${key}`, data: doc as unknown as DocData, replace: true }]);
    }
    done.push(key);
  }
  if (!opts.keys && done.length) {
    // Keys added while this ran stay dirty.
    const now = (((await store.get(meta('standingsDirty')))?.keys as string[] | undefined) ?? []);
    await store.set([{ path: meta('standingsDirty'), data: { keys: now.filter(k => !done.includes(k)) } }]);
  }
  return { calls, keys: done };
}

/** "12_2026-2027" → ["12", "2026-2027"]. */
export function splitKey(key: string): [string, string] {
  const i = key.indexOf('_');
  return [key.slice(0, i), key.slice(i + 1)];
}

/** Leaders of a league-season from the stored player seasons (no provider call). */
export async function rebuildLeaders(store: BkStore, leagueId: string, season: string): Promise<number> {
  const key = bkSeasonKey(leagueId, season);
  const docs = (await store.query(BK_COL.playerSeasons, 'seasonKey', key)) as unknown as BkPlayerSeasonDoc[];
  if (!docs.length) return 0;
  const index = (await store.get(`${BK_COL.seasonIndex}/${key}`)) as unknown as BkSeasonIndexDoc | null;
  const phase = new Map<string, BkPhase>();
  for (const raw of index?.games ?? []) {
    const t = parseIndexGame(raw);
    phase.set(t[0], t[7]);
  }
  const leaders = buildLeaders(leagueId, season, docs, id => phase.get(id));
  await store.set([{ path: `${BK_COL.leaders}/${key}`, data: leaders as unknown as DocData, replace: true }]);
  return docs.length;
}
