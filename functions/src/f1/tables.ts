/**
 * f1/tables.ts
 *
 * Own tables that correct or complete what the provider sends, copied from the
 * prototype (docs/prototipos/f1/prep.py and f1h_prep.py). They are reviewed
 * once a year, before the first Grand Prix:
 *   - DRIVERS: name, short name, abbreviation and country (rookies arrive with
 *     wrong abbreviations: Lindblad «MUL», Colapinto «EMI», Bortoleto «NNO»…).
 *   - CAR_NUMBER: car numbers of the season (the provider keeps last year's:
 *     Verstappen still with the 1). Checked against the official timing.
 *   - BORN: birth date / place that arrive wrong.
 *   - TEAMS: short name and colour of the season.
 *   - GP: Spanish name, flag and city of each Grand Prix (provider competition id).
 *   - ERA: name and colour of each team by year (history: the provider gives
 *     today's name for every year — Toro Rosso 2015 comes as «Racing Bulls»).
 *   - NO_PHOTO: drivers without a real photo (the provider serves a generic one).
 */

export const DRIVERS: Record<number, [name: string, short: string, abbr: string, cc: string]> = {
  4: ['Fernando Alonso', 'Alonso', 'ALO', 'ES'], 5: ['Valtteri Bottas', 'Bottas', 'BOT', 'FI'], 6: ['Nico Hülkenberg', 'Hülkenberg', 'HUL', 'DE'],
  10: ['Sergio Pérez', 'Pérez', 'PER', 'MX'], 20: ['Lewis Hamilton', 'Hamilton', 'HAM', 'GB'], 24: ['Carlos Sainz', 'Sainz', 'SAI', 'ES'],
  25: ['Max Verstappen', 'Verstappen', 'VER', 'NL'], 28: ['Esteban Ocon', 'Ocon', 'OCO', 'FR'], 31: ['Lance Stroll', 'Stroll', 'STR', 'CA'],
  34: ['Charles Leclerc', 'Leclerc', 'LEC', 'MC'], 36: ['Pierre Gasly', 'Gasly', 'GAS', 'FR'], 49: ['Lando Norris', 'Norris', 'NOR', 'GB'],
  50: ['Alexander Albon', 'Albon', 'ALB', 'TH'], 51: ['George Russell', 'Russell', 'RUS', 'GB'], 82: ['Yuki Tsunoda', 'Tsunoda', 'TSU', 'JP'],
  89: ['Liam Lawson', 'Lawson', 'LAW', 'NZ'], 94: ['Jack Doohan', 'Doohan', 'DOO', 'AU'], 97: ['Oscar Piastri', 'Piastri', 'PIA', 'AU'],
  99: ['Frederik Vesti', 'Vesti', 'VES', 'DK'], 100: ['Isack Hadjar', 'Hadjar', 'HAD', 'FR'], 101: ['Oliver Bearman', 'Bearman', 'BEA', 'GB'],
  104: ['Ayumu Iwasa', 'Iwasa', 'IWA', 'JP'], 105: ['Franco Colapinto', 'Colapinto', 'COL', 'AR'], 106: ['Kimi Antonelli', 'Antonelli', 'ANT', 'IT'],
  108: ['Luke Browning', 'Browning', 'BRO', 'GB'], 109: ['Ryo Hirakawa', 'Hirakawa', 'HIR', 'JP'], 110: ['Gabriel Bortoleto', 'Bortoleto', 'BOR', 'BR'],
  111: ['Dino Beganovic', 'Beganovic', 'BEG', 'SE'], 114: ['Arvid Lindblad', 'Lindblad', 'LIN', 'GB'], 115: ['Paul Aron', 'Aron', 'ARO', 'EE'],
  117: ['Jak Crawford', 'Crawford', 'CRA', 'US'], 119: ['Leonardo Fornaroli', 'Fornaroli', 'FOR', 'IT'], 120: ['Colton Herta', 'Herta', 'HER', 'US'],
  123: ['Jak Crawford', 'Crawford', 'CRA', 'US'], 124: ['Nikola Tsolov', 'Tsolov', 'TSO', 'BG'], 125: ['Gabriele Minì', 'Minì', 'MIN', 'IT'],
  126: ['Freddie Slater', 'Slater', 'SLA', 'GB'], 127: ['Rafael Câmara', 'Câmara', 'CAM', 'BR'],
};

/** Season → driver id → car number. */
export const CAR_NUMBER: Record<number, Record<number, number>> = {
  2026: {
    82: 22, 109: 50, 127: 51, 49: 1, 25: 3, 106: 12, 51: 63, 20: 44, 34: 16, 97: 81, 100: 6, 89: 30, 114: 41, 36: 10, 105: 43,
    101: 87, 28: 31, 110: 5, 6: 27, 24: 55, 50: 23, 4: 14, 31: 18, 10: 11, 5: 77,
  },
};

export const BORN: Record<number, [date: string, place: string]> = {
  105: ['2003-05-27', 'Pilar, Argentina'], 110: ['2004-10-14', 'São Paulo, Brasil'], 114: ['2007-08-08', 'Londres, Reino Unido'],
};

/** Season → team id → [short name, colour]. */
export const TEAMS: Record<number, Record<number, [string, string]>> = {
  2026: {
    5: ['Mercedes', '#27F4D2'], 3: ['Ferrari', '#E8002D'], 1: ['Red Bull', '#3671C6'], 2: ['McLaren', '#FF8000'], 7: ['Racing Bulls', '#6692FF'],
    13: ['Alpine', '#FF87BC'], 14: ['Haas', '#B6BABD'], 20: ['Audi', '#FF4A1C'], 12: ['Williams', '#1868DB'], 17: ['Aston Martin', '#229971'],
    19: ['Cadillac', '#C9A227'],
  },
};

/** Team colour when a team has no row for the season. */
export const DEFAULT_TEAM_COLOR = '#64748b';

/** Provider competition id → [short name, flag, city]. */
export const GP: Record<number, [string, string, string]> = {
  1: ['Australia', '🇦🇺', 'Melbourne'], 2: ['Baréin', '🇧🇭', 'Sakhir'], 4: ['China', '🇨🇳', 'Shanghái'], 5: ['Países Bajos', '🇳🇱', 'Zandvoort'],
  6: ['España', '🇪🇸', 'Barcelona'], 7: ['Mónaco', '🇲🇨', 'Montecarlo'], 8: ['Azerbaiyán', '🇦🇿', 'Bakú'], 9: ['Canadá', '🇨🇦', 'Montreal'],
  10: ['Francia', '🇫🇷', 'Le Castellet'], 11: ['Austria', '🇦🇹', 'Spielberg'], 12: ['Gran Bretaña', '🇬🇧', 'Silverstone'],
  13: ['Alemania', '🇩🇪', 'Hockenheim'], 14: ['Hungría', '🇭🇺', 'Budapest'], 15: ['Bélgica', '🇧🇪', 'Spa-Francorchamps'],
  16: ['Italia', '🇮🇹', 'Monza'], 17: ['Singapur', '🇸🇬', 'Marina Bay'], 18: ['Rusia', '🇷🇺', 'Sochi'], 19: ['Japón', '🇯🇵', 'Suzuka'],
  20: ['Estados Unidos', '🇺🇸', 'Austin'], 21: ['México', '🇲🇽', 'Ciudad de México'], 22: ['Brasil', '🇧🇷', 'São Paulo'],
  23: ['Abu Dabi', '🇦🇪', 'Yas Marina'], 24: ['Portugal', '🇵🇹', 'Portimão'], 25: ['Estiria', '🇦🇹', 'Spielberg'],
  26: ['70.º Aniversario', '🇬🇧', 'Silverstone'], 27: ['Toscana', '🇮🇹', 'Mugello'], 28: ['Eifel', '🇩🇪', 'Nürburgring'],
  29: ['Emilia-Romaña', '🇮🇹', 'Imola'], 30: ['Turquía', '🇹🇷', 'Estambul'], 31: ['Sakhir', '🇧🇭', 'Sakhir'], 32: ['Arabia Saudita', '🇸🇦', 'Yeda'],
  33: ['Qatar', '🇶🇦', 'Lusail'], 34: ['Miami', '🇺🇸', 'Miami'], 35: ['Las Vegas', '🇺🇸', 'Las Vegas'], 94: ['Malasia', '🇲🇾', 'Sepang'],
  214: ['Corea', '🇰🇷', 'Yeongam'], 215: ['India', '🇮🇳', 'Nueva Delhi'], 216: ['España', '🇪🇸', 'Madrid'],
};

/** Long names that are not «Gran Premio de <name>». */
export const GP_FULL: Record<number, string> = {
  34: 'Gran Premio de Miami', 35: 'Gran Premio de Las Vegas', 20: 'Gran Premio de Estados Unidos', 5: 'Gran Premio de los Países Bajos',
  26: 'Gran Premio del 70.º Aniversario', 27: 'Gran Premio de la Toscana', 28: 'Gran Premio de Eifel', 29: 'Gran Premio de Emilia-Romaña',
  214: 'Gran Premio de Corea', 215: 'Gran Premio de la India', 25: 'Gran Premio de Estiria',
};

/**
 * Name, flag, city and long name of a Grand Prix in a given season. Special cases of the prototype:
 *   - competition 6 is «Barcelona» (Gran Premio de Barcelona-Cataluña) from 2026, when Madrid (216) is «España»;
 *   - Baréin 2026 was run in Sepang (circuit 62): «Gran Premio de Baréin en Malasia»;
 *   - competition 8 is «Europa» in Valencia (2012) and in Bakú 2016.
 * Unknown competitions fall back to the provider's own name (English) and its city.
 */
export function gpNames(
  comp: number, season: number, circuitId: number, circuitName: string, provider: { name: string; city: string },
): { n: string; full: string; fl: string; city: string } {
  if (comp === 2 && circuitId === 62) return { n: 'Baréin', full: 'Gran Premio de Baréin en Malasia', fl: '🇲🇾', city: 'Sepang' };
  if (comp === 6 && season >= 2026) return { n: 'Barcelona', full: 'Gran Premio de Barcelona-Cataluña', fl: '🇪🇸', city: 'Barcelona' };
  if (comp === 8 && /valencia/i.test(circuitName)) return { n: 'Europa', full: 'Gran Premio de Europa', fl: '🇪🇸', city: 'Valencia' };
  if (comp === 8 && season === 2016) return { n: 'Europa', full: 'Gran Premio de Europa', fl: '🇦🇿', city: 'Bakú' };
  const row = GP[comp];
  if (!row) {
    const n = provider.name.replace(/\s*Grand Prix\s*$/i, '').trim() || provider.name;
    return { n, full: `Gran Premio de ${n}`, fl: '🏁', city: provider.city.trim() };
  }
  const [n, fl, city] = row;
  return { n, full: GP_FULL[comp] ?? `Gran Premio de ${n}`, fl, city };
}

/** Team id → [(from, to, name, colour or null = this season's colour)]. History only. */
export const ERA: Record<number, Array<[number, number, string, string | null]>> = {
  1: [[2012, 2099, 'Red Bull', null]], 2: [[2012, 2099, 'McLaren', null]], 3: [[2012, 2099, 'Ferrari', null]], 5: [[2012, 2099, 'Mercedes', null]],
  12: [[2012, 2099, 'Williams', null]], 14: [[2016, 2099, 'Haas', null]],
  4: [[2012, 2016, 'Force India', '#FF8A1F'], [2017, 2018, 'Force India', '#F596C8']], 6: [[2012, 2015, 'Lotus', '#B6985A']],
  8: [[2012, 2018, 'Sauber', '#5B7FA6']],
  7: [[2012, 2019, 'Toro Rosso', '#469BFF'], [2020, 2023, 'AlphaTauri', '#5E8FAA'], [2024, 2024, 'RB', '#6692FF'], [2025, 2099, 'Racing Bulls', null]],
  9: [[2012, 2014, 'Marussia', '#D4213A'], [2015, 2015, 'Manor Marussia', '#D4213A']], 16: [[2016, 2016, 'Manor', '#2D6FD2']],
  10: [[2012, 2014, 'Caterham', '#2E9E5B']], 11: [[2012, 2012, 'HRT', '#B08D57']],
  13: [[2016, 2020, 'Renault', '#E8C400'], [2021, 2099, 'Alpine', null]], 17: [[2019, 2020, 'Racing Point', '#F596C8'], [2021, 2099, 'Aston Martin', null]],
  18: [[2019, 2023, 'Alfa Romeo', '#B12039'], [2024, 2025, 'Kick Sauber', '#52E252']],
};

/** The provider mixes two ids of the same team in some years (history only). */
export function historyTeamId(t: number, y: number): number {
  if (t === 8 && y >= 2019) return 18;
  if (t === 16 && y === 2015) return 9;
  return t;
}

/** Drivers whose photo is the provider's generic one (or none): the app shows initials. */
export const NO_PHOTO = new Set<number>([
  1, 2, 3, 7, 9, 14, 16, 17, 19, 21, 22, 38, 99, 104, 108, 109, 111, 115, 117, 119, 120, 123, 124, 125, 126, 127,
]);

/** Why a driver was not classified, in Spanish (history; keys in lower case). Unknown reasons read «Abandonó». */
export const OUT_REASON: Record<string, string> = {
  'dnf': 'Abandonó', 'retired': 'Abandonó', 'dns': 'No salió', 'dsq': 'Descalificado', 'accident': 'Accidente', 'collision': 'Choque',
  'accident damage': 'Daños por accidente', 'collision damage': 'Daños por choque', 'engine': 'Motor', 'brakes': 'Frenos',
  'gearbox': 'Caja de cambios', 'suspension': 'Suspensión', 'technical problem': 'Falla técnica', 'technical issue': 'Falla técnica',
  'power unit': 'Unidad de potencia', 'hydraulics': 'Hidráulica', 'exhaust': 'Escape',
  'electrical': 'Falla eléctrica', 'electronics': 'Electrónica', 'spin': 'Trompo', 'spun off': 'Trompo', 'ers': 'Sistema híbrido',
  'wheel': 'Rueda', 'oil pressure': 'Presión de aceite', 'oil leak': 'Fuga de aceite', 'steering': 'Dirección', 'transmission': 'Transmisión',
  'fuel pressure': 'Presión de combustible', 'injury': 'Lesión', 'puncture': 'Pinchazo', 'turbo': 'Turbo', 'water pressure': 'Presión de agua',
  'water leak': 'Fuga de agua', 'overheating': 'Sobrecalentamiento', 'withdrew': 'Se retiró', 'illness': 'Enfermedad',
  'clutch': 'Embrague', 'battery': 'Batería', 'driveshaft': 'Semieje', 'fuel system': 'Sistema de combustible', 'tyre': 'Neumático',
  'vibrations': 'Vibraciones', 'alternator': 'Alternador', 'throttle': 'Acelerador', 'out of fuel': 'Sin combustible',
  'damage': 'Daños', 'debris': 'Restos en pista', 'fuel leak': 'Fuga de combustible', 'mechanical': 'Falla mecánica',
  'undertray': 'Daños en el piso', 'radiator': 'Radiador', 'rear wing': 'Alerón trasero', 'front wing': 'Alerón delantero',
  'wheel nut': 'Tuerca de rueda', 'differential': 'Diferencial', 'cooling system': 'Enfriamiento', 'excluded': 'Excluido',
  'disqualified': 'Descalificado', 'did not start': 'No salió', 'not classified': 'No clasificado', 'dq': 'Descalificado',
  'fuelsystem': 'Sistema de combustible', 'engine problem': 'Motor', 'thecnical problem': 'Falla técnica', 'broken suspension': 'Suspensión',
  'gearbox problem': 'Caja de cambios', 'fuel pump': 'Bomba de combustible', 'energy storage syste': 'Sistema híbrido',
  'drive train': 'Transmisión', 'suspension damage': 'Suspensión', 'ignition': 'Encendido', 'cooling': 'Enfriamiento',
  'power box': 'Falla eléctrica', 'wiring loom': 'Falla eléctrica', 'puncture damage': 'Pinchazo', 'exhaust/differential': 'Escape',
  'steering damage': 'Dirección', 'technical': 'Falla técnica',
};
