// La tabla con el partido en juego: cuenta el marcador de ahora (3 puntos al
// que va ganando, 1 a cada uno si empatan) y reacomoda los lugares, igual que
// `table()` del prototipo. El color de zona se queda con el LUGAR, no con el equipo.
import type { LeagueStanding } from '../../../../data/types';
import { zoneOf, type Zone } from './zones';

export interface StandRow {
  standing: LeagueStanding;
  zone: Zone;
  /** Puntos que suma con el marcador de ahora (solo los dos equipos del partido en vivo). */
  livePts?: number;
  /** Lugares que sube (+) o baja (−) respecto a la tabla sin el partido. */
  move?: number;
}

export const plainRows = (rows: LeagueStanding[]): StandRow[] => rows.map(standing => ({ standing, zone: zoneOf(standing.description, rows) }));

/** Un partido en juego que cuenta para la tabla. */
export interface LiveGame { homeId: string; awayId: string; home: number; away: number }

export function projectRows(rows: LeagueStanding[], games: LiveGame[]): StandRow[] {
  const zones = rows.map(r => zoneOf(r.description, rows));
  const next = rows.map(r => ({ standing: { ...r }, livePts: undefined as number | undefined, from: r.position }));
  const by = (id: string) => next.find(x => x.standing.team.id === id);
  let touched = false;
  for (const g of games) {
    const H = by(g.homeId);
    const A = by(g.awayId);
    if (!H || !A) continue;          // los dos tienen que estar en esta tabla
    touched = true;
    for (const [x, gf, ga] of [[H, g.home, g.away], [A, g.away, g.home]] as const) {
      const pts = gf > ga ? 3 : gf === ga ? 1 : 0;
      const r = x.standing;
      r.points += pts;
      r.played += 1;
      if (pts === 3) r.won += 1; else if (pts === 1) r.drawn += 1; else r.lost += 1;
      r.goalsFor += gf;
      r.goalsAgainst += ga;
      r.goalDifference = r.goalsFor - r.goalsAgainst;
      x.livePts = pts;
    }
  }
  if (!touched) return plainRows(rows);
  next.sort((a, b) =>
    b.standing.points - a.standing.points
    || b.standing.goalDifference - a.standing.goalDifference
    || b.standing.goalsFor - a.standing.goalsFor
    || a.from - b.from,
  );
  return next.map((x, i) => {
    const position = i + 1;
    return {
      standing: { ...x.standing, position },
      zone: zones[i],
      livePts: x.livePts,
      move: x.livePts != null ? x.from - position : undefined,
    };
  });
}
