// ── usePlayerDetail — a player's page ─────────────────────────────────────────
//
// `fb_players/{id}` (through services/football/teams) carries the profile and
// every competition of the running and previous season; the view model below
// (services/football/playerProfile) groups it by season with totals for the
// header, the competition list and the statistics tab. The player's matches
// come from what is already stored (`usePlayerMatches`): no provider calls.
import { useState, useEffect, useRef } from 'react';
import { peekCatalogEntry, seasonLabel } from '../services/football/catalog';
import { displayTeam } from '../services/football/base';
import {
  fillTeamSeasonDetails, getPlayer, getPlayerCareer, getPlayerExtras, getPlayerSeasonMatches, type PlayerMatch,
} from '../services/football/teams';
import {
  buildSeasonGroups, buildStints, buildTeamSeasons,
  type PlayerSeasonGroup, type PlayerStint, type PlayerTeamSeason,
} from '../services/football/playerProfile';
import type { FbPlayerCareerDoc, FbPlayerDoc, FbPlayerExtrasDoc } from '../../functions/src/shared/football/model';
import { translateNationalTeam } from '../utils/nationalTeams';
import { translateCountry } from '../i18n/countries';

export type PlayerPositionKey = 'goalkeeper' | 'defender' | 'midfielder' | 'attacker';

function positionKeyOf(position: string | null): PlayerPositionKey | null {
  const p = (position ?? '').toLowerCase();
  return p === 'goalkeeper' || p === 'defender' || p === 'midfielder' || p === 'attacker' ? p : null;
}

// ── Nationality flag ────────────────────────────────────────────────────────
//
// The data gives the nationality as an English country name; it is mapped to
// an ISO2 code (NATIONALITY_ISO2 below) and ISO2 → flag emoji is a Unicode
// trick. The UK nations have flags of their own. The NAME shown comes from
// translateNationalTeam (the app's language).

const SPECIAL_FLAG_BY_NAME: Record<string, string> = {
  england:            '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  scotland:           '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
  wales:              '🏴󠁧󠁢󠁷󠁬󠁳󠁿',
  'northern ireland': '🏴󠁧󠁢󠁮󠁩󠁲󠁿',
};

function iso2ToFlag(iso2: string): string {
  if (!iso2 || iso2.length !== 2) return '🏳️';
  return String.fromCodePoint(...iso2.toUpperCase().split('').map(c => 0x1F1E6 + c.charCodeAt(0) - 65));
}

function flagOf(nationality: string | null): string {
  const key = (nationality ?? '').toLowerCase();
  return SPECIAL_FLAG_BY_NAME[key] ?? iso2ToFlag(NATIONALITY_ISO2[key] ?? '');
}

// ── Public Types ────────────────────────────────────────────────────────────

export interface PlayerTeamLink {
  id: number;
  name: string;
  logo: string;
}

export interface PlayerDetailData {
  id: number;
  name: string;
  photo: string;
  age: number | null;
  birthDate: string | null;
  birthPlace: string | null;
  birthCountry: string | null;
  /** Country in Spanish ("Portugal") and its flag; null when unknown. */
  nationality: string | null;
  nationalityFlag: string;
  heightCm: number | null;
  weightKg: number | null;
  position: PlayerPositionKey | null;
  number: number | null;
  injured: boolean;
  club: PlayerTeamLink | null;
  nationalTeam: PlayerTeamLink | null;
  /** Loaded seasons, newest first (all competitions, totals, club / national split). */
  seasons: PlayerSeasonGroup[];
  /** One row per season and team (Carrera tab). */
  teamSeasons: PlayerTeamSeason[];
  /** Clubs and national team with their season ranges (Carrera tab). */
  stints: PlayerStint[];
  /** The stored profile (null for the placeholder) — the Carrera tab adds the closed seasons to it. */
  raw: FbPlayerDoc | null;
}

/** English nationality → the ISO2 code the country resolver needs. */
const NATIONALITY_ISO2: Record<string, string> = {
  argentina: 'AR', australia: 'AU', austria: 'AT', belgium: 'BE', bolivia: 'BO', brazil: 'BR',
  cameroon: 'CM', canada: 'CA', chile: 'CL', china: 'CN', colombia: 'CO', 'costa rica': 'CR',
  croatia: 'HR', cuba: 'CU', 'czech republic': 'CZ', czechia: 'CZ', denmark: 'DK',
  'dominican republic': 'DO', ecuador: 'EC', egypt: 'EG', 'el salvador': 'SV', spain: 'ES',
  usa: 'US', 'united states': 'US', finland: 'FI', france: 'FR', georgia: 'GE', germany: 'DE',
  ghana: 'GH', greece: 'GR', guatemala: 'GT', guinea: 'GN', haiti: 'HT', honduras: 'HN',
  hungary: 'HU', iceland: 'IS', india: 'IN', indonesia: 'ID', iran: 'IR', iraq: 'IQ',
  ireland: 'IE', 'republic of ireland': 'IE', israel: 'IL', italy: 'IT', 'ivory coast': 'CI',
  "cote d'ivoire": 'CI', jamaica: 'JM', japan: 'JP', 'south korea': 'KR', 'korea republic': 'KR',
  'north korea': 'KP', morocco: 'MA', mali: 'ML', mexico: 'MX', netherlands: 'NL',
  'new zealand': 'NZ', nigeria: 'NG', norway: 'NO', pakistan: 'PK', panama: 'PA', paraguay: 'PY',
  peru: 'PE', philippines: 'PH', poland: 'PL', portugal: 'PT', 'puerto rico': 'PR', qatar: 'QA',
  romania: 'RO', russia: 'RU', 'saudi arabia': 'SA', senegal: 'SN', serbia: 'RS', singapore: 'SG',
  slovakia: 'SK', slovenia: 'SI', 'south africa': 'ZA', sweden: 'SE', switzerland: 'CH',
  thailand: 'TH', tunisia: 'TN', turkey: 'TR', 'türkiye': 'TR', ukraine: 'UA',
  'united arab emirates': 'AE', uruguay: 'UY', venezuela: 'VE', vietnam: 'VN', algeria: 'DZ',
  albania: 'AL', armenia: 'AM', azerbaijan: 'AZ', 'bosnia and herzegovina': 'BA', bulgaria: 'BG',
  cyprus: 'CY', estonia: 'EE', latvia: 'LV', lithuania: 'LT', luxembourg: 'LU', malta: 'MT',
  montenegro: 'ME', moldova: 'MD', 'north macedonia': 'MK', rwanda: 'RW',
};

/**
 * English nationality from the provider ("Argentina") → flag emoji + the name
 * in the app's language. null when unknown or empty. (Also used by the lineup tab.)
 */
export function nationalityDisplay(nationality: string | null | undefined): { name: string; flag: string } | null {
  const raw = (nationality ?? '').trim();
  if (!raw) return null;
  const key = raw.toLowerCase();
  if (SPECIAL_FLAG_BY_NAME[key]) return { name: raw, flag: SPECIAL_FLAG_BY_NAME[key] };
  const iso2 = NATIONALITY_ISO2[key];
  return { name: translateCountry(iso2, raw), flag: iso2 ? iso2ToFlag(iso2) : '' };
}

// Unknown competitions (old rows without an id) → null: the view model infers the shape.
const labeler = (leagueId: string, season: number) => (peekCatalogEntry(leagueId) ? seasonLabel(leagueId, season) : null);

function teamLink(ref: FbPlayerDoc['currentTeam']): PlayerTeamLink | null {
  if (!ref) return null;
  return { id: Number(ref.id) || 0, name: translateNationalTeam(displayTeam(ref.id, ref.name).name), logo: ref.logo };
}

export function mapPlayer(p: FbPlayerDoc): PlayerDetailData {
  const seasons = buildSeasonGroups(p, labeler);
  return {
    id: Number(p.id) || 0,
    name: p.name,
    photo: p.photo,
    age: p.age,
    birthDate: p.birthDate,
    birthPlace: p.birthPlace,
    birthCountry: p.birthCountry ? translateNationalTeam(p.birthCountry) : null,
    nationality: p.nationality ? translateNationalTeam(p.nationality) : null,
    nationalityFlag: flagOf(p.nationality),
    heightCm: p.heightCm,
    weightKg: p.weightKg,
    position: positionKeyOf(p.position),
    number: p.number,
    injured: !!p.injured,
    club: teamLink(p.currentTeam),
    nationalTeam: teamLink(p.nationalTeam),
    seasons,
    teamSeasons: buildTeamSeasons(p, labeler),
    stints: buildStints(p),
    raw: p,
  };
}

/** Season-by-season rows with the closed seasons of `fb_player_career`. */
export function careerTeamSeasons(data: PlayerDetailData, career: FbPlayerCareerDoc | null): PlayerTeamSeason[] {
  return data.raw && career ? buildTeamSeasons(data.raw, labeler, career) : data.teamSeasons;
}

/** Shown when loading fails: the name, photo and club the caller already had. */
function placeholderPlayer(
  playerId: number, playerName: string, playerImage?: string, teamName?: string, teamLogo?: string, jerseyNumber?: number,
): PlayerDetailData {
  return {
    id: playerId, name: playerName, photo: playerImage || '', age: null, birthDate: null, birthPlace: null,
    birthCountry: null, nationality: null, nationalityFlag: '🏳️', heightCm: null, weightKg: null, position: null,
    number: jerseyNumber || null, injured: false,
    club: teamName ? { id: 0, name: teamName, logo: teamLogo ?? '' } : null,
    nationalTeam: null, seasons: [], teamSeasons: [], stints: [], raw: null,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// HOOKS
// ══════════════════════════════════════════════════════════════════════════════

export function usePlayerDetail(
  playerId: number,
  playerName: string,
  playerImage?: string,
  teamName?: string,
  teamLogo?: string,
  jerseyNumber?: number,
) {
  const [data, setData] = useState<PlayerDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    const alive = () => mounted.current && !cancelled;
    setLoading(true);
    setError(null);

    getPlayer(playerId, { onStale: stale => { if (alive()) setData(mapPlayer(stale)); } })
      .then(player => { if (alive()) setData(mapPlayer(player)); })
      .catch((err: unknown) => {
        if (!alive()) return;
        const message = err instanceof Error ? err.message : 'Error loading player';
        console.warn('usePlayerDetail error:', message);
        setData(prev => prev ?? placeholderPlayer(playerId, playerName, playerImage, teamName, teamLogo, jerseyNumber));
        setError(message);
      })
      .finally(() => { if (alive()) setLoading(false); });

    return () => { cancelled = true; mounted.current = false; };
  }, [playerId]); // eslint-disable-line react-hooks/exhaustive-deps

  return { data, loading, error };
}

/**
 * The player's matches of one season (newest first). `teamIds` are the teams
 * of that season's competitions. What is already stored shows at once; then
 * the backend completes the teams' seasons (`teamDetails`, shared by every
 * player of those teams) and the list is read again.
 */
export function usePlayerMatches(playerId: number, season: number | null, teamIds: string[]) {
  const [matches, setMatches] = useState<PlayerMatch[]>([]);
  const [loading, setLoading] = useState(false);
  /** True while the backend may still be adding matches. */
  const [filling, setFilling] = useState(false);
  const key = teamIds.join(',');

  useEffect(() => {
    if (!season || !key) { setMatches([]); return; }
    let cancelled = false;
    const ids = key.split(',');
    const read = () => getPlayerSeasonMatches(playerId, ids, season)
      .then(rows => { if (!cancelled) setMatches(rows); })
      .catch(err => { if (!cancelled) console.warn('usePlayerMatches error:', err); });
    setLoading(true);
    setFilling(true);
    const first = read().finally(() => { if (!cancelled) setLoading(false); });
    const fill = Promise.all(ids.map(id => fillTeamSeasonDetails(id, season).catch(() => {})));
    // The second read waits for the first, so a slow first answer never overwrites it.
    Promise.all([first, fill])
      .then(() => (cancelled ? undefined : read()))
      .finally(() => { if (!cancelled) setFilling(false); });
    return () => { cancelled = true; };
  }, [playerId, season, key]);

  return { matches, loading, filling };
}

/** Honours, transfers and injuries (null until loaded or when unavailable). */
export function usePlayerExtras(playerId: number) {
  const [extras, setExtras] = useState<FbPlayerExtrasDoc | null>(null);
  useEffect(() => {
    let cancelled = false;
    setExtras(null);
    getPlayerExtras(playerId)
      .then(doc => { if (!cancelled) setExtras(doc); })
      .catch(err => { if (!cancelled) console.warn('usePlayerExtras error:', err); });
    return () => { cancelled = true; };
  }, [playerId]);
  return extras;
}

/**
 * The player's closed seasons, asked for only once `enabled` (the Carrera tab
 * is open): each one costs the backend a provider call the first time.
 */
export function usePlayerCareer(playerId: number, enabled: boolean) {
  const [career, setCareer] = useState<FbPlayerCareerDoc | null>(null);
  const [loading, setLoading] = useState(false);
  // Once asked for, keep loading even if the user leaves the tab.
  const [wanted, setWanted] = useState(false);
  useEffect(() => { if (enabled) setWanted(true); }, [enabled]);
  useEffect(() => { setWanted(false); setCareer(null); }, [playerId]);
  useEffect(() => {
    if (!wanted) return;
    let cancelled = false;
    setLoading(true);
    getPlayerCareer(playerId, doc => { if (!cancelled) setCareer(doc); })
      .then(doc => { if (!cancelled) setCareer(doc); })
      .catch(err => { if (!cancelled) console.warn('usePlayerCareer error:', err); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [playerId, wanted]);
  return { career, loading };
}
