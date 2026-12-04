// Colores de cada equipo de básquetbol, copiados del prototipo (`TC` de
// `docs/prototipos/multideporte/app.js`): principal y alterno por sigla, elegidos para
// leerse en oscuro y en claro. El servidor no trae colores (docs/NBA_SERVIDOR.md, sección 5).
//
// Archivo generado a partir del prototipo; no se edita a mano. Un equipo sin sigla en la
// tabla usa su color por id (`team_colors.json` del prototipo) y, si tampoco lo tiene, el
// gris por defecto.

/** Principal y alterno por sigla («LAL»). */
export const BK_TEAM_COLORS: Record<string, readonly [string, string]> = {
  ATL: ['#E03A3E', '#C1D32F'],
  BOS: ['#00A04E', '#BA9653'],
  BKN: ['#A1A1A4', '#6B7280'],
  CHA: ['#00A3B4', '#7B5CD6'],
  CHI: ['#CE1141', '#A1A1A4'],
  CLE: ['#B5294E', '#FDBB30'],
  DAL: ['#0077C8', '#B8C4CA'],
  DEN: ['#FEC524', '#4D90CD'],
  DET: ['#C8102E', '#1D6FE0'],
  GSW: ['#FFC72C', '#1D6FE0'],
  HOU: ['#CE1141', '#C4CED4'],
  IND: ['#FDBB30', '#3A66C8'],
  LAC: ['#2E6FD6', '#C8102E'],
  LAL: ['#FDB927', '#7B4FC9'],
  MEM: ['#5D76A9', '#F5B112'],
  MIA: ['#C8203A', '#F9A01B'],
  MIL: ['#1F9D55', '#EEE1C6'],
  MIN: ['#78BE20', '#3A8DDE'],
  NOP: ['#C9A45C', '#C8102E'],
  NYK: ['#F58426', '#1D6FE0'],
  OKC: ['#2F8FEA', '#EF3B24'],
  ORL: ['#0A84D6', '#C4CED4'],
  PHI: ['#1D6FE0', '#ED174C'],
  PHX: ['#E56020', '#7B4FC9'],
  POR: ['#E03A3E', '#C4CED4'],
  SAC: ['#7A4CC4', '#B8C4CA'],
  SAS: ['#C4CED4', '#8A8D8F'],
  TOR: ['#CE1141', '#B4975A'],
  UTA: ['#7B5CD6', '#F9A01B'],
  WAS: ['#E31837', '#3A66C8'],
};

/** Color de reserva por id del equipo (los mismos 30 de la NBA). */
export const BK_TEAM_COLOR_BY_ID: Record<string, string> = {
  '132': '#cc0c24',
  '133': '#0c8454',
  '134': '#64748b',
  '135': '#240c54',
  '136': '#cc243c',
  '137': '#6c243c',
  '138': '#0c6cb4',
  '139': '#fccc24',
  '140': '#cc0c24',
  '141': '#243c84',
  '142': '#cc2424',
  '143': '#fcb43c',
  '144': '#0c243c',
  '145': '#fcb424',
  '146': '#0c0c3c',
  '147': '#b43c3c',
  '148': '#0c3c24',
  '149': '#0c2454',
  '150': '#0c243c',
  '151': '#fc8424',
  '152': '#0c246c',
  '153': '#24549c',
  '154': '#0c6cb4',
  '155': '#fc9c24',
  '156': '#b40c24',
  '157': '#542484',
  '158': '#64748b',
  '159': '#b42424',
  '160': '#540c84',
  '161': '#0c2454',
};

/** Gris de un equipo sin color conocido. */
export const BK_DEFAULT_COLOR = '#64748b';

const rgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

/** Dos colores demasiado parecidos para distinguir a los equipos (distancia menor a 110). */
export function bkNear(a: string, b: string): boolean {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110;
}

/** Brillo percibido (0–1): sobre un color de más de .62 el texto va oscuro. */
export function bkLum(hex: string): number {
  const [r, g, b] = rgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** Color principal de un equipo. */
export function bkTeamColor(team: { id: string; code?: string | null }): string {
  return BK_TEAM_COLORS[team.code ?? '']?.[0] ?? BK_TEAM_COLOR_BY_ID[team.id] ?? BK_DEFAULT_COLOR;
}

/**
 * Los colores de un partido: el del equipo de la izquierda (el visitante) y el
 * de la derecha (el local). Si se parecen demasiado, el de la derecha pasa a su
 * alterno o, si también se parece, a gris (`colors()` del prototipo).
 */
export function bkPairColors(
  left: { id: string; code?: string | null },
  right: { id: string; code?: string | null },
): [string, string] {
  const a = bkTeamColor(left);
  const alt = BK_TEAM_COLORS[right.code ?? '']?.[1];
  let b = bkTeamColor(right);
  if (bkNear(a, b)) b = alt && !bkNear(a, alt) ? alt : '#94a3b8';
  return [a, b];
}
