// Lo que se puede seguir de béisbol (`catalog()` de bb.js): los equipos de MLB, LMB
// y LMP y las tres ligas. Sale de nuestras tablas (functions/src/shared/baseball/
// teams.ts), así que no lee nada: lo usan la bienvenida, la búsqueda de béisbol y
// los avisos (nombres de los rivales).
//
// Un club que juega en dos ligas (Charros) aparece una sola vez y abre el perfil de
// la liga que está en temporada; su renglón dice «LMP y LMB». El orden es el de
// ejemplo del prototipo para México (`POPO`), que mezcla equipos de México y de
// Estados Unidos; después, por nombre.
import { normalize } from '../../utils/normalize';
import {
  BB_CLUB, LMB_TEAMS, LMP_TEAMS, MLB_TEAMS, type BbTeamInfo,
} from '../../services/baseball/types';
import { BB_LEAGUE_ID, bbTeamLogo, type BbLeagueKey } from '../../services/baseball/read';
import { BB_LEAGUE_SHORT } from './labels';

const POPO = ['LAD', 'NYY', 'CUL', 'HMO', 'MEX', 'JAL', 'MZT', 'HOU', 'MTY', 'OBR', 'TIJ', 'MXL', 'SD', 'BOS', 'GSV', 'MOC', 'NAV', 'NAY', 'TOR', 'NYM', 'CHC', 'SF', 'ATL'];

const TABLES: Record<BbLeagueKey, Record<string, BbTeamInfo>> = { mlb: MLB_TEAMS, lmb: LMB_TEAMS, lmp: LMP_TEAMS };

/** Nombre completo de cada liga y su país (`LGS[k].full`, `.country`). */
export const BB_LEAGUE_FULL: Record<BbLeagueKey, string> = { mlb: 'Grandes Ligas', lmb: 'Liga Mexicana de Béisbol', lmp: 'Liga Mexicana del Pacífico' };
export const BB_LEAGUE_FLAG: Record<BbLeagueKey, string> = { mlb: '🇺🇸', lmb: '🇲🇽', lmp: '🇲🇽' };
/** Palabras ocultas de cada liga para la búsqueda. */
const LEAGUE_HAY: Record<BbLeagueKey, string> = {
  mlb: 'major league baseball grandes ligas estados unidos', lmb: 'liga mexicana de beisbol verano mexico', lmp: 'liga arco mexicana del pacifico invierno mexico',
};

/** ¿Qué ligas se juegan hoy? (la LMP de octubre a enero; MLB y LMB de marzo a octubre). */
export function bbLiveLeagues(now = new Date()): Set<BbLeagueKey> {
  const m = now.getMonth();
  const out = new Set<BbLeagueKey>();
  if (m >= 9 || m === 0) out.add('lmp');
  if (m >= 2 && m <= 9) { out.add('mlb'); out.add('lmb'); }
  return out;
}

export interface BbCatTeam {
  /** «bb:team:<club>»: lo que se sigue. */
  key: string;
  /** Perfil que abre (el de la liga en temporada). */
  id: string;
  club: string;
  lg: BbLeagueKey;
  /** Ligas del club en el orden del renglón (la que está en temporada primero). */
  lgs: BbLeagueKey[];
  name: string;
  full: string;
  code: string;
  color: string;
  logo: string;
  noLogo: boolean;
  city: string;
  conf: string;
  div: string;
  /** «MLB», «LMP y LMB». */
  tag: string;
  hay: string;
}

export interface BbCatLeague {
  key: string;
  k: BbLeagueKey;
  name: string;
  full: string;
  hay: string;
}

let cache: { at: string; teams: BbCatTeam[] } | null = null;

/** Los equipos, uno por club, en el orden del prototipo. */
export function bbCatalogTeams(now = new Date()): BbCatTeam[] {
  const live = bbLiveLeagues(now);
  const stamp = [...live].sort().join(',');
  if (cache?.at === stamp) return cache.teams;
  const byClub = new Map<string, Array<{ id: string; lg: BbLeagueKey; info: BbTeamInfo }>>();
  for (const lg of ['mlb', 'lmb', 'lmp'] as BbLeagueKey[]) {
    for (const [id, info] of Object.entries(TABLES[lg])) {
      if (info.allStar) continue;
      const club = info.club ?? id;
      const l = byClub.get(club) ?? [];
      l.push({ id, lg, info });
      byClub.set(club, l);
    }
  }
  const teams: BbCatTeam[] = [];
  for (const [club, profiles] of byClub) {
    // La liga en temporada primero; si ninguna o las dos, la del club.
    const ord = [...profiles].sort((a, b) => Number(live.has(b.lg)) - Number(live.has(a.lg)) || Number(a.id) - Number(b.id));
    const main = ord[0];
    const lgs = ord.map(p => p.lg);
    const tag = lgs.map(k => BB_LEAGUE_SHORT[k]).join(' y ');
    const i = main.info;
    const confLabel = main.lg === 'mlb' ? (i.conf === 'LA' ? 'Liga Americana' : 'Liga Nacional') : main.lg === 'lmb' ? `Zona ${i.conf}` : '';
    teams.push({
      key: `bb:team:${club}`, id: main.id, club, lg: main.lg, lgs, name: i.short, full: i.name, code: i.code, color: i.color,
      logo: bbTeamLogo(main.id), noLogo: !!i.noLogo, city: i.city, conf: i.conf, div: i.div, tag,
      hay: normalize([i.name, i.short, i.code, i.city, i.venue, tag, ...lgs.map(k => BB_LEAGUE_FULL[k]), confLabel, i.div].join(' ')),
    });
  }
  const rank = (t: BbCatTeam) => { const n = POPO.indexOf(t.code); return n < 0 ? 99 : n; };
  teams.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'es'));
  cache = { at: stamp, teams };
  return teams;
}

/** Las tres ligas. */
export function bbCatalogLeagues(): BbCatLeague[] {
  return (['mlb', 'lmb', 'lmp'] as BbLeagueKey[]).map(k => ({
    key: `bb:league:${BB_LEAGUE_ID[k]}`, k, name: BB_LEAGUE_SHORT[k], full: BB_LEAGUE_FULL[k],
    hay: normalize(`${BB_LEAGUE_SHORT[k]} ${BB_LEAGUE_FULL[k]} ${LEAGUE_HAY[k]}`),
  }));
}

/** El apodo de un club («Charros», «Dodgers»): para los nombres de los rivales. */
export function bbClubName(club: string): string | undefined {
  return (MLB_TEAMS[club] ?? LMB_TEAMS[club] ?? LMP_TEAMS[club] ?? LMP_TEAMS[String(Number(club) + BB_CLUB)])?.short;
}
