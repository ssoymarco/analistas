/**
 * basketball/leagues.ts
 *
 * Leagues the basketball backend follows and how each one behaves at the
 * provider. Owner decision: only NBA (+ NBA Cup final) and LNBP.
 *
 *   NBA       id 12   season "2026-2027"   12-minute quarters   box scores ✓  odds ✓
 *   NBA Cup   id 422  season 2026 (number) knock-out rounds; box scores ✓ (not added to season lines)
 *   LNBP      id 63   season "2026-2027"   FIBA 10-minute quarters  box scores ✓ (since 2025-26)
 *
 * NBA Cup group games are listed by the provider inside the NBA league (12)
 * and count for the record; the knock-out rounds live in league 422 (in 2026
 * the quarter-finals of 4 and 5 December were already there).
 */

import type { BkTeamRef } from '../shared/basketball/model';
import type { RawLeague, RawLeagueSeason, RawTeamRef } from './apisports-types';

export interface BkLeagueConfig {
  id: string;
  name: string;
  /** Minutes per quarter. */
  periodMinutes: number;
  /** Regular-season games per team (to tell regular season from postseason); null = unknown. */
  regularGames: number | null;
  /** Whether a pre-season block opens the season (NBA). */
  hasPreseason: boolean;
  /** Fetch odds snapshots for this league. */
  odds: boolean;
  /** Provider standings worth storing. */
  standings: boolean;
  /** Every game is of this phase (NBA Cup). */
  fixedPhase?: 'cup';
}

export const BK_LEAGUE_CONFIG: Record<string, BkLeagueConfig> = {
  '12': { id: '12', name: 'NBA', periodMinutes: 12, regularGames: 82, hasPreseason: true, odds: true, standings: true },
  '422': {
    id: '422', name: 'NBA Cup', periodMinutes: 12, regularGames: null, hasPreseason: false,
    odds: false, standings: false, fixedPhase: 'cup',
  },
  '63': { id: '63', name: 'LNBP', periodMinutes: 10, regularGames: null, hasPreseason: false, odds: false, standings: true },
};

export const BK_LEAGUE_IDS = Object.keys(BK_LEAGUE_CONFIG);

/**
 * Season in play for a league on `todayUtc` ('YYYY-MM-DD'): the one whose
 * [start, end] window holds today; otherwise the next one to start; otherwise
 * the latest. The provider's `end` grows as postseason games are added.
 */
export function resolveSeason(seasons: RawLeagueSeason[], todayUtc: string): RawLeagueSeason | null {
  if (!seasons.length) return null;
  const inWindow = seasons.find(s => s.start <= todayUtc && todayUtc <= s.end);
  if (inWindow) return inWindow;
  const upcoming = seasons.filter(s => s.start > todayUtc).sort((a, b) => a.start.localeCompare(b.start))[0];
  if (upcoming) return upcoming;
  return [...seasons].sort((a, b) => a.end.localeCompare(b.end))[seasons.length - 1];
}

export function seasonsOf(league: RawLeague | undefined): RawLeagueSeason[] {
  return league?.seasons ?? [];
}

// ── Team names ───────────────────────────────────────────────────────────────

/**
 * The provider only sends id + full name + logo. Short names and three-letter
 * codes of the 30 NBA teams (ids as the provider numbers them).
 */
const NBA_TEAMS: Record<number, [string, string]> = {
  132: ['Hawks', 'ATL'], 133: ['Celtics', 'BOS'], 134: ['Nets', 'BKN'], 135: ['Hornets', 'CHA'],
  136: ['Bulls', 'CHI'], 137: ['Cavaliers', 'CLE'], 138: ['Mavericks', 'DAL'], 139: ['Nuggets', 'DEN'],
  140: ['Pistons', 'DET'], 141: ['Warriors', 'GSW'], 142: ['Rockets', 'HOU'], 143: ['Pacers', 'IND'],
  144: ['Clippers', 'LAC'], 145: ['Lakers', 'LAL'], 146: ['Grizzlies', 'MEM'], 147: ['Heat', 'MIA'],
  148: ['Bucks', 'MIL'], 149: ['Timberwolves', 'MIN'], 150: ['Pelicans', 'NOP'], 151: ['Knicks', 'NYK'],
  152: ['Thunder', 'OKC'], 153: ['Magic', 'ORL'], 154: ['76ers', 'PHI'], 155: ['Suns', 'PHX'],
  156: ['Trail Blazers', 'POR'], 157: ['Kings', 'SAC'], 158: ['Spurs', 'SAS'], 159: ['Raptors', 'TOR'],
  160: ['Jazz', 'UTA'], 161: ['Wizards', 'WAS'],
};

/**
 * "Detroit Pistons" → { shortName: "Pistons", code: "DET" }.
 * LNBP names are "Apodo de Ciudad" ("Halcones de Xalapa") → shortName "Halcones",
 * code "HAL". Anything else keeps its full name.
 */
export function teamRef(t: RawTeamRef): BkTeamRef {
  const known = NBA_TEAMS[t.id];
  const name = (t.name || '').trim();
  if (known) return { id: String(t.id), name, shortName: known[0], code: known[1], logo: t.logo ?? '' };
  const deIdx = name.search(/\s(de|del)\s/i);
  const shortName = deIdx > 0 ? name.slice(0, deIdx).trim() : name;
  const code = shortName
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
  return { id: String(t.id), name, shortName, code, logo: t.logo ?? '' };
}

export function isNbaTeam(id: string | number): boolean {
  return NBA_TEAMS[Number(id)] !== undefined;
}
