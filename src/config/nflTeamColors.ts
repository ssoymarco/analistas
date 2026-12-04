// Colores de cada equipo de la NFL, copiados del prototipo (`T[id].c` y `.c2` de
// `docs/prototipos/f1/proto/nfl.json`): principal y alterno por id del equipo. El servidor
// no trae colores (docs/NFL_SERVIDOR.md).
//
// Archivo generado a partir del prototipo; no se edita a mano.

/** Principal y alterno por id del equipo («31» → Rams). */
export const NFL_TEAM_COLORS: Record<string, readonly [string, string]> = {
  '1': ['#A5ACAF', '#6B7280'], // LV
  '2': ['#0A8FA3', '#D7A22A'], // JAX
  '3': ['#C60C30', '#3A5A9B'], // NE
  '4': ['#2253C4', '#A71930'], // NYG
  '5': ['#6A4FC9', '#B8962E'], // BAL
  '6': ['#4B92DB', '#C8102E'], // TEN
  '7': ['#0076B6', '#B0B7BC'], // DET
  '8': ['#C2203A', '#A5ACAF'], // ATL
  '9': ['#F0582A', '#8B5A2B'], // CLE
  '10': ['#FB4F14', '#A1A1A4'], // CIN
  '11': ['#B02A4C', '#FFB612'], // ARI
  '12': ['#11808A', '#A5ACAF'], // PHI
  '13': ['#1F8A5B', '#A5ACAF'], // NYJ
  '14': ['#C62828', '#B3995D'], // SF
  '15': ['#2E7D4F', '#FFB612'], // GB
  '16': ['#E0561B', '#3A5A9B'], // CHI
  '17': ['#E31837', '#FFB81C'], // KC
  '18': ['#9A2D3F', '#FFB612'], // WAS
  '19': ['#0085CA', '#A5ACAF'], // CAR
  '20': ['#1D5FD6', '#C60C30'], // BUF
  '21': ['#2A6FD0', '#A2AAAD'], // IND
  '22': ['#FFB612', '#A5ACAF'], // PIT
  '23': ['#69BE28', '#3A6FB0'], // SEA
  '24': ['#D50A0A', '#9C8F82'], // TB
  '25': ['#008E97', '#FC4C02'], // MIA
  '26': ['#B5273C', '#3A5A9B'], // HOU
  '27': ['#C9B27F', '#8A7B55'], // NO
  '28': ['#FB4F14', '#2E5DAA'], // DEN
  '29': ['#3B6FD4', '#869397'], // DAL
  '30': ['#0080C6', '#FFC20E'], // LAC
  '31': ['#2A5BD7', '#FFD100'], // LAR
  '32': ['#6F3FC0', '#FFC62F'], // MIN
};

export const NFL_DEFAULT_COLOR = '#64748b';

const rgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

/** Dos colores demasiado parecidos para distinguir a los equipos (distancia menor a 110). */
export function nflNear(a: string, b: string): boolean {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110;
}

/** Brillo percibido (0–1): sobre un color de más de .62 el texto va oscuro. */
export function nflLum(hex: string): number {
  const [r, g, b] = rgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** Color principal de un equipo. */
export function nflTeamColor(teamId: string): string {
  return NFL_TEAM_COLORS[teamId]?.[0] ?? NFL_DEFAULT_COLOR;
}

/**
 * Los colores de un partido: el del visitante (izquierda) y el del local (derecha).
 * Si se parecen demasiado, el local pasa a su alterno o, si también se parece, a gris
 * (`cols()` del prototipo).
 */
export function nflPairColors(awayId: string, homeId: string): [string, string] {
  const a = nflTeamColor(awayId);
  let b = nflTeamColor(homeId);
  const alt = NFL_TEAM_COLORS[homeId]?.[1] ?? NFL_DEFAULT_COLOR;
  if (nflNear(a, b)) b = nflNear(a, alt) ? '#94a3b8' : alt;
  return [a, b];
}
