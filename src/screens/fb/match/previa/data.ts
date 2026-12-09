// De los datos de la app a lo que pintan la Previa y el Historial.
import type { H2HResult, LeagueStanding, Match, MatchDetail, TeamFormEntry } from '../../../../data/types';
import type { FormResult } from './FormDots';

const pad = (n: number) => String(n).padStart(2, '0');

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Partidos ya jugados entre los dos, del más reciente al más antiguo. El de
 * hoy no cuenta. Los marcadores vienen vistos desde el local de hoy.
 */
export function pastMeetings(match: Match, detail: MatchDetail | null): H2HResult[] {
  const now = today();
  return (detail?.h2h?.results ?? [])
    .filter(r => !!r.date && r.date <= now && (r.matchId ? r.matchId !== match.id : r.date !== match.date))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/** Últimos resultados de un equipo, del más antiguo al más reciente (máximo 5). */
export function formResults(entries: TeamFormEntry[] | undefined): FormResult[] {
  return (entries ?? []).slice(0, 5).map(e => e.result).reverse();
}

/** El renglón de un equipo en la tabla, si la competencia tiene tabla. */
export function standingOf(standings: LeagueStanding[], teamId: string): LeagueStanding | null {
  return standings.find(r => String(r.team.id) === String(teamId)) ?? null;
}

/** «26 sep 2026» a partir de «2026-09-26». */
export function shortDate(iso: string, months: string[]): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${months[m - 1]} ${y}`;
}
