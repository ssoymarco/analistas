/**
 * Finales tardíos: partidos que el proveedor corrigió directo a FT sin que el
 * poller los viera en vivo (late-finals.ts). Sin emulador ni red:
 *
 *   cd functions && npm run build && node ../scripts/fb-tests/late-finals.check.js
 */
const path = require('path');
const lib = path.resolve(__dirname, '../../functions/lib');
require.cache[require.resolve(path.join(lib, 'admin-init.js'))] = {
  exports: { db: {}, admin: { firestore: { Timestamp: { now: () => 0 }, FieldValue: {} } } },
};
const { isLateFinalTransition, detailIsFinal, LATE_FINAL_MIN_POPULARITY, isStuckLive, isGhostLive } = require(path.join(lib, 'football/late-finals.js'));

let failures = 0;
const check = (name, ok) => { if (!ok) failures++; console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}`); };

check('umbral = el del poller (20)', LATE_FINAL_MIN_POPULARITY === 20);
// Chivas–Pachuca 1651509: NS en la corrida anterior, FT en esta (corrección tardía).
check('NS → FT en Liga MX: sí', isLateFinalTransition('NS', 'FT', 100));
check('NS → AET / PEN: sí', isLateFinalTransition('NS', 'AET', 100) && isLateFinalTransition('NS', 'PEN', 100));
check('primera vez que se ve (sin corrida anterior): no', !isLateFinalTransition(undefined, 'FT', 100));
check('ya estaba en FT: no (no se repite cada 5 min)', !isLateFinalTransition('FT', 'FT', 100));
check('sigue en NS: no', !isLateFinalTransition('NS', 'NS', 100));
check('NS → PST (aplazado): no', !isLateFinalTransition('NS', 'PST', 100));
check('liga menor: no', !isLateFinalTransition('NS', 'FT', 5));

// El sync conserva el registro de antes del inicio mientras el poller lleva el
// partido, así que un partido normal también llega como NS → FT: lo filtra el
// detalle, que el poller ya dejó en FT.
// Partidos que se quedaron «en vivo» (2-dic-2026: 1640092 de octubre, escrito en 1H).
const NOW = 1796000000;
check('en vivo, inicio hace 46 días: atorado', isStuckLive({ status: 'live', timestamp: NOW - 46 * 86400 }, NOW));
check('en vivo, inicio hace 2 h: no', !isStuckLive({ status: 'live', timestamp: NOW - 2 * 3600 }, NOW));
check('terminado hace días: no', !isStuckLive({ status: 'finished', timestamp: NOW - 46 * 86400 }, NOW));
check('el sondeo ignora un «en vivo» con inicio de hace más de un día', isGhostLive(NOW - 25 * 3600, NOW) && !isGhostLive(NOW - 3 * 3600, NOW));

check('detalle ya final (el poller lo vio): se omite', detailIsFinal({ statusShort: 'FT' }));
check('detalle congelado en NS (el caso real): se completa', !detailIsFinal({ statusShort: 'NS' }));
check('sin detalle: se completa', !detailIsFinal(null) && !detailIsFinal(undefined));

console.log(failures ? `\n${failures} FALLAS` : '\nTodo bien');
process.exit(failures ? 1 : 0);
