/**
 * shared/baseball/teams.ts
 *
 * Our own team tables (the provider only gives a short name without accents: «Mexico», «Jalisco», «Laguna»).
 * Copied from the prototype (docs/prototipos/f1/bb_prep.py: MLB, LMB, LMBC, MLBDIV, NOLOGO, ALIAS;
 * bb_live_prep.py: TEAMS of the LMP). Reviewed every year. Dependency-free (shared with the app).
 *
 * Charros de Jalisco is one club in two leagues: profile 303 in the LMB and 100303 in the LMP (`club: '303'`), so
 * following it once covers both (topics and Live Activities use the club id).
 */

import { BB_CLUB, type BbLg } from './model';

export interface BbTeamInfo {
  name: string;
  short: string;
  code: string;
  color: string;
  color2: string;
  city: string;
  venue: string;
  /** MLB: «LA» / «LN» and «Este» / «Central» / «Oeste». LMB: zone «Norte» / «Sur». LMP: none. */
  conf: string;
  div: string;
  noLogo?: true;
  /** All-Star selections (not a real team: out of the standings). */
  allStar?: true;
  /** Second-league profile of a club (the club's id). */
  club?: string;
}

type Row = [string, string, string, string, string, string, string, string, string];
const t = (r: Row, extra: Partial<BbTeamInfo> = {}): BbTeamInfo => ({
  name: r[0], short: r[1], code: r[2], color: r[3], color2: r[4], venue: r[5], city: r[6], conf: r[7], div: r[8], ...extra,
});

/** MLB by provider id. */
export const MLB_TEAMS: Record<string, BbTeamInfo> = {
  '2': t(['Arizona Diamondbacks', 'Diamondbacks', 'ARI', '#A71930', '#30CED8', 'Chase Field', 'Phoenix', 'LN', 'Oeste']),
  '963': t(['Athletics', 'Athletics', 'ATH', '#006B3F', '#EFB21E', 'Sutter Health Park', 'West Sacramento', 'LA', 'Oeste']),
  '3': t(['Atlanta Braves', 'Braves', 'ATL', '#CE1141', '#13274F', 'Truist Park', 'Atlanta', 'LN', 'Este']),
  '4': t(['Baltimore Orioles', 'Orioles', 'BAL', '#DF4601', '#27251F', 'Oriole Park at Camden Yards', 'Baltimore', 'LA', 'Este']),
  '5': t(['Boston Red Sox', 'Red Sox', 'BOS', '#BD3039', '#0C2340', 'Fenway Park', 'Boston', 'LA', 'Este']),
  '6': t(['Chicago Cubs', 'Cubs', 'CHC', '#0E3386', '#CC3433', 'Wrigley Field', 'Chicago', 'LN', 'Central']),
  '7': t(['Chicago White Sox', 'White Sox', 'CWS', '#4A4F57', '#C4CED4', 'Rate Field', 'Chicago', 'LA', 'Central']),
  '8': t(['Cincinnati Reds', 'Reds', 'CIN', '#C6011F', '#27251F', 'Great American Ball Park', 'Cincinnati', 'LN', 'Central']),
  '9': t(['Cleveland Guardians', 'Guardians', 'CLE', '#00385D', '#E50022', 'Progressive Field', 'Cleveland', 'LA', 'Central']),
  '10': t(['Colorado Rockies', 'Rockies', 'COL', '#4B3F9E', '#C4CED4', 'Coors Field', 'Denver', 'LN', 'Oeste']),
  '12': t(['Detroit Tigers', 'Tigers', 'DET', '#0C2340', '#FA4616', 'Comerica Park', 'Detroit', 'LA', 'Central']),
  '15': t(['Houston Astros', 'Astros', 'HOU', '#EB6E1F', '#002D62', 'Daikin Park', 'Houston', 'LA', 'Oeste']),
  '16': t(['Kansas City Royals', 'Royals', 'KC', '#004687', '#BD9B60', 'Kauffman Stadium', 'Kansas City', 'LA', 'Central']),
  '17': t(['Los Angeles Angels', 'Angels', 'LAA', '#BA0021', '#003263', 'Angel Stadium', 'Anaheim', 'LA', 'Oeste']),
  '18': t(['Los Angeles Dodgers', 'Dodgers', 'LAD', '#005A9C', '#EF3E42', 'Dodger Stadium', 'Los Ángeles', 'LN', 'Oeste']),
  '19': t(['Miami Marlins', 'Marlins', 'MIA', '#00A3E0', '#EF3340', 'loanDepot park', 'Miami', 'LN', 'Este']),
  '20': t(['Milwaukee Brewers', 'Brewers', 'MIL', '#12284B', '#FFC52F', 'American Family Field', 'Milwaukee', 'LN', 'Central']),
  '22': t(['Minnesota Twins', 'Twins', 'MIN', '#002B5C', '#D31145', 'Target Field', 'Mineápolis', 'LA', 'Central']),
  '24': t(['New York Mets', 'Mets', 'NYM', '#FF5910', '#002D72', 'Citi Field', 'Nueva York', 'LN', 'Este']),
  '25': t(['New York Yankees', 'Yankees', 'NYY', '#0C2340', '#C4CED4', 'Yankee Stadium', 'Nueva York', 'LA', 'Este']),
  '27': t(['Philadelphia Phillies', 'Phillies', 'PHI', '#E81828', '#002D72', 'Citizens Bank Park', 'Filadelfia', 'LN', 'Este']),
  '28': t(['Pittsburgh Pirates', 'Pirates', 'PIT', '#FDB827', '#27251F', 'PNC Park', 'Pittsburgh', 'LN', 'Central']),
  '30': t(['San Diego Padres', 'Padres', 'SD', '#7A5A3C', '#FFC425', 'Petco Park', 'San Diego', 'LN', 'Oeste']),
  '31': t(['San Francisco Giants', 'Giants', 'SF', '#FD5A1E', '#27251F', 'Oracle Park', 'San Francisco', 'LN', 'Oeste']),
  '32': t(['Seattle Mariners', 'Mariners', 'SEA', '#005C5C', '#0C2C56', 'T-Mobile Park', 'Seattle', 'LA', 'Oeste']),
  '33': t(['St. Louis Cardinals', 'Cardinals', 'STL', '#C41E3A', '#0C2340', 'Busch Stadium', 'San Luis', 'LN', 'Central']),
  '34': t(['Tampa Bay Rays', 'Rays', 'TB', '#8FBCE6', '#092C5C', 'Tropicana Field', 'St. Petersburg', 'LA', 'Este']),
  '35': t(['Texas Rangers', 'Rangers', 'TEX', '#003278', '#C0111F', 'Globe Life Field', 'Arlington', 'LA', 'Oeste']),
  '36': t(['Toronto Blue Jays', 'Blue Jays', 'TOR', '#134A8E', '#E8291C', 'Rogers Centre', 'Toronto', 'LA', 'Este']),
  '37': t(['Washington Nationals', 'Nationals', 'WSH', '#AB0003', '#14225A', 'Nationals Park', 'Washington', 'LN', 'Este']),
  '1': t(['American League', 'Liga Americana', 'LA', '#BF0D3E', '#041E42', '', '', '', ''], { allStar: true }),
  '23': t(['National League', 'Liga Nacional', 'LN', '#041E42', '#BF0D3E', '', '', '', ''], { allStar: true }),
};

/** LMB by provider id (colors are approximate, to tell teams apart in charts). */
export const LMB_TEAMS: Record<string, BbTeamInfo> = {
  '281': t(['Rieleros de Aguascalientes', 'Rieleros', 'AGS', '#14306B', '#B91C1C', '', 'Aguascalientes', 'Norte', '']),
  '844': t(['Bravos de León', 'Bravos', 'LEO', '#9F1D35', '#1E3A8A', '', 'León', 'Sur', ''], { noLogo: true }),
  '933': t(['Caliente de Durango', 'Caliente', 'DUR', '#DC2626', '#111827', '', 'Durango', 'Norte', ''], { noLogo: true }),
  '282': t(['Piratas de Campeche', 'Piratas', 'CAM', '#D81E1E', '#111827', '', 'Campeche', 'Sur', '']),
  '809': t(['Dorados de Chihuahua', 'Dorados', 'CHI', '#B8922E', '#5B2A86', '', 'Chihuahua', 'Norte', '']),
  '283': t(['Tecolotes de los Dos Laredos', 'Tecolotes', 'LAR', '#17264D', '#C8102E', '', 'Nuevo Laredo', 'Norte', '']),
  '303': t(['Charros de Jalisco', 'Charros', 'JAL', '#0E469A', '#D4A017', '', 'Zapopan', 'Norte', '']),
  '285': t(['Algodoneros de Unión Laguna', 'Algodoneros', 'LAG', '#6B1E2E', '#C9A227', '', 'Torreón', 'Norte', '']),
  '287': t(['Diablos Rojos del México', 'Diablos Rojos', 'MEX', '#C8102E', '#111827', '', 'Ciudad de México', 'Sur', ''], { noLogo: true }),
  '288': t(['Acereros de Monclova', 'Acereros', 'MVA', '#D11F2D', '#8A8D8F', '', 'Monclova', 'Norte', '']),
  '289': t(['Sultanes de Monterrey', 'Sultanes', 'MTY', '#2A2A7E', '#D22A2A', '', 'Monterrey', 'Norte', '']),
  '291': t(['Guerreros de Oaxaca', 'Guerreros', 'OAX', '#C2410C', '#111827', '', 'Oaxaca', 'Sur', ''], { noLogo: true }),
  '292': t(['Pericos de Puebla', 'Pericos', 'PUE', '#0B6B3A', '#F2C200', '', 'Puebla', 'Sur', '']),
  '914': t(['Conspiradores de Querétaro', 'Conspiradores', 'QRO', '#6D28D9', '#111827', '', 'Querétaro', 'Sur', ''], { noLogo: true }),
  '293': t(['Tigres de Quintana Roo', 'Tigres', 'QR', '#1B1464', '#E8531D', '', 'Cancún', 'Sur', '']),
  '294': t(['Saraperos de Saltillo', 'Saraperos', 'SAL', '#0E6B62', '#C9A227', '', 'Saltillo', 'Norte', '']),
  '296': t(['Olmecas de Tabasco', 'Olmecas', 'TAB', '#2E7D5B', '#7E0E0E', '', 'Villahermosa', 'Sur', '']),
  '297': t(['Toros de Tijuana', 'Toros', 'TIJ', '#B62A2A', '#111827', '', 'Tijuana', 'Norte', '']),
  '457': t(['El Águila de Veracruz', 'El Águila', 'VER', '#C8102E', '#111827', '', 'Veracruz', 'Sur', '']),
  '298': t(['Leones de Yucatán', 'Leones', 'YUC', '#0E5A2A', '#EE620E', '', 'Mérida', 'Sur', '']),
  '1014': t(['Estrellas de la LMB', 'Estrellas LMB', 'LMB', '#0F766E', '#94A3B8', '', '', '', ''], { allStar: true }),
};

/** LMP by profile id (prototype bb_prep.py › LMP: name, nickname, code, city, official stadium without sponsor, colors).
 *  Charros de Jalisco also plays in the LMB, so its LMP profile is 100303 (provider id + BB_CLUB), club 303. */
export const LMP_TEAMS: Record<string, BbTeamInfo> = {
  '299': t(['Águilas de Mexicali', 'Águilas', 'MXL', '#B5121B', '#111827', 'El Nido de los Águilas', 'Mexicali', '', '']),
  '300': t(['Algodoneros de Guasave', 'Algodoneros', 'GSV', '#1D4F91', '#C9A227', 'Estadio Francisco Carranza Limón', 'Guasave', '', '']),
  '301': t(['Cañeros de Los Mochis', 'Cañeros', 'MOC', '#0B7A3B', '#F2C200', 'Estadio Emilio Ibarra Almada', 'Los Mochis', '', '']),
  '302': t(['Naranjeros de Hermosillo', 'Naranjeros', 'HMO', '#F26B21', '#111827', 'Estadio Fernando Valenzuela', 'Hermosillo', '', '']),
  '100303': t(['Charros de Jalisco', 'Charros', 'JAL', '#0E469A', '#D4A017', 'Estadio Panamericano', 'Zapopan', '', ''], { club: '303' }),
  '304': t(['Mayos de Navojoa', 'Mayos', 'NAV', '#D62828', '#1E3A8A', 'Estadio Manuel «Ciclón» Echeverría', 'Navojoa', '', '']),
  '305': t(['Venados de Mazatlán', 'Venados', 'MZT', '#C8102E', '#111827', 'Estadio Teodoro Mariscal', 'Mazatlán', '', '']),
  '306': t(['Tomateros de Culiacán', 'Tomateros', 'CUL', '#7A1F2B', '#C9A227', 'Estadio Tomateros', 'Culiacán', '', '']),
  '307': t(['Yaquis de Obregón', 'Yaquis', 'OBR', '#0B3D91', '#D62828', 'Estadio Yaquis', 'Ciudad Obregón', '', '']),
  '1012': t(['Jaguares de Nayarit', 'Jaguares', 'NAY', '#C99700', '#111827', 'Estadio Coloso del Pacífico', 'Tepic', '', '']),
};

/** LMP: same franchise under another provider id (2025-26: the Navojoa franchise played as «Tucson», 1013). */
export const LMP_ALIAS: Record<string, string> = { '1013': '304' };

/** Profile id of a provider team in a league: aliases, then the second-league profile (LMP Charros → 100303). */
export function bbProfileId(lg: BbLg, providerId: string): string {
  if (lg !== 'lmp') return BB_ALIAS[providerId] ?? providerId;
  const id = LMP_ALIAS[providerId] ?? providerId;
  return LMB_TEAMS[id] ? String(Number(id) + BB_CLUB) : id;
}

/** Same team under another id in older seasons (Oakland Athletics, Generales de Durango, Bravos de León). */
export const BB_ALIAS: Record<string, string> = { '26': '963', '284': '933', '286': '844' };

export function bbTeamTable(lg: BbLg): Record<string, BbTeamInfo> {
  return lg === 'lmb' ? LMB_TEAMS : lg === 'lmp' ? LMP_TEAMS : MLB_TEAMS;
}

/** Our row for a team (provider or profile id), or a neutral one built from the provider's name. */
export function bbTeamInfo(lg: BbLg, id: string, providerName = ''): BbTeamInfo {
  const table = bbTeamTable(lg);
  const own = table[id] ?? table[lg === 'lmp' ? bbProfileId(lg, id) : BB_ALIAS[id] ?? id];
  if (own) return own;
  const code = providerName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || '???';
  return { name: providerName, short: providerName, code, color: '#64748b', color2: '#94A3B8', city: '', venue: '', conf: '', div: '' };
}

/** MLB divisions in table order. */
export const MLB_DIVISIONS: Array<[string, string]> = [
  ['LA', 'Este'], ['LA', 'Central'], ['LA', 'Oeste'], ['LN', 'Este'], ['LN', 'Central'], ['LN', 'Oeste'],
];
