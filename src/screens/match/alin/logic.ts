// Cuentas de la pestaña Alineaciones, tal como las hace el prototipo
// (`pitch`, `pshort`, `rtCls` y `paneAlin` de `fb.js`).
import { TEAM_KIT_COLORS } from '../../../config/teamKitColors';
import { DEFAULT_AWAY, DEFAULT_HOME, teamColor } from '../../../utils/teamColors';
import type { LineupPlayer, MatchEvent, MatchLineup, Team } from '../../../data/types';

/** Color de la calificación: 8+ destacado, 7 bien, 6 regular, menos flojo. */
export const RATING_COLORS = { a: '#059669', b: '#2563eb', c: '#b45309', d: '#b91c1c' } as const;
export type RatingClass = keyof typeof RATING_COLORS;

export const ratingClass = (v: number): RatingClass => (v >= 8 ? 'a' : v >= 7 ? 'b' : v >= 6 ? 'c' : 'd');

/** El color propio de cada equipo en la cancha (sin corregir si se parecen: cada mitad es de un equipo). */
export function pitchColor(team: Team, isHome: boolean): string {
  return TEAM_KIT_COLORS[Number(team.id)]?.[0] ?? teamColor(team.shortName) ?? (isHome ? DEFAULT_HOME : DEFAULT_AWAY);
}

/** Número oscuro sobre colores claros y blanco sobre los demás. */
export function numberColor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '#fff';
  const n = parseInt(m[1], 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.62 ? '#111' : '#fff';
}

const PARTICLE = /^(de|del|da|dos|di|van|von|der|den|ten|el|al|la|le|mac|mc|st\.?)$/i;
const SUFFIX = /^(j[\u00fau]nior|jr\.?|neto|filho)$/i;

/** Nombre corto bajo la ficha: el apellido («K. De Bruyne» → «De Bruyne», «Vinícius Júnior» → «Vinícius»). */
export function shortPlayerName(name: string): string {
  const n = name.replace(/^[A-Z\u00c1\u00c9\u00cd\u00d3\u00da]\. ?/, '').trim();
  const w = n.split(/\s+/);
  if (w.length < 2 || n.length <= 9) return n;
  if (SUFFIX.test(w[w.length - 1])) return w[0];
  const last = w[w.length - 1];
  const prev = w[w.length - 2];
  return PARTICLE.test(prev) ? `${prev} ${last}` : last;
}

export interface PitchSpot {
  player: LineupPlayer;
  /** Posición del centro de la ficha, en porcentaje de la cancha. */
  left: number;
  top: number;
  /** Jugadores en su línea (con 4 o 5 la ficha es más angosta). */
  n: number;
}

/** Dónde va cada titular: filas por línea de la formación, el local arriba y el visitante abajo.
 *  Con 4 o 5 en una línea se reparten a todo el ancho (`pitch` de `fb.js`). */
export function pitchSpots(starters: LineupPlayer[], isAway: boolean): PitchSpot[] {
  const rows = new Map<number, LineupPlayer[]>();
  for (const p of starters) {
    const r = p.formationRow ?? 1;
    if (!rows.has(r)) rows.set(r, []);
    rows.get(r)!.push(p);
  }
  const nR = Math.max(1, ...rows.keys());
  const step = (nR > 5 ? 41 : 39.5) / Math.max(nR - 1, 1);
  const out: PitchSpot[] = [];
  for (const [r, list] of [...rows.entries()].sort(([a], [b]) => a - b)) {
    const qs = [...list].sort((a, b) => (a.formationCol ?? 0) - (b.formationCol ?? 0));
    const n = qs.length;
    qs.forEach((player, i) => {
      const y0 = 5.5 + (r - 1) * step;
      const x = n >= 5 ? 89 - (i * 78) / (n - 1) : n === 4 ? 86 - i * 24 : ((n - i) * 100) / (n + 1);
      out.push({ player, left: isAway ? 100 - x : x, top: isAway ? 100 - y0 : y0, n });
    });
  }
  return out;
}

/** Calificación promedio del equipo, contando a los que entraron. */
export function avgRating(l: MatchLineup): number | null {
  const v = [...l.starters, ...l.bench].map(p => p.rating).filter((x): x is number => !!x);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

/** La Figura: el mejor calificado del partido. */
export function bestPlayerId(lineups: MatchLineup[]): string | null {
  let best: LineupPlayer | null = null;
  for (const l of lineups) for (const p of [...l.starters, ...l.bench]) if (p.rating && (!best || p.rating > (best.rating ?? 0))) best = p;
  return best ? best.id : null;
}

/** Un decimal, como el prototipo (`f1`). */
export const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

/** Sin formación (o con titulares sin lugar en ella) no hay dónde poner a cada uno: van en lista. */
export function hasNoGrid(lineups: MatchLineup[]): boolean {
  return lineups.some(l => !l.formation || l.formation === '?' || l.starters.some(p => !p.formationRow));
}

/** Minuto en que entró cada suplente (por nombre, como llega en los cambios). */
export function enteredAt(events: MatchEvent[], side: 'home' | 'away'): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of events) if (e.type === 'sub' && e.team === side && e.player) m.set(e.player, e.minute);
  return m;
}

/** Titulares por línea para la lista sin formación. */
export const LINE_GROUPS = [
  { code: 'POR', key: 'goalkeeper' },
  { code: 'DEF', key: 'defenders' },
  { code: 'MED', key: 'midfielders' },
  { code: 'DEL', key: 'forwards' },
] as const;
