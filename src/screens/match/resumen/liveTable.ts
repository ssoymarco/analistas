// La tabla con los partidos en juego contados con su marcador de ahora
// (prototipo: `table` y `liveTable` de `fb.js`): 3 puntos al que va ganando y
// 1 a cada uno si empatan; se reordena por puntos, diferencia de goles, goles
// a favor y el lugar que tenían.
import type { LeagueStanding, Match } from '../../../data/types';

export interface LiveRow {
  row: LeagueStanding;
  /** Lugar con el marcador de ahora. */
  position: number;
  /** Lugar que tenía antes de los partidos en juego. */
  before: number;
  /** Puntos que suma hoy con el marcador de ahora (solo quien está jugando). */
  livePoints: number | null;
  points: number;
  played: number;
  goalsFor: number;
  goalsAgainst: number;
  /** A qué clasifica ese lugar: 1, 2, 3 (según aparecen en la tabla) o `r` de descenso. */
  zone: 1 | 2 | 3 | 'r' | null;
}

/** La zona de cada lugar, de arriba abajo: cada destino distinto toma el siguiente color; el descenso, el suyo. */
export function zonesOf(rows: LeagueStanding[]): Array<LiveRow['zone']> {
  const seen: string[] = [];
  return rows.map(r => {
    const d = (r.description ?? '').trim();
    if (!d) return null;
    if (/relegation/i.test(d)) return 'r';
    let i = seen.indexOf(d);
    if (i < 0) { seen.push(d); i = seen.length - 1; }
    return (Math.min(i, 2) + 1) as 1 | 2 | 3;
  });
}

/**
 * La tabla del grupo de este partido con los partidos en juego ya contados, o
 * `null` si el partido no mueve ninguna tabla (los dos equipos deben estar en
 * la misma).
 */
export function liveTable(standings: LeagueStanding[], match: Match, others: Match[]): LiveRow[] | null {
  const home = standings.find(r => String(r.team.id) === String(match.homeTeam.id));
  const away = standings.find(r => String(r.team.id) === String(match.awayTeam.id));
  if (!home || !away || (home.groupId ?? null) !== (away.groupId ?? null)) return null;

  const base = standings.filter(r => (r.groupId ?? null) === (home.groupId ?? null)).sort((a, b) => a.position - b.position);
  const zones = zonesOf(base);
  const rows: LiveRow[] = base.map((r, i) => ({
    row: r, position: i + 1, before: i + 1, livePoints: null, points: r.points, played: r.played,
    goalsFor: r.goalsFor, goalsAgainst: r.goalsAgainst, zone: null,
  }));
  const by = (id: string) => rows.find(r => String(r.row.team.id) === String(id));

  const seen = new Set<string>();
  for (const g of [match, ...others]) {
    if (seen.has(String(g.id))) continue;
    seen.add(String(g.id));
    const H = by(g.homeTeam.id);
    const A = by(g.awayTeam.id);
    if (!H || !A) continue;
    const a = g.homeScore ?? 0;
    const b = g.awayScore ?? 0;
    for (const [r, f, c] of [[H, a, b], [A, b, a]] as const) {
      const p = f > c ? 3 : f === c ? 1 : 0;
      r.points += p;
      r.played += 1;
      r.goalsFor += f;
      r.goalsAgainst += c;
      r.livePoints = p;
    }
  }

  rows.sort((x, y) =>
    y.points - x.points ||
    (y.goalsFor - y.goalsAgainst) - (x.goalsFor - x.goalsAgainst) ||
    y.goalsFor - x.goalsFor ||
    x.before - y.before);
  rows.forEach((r, i) => { r.position = i + 1; r.zone = zones[i]; });
  return rows;
}
