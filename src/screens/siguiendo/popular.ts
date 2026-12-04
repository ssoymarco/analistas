// Listas curadas de Siguiendo: lo que se sugiere sin tocar la red y los renglones
// chicos («Liga MX · México») de los equipos, ligas y jugadores más seguidos.
// Son las mismas que usaba la pantalla anterior (FavoritosScreen); los ids son
// los de los datos de fútbol y los escudos y fotos salen de ahí por id.
import { fbPlayerPhoto, fbTeamLogo } from '../../../functions/src/shared/football/model';

export interface PopularItem {
  id: string;
  name: string;
  subtitle: string;
  /** Iniciales o bandera cuando no hay imagen. */
  emoji: string;
  apiId?: number;
  image?: string;
  /** Palabras ocultas para la búsqueda («chivas» encuentra a Guadalajara). */
  searchAliases?: string[];
}

export const POPULAR_TEAMS: PopularItem[] = [
  // Liga MX
  { id: '2287', name: 'América',             subtitle: 'Liga MX · México',             emoji: 'AM', apiId: 2287, image: fbTeamLogo(2287) },
  { id: '2278', name: 'Guadalajara',         subtitle: 'Liga MX · México',             emoji: 'GU', apiId: 2278, image: fbTeamLogo(2278), searchAliases: ['chivas', 'chivas de guadalajara'] },
  { id: '2279', name: 'Tigres UANL',         subtitle: 'Liga MX · México',             emoji: 'TI', apiId: 2279, image: fbTeamLogo(2279) },
  { id: '2295', name: 'Cruz Azul',           subtitle: 'Liga MX · México',             emoji: 'CA', apiId: 2295, image: fbTeamLogo(2295) },
  { id: '2282', name: 'Monterrey',           subtitle: 'Liga MX · México',             emoji: 'MO', apiId: 2282, image: fbTeamLogo(2282) },
  { id: '2286', name: 'Pumas UNAM',          subtitle: 'Liga MX · México',             emoji: 'PU', apiId: 2286, image: fbTeamLogo(2286) },
  // La Liga
  { id: '541', name: 'Real Madrid',         subtitle: 'LaLiga · España',             emoji: 'RM', apiId: 541, image: fbTeamLogo(541) },
  { id: '529', name: 'FC Barcelona',        subtitle: 'LaLiga · España',             emoji: 'FC', apiId: 529, image: fbTeamLogo(529) },
  // Premier League
  { id: '40', name: 'Liverpool',           subtitle: 'Premier League · Inglaterra',  emoji: 'LI', apiId: 40, image: fbTeamLogo(40) },
  { id: '50', name: 'Manchester City',     subtitle: 'Premier League · Inglaterra',  emoji: 'MC', apiId: 50, image: fbTeamLogo(50) },
  { id: '42', name: 'Arsenal',             subtitle: 'Premier League · Inglaterra',  emoji: 'AR', apiId: 42, image: fbTeamLogo(42) },
  { id: '49', name: 'Chelsea',             subtitle: 'Premier League · Inglaterra',  emoji: 'CH', apiId: 49, image: fbTeamLogo(49) },
  { id: '33', name: 'Manchester United',   subtitle: 'Premier League · Inglaterra',  emoji: 'MU', apiId: 33, image: fbTeamLogo(33) },
  { id: '47', name: 'Tottenham',           subtitle: 'Premier League · Inglaterra',  emoji: 'TO', apiId: 47, image: fbTeamLogo(47) },
  // Other Europe
  { id: '85', name: 'Paris Saint-Germain', subtitle: 'Ligue 1 · Francia',            emoji: 'PS', apiId: 85, image: fbTeamLogo(85) },
  { id: '157', name: 'Bayern München',      subtitle: 'Bundesliga · Alemania',        emoji: 'BY', apiId: 157, image: fbTeamLogo(157) },
  { id: '496', name: 'Juventus',            subtitle: 'Serie A · Italia',             emoji: 'JU', apiId: 496, image: fbTeamLogo(496) },
  { id: '489', name: 'AC Milan',            subtitle: 'Serie A · Italia',             emoji: 'AC', apiId: 489, image: fbTeamLogo(489) },
  { id: '505', name: 'Inter',               subtitle: 'Serie A · Italia',             emoji: 'IN', apiId: 505, image: fbTeamLogo(505) },
  { id: '536', name: 'Sevilla',             subtitle: 'LaLiga · España',             emoji: 'SE', apiId: 536, image: fbTeamLogo(536) },
  // Americas
  { id: '451', name: 'Boca Juniors',        subtitle: 'Liga Profesional · Argentina', emoji: 'BJ', apiId: 451, image: fbTeamLogo(451) },
  { id: '435', name: 'River Plate',         subtitle: 'Liga Profesional · Argentina', emoji: 'RP', apiId: 435, image: fbTeamLogo(435) },
  { id: '127', name: 'Flamengo',            subtitle: 'Brasileirão · Brasil',         emoji: 'FL', apiId: 127, image: fbTeamLogo(127) },
  { id: '9568', name: 'Inter Miami',         subtitle: 'MLS · EUA',                    emoji: 'IM', apiId: 9568, image: fbTeamLogo(9568) },
  // Saudi
  { id: '2939', name: 'Al Nassr',            subtitle: 'Saudi Pro League · Arabia',    emoji: 'AN', apiId: 2939, image: fbTeamLogo(2939) },
  { id: '2932', name: 'Al Hilal',            subtitle: 'Saudi Pro League · Arabia',    emoji: 'AH', apiId: 2932, image: fbTeamLogo(2932) },
  // More Liga MX
  { id: '2285', name: 'Santos Laguna',       subtitle: 'Liga MX · México',             emoji: 'SL', apiId: 2285, image: fbTeamLogo(2285) },
  { id: '2281', name: 'Toluca',              subtitle: 'Liga MX · México',             emoji: 'TO', apiId: 2281, image: fbTeamLogo(2281) },
  { id: '2292', name: 'Pachuca',             subtitle: 'Liga MX · México',             emoji: 'PA', apiId: 2292, image: fbTeamLogo(2292) },
  { id: '2283', name: 'Atlas',               subtitle: 'Liga MX · México',             emoji: 'AT', apiId: 2283, image: fbTeamLogo(2283) },
];

export const POPULAR_LEAGUES: PopularItem[] = [
  { id: '1', name: 'Mundial',               subtitle: 'Selecciones',      emoji: '🌎', apiId: 1,    searchAliases: ['copa del mundo', 'world cup', 'mundial'] },
  { id: '2', name: 'Champions League',      subtitle: 'Europa',           emoji: '🏆', apiId: 2,    searchAliases: ['ucl', 'liga de campeones'] },
  { id: '262', name: 'Liga MX',              subtitle: 'México',           emoji: '🇲🇽', apiId: 262,  searchAliases: ['ligamx', 'liga mexicana', 'apertura', 'clausura'] },
  { id: '39', name: 'Premier League',       subtitle: 'Inglaterra',       emoji: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', apiId: 39,    searchAliases: ['epl', 'liga inglesa'] },
  { id: '140', name: 'La Liga',              subtitle: 'España',           emoji: '🇪🇸', apiId: 140,  searchAliases: ['laliga', 'liga espanola', 'liga española'] },
  { id: '135', name: 'Serie A',              subtitle: 'Italia',           emoji: '🇮🇹', apiId: 135 },
  { id: '78', name: 'Bundesliga',           subtitle: 'Alemania',         emoji: '🇩🇪', apiId: 78 },
  { id: '61', name: 'Ligue 1',              subtitle: 'Francia',          emoji: '🇫🇷', apiId: 61 },
  { id: '71', name: 'Brasileirão',          subtitle: 'Brasil',           emoji: '🇧🇷', apiId: 71 },
  { id: '253', name: 'MLS',                  subtitle: 'EUA / Canadá',     emoji: '🇺🇸', apiId: 253 },
  { id: '128', name: 'Liga Profesional',     subtitle: 'Argentina',        emoji: '🇦🇷', apiId: 128 },
  { id: '13', name: 'Copa Libertadores',    subtitle: 'Sudamérica',       emoji: '🏆', apiId: 13 },
  { id: '16', name: 'CONCACAF Champions',   subtitle: 'CONCACAF',         emoji: '🏆', apiId: 16 },
  { id: '88', name: 'Eredivisie',           subtitle: 'Países Bajos',     emoji: '🇳🇱', apiId: 88 },
  { id: '94', name: 'Liga Portugal',        subtitle: 'Portugal',         emoji: '🇵🇹', apiId: 94 },
  { id: '307', name: 'Saudi Pro League',     subtitle: 'Arabia Saudita',   emoji: '🇸🇦', apiId: 307 },
  { id: '239', name: 'Liga BetPlay',         subtitle: 'Colombia',         emoji: '🇨🇴', apiId: 239 },
  { id: '203', name: 'Süper Lig',            subtitle: 'Turquía',          emoji: '🇹🇷', apiId: 203 },
  { id: '673', name: 'Liga MX Femenil',      subtitle: 'México',           emoji: '🇲🇽', apiId: 673 },
  { id: '265', name: 'Primera División',     subtitle: 'Chile',            emoji: '🇨🇱', apiId: 265 },
  { id: '98', name: 'J1 League',            subtitle: 'Japón',            emoji: '🇯🇵', apiId: 98 },
  { id: '10', name: 'Amistosos',            subtitle: 'Internacional',    emoji: '🌍', apiId: 10 },
];

export const POPULAR_PLAYERS: PopularItem[] = [
  // ── Global TOP ─────────────────────────────────────────────────────────────
  { id: '154', name: 'Lionel Messi',           subtitle: 'Inter Miami · Argentina',                    emoji: '🇦🇷', apiId: 154, image: fbPlayerPhoto(154) },
  { id: '874', name: 'Cristiano Ronaldo',      subtitle: 'Al Nassr · Portugal',                        emoji: '🇵🇹', apiId: 874, image: fbPlayerPhoto(874) },
  { id: '278', name: 'Kylian Mbappé',          subtitle: 'Real Madrid · Francia',                      emoji: '🇫🇷', apiId: 278, image: fbPlayerPhoto(278) },
  { id: '1100', name: 'Erling Haaland',         subtitle: 'Manchester City · Noruega',                  emoji: '🇳🇴', apiId: 1100, image: fbPlayerPhoto(1100) },
  { id: '762', name: 'Vinícius Júnior',        subtitle: 'Real Madrid · Brasil',                       emoji: '🇧🇷', apiId: 762, image: fbPlayerPhoto(762) },
  { id: '276', name: 'Neymar Jr',              subtitle: 'Santos · Brasil',                            emoji: '🇧🇷', apiId: 276, image: fbPlayerPhoto(276) },
  { id: '306', name: 'Mohamed Salah',          subtitle: 'Liverpool · Egipto',                         emoji: '🇪🇬', apiId: 306, image: fbPlayerPhoto(306) },
  { id: '521', name: 'Robert Lewandowski',     subtitle: 'Barcelona · Polonia',                        emoji: '🇵🇱', apiId: 521, image: fbPlayerPhoto(521) },
  { id: '629', name: 'Kevin De Bruyne',        subtitle: 'Manchester City · Bélgica',                  emoji: '🇧🇪', apiId: 629, image: fbPlayerPhoto(629) },
  { id: '754', name: 'Luka Modrić',            subtitle: 'AC Milan · Croacia',                         emoji: '🇭🇷', apiId: 754, image: fbPlayerPhoto(754) },
  { id: '386828', name: 'Lamine Yamal',           subtitle: 'Barcelona · España',                         emoji: '🇪🇸', apiId: 386828, image: fbPlayerPhoto(386828) },
  { id: '133609', name: 'Pedri',                  subtitle: 'Barcelona · España',                         emoji: '🇪🇸', apiId: 133609, image: fbPlayerPhoto(133609) },
  { id: '129718', name: 'Jude Bellingham',        subtitle: 'Real Madrid · Inglaterra',                   emoji: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', apiId: 129718, image: fbPlayerPhoto(129718) },
  { id: '44', name: 'Rodri',                  subtitle: 'Manchester City · España',                   emoji: '🇪🇸', apiId: 44, image: fbPlayerPhoto(44) },
  { id: '759', name: 'Karim Benzema',          subtitle: 'Al-Ittihad · Francia',                       emoji: '🇫🇷', apiId: 759, image: fbPlayerPhoto(759) },
  { id: '631', name: 'Phil Foden',             subtitle: 'Manchester City · Inglaterra',               emoji: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', apiId: 631, image: fbPlayerPhoto(631) },
  { id: '203224', name: 'Florian Wirtz',          subtitle: 'Liverpool · Alemania',                       emoji: '🇩🇪', apiId: 203224, image: fbPlayerPhoto(203224) },
  { id: '1496', name: 'Raphinha',               subtitle: 'Barcelona · Brasil',                         emoji: '🇧🇷', apiId: 1496, image: fbPlayerPhoto(1496) },
  { id: '636', name: 'Bernardo Silva',         subtitle: 'Manchester City · Portugal',                 emoji: '🇵🇹', apiId: 636, image: fbPlayerPhoto(636) },
  { id: '1460', name: 'Bukayo Saka',            subtitle: 'Arsenal · Inglaterra',                       emoji: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', apiId: 1460, image: fbPlayerPhoto(1460) },
  { id: '567', name: 'Rúben Dias',             subtitle: 'Manchester City · Portugal',                 emoji: '🇵🇹', apiId: 567, image: fbPlayerPhoto(567) },
  { id: '290', name: 'Virgil van Dijk',        subtitle: 'Liverpool · Países Bajos',                   emoji: '🇳🇱', apiId: 290, image: fbPlayerPhoto(290) },
  { id: '283', name: 'Trent Alexander-Arnold', subtitle: 'Real Madrid · Inglaterra',                   emoji: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', apiId: 283, image: fbPlayerPhoto(283) },
  { id: '2489', name: 'Luis Díaz',              subtitle: 'Bayern Múnich · Colombia',                   emoji: '🇨🇴', apiId: 2489, image: fbPlayerPhoto(2489) },
  { id: '30415', name: 'Dušan Vlahović',         subtitle: 'Juventus · Serbia',                          emoji: '🇷🇸', apiId: 30415, image: fbPlayerPhoto(30415) },
  { id: '296667', name: 'Gavi',                   subtitle: 'Barcelona · España',                         emoji: '🇪🇸', apiId: 296667, image: fbPlayerPhoto(296667) },
  { id: '756', name: 'Federico Valverde',      subtitle: 'Real Madrid · Uruguay',                      emoji: '🇺🇾', apiId: 756, image: fbPlayerPhoto(756) },
  { id: '909', name: 'Marcus Rashford',        subtitle: 'Barcelona · Inglaterra',                     emoji: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', apiId: 909, image: fbPlayerPhoto(909) },
  { id: '56', name: 'Antoine Griezmann',      subtitle: 'Atlético Madrid · Francia',                  emoji: '🇫🇷', apiId: 56, image: fbPlayerPhoto(56) },
  { id: '184', name: 'Harry Kane',             subtitle: 'Bayern Múnich · Inglaterra',                 emoji: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', apiId: 184, image: fbPlayerPhoto(184) },
  { id: '284324', name: 'Alejandro Garnacho',     subtitle: 'Chelsea · Argentina',                        emoji: '🇦🇷', apiId: 284324, image: fbPlayerPhoto(284324) },
  { id: '183799', name: 'Nico Williams',          subtitle: 'Athletic Club · España',                     emoji: '🇪🇸', apiId: 183799, image: fbPlayerPhoto(183799) },
  { id: '2676', name: 'Rúben Neves',            subtitle: 'Al-Hilal · Portugal',                        emoji: '🇵🇹', apiId: 2676, image: fbPlayerPhoto(2676) },
  { id: '128384', name: 'Vitinha',                subtitle: 'PSG · Portugal',                             emoji: '🇵🇹', apiId: 128384, image: fbPlayerPhoto(128384) },
  { id: '2413', name: 'Richarlison',            subtitle: 'Tottenham · Brasil',                         emoji: '🇧🇷', apiId: 2413, image: fbPlayerPhoto(2413) },
  { id: '51617', name: 'Darwin Núñez',           subtitle: 'Al-Hilal · Uruguay',                         emoji: '🇺🇾', apiId: 51617, image: fbPlayerPhoto(51617) },
  { id: '247', name: 'Cody Gakpo',             subtitle: 'Liverpool · Países Bajos',                   emoji: '🇳🇱', apiId: 247, image: fbPlayerPhoto(247) },
  { id: '483', name: 'Khvicha Kvaratskhelia',  subtitle: 'PSG · Georgia',                              emoji: '🇬🇪', apiId: 483, image: fbPlayerPhoto(483) },
  { id: '2780', name: 'Victor Osimhen',         subtitle: 'Galatasaray · Nigeria',                      emoji: '🇳🇬', apiId: 2780, image: fbPlayerPhoto(2780) },
  { id: '9', name: 'Achraf Hakimi',          subtitle: 'PSG · Marruecos',                            emoji: '🇲🇦', apiId: 9, image: fbPlayerPhoto(9) },
  { id: '153', name: 'Ousmane Dembélé',        subtitle: 'PSG · Francia',                              emoji: '🇫🇷', apiId: 153, image: fbPlayerPhoto(153) },
  { id: '21393', name: 'Serhou Guirassy',        subtitle: 'Borussia Dortmund · Guinea',                 emoji: '🇬🇳', apiId: 21393, image: fbPlayerPhoto(21393) },
  { id: '8489', name: 'Jonathan David',         subtitle: 'Juventus · Canadá',                          emoji: '🇨🇦', apiId: 8489, image: fbPlayerPhoto(8489) },
  { id: '36902', name: 'Tijjani Reijnders',      subtitle: 'Manchester City · Países Bajos',             emoji: '🇳🇱', apiId: 36902, image: fbPlayerPhoto(36902) },
  { id: '336657', name: 'Warren Zaïre-Emery',     subtitle: 'PSG · Francia',                              emoji: '🇫🇷', apiId: 336657, image: fbPlayerPhoto(336657) },
  { id: '377122', name: 'Endrick',                subtitle: 'Real Madrid · Brasil',                       emoji: '🇧🇷', apiId: 377122, image: fbPlayerPhoto(377122) },
  { id: '396623', name: 'Pau Cubarsí',            subtitle: 'Barcelona · España',                         emoji: '🇪🇸', apiId: 396623, image: fbPlayerPhoto(396623) },
  { id: '342970', name: 'Leny Yoro',              subtitle: 'Manchester United · Francia',                emoji: '🇫🇷', apiId: 342970, image: fbPlayerPhoto(342970) },
  { id: '270510', name: 'Mathys Tel',             subtitle: 'Tottenham · Francia',                        emoji: '🇫🇷', apiId: 270510, image: fbPlayerPhoto(270510) },
  { id: '161928', name: 'Alejandro Balde',        subtitle: 'Barcelona · España',                         emoji: '🇪🇸', apiId: 161928, image: fbPlayerPhoto(161928) },
  // ── México stars ───────────────────────────────────────────────────────────
  { id: '94562', name: 'Santiago Giménez',       subtitle: 'AC Milan · México',                          emoji: '🇲🇽', apiId: 94562, image: fbPlayerPhoto(94562) },
  { id: '2887', name: 'Raúl Jiménez',           subtitle: 'Fulham · México',                            emoji: '🇲🇽', apiId: 2887, image: fbPlayerPhoto(2887) },
  { id: '35532', name: 'Julián Quiñones',        subtitle: 'Al-Qadsiah · México',                        emoji: '🇲🇽', apiId: 35532, image: fbPlayerPhoto(35532) },
  { id: '2098', name: 'Guillermo Ochoa',        subtitle: 'AVS · México',                               emoji: '🇲🇽', apiId: 2098, image: fbPlayerPhoto(2098) },
  { id: '248', name: 'Hirving Lozano',         subtitle: 'San Diego FC · México',                      emoji: '🇲🇽', apiId: 248, image: fbPlayerPhoto(248) },
];
