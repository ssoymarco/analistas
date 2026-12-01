/**
 * Alineación: banca con minuto de entrada y reemplazo, acentos, pases y la
 * alineación probable (mapping.ts → mapLineup/mapRatings, probable-lineup.ts).
 * Datos reales guardados en fixtures/ (sin emulador ni red):
 *   - af-fixture-1651509.json: /fixtures?id=1651509 (Chivas 4-1 Pachuca), tal cual de API-Sports;
 *   - fb-detail-1651506/1651508.json: fb_match_details de Atlas–Toluca y Cruz Azul–León
 *     guardados ANTES de este cambio (sin acentos), los últimos partidos de los
 *     semifinalistas de Toluca–Cruz Azul (1653454).
 *
 *   cd functions && npm run build && node ../scripts/fb-tests/lineup.check.js
 */
const path = require('path');
const lib = path.resolve(__dirname, '../../functions/lib');
require.cache[require.resolve(path.join(lib, 'admin-init.js'))] = {
  exports: { db: {}, admin: { firestore: { Timestamp: { now: () => 0 }, FieldValue: {} } } },
};
const { mapFixtureToDetail, displaySurname, resolveEventPlayer } = require(path.join(lib, 'football/mapping.js'));
const { pickSourceMatch, buildProbableLineup, detailUsable, PROBABLE_MAX_AGE_DAYS } = require(path.join(lib, 'football/probable-lineup.js'));

let failures = 0;
const check = (name, ok) => { if (!ok) failures++; console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}`); };
const fx = name => require(path.join(__dirname, 'fixtures', name));

// ── Banca y titulares (Chivas 4-1 Pachuca) ──────────────────────────────────
const d = mapFixtureToDetail(fx('af-fixture-1651509.json'), null);
const home = d.lineups.home, away = d.lineups.away;
const by = (l, short) => [...l.starters, ...l.bench].find(p => p.shortName === short);
const entered = l => l.bench.filter(p => p.subInMinute != null).map(p => `${p.shortName} ${p.subInMinute}' por ${p.replacedName}`).sort();

check('banca completa (10 y 10, sin corte)', home.bench.length === 10 && away.bench.length === 10);
check('Chivas: los 5 que entraron, con minuto y a quién reemplazaron', JSON.stringify(entered(home)) === JSON.stringify([
  "Camberos 77' por Marín", "Castillo 77' por Romo", "Gómez 45' por B. González", "Hernández 83' por Sepúlveda", "Ledezma 63' por Alvarado",
].sort()));
check('Pachuca: Zavala entró sin id en el evento → se empata por nombre', JSON.stringify(entered(away)) === JSON.stringify([
  "Alcáraz 70' por Bautista", "Isaís 80' por Venegas", "Santos 70' por Kenedy", "Zavala 80' por Berlanga",
].sort()));
const gomez = by(home, 'Gómez');
check('el que entra guarda el id del que salió', gomez.replacedId === '237060');
check('el titular que sale: minuto y quién entró', by(home, 'Romo').substituteMinute === 77 && by(home, 'Romo').replacedByName === 'Castillo');
check('suplentes que no jugaron: sin minuto de entrada', home.bench.filter(p => p.subInMinute == null).length === 5);
check('suplente que entró conserva goles y calificación (Hernández 90+8)', by(home, 'Hernández').goals === 1 && by(home, 'Hernández').rating > 7);
check('tarjeta de un suplente (Ledezma)', by(home, 'Ledezma').yellowCard === true);

check('acentos desde las estadísticas: Sepúlveda, Marín, Rondón', !!by(home, 'Sepúlveda') && !!by(home, 'Marín') && !!by(away, 'Rondón'));
check('nombre corregido: "Campo" del proveedor es Campillo', !!by(home, 'Campillo') && !by(home, 'Campo'));
check('acentos también en quien no jugó (Castañeda, Gutiérrez)', !!by(home, 'Castañeda') && !!by(home, 'Gutiérrez'));
check('nombre completo con acentos para el perfil', by(home, 'Sepúlveda').name === 'Á. Sepúlveda');

// ── Pases (API-Sports manda la CANTIDAD de pases buenos como "accuracy") ──
const campillo = d.playerRatings.home.find(r => r.playerId === '141155');
check('pases: 68 de 75 = 91 %', campillo.passes === 75 && campillo.passesAccurate === 68 && campillo.passAccuracy === 91);
check('porcentaje siempre 0-100', [...d.playerRatings.home, ...d.playerRatings.away].every(r => r.passAccuracy >= 0 && r.passAccuracy <= 100));

// ── Ayudantes puros ─────────────────────────────────────────────────────────
check('apellido: "Á. Sepúlveda" → Sepúlveda', displaySurname('Á. Sepúlveda', 'Á. Sepulveda') === 'Sepúlveda');
check('apellido: nombre completo → la palabra que coincide', displaySurname('Alán Ernesto Bautista Gutiérrez', 'A. Bautista') === 'Bautista');
check('apellido: una sola palabra', displaySurname('Kenedy', 'Kenedy') === 'Kenedy');
check('apellido: sin estadísticas → el de la alineación', displaySurname(undefined, 'O. Whalley') === 'Whalley');
const pool = [{ id: 1, names: ['I. Hernández'] }, { id: 2, names: ['C. Hernandez'] }, { id: 3, names: ['I. Zavala', 'Ian Josué Zavala Osorio'] }];
check('evento sin id: nombre completo exacto', resolveEventPlayer(undefined, 'Ian Josué Zavala Osorio', pool) === 3);
check('evento sin id: dos Hernández → no se adivina', resolveEventPlayer(undefined, 'Jesús Hernández', pool) === undefined);
check('evento con id conocido: por id', resolveEventPlayer(2, 'quien sea', pool) === 2);

// ── Alineación probable ─────────────────────────────────────────────────────
const KICKOFF = Date.parse('2026-12-02T21:00:00Z') / 1000; // Toluca–Cruz Azul, ida
const atlasToluca = { matchId: '1651506', timestamp: Date.parse('2026-11-29T01:00:00Z') / 1000, opponent: { id: '2283', name: 'Atlas', shortName: 'ATL', logo: '' }, isHome: false, goalsFor: 2, goalsAgainst: 2, result: 'D', league: 'Liga MX' };
const older = { ...atlasToluca, matchId: '1651505', timestamp: atlasToluca.timestamp - 3 * 86400 };

check('límite de antigüedad = 21 días', PROBABLE_MAX_AGE_DAYS === 21);
check('fuente: el partido más reciente antes del inicio', pickSourceMatch([older, atlasToluca], KICKOFF).matchId === '1651506');
check('fuente: un partido de hace 22 días → no se muestra', pickSourceMatch([{ ...atlasToluca, timestamp: KICKOFF - 22 * 86400 }], KICKOFF) === null);
check('fuente: ignora partidos posteriores al inicio', pickSourceMatch([{ ...atlasToluca, timestamp: KICKOFF + 3600 }], KICKOFF) === null);
check('fuente: sin forma → nada', pickSourceMatch([], KICKOFF) === null && pickSourceMatch(undefined, KICKOFF) === null);

const toluca = buildProbableLineup('2281', atlasToluca, fx('fb-detail-1651506.json'));
check('Toluca: 11 titulares, 4-2-3-1, DT y origen', toluca.starters.length === 11 && toluca.formation === '4-2-3-1'
  && toluca.coachId === 2251 && toluca.source.opponent.name === 'Atlas' && toluca.source.goalsFor === 2);
check('sin datos del partido viejo (calificación, tarjetas, cambios)', toluca.starters.every(p =>
  p.rating === undefined && p.yellowCard === undefined && p.substituteMinute === undefined && p.goals === undefined));
check('conserva la posición en la cancha', toluca.starters.every(p => p.formationRow >= 1 && typeof p.x === 'number'));

const cruzAzulSrc = { ...atlasToluca, matchId: '1651508', opponent: { id: '2289', name: 'Leon', shortName: 'LEO', logo: '' }, isHome: true };
const cruzAzul = buildProbableLineup('2295', cruzAzulSrc, fx('fb-detail-1651508.json'));
const names = cruzAzul.starters.map(p => p.shortName);
check('detalle guardado sin acentos → se corrigen con sus calificaciones (Gudiño, Márquez, Ibáñez)',
  names.includes('Gudiño') && names.includes('Márquez') && names.includes('Ibáñez'));

const leon = buildProbableLineup('2289', { ...cruzAzulSrc, opponent: { id: '2295', name: 'Cruz Azul', shortName: 'CAZ', logo: '' }, isHome: false }, fx('fb-detail-1651508.json'));
const bellon = leon.starters.find(p => p.id === '135157');
check('expulsado en su último partido → probable suspendido (Bellón)', bellon?.unavailable?.source === 'redCard' && bellon.unavailable.type === 'suspension');
check('solo él', leon.starters.filter(p => p.unavailable).length === 1);

const firstId = cruzAzul.starters[0].id;
const withAbs = buildProbableLineup('2295', cruzAzulSrc, fx('fb-detail-1651508.json'),
  [{ playerId: firstId, name: 'x', photo: '', type: 'injury', reason: 'Knee Injury' }]);
check('en la lista de bajas del proveedor → marcado con su motivo', withAbs.starters[0].unavailable?.source === 'provider' && withAbs.starters[0].unavailable.reason === 'Knee Injury');

check('equipo que no está en ese detalle → null', buildProbableLineup('9999', atlasToluca, fx('fb-detail-1651506.json')) === null);
check('sin detalle → null', buildProbableLineup('2281', atlasToluca, null) === null);
check('detalle final sin alineación: no se vuelve a pedir', detailUsable({ statusShort: 'FT', lineups: { home: null, away: null } }, '2281'));
check('detalle en NS sin alineación: se pide', !detailUsable({ statusShort: 'NS', lineups: { home: null, away: null } }, '2281'));
check('sin detalle: se pide', !detailUsable(null, '2281'));
check('detalle con alineación: se usa', detailUsable(fx('fb-detail-1651506.json'), '2281'));

console.log(failures ? `\n${failures} FALLAS` : '\nTodo bien');
process.exit(failures ? 1 : 0);
