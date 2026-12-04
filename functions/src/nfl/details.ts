/**
 * nfl/details.ts
 *
 * The three detail endpoints of a game (one call each, one game per call):
 *   /games/events?id=               scoring plays          → nfl_game_details.plays
 *   /games/statistics/teams?id=     team statistics        → homeStats / awayStats (+ statsTimeline while live)
 *   /games/statistics/players?id=   player statistics      → players
 *
 * storeFinalDetail() runs once a game ends (poller) or for a final that has no
 * detail yet (calendar repair, on demand, admin backfill): the three calls,
 * plus the season lines of both teams (nfl_team_seasons) and of every player
 * (nfl_player_seasons), `hasDetail` on the nfl_games row, and the season marked
 * for the aggregates rebuild (team ranks, player totals, leaders, depth charts).
 */

import { NFL_COL, type NflGameDetailDoc, type NflGameDoc, type NflPlayerLine, type NflScoringPlay, type NflTeamGameStats } from '../shared/nfl/model';
import { nflGet } from './apisports';
import type { RawEvent, RawPlayerStats, RawTeamStats } from './apisports-types';
import { mapEvents, mapPlayerStats, mapTeamStats, playerGameLines, statsSample, teamGameLine } from './mapping';
import { markDirty, type DocData, type NflStore, type NflWrite } from './store';

const detailPath = (id: string) => `${NFL_COL.details}/${id}`;

export async function fetchPlays(store: NflStore, g: NflGameDoc): Promise<NflScoringPlay[]> {
  const raw = await nflGet<RawEvent[]>('/games/events', { id: g.id });
  const plays = mapEvents(raw ?? []);
  await store.set([{
    path: detailPath(g.id),
    data: { gameId: g.id, season: g.season, plays, playsFetchedAt: store.now() } as Partial<NflGameDetailDoc> as DocData,
  }]);
  return plays;
}

/** Team statistics; while live, a reading is appended to statsTimeline. */
export async function fetchTeamStats(store: NflStore, g: NflGameDoc, live: boolean): Promise<{
  home: NflTeamGameStats | null; away: NflTeamGameStats | null;
}> {
  const raw = (await nflGet<RawTeamStats[]>('/games/statistics/teams', { id: g.id })) ?? [];
  const byId = new Map(raw.map(t => [String(t.team.id), mapTeamStats(t)]));
  const home = byId.get(g.homeTeam.id) ?? null;
  const away = byId.get(g.awayTeam.id) ?? null;
  if (home || away) {
    await store.set([{
      path: detailPath(g.id),
      data: { gameId: g.id, season: g.season, homeStats: home, awayStats: away, statsFetchedAt: store.now() } as DocData,
    }]);
    if (live && home && away) {
      await store.appendToArray(detailPath(g.id), 'statsTimeline', [statsSample(g, home, away, Math.floor(store.now() / 1000))]);
    }
  }
  return { home, away };
}

export async function fetchPlayers(store: NflStore, g: NflGameDoc): Promise<NflPlayerLine[]> {
  const raw = (await nflGet<RawPlayerStats[]>('/games/statistics/players', { id: g.id })) ?? [];
  const players = mapPlayerStats(raw);
  if (players.length) {
    await store.set([{
      path: detailPath(g.id),
      data: { gameId: g.id, season: g.season, players, playersFetchedAt: store.now() } as DocData,
    }]);
  }
  return players;
}

export interface FinalDetailResult {
  calls: number;
  ok: boolean;
  plays: NflScoringPlay[];
  players: NflPlayerLine[];
}

/** The final detail of a finished game, plus its season lines. */
export async function storeFinalDetail(store: NflStore, g: NflGameDoc): Promise<FinalDetailResult> {
  const plays = await fetchPlays(store, g);
  const { home, away } = await fetchTeamStats(store, g, false);
  const players = await fetchPlayers(store, g);
  const ok = !!home && !!away && players.length > 0 && (plays.length > 0 || (g.homeScore ?? 0) + (g.awayScore ?? 0) === 0);
  if (!ok) return { calls: 3, ok, plays, players };

  const writes: NflWrite[] = [
    { path: `${NFL_COL.teamSeasons}/${g.homeTeam.id}_${g.season}`, data: { teamId: g.homeTeam.id, season: g.season, games: { [g.id]: teamGameLine(g, g.homeTeam.id, home!, away!) } } },
    { path: `${NFL_COL.teamSeasons}/${g.awayTeam.id}_${g.season}`, data: { teamId: g.awayTeam.id, season: g.season, games: { [g.id]: teamGameLine(g, g.awayTeam.id, away!, home!) } } },
  ];
  for (const [pid, p] of playerGameLines(g, players)) {
    writes.push({
      path: `${NFL_COL.playerSeasons}/${pid}_${g.season}`,
      data: { playerId: pid, season: g.season, name: p.name, teamId: p.teamId, games: { [g.id]: p.line } },
    });
  }
  writes.push({ path: `${NFL_COL.games}/${g.id}`, data: { hasDetail: true } });
  await store.set(writes);
  await markDirty(store, 'aggDirty', [g.season]);
  return { calls: 3, ok, plays, players };
}
