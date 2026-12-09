// Arma el perfil del jugador (v2) con lo que la app ya guarda de él:
// la ficha, sus cifras por competencia de la temporada en curso y de la
// anterior, y los equipos de su carrera. Lo que el servidor aún no guarda
// (su partido a partido, traspasos, títulos y lesiones) llega vacío y la
// pantalla no lo muestra.
import { seasonLabel } from '../../../services/football/catalog';
import { displayTeam } from '../../../services/football/base';
import { getLeagueDisplayName } from '../../../config/leagues';
import { TEAM_KIT_COLORS } from '../../../config/teamKitColors';
import type { PlayerDetailData } from '../../../hooks/usePlayerDetail';
import type { FbPlayerSeasonStat } from '../../../../functions/src/shared/football/model';
import type { CareerStep, CompRow, HistRow, PlayerProfile, PosKey } from './model';

const POS: Record<string, PosKey> = { goalkeeper: 'G', defender: 'D', midfielder: 'M', attacker: 'F' };
const POS_BY_ID: Record<number, PosKey> = { 24: 'G', 25: 'D', 26: 'M', 27: 'F' };

function compRow(r: FbPlayerSeasonStat): CompRow {
  return {
    leagueId: String(r.leagueId),
    league: getLeagueDisplayName(r.leagueId, r.league),
    leagueLogo: r.leagueLogo,
    ap: r.appearances, st: r.lineups, min: r.minutes,
    rt: r.rating || null,
    g: r.goals, a: r.assists,
    sh: r.shots, so: r.shotsOn,
    pa: r.passes, kp: r.keyPasses,
    // El dato llega como porcentaje; por si acaso no pasa de 100.
    acc: r.passAccuracy > 0 ? Math.min(100, Math.round(r.passAccuracy)) : null,
    tk: r.tackles, ic: r.interceptions,
    du: r.duels, dw: r.duelsWon, da: r.dribbles, ds: r.dribblesWon,
    fd: r.foulsDrawn, fc: r.foulsCommitted,
    yc: r.yellow, rc: r.red + r.yellowRed,
    ps: r.penScored, pm: r.penMissed,
    sv: r.saves, gc: r.conceded,
    in: r.subIn,
  };
}

/** Las competencias de la temporada en curso: las de su club; si no hay, todas. */
function seasonRows(stats: FbPlayerSeasonStat[], clubId: string | null): FbPlayerSeasonStat[] {
  const newest = stats.reduce((m, r) => Math.max(m, r.season), 0);
  const season = stats.filter(r => r.season === newest && (r.appearances > 0 || r.minutes > 0));
  const club = clubId ? season.filter(r => String(r.teamId) === clubId) : [];
  return club.length ? club : season;
}

/** Temporadas anteriores: una fila por temporada y equipo, la más reciente primero. */
function history(stats: FbPlayerSeasonStat[]): HistRow[] {
  const newest = stats.reduce((m, r) => Math.max(m, r.season), 0);
  const groups = new Map<string, { season: number; rows: FbPlayerSeasonStat[] }>();
  for (const r of stats) {
    if (r.season >= newest || !r.appearances) continue;
    const key = `${r.season}-${r.teamId}`;
    const g = groups.get(key) ?? { season: r.season, rows: [] };
    g.rows.push(r);
    groups.set(key, g);
  }
  return [...groups.values()]
    .sort((x, y) => y.season - x.season || sum(y.rows, r => r.appearances) - sum(x.rows, r => r.appearances))
    .map(({ season, rows }) => {
      const main = [...rows].sort((x, y) => y.appearances - x.appearances)[0];
      const rated = rows.filter(r => r.rating && r.appearances);
      const games = sum(rated, r => r.appearances);
      return {
        label: seasonLabel(main.leagueId, season),
        team: displayTeam(main.teamId, main.team).name,
        ap: sum(rows, r => r.appearances),
        g: sum(rows, r => r.goals),
        a: sum(rows, r => r.assists),
        rt: games ? sum(rated, r => (r.rating as number) * r.appearances) / games : null,
      };
    });
}

const sum = <T,>(list: T[], f: (x: T) => number) => list.reduce((s, x) => s + (f(x) || 0), 0);

/** «2019–2023», «2024» o «Desde 2025» (el equipo actual). */
function years(seasons: number[], current: boolean, since: (year: number) => string): string {
  const first = Math.min(...seasons), last = Math.max(...seasons);
  if (current) return since(first);
  return first === last ? String(first) : `${first}–${last}`;
}

export function buildProfile(data: PlayerDetailData, since: (year: number) => string): PlayerProfile {
  const { info, doc } = data;
  const clubId = doc?.currentTeam ? String(doc.currentTeam.id) : data.teamId ? String(data.teamId) : null;
  const stats = doc?.stats ?? [];
  const career: CareerStep[] = (doc?.career ?? [])
    .filter(c => c.seasons.length)
    .sort((x, y) => Math.max(...y.seasons) - Math.max(...x.seasons) || Math.min(...y.seasons) - Math.min(...x.seasons))
    .map(c => ({
      year: String(Math.min(...c.seasons)),
      team: displayTeam(c.teamId, c.team).name,
      detail: years(c.seasons, String(c.teamId) === clubId, since),
    }));
  const kit = clubId ? TEAM_KIT_COLORS[Number(clubId)] : undefined;
  return {
    id: info.id,
    name: info.displayName || info.name,
    fullName: [info.firstName, info.lastName].filter(Boolean).join(' ') || info.name,
    photo: info.image,
    number: data.jerseyNumber > 0 ? data.jerseyNumber : null,
    pos: POS[(doc?.position ?? '').toLowerCase()] ?? POS_BY_ID[info.positionId] ?? null,
    injured: !!doc?.injured,
    age: info.age > 0 ? info.age : null,
    birthDate: info.dateOfBirth || null,
    country: info.nationality && info.nationality !== 'Desconocido' ? info.nationality : null,
    birthPlace: doc?.birthPlace ?? null,
    heightCm: doc?.heightCm ?? null,
    weightKg: doc?.weightKg ?? null,
    team: data.teamName ? { id: data.teamId, name: data.teamName, logo: data.teamLogo } : null,
    color: kit?.[0] ?? '',
    rows: seasonRows(stats, clubId).map(compRow),
    log: [],
    hist: history(stats),
    career,
    trophies: [],
    absences: [],
  };
}
