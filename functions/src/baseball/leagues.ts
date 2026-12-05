/**
 * baseball/leagues.ts — what the backend does with each league.
 *
 *   MLB (1)            calendar, live, computed standings (divisions + wild cards), odds
 *   LMB (21)           calendar, live, computed standings (zones Norte / Sur; the provider has none)
 *   LMP (22)           calendar, live, computed standings (overall + two halves with points), odds
 *   MLB spring (71)    calendar and live only (no standings, no pushes for the series)
 *
 * Seasons are calendar years in the provider: LMP 2026 runs from mid-October 2026; its playoffs from January 2027
 * still belong to season 2026 (seen in season 2025: «Quarter-finals» from 2-ene).
 */

import { BB_LG_OF, type BbLg } from '../shared/baseball/model';
import type { RawLeagueSeason } from './apisports-types';

export interface BbLeagueConfig {
  lg: BbLg;
  standings: boolean;
  odds: boolean;
  /** Days after the provider's `end` the league stays active (LMP playoffs come after `end`). */
  tailDays: number;
}

export const BB_LEAGUE_CONFIG: Record<string, BbLeagueConfig> = {
  '1': { lg: 'mlb', standings: true, odds: true, tailDays: 5 },
  '21': { lg: 'lmb', standings: true, odds: false, tailDays: 5 },
  '22': { lg: 'lmp', standings: true, odds: true, tailDays: 45 },
  '71': { lg: 'mlbst', standings: false, odds: false, tailDays: 2 },
};

export const BB_LEAGUE_IDS = Object.keys(BB_LEAGUE_CONFIG);

export const bbLgOf = (leagueId: string): BbLg => BB_LG_OF[leagueId] ?? 'mlb';

/**
 * Season for today: the one whose window [start, end + tail] holds today, else the next one to start, else the last.
 * (The provider's `current` flag lags at the turn of the year.)
 */
export function resolveSeason(seasons: RawLeagueSeason[], today: string, tailDays = 5): RawLeagueSeason | null {
  if (!seasons.length) return null;
  const day = (s: string) => Date.parse(`${s}T00:00:00Z`);
  const t = day(today);
  const sorted = [...seasons].sort((a, b) => a.season - b.season);
  const inside = sorted.find(s => t >= day(s.start) - 3 * 86_400_000 && t <= day(s.end) + tailDays * 86_400_000);
  if (inside) return inside;
  const next = sorted.find(s => day(s.start) > t);
  return next ?? sorted[sorted.length - 1];
}
