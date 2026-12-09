// Cálculos del perfil de liga, como en el prototipo (docs/prototipos/f1/fbp.js):
// las rondas de la temporada en orden, la ronda «en curso» y la evolución de la
// tabla jornada a jornada (`evo`), todo a partir de los partidos de la temporada.
import { TEAM_KIT_COLORS } from '../../../config/teamKitColors';
import { DEFAULT_HOME, teamColor } from '../../../utils/teamColors';
import { parseRound } from '../../../services/football/rounds';
import type { Match } from '../../../data/types';

/** Color principal de un equipo (`T(id).c[0]` del prototipo). */
export function kitColor(teamId: string | number, shortName?: string): string {
  return TEAM_KIT_COLORS[Number(teamId)]?.[0] ?? teamColor(shortName) ?? DEFAULT_HOME;
}

/** ¿Se jugó (o se está jugando) y tiene marcador? */
export const played = (m: Match) => (m.status === 'finished' && m.stateId === undefined) || m.status === 'live' || m.status === 'interrupted';
const finished = (m: Match) => m.status === 'finished' && m.stateId === undefined;

// ── Rondas ───────────────────────────────────────────────────────────────────

export interface SeasonRound {
  /** Etiqueta del proveedor («Regular Season - 15», «Apertura - Quarter-finals»). */
  label: string;
  matches: Match[];
}

const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1];

/**
 * Las rondas de la temporada, ordenadas por la fecha en que se juega la mayoría
 * de sus partidos (hay partidos adelantados), y cuál es la que está en curso.
 */
export function seasonRounds(matches: Match[], nowSec = Date.now() / 1000): { rounds: SeasonRound[]; current: number } {
  const by = new Map<string, Match[]>();
  for (const m of matches) {
    const label = m.roundLabel ?? '';
    if (!by.has(label)) by.set(label, []);
    by.get(label)!.push(m);
  }
  const med = new Map<string, number>();
  for (const [label, list] of by) med.set(label, median(list.map(m => m.timestamp ?? 0)));
  const rounds = [...by.entries()]
    .sort((a, b) => med.get(a[0])! - med.get(b[0])!)
    .map(([label, list]) => ({ label, matches: [...list].sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0)) }));
  let current = rounds.length - 1;
  for (let i = 0; i < rounds.length; i++) {
    if (med.get(rounds[i].label)! > nowSec - 2 * 86400) { current = i; break; }
  }
  return { rounds, current };
}

/** ¿La temporada tiene más de un torneo (Apertura y Clausura)? Entonces la ronda lleva su nombre delante. */
export function seasonPhases(matches: Match[]): string[] {
  const phases: string[] = [];
  for (const m of matches) {
    const p = parseRound(m.roundLabel).phase;
    if (p && !phases.includes(p)) phases.push(p);
  }
  return phases;
}

// ── Evolución en la tabla ────────────────────────────────────────────────────

export interface Evolution {
  /** Números de jornada con partidos terminados, en orden. */
  rounds: number[];
  /** Lugar de cada equipo después de cada jornada. */
  pos: Record<string, number[]>;
  /** Cuántos equipos hay. */
  n: number;
}

/**
 * El lugar de cada equipo después de cada jornada, calculado con los resultados
 * (puntos, diferencia de goles y goles a favor). Solo cuenta la fase de liga; en
 * una temporada con dos torneos, el más reciente.
 */
export function evolution(matches: Match[]): Evolution {
  let gs = matches
    .map(m => ({ m, r: parseRound(m.roundLabel) }))
    .filter(x => x.r.kind === 'league' && x.r.number !== null && finished(x.m));
  const phases = [...new Set(gs.map(x => x.r.phase))];
  if (phases.length > 1) {
    const latest = (p: string) => Math.max(...gs.filter(x => x.r.phase === p).map(x => x.m.timestamp ?? 0));
    const chosen = phases.reduce((a, b) => (latest(b) > latest(a) ? b : a));
    gs = gs.filter(x => x.r.phase === chosen);
  }
  const rounds = [...new Set(gs.map(x => x.r.number as number))].sort((a, b) => a - b);
  const ids = new Set<string>();
  for (const { m } of gs) { ids.add(m.homeTeam.id); ids.add(m.awayTeam.id); }
  const tb: Record<string, [number, number, number]> = {};
  const pos: Record<string, number[]> = {};
  for (const id of ids) { tb[id] = [0, 0, 0]; pos[id] = []; }
  for (const r of rounds) {
    for (const { m, r: info } of gs) {
      if (info.number !== r) continue;
      const a = m.homeScore, b = m.awayScore;
      const H = tb[m.homeTeam.id], A = tb[m.awayTeam.id];
      H[0] += a > b ? 3 : a === b ? 1 : 0;
      A[0] += b > a ? 3 : a === b ? 1 : 0;
      H[1] += a - b; A[1] += b - a;
      H[2] += a; A[2] += b;
    }
    [...ids]
      .sort((x, y) => tb[y][0] - tb[x][0] || tb[y][1] - tb[x][1] || tb[y][2] - tb[x][2])
      .forEach((id, i) => pos[id].push(i + 1));
  }
  return { rounds, pos, n: ids.size };
}
