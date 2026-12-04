// Los dos colores de un partido (local y visitante), como en el prototipo
// (`cols` y `pair` de `fb.js`): el color principal de cada equipo; si los dos
// se parecen, el visitante usa su color alterno (o gris si tampoco sirve).
// Se mezclan un poco con el color del texto para que se lean igual de bien en
// tema claro y oscuro.
import { TEAM_KIT_COLORS } from '../config/teamKitColors';
import { DEFAULT_AWAY, DEFAULT_HOME, teamColor } from './teamColors';
import type { Match, Team } from '../data/types';

export interface MatchColors {
  home: string;
  away: string;
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

const near = (a: string, b: string) => {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110;
};

/** `color-mix(in srgb, c 86%, t1)` del prototipo. */
function mix(c: string, t1: string): string {
  const a = rgb(c);
  const b = rgb(t1);
  const ch = (i: number) => Math.round(a[i] * 0.86 + b[i] * 0.14);
  return `rgb(${ch(0)},${ch(1)},${ch(2)})`;
}

/** Principal y alterno de un equipo: su tabla por id, las selecciones por código, o el par por defecto. */
function kit(team: Team, fallback: string): readonly [string, string] {
  const byId = TEAM_KIT_COLORS[Number(team.id)];
  if (byId) return byId;
  const national = teamColor(team.shortName);
  return [national ?? fallback, '#94a3b8'];
}

/** Colores sin mezclar (para dibujos que ya llevan su propio contraste). */
export function rawMatchColors(match: Pick<Match, 'homeTeam' | 'awayTeam'>): MatchColors {
  const a = kit(match.homeTeam, DEFAULT_HOME)[0];
  const away = kit(match.awayTeam, DEFAULT_AWAY);
  let b = away[0];
  if (near(a, b)) b = near(a, away[1]) ? '#94a3b8' : away[1];
  return { home: a, away: b };
}

/** Colores del partido listos para pintar sobre la tarjeta (`--home` y `--away` del prototipo). */
export function matchColors(match: Pick<Match, 'homeTeam' | 'awayTeam'>, t1: string): MatchColors {
  const raw = rawMatchColors(match);
  return { home: mix(raw.home, t1), away: mix(raw.away, t1) };
}
