/**
 * cityI18n — localize SportMonks venue city names to Spanish.
 *
 * SportMonks returns city names in canonical English ("Mexico City", "New
 * York", "London", "Munich"). Since Analistas is Spanish-default for its
 * LATAM-MX audience, we map the most common offenders to their Spanish
 * equivalents. Any city not in the map passes through unchanged — preserves
 * names that are already Spanish ("Madrid", "Barcelona", "Buenos Aires")
 * and avoids guessing for less common cities.
 *
 * To extend: add an entry to CITY_NAME_ES below. Keys MUST match SportMonks'
 * casing exactly. If a city has multiple common English spellings, add both.
 */

import i18n from '../i18n';

const CITY_NAME_ES: Readonly<Record<string, string>> = {
  // North America
  'Mexico City':       'Ciudad de México',
  'New York':          'Nueva York',
  'New York City':     'Nueva York',
  'Los Angeles':       'Los Ángeles',
  'Philadelphia':      'Filadelfia',
  'Montreal':          'Montreal', // same; placeholder to make set discoverable
  'Vancouver':         'Vancouver',
  // South America (mostly already Spanish, but a few English spellings exist)
  'Buenos Aires':      'Buenos Aires',
  'Rio de Janeiro':    'Río de Janeiro',
  'Sao Paulo':         'São Paulo',
  // Europe — most-cited cities in English
  'London':            'Londres',
  'Munich':            'Múnich',
  'Cologne':           'Colonia',
  'Geneva':            'Ginebra',
  'Vienna':            'Viena',
  'Florence':          'Florencia',
  'Naples':            'Nápoles',
  'Rome':              'Roma',
  'Milan':             'Milán',
  'Turin':             'Turín',
  'Prague':            'Praga',
  'Warsaw':            'Varsovia',
  'Lisbon':            'Lisboa',
  'Brussels':          'Bruselas',
  'Antwerp':           'Amberes',
  'Copenhagen':        'Copenhague',
  'Stockholm':         'Estocolmo',
  'Athens':            'Atenas',
  'Istanbul':          'Estambul',
  'Moscow':            'Moscú',
  'Belgrade':          'Belgrado',
  'Zagreb':            'Zagreb', // same
  'Edinburgh':         'Edimburgo',
  // Asia / Africa
  'Tokyo':             'Tokio',
  'Beijing':           'Pekín',
  'Seoul':             'Seúl',
  'Cairo':             'El Cairo',
  'Casablanca':        'Casablanca',
  'Tehran':            'Teherán',
  'Riyadh':            'Riad',
  'Jeddah':            'Yeda',
  'Doha':              'Doha',
};

const isSpanish = () => (i18n.language || 'es').toLowerCase().startsWith('es');

/**
 * Returns the Spanish localization of a city name, or the original string
 * if no mapping exists or the app is not in Spanish.
 */
export function localizeCityName(city: string): string {
  if (!city || !isSpanish()) return city;
  return CITY_NAME_ES[city] ?? city;
}

/** Nombres que el proveedor manda recortados o que no siguen la regla de «Stadium». */
const VENUE_FIX: Readonly<Record<string, string>> = {
  Golden: 'Golden 1 Center',
};
const VENUE_NAME_ES: Readonly<Record<string, string>> = {
  'Olympic Stadium': 'Estadio Olímpico',
  'National Stadium': 'Estadio Nacional',
  'Stadium of Light': 'Stadium of Light',
};

/**
 * El nombre de un estadio como se dice en español: «Emirates Stadium» → «Estadio Emirates»,
 * «London Stadium» → «Estadio de Londres» (decisión del dueño, 9-dic-2026). Solo toca los que
 * terminan en «Stadium»; «Old Trafford», «Allianz Arena» o «Camp Nou» quedan igual. En otros
 * idiomas se deja el nombre del proveedor.
 */
export function localizeVenueName(name: string): string {
  const raw = (name || '').trim();
  const fixed = VENUE_FIX[raw] ?? raw;
  if (!fixed || !isSpanish()) return fixed;
  if (VENUE_NAME_ES[fixed]) return VENUE_NAME_ES[fixed];
  const m = /^(.+?)\s+Stadium$/i.exec(fixed);
  if (!m) return fixed;
  const base = m[1].replace(/^The\s+/i, '');
  return CITY_NAME_ES[base] ? `Estadio de ${CITY_NAME_ES[base]}` : `Estadio ${base}`;
}
