/**
 * nfl/sync.ts
 *
 * Calendar, standings, rosters, injuries and provider season totals.
 *
 *  - Calendar (nflSync, every 30 min in season): `/games?league=1&season=` is
 *    the WHOLE season in one call (328 games in 2026). Rows whose fingerprint
 *    changed go to nfl_games; the season index is rewritten when anything
 *    changed; the live gate (games from 6 h ago to 24 h ahead) goes to
 *    nfl_meta/liveGate so the poller knows every minute, with one read, whether
 *    there is anything to poll. Finals of the last 3 days without a detail get
 *    it now (repair).
 *  - Out of season (more than 3 days outside the first / last game) the
 *    calendar is read once a day, to see the next schedule when it appears.
 *  - Standings (1 call) of the seasons marked dirty (a game ended) and once a day.
 *  - Injuries (1 call per team): every team once a day; the poller reads the two
 *    teams of a game again before kick-off (inactives). The provider keeps only
 *    the latest report, so the last one seen each week is kept in `byRound`.
 *  - Rosters and provider season totals (1 call per team each): once a week.
 */

import * as logger from 'firebase-functions/logger';
import { NFL_COL, NFL_LEAGUE, parseIndexGame, parseRound, type NflGameDoc, type NflInjury, type NflSeasonIndexDoc } from '../shared/nfl/model';
import { nflGet } from './apisports';
import type { RawGame, RawInjury, RawPlayerSeason, RawRosterPlayer, RawStanding } from './apisports-types';
import { storeFinalDetail } from './details';
import {
  buildSeasonIndex,
  gameFingerprint,
  isFinalShort,
  mapGame,
  mapInjuries,
  mapPlayerDoc,
  mapPlayerSeasonTotals,
  mapRosterPlayer,
  mapStandings,
  playableGames,
  usualVenues,
} from './mapping';
import { clearDirty, markDirty, meta, readDirty, shortHash, type DocData, type NflStore, type NflWrite } from './store';
import { NFL_TEAM_IDS, nflTeamRef } from './teams';

const DAY_MS = 86_400_000;

/** NFL season of a date: from March on it is that year's season (September → February). */
export function currentSeason(nowMs: number): string {
  const d = new Date(nowMs);
  return String(d.getUTCMonth() >= 2 ? d.getUTCFullYear() : d.getUTCFullYear() - 1);
}

export interface SeasonWindow {
  season: string;
  /** First and last game day ('YYYY-MM-DD'); '' when the schedule is not out yet. */
  start: string;
  end: string;
  /** Unix ms of the last calendar read. */
  at: number;
}

export async function loadWindow(store: NflStore): Promise<SeasonWindow> {
  const doc = (await store.get(meta('season'))) as unknown as SeasonWindow | null;
  const season = currentSeason(store.now());
  return doc && doc.season === season ? doc : { season, start: '', end: '', at: 0 };
}

/** In season, with 3 days of margin either side. */
export function isActive(w: SeasonWindow, nowMs: number): boolean {
  if (!w.start || !w.end) return false;
  return nowMs >= Date.parse(`${w.start}T00:00:00Z`) - 3 * DAY_MS && nowMs <= Date.parse(`${w.end}T23:59:59Z`) + 3 * DAY_MS;
}

export interface SyncResult {
  calls: number;
  season: string;
  skipped: boolean;
  rowsWritten: number;
  finalsRepaired: string[];
  /** Mapped rows (the local script dumps them). */
  games: NflGameDoc[];
}

/**
 * Calendar of `season` (default: the current one). `force` reads it even out
 * of season; `rows: false` writes only the index (past seasons).
 */
export async function syncCalendar(store: NflStore, opts: {
  season?: string; force?: boolean; rows?: boolean; repair?: boolean;
} = {}): Promise<SyncResult> {
  const nowMs = store.now();
  const win = await loadWindow(store);
  const season = opts.season ?? win.season;
  const isCurrent = season === win.season;
  const res: SyncResult = { calls: 0, season, skipped: false, rowsWritten: 0, finalsRepaired: [], games: [] };
  if (isCurrent && !opts.force && !isActive(win, nowMs) && nowMs - win.at < DAY_MS) {
    res.skipped = true;
    return res;
  }

  const raw = (await nflGet<RawGame[]>('/games', { league: NFL_LEAGUE.id, season })) ?? [];
  res.calls++;
  const playable = playableGames(raw);
  const venues = usualVenues(playable);
  const docs = playable.map(g => mapGame(g, venues));
  res.games = docs;

  const fpPath = meta(`fp_${season}`);
  const prevFp = ((await store.get(fpPath)) ?? {}) as Record<string, string>;
  const nextFp: Record<string, string> = {};
  const writes: NflWrite[] = [];
  let newFinal = false;
  for (const d of docs) {
    const before = prevFp[d.id];
    // Games in play belong to the poller (fresher): keep their old fingerprint.
    if (d.status === 'live') {
      if (before) nextFp[d.id] = before;
      continue;
    }
    nextFp[d.id] = `${d.statusShort}:${shortHash(gameFingerprint(d))}`;
    if (before === nextFp[d.id]) continue;
    if (opts.rows !== false) writes.push({ path: `${NFL_COL.games}/${d.id}`, data: d as unknown as DocData });
    if (isFinalShort(d.statusShort) && !(before && isFinalShort(before.split(':')[0]))) newFinal = true;
  }
  const index = buildSeasonIndex(season, raw);
  const indexHash = shortHash(JSON.stringify([index.games, index.rounds, index.pendingPostseason]));
  if (prevFp.__index !== indexHash) {
    writes.push({ path: `${NFL_COL.seasonIndex}/${season}`, data: index as unknown as DocData, replace: true });
    if (!prevFp.__index) newFinal = true; // first build of a season: standings too
  }
  nextFp.__index = indexHash;
  await store.set(writes);
  // Fingerprints last: a crash before this line re-writes next time, never skips.
  await store.set([{ path: fpPath, data: nextFp, replace: true }]);
  res.rowsWritten = writes.length;
  if (newFinal && isCurrent) await markDirty(store, 'standingsDirty', [season]);

  if (isCurrent) {
    const days = index.days;
    await store.set([{
      path: meta('season'),
      data: { season, start: days[0] ?? '', end: days[days.length - 1] ?? '', at: nowMs } as unknown as DocData,
      replace: true,
    }]);
    const gate = docs
      .filter(d => d.timestamp * 1000 >= nowMs - 6 * 3_600_000 && d.timestamp * 1000 <= nowMs + DAY_MS)
      .map(d => [d.timestamp, season, d.id, d.statusShort, d.homeTeam.id, d.awayTeam.id].join(','))
      .sort();
    await store.set([{ path: meta('liveGate'), data: { entries: gate, at: nowMs }, replace: true }]);
  }

  if (opts.repair !== false && isCurrent) {
    const recent = docs.filter(d => d.status === 'finished' && d.timestamp * 1000 >= nowMs - 3 * DAY_MS);
    if (recent.length) {
      const rows = await store.getAll(recent.map(d => `${NFL_COL.games}/${d.id}`));
      const misses = new Map((((await store.get(meta('detailMisses')))?.list as string[] | undefined) ?? [])
        .map(x => x.split(':')).map(([k, v]) => [k, Number(v)] as [string, number]));
      // A final whose detail never shows up is retried 6 times, then left.
      const missing = recent.filter((d, i) => !rows[i]?.hasDetail && (misses.get(d.id) ?? 0) < 6).slice(0, 16);
      for (const d of missing) {
        const r = await storeFinalDetail(store, d);
        res.calls += r.calls;
        if (r.ok) res.finalsRepaired.push(d.id);
        else misses.set(d.id, (misses.get(d.id) ?? 0) + 1);
      }
      if (missing.length) {
        const inWindow = new Set(recent.map(d => d.id));
        const list = [...misses].filter(([k]) => inWindow.has(k)).map(([k, v]) => `${k}:${v}`);
        await store.set([{ path: meta('detailMisses'), data: { list }, replace: true }]);
        if (res.finalsRepaired.length) logger.info('nfl repaired details', { games: res.finalsRepaired });
      }
    }
  }
  return res;
}

// ── Standings ───────────────────────────────────────────────────────────────

/** Standings of the dirty seasons (or `seasons`). 1 call each. */
export async function syncStandings(store: NflStore, opts: { seasons?: string[] } = {}): Promise<{ calls: number; seasons: string[] }> {
  const seasons = opts.seasons ?? (await readDirty(store, 'standingsDirty'));
  let calls = 0;
  const done: string[] = [];
  for (const season of seasons) {
    const raw = (await nflGet<RawStanding[]>('/standings', { league: NFL_LEAGUE.id, season })) ?? [];
    calls++;
    if (raw.length) {
      await store.set([{ path: `${NFL_COL.standings}/${season}`, data: mapStandings(raw, season) as unknown as DocData, replace: true }]);
    }
    done.push(season);
  }
  if (!opts.seasons) await clearDirty(store, 'standingsDirty', done);
  return { calls, seasons: done };
}

// ── Injuries ────────────────────────────────────────────────────────────────

/** Week the app shows now: the one in course, until 30 h after its last game (as the prototype). */
export function currentRoundKey(index: NflSeasonIndexDoc | null, nowSec: number): string | null {
  if (!index?.games?.length) return null;
  const lastTs = new Map<number, number>();
  for (const raw of index.games) {
    const g = parseIndexGame(raw);
    lastTs.set(g[2], Math.max(lastTs.get(g[2]) ?? 0, g[1]));
  }
  const rounds = index.rounds.map(parseRound);
  for (let i = 0; i < rounds.length; i++) {
    if ((lastTs.get(i) ?? 0) + 30 * 3600 > nowSec) return rounds[i].key;
  }
  return rounds[rounds.length - 1]?.key ?? null;
}

/** Latest report of these teams (1 call each), kept in `report` and in `byRound[round]`. */
export async function syncInjuries(store: NflStore, teamIds: string[], roundKey: string | null): Promise<{
  calls: number; reports: Record<string, NflInjury[]>;
}> {
  const reports: Record<string, NflInjury[]> = {};
  const writes: NflWrite[] = [];
  for (const teamId of teamIds) {
    const raw = (await nflGet<RawInjury[]>('/injuries', { team: teamId })) ?? [];
    const report = mapInjuries(raw);
    reports[teamId] = report;
    writes.push({
      path: `${NFL_COL.injuries}/${teamId}`,
      data: { teamId, report, fetchedAt: store.now(), ...(roundKey ? { byRound: { [roundKey]: report } } : {}) },
    });
  }
  await store.set(writes);
  return { calls: teamIds.length, reports };
}

// ── Rosters ─────────────────────────────────────────────────────────────────

/** Roster of each team (1 call each) → nfl_teams roster + nfl_players bios of changed rosters. */
export async function syncRosters(store: NflStore, season: string, teamIds: string[] = NFL_TEAM_IDS): Promise<{ calls: number; changed: string[] }> {
  const index = (await store.get(`${NFL_COL.seasonIndex}/${season}`)) as unknown as NflSeasonIndexDoc | null;
  const fp = ((await store.get(meta('rosterFp'))) ?? {}) as Record<string, string>;
  const changed: string[] = [];
  for (const teamId of teamIds) {
    const raw = (await nflGet<RawRosterPlayer[]>('/players', { team: teamId, season })) ?? [];
    if (!raw.length) continue;
    const h = shortHash(JSON.stringify(raw));
    if (fp[teamId] === h) continue;
    fp[teamId] = h;
    changed.push(teamId);
    const team = index?.teams?.[teamId] ?? { ...nflTeamRef({ id: teamId }), venue: null, city: null };
    const writes: NflWrite[] = [{
      path: `${NFL_COL.teams}/${teamId}`,
      data: { team, season, roster: raw.map(mapRosterPlayer), rosterFetchedAt: store.now() },
    }];
    for (const p of raw) writes.push({ path: `${NFL_COL.players}/${p.id}`, data: mapPlayerDoc(p, teamId) as unknown as DocData });
    await store.set(writes);
  }
  await store.set([{ path: meta('rosterFp'), data: fp, replace: true }]);
  return { calls: teamIds.length, changed };
}

/**
 * Provider season totals per player (1 call per team): what the games don't
 * give (longest play, yards after catch, first downs, field goals by distance…)
 * and, for past seasons, the trajectory.
 */
export async function syncPlayerSeasonTotals(store: NflStore, season: string, teamIds: string[] = NFL_TEAM_IDS): Promise<{ calls: number; players: number }> {
  let players = 0;
  for (const teamId of teamIds) {
    const raw = (await nflGet<RawPlayerSeason[]>('/players/statistics', { team: teamId, season })) ?? [];
    const rows = mapPlayerSeasonTotals(raw).filter(r => r.teamId === teamId);
    const writes: NflWrite[] = rows.map(r => ({
      path: `${NFL_COL.playerSeasons}/${r.playerId}_${season}`,
      data: {
        playerId: r.playerId, season, name: r.name,
        // A traded player has one row per team: the stored totals are this team's.
        providerByTeam: { [teamId]: r.provider },
        ...(r.fgd ? { fgdByTeam: { [teamId]: r.fgd.join(';') } } : {}),
      },
    }));
    await store.set(writes);
    players += rows.length;
  }
  return { calls: teamIds.length, players };
}

// ── Backfill ────────────────────────────────────────────────────────────────

/**
 * Final detail of every finished game of a season that doesn't have one
 * (nflAdmin 'details'): fills the game details, the team and player season
 * lines, and so the ranks, leaders and depth charts, with the season played
 * before switch-on. 3 calls per game: ~570 calls for the 2026 regular season at
 * early December. Pre-season games only with `withPreseason`.
 */
export async function backfillDetails(store: NflStore, season: string, opts: {
  limit?: number; withPreseason?: boolean; rounds?: string[];
} = {}): Promise<{
  calls: number; stored: number; missing: number;
}> {
  const index = (await store.get(`${NFL_COL.seasonIndex}/${season}`)) as unknown as NflSeasonIndexDoc | null;
  if (!index?.games) return { calls: 0, stored: 0, missing: 0 };
  const rounds = index.rounds.map(parseRound);
  const finals = index.games.map(parseIndexGame)
    .filter(t => isFinalShort(t[7]) && (opts.withPreseason || rounds[t[2]].stage !== 'pre'))
    .filter(t => !opts.rounds || opts.rounds.includes(rounds[t[2]].key))
    .map(t => t[0]);
  const rows = (await store.getAll(finals.map(id => `${NFL_COL.games}/${id}`))) as unknown as Array<(NflGameDoc & { hasDetail?: boolean }) | null>;
  const todo = rows.filter((r): r is NflGameDoc => !!r && !r.hasDetail && r.status === 'finished').slice(0, opts.limit ?? 300);
  let calls = 0;
  let stored = 0;
  for (const g of todo) {
    const r = await storeFinalDetail(store, g);
    calls += r.calls;
    if (r.ok) stored++;
  }
  return { calls, stored, missing: todo.length - stored };
}
