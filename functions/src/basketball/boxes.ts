/**
 * basketball/boxes.ts
 *
 * Box scores (team + player statistics). Up to 20 games per call with
 * `ids=a-b-c` → 2 calls (teams, players) cover every NBA game of a night.
 *
 * Used by:
 *  - the live poller, once a minute for games in play and right away at a final;
 *  - bkSync, to repair finals whose box score didn't arrive (finished in the
 *    last 3 days and `hasBox` not set).
 *
 * At a final it also writes the player / team season lines (bk_player_seasons,
 * bk_team_seasons) and marks `hasBox` on the bk_games row.
 */

import { BK_COL, type BkGameDoc } from '../shared/basketball/model';
import { bkGet } from './apisports';
import type { RawPlayerStats, RawTeamStats } from './apisports-types';
import { bigNightEvents, type BkEvent } from './detect';
import { BK_LEAGUE_CONFIG } from './leagues';
import { buildDetail, playerSeasonWrites, teamSeasonWrites } from './mapping';
import type { BkStore, BkWrite, DocData } from './store';

export const IDS_PER_CALL = 20;

/**
 * Leagues whose games carry box scores at the provider. The NBA Cup knock-out
 * games (league 422) do carry them (checked 5-Dec-2026 with the quarter-finals:
 * both endpoints answer minutes after the final); they were left out at first
 * and every Cup game read «Sin estadísticas».
 */
export function hasStats(leagueId: string): boolean {
  return leagueId === '12' || leagueId === '63' || leagueId === '422';
}

export async function fetchBoxes(ids: string[]): Promise<{ team: RawTeamStats[]; players: RawPlayerStats[]; calls: number }> {
  const team: RawTeamStats[] = [];
  const players: RawPlayerStats[] = [];
  let calls = 0;
  for (let i = 0; i < ids.length; i += IDS_PER_CALL) {
    const chunk = ids.slice(i, i + IDS_PER_CALL).join('-');
    const [t, p] = await Promise.all([
      bkGet<RawTeamStats[]>('/games/statistics/teams', { ids: chunk }),
      bkGet<RawPlayerStats[]>('/games/statistics/players', { ids: chunk }),
    ]);
    calls += 2;
    team.push(...t);
    players.push(...p);
  }
  return { team, players, calls };
}

export interface StoreBoxesResult {
  calls: number;
  /** Games whose final box score is now stored. */
  boxed: string[];
  /** B5 events of the finals stored. */
  events: BkEvent[];
}

/**
 * Fetch and store the box score of `games`. `finals` are the ids whose box is
 * final (the game is finished): those also get season lines and `hasBox`.
 */
export async function storeBoxes(store: BkStore, games: BkGameDoc[], finals: Set<string>): Promise<StoreBoxesResult> {
  const withStats = games.filter(g => hasStats(g.leagueId) && BK_LEAGUE_CONFIG[g.leagueId]);
  if (!withStats.length) return { calls: 0, boxed: [], events: [] };
  const { team, players, calls } = await fetchBoxes(withStats.map(g => g.id));
  const nowMs = store.now();
  const writes: BkWrite[] = [];
  const boxed: string[] = [];
  const events: BkEvent[] = [];
  for (const g of withStats) {
    const t = team.filter(r => String(r.game.id) === g.id);
    const p = players.filter(r => String(r.game.id) === g.id);
    if (!t.length && !p.length) continue; // not published yet
    const detail = buildDetail(g, t, p, null, nowMs);
    // The timeline is appended by the poller (arrayUnion); never overwrite it here.
    const { timeline: _omit, ...rest } = detail;
    void _omit;
    writes.push({ path: `${BK_COL.details}/${g.id}`, data: rest as unknown as DocData });
    if (finals.has(g.id) && p.length) {
      boxed.push(g.id);
      writes.push({ path: `${BK_COL.games}/${g.id}`, data: { hasBox: true } });
      // Cup games are another league at the provider (422): their lines would land in
      // season docs nobody reads («{player}_422_2026»), so only the game's box is kept.
      if (!BK_LEAGUE_CONFIG[g.leagueId].fixedPhase) {
        for (const w of playerSeasonWrites(g, detail)) writes.push({ path: `${BK_COL.playerSeasons}/${w.docId}`, data: w.data as unknown as DocData });
        for (const w of teamSeasonWrites(g, detail)) writes.push({ path: `${BK_COL.teamSeasons}/${w.docId}`, data: w.data });
      }
      events.push(...bigNightEvents(g, detail.players));
    }
  }
  await store.set(writes);
  return { calls, boxed, events };
}

