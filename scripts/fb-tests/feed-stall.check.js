/**
 * Partidos que el proveedor no está siguiendo ("No iniciado" mucho después de
 * la hora) — la regla compartida y la alerta del servidor. Sin emulador:
 *
 *   cd functions && npm run build && node ../scripts/fb-tests/feed-stall.check.js
 *
 * Casos reales: Chivas–Pachuca (1651509, 29-nov-2026 01:07 UTC) seguía en NS a
 * los 95 minutos; Atlas–Toluca (1651506) sí se siguió en vivo.
 */
const path = require('path');
const lib = path.resolve(__dirname, '../../functions/lib');

// firebase-admin no hace falta para la parte pura: stub mínimo de admin-init.
require.cache[require.resolve(path.join(lib, 'admin-init.js'))] = {
  exports: { db: {}, admin: { firestore: { Timestamp: { now: () => 0 } } } },
};
const { isFeedStalled, feedStallStartsAt, FEED_STALL_AFTER_SEC } = require(path.join(lib, 'shared/football/feedStall.js'));
const { diffFeedStalls } = require(path.join(lib, 'football/feed-stall.js'));

let failures = 0;
const check = (name, ok) => { if (!ok) failures++; console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}`); };

const KO = 1796000820; // 2026-11-30 01:07 UTC — Chivas vs Pachuca
const row = (over = {}) => ({
  id: '1651509', timestamp: KO, status: 'scheduled', statusShort: 'NS', popularity: 100, league: 'Liga MX',
  homeTeam: { id: '2278', name: 'Guadalajara Chivas' }, awayTeam: { id: '2292', name: 'CF Pachuca' }, ...over,
});

// ── regla
check('umbral de 10 min', FEED_STALL_AFTER_SEC === 600);
check('antes del inicio: no', !isFeedStalled(row(), KO - 60));
check('9 min después: todavía no', !isFeedStalled(row(), KO + 9 * 60));
check('10 min después en NS: sí', isFeedStalled(row(), KO + 10 * 60));
check('95 min después en NS (el caso real): sí', isFeedStalled(row(), KO + 95 * 60));
check('en vivo (1H): no', !isFeedStalled(row({ statusShort: '1H', status: 'live' }), KO + 95 * 60));
check('terminado (FT): no', !isFeedStalled(row({ statusShort: 'FT', status: 'finished' }), KO + 300 * 60));
check('aplazado (PST): no', !isFeedStalled(row({ statusShort: 'PST' }), KO + 95 * 60));
check('hora por definir (TBD): no', !isFeedStalled(row({ statusShort: 'TBD' }), KO + 95 * 60));
check('sin código de estado: no', !isFeedStalled(row({ statusShort: undefined }), KO + 95 * 60));
check('sin hora: no', feedStallStartsAt(row({ timestamp: 0 })) === null);
check('kickoff movido (retraso real): cuenta desde la hora nueva', !isFeedStalled(row({ timestamp: KO + 30 * 60 }), KO + 35 * 60));

// ── alerta del servidor
let r = diffFeedStalls({}, [row()], KO + 11 * 60);
check('alerta nueva para Liga MX', r.opened.length === 1 && r.opened[0][0] === '1651509');
check('etiqueta legible', r.opened[0][1].label === 'Liga MX · Guadalajara Chivas vs CF Pachuca');
const open = r.next;
r = diffFeedStalls(open, [row()], KO + 12 * 60);
check('no se repite en la siguiente vuelta', r.opened.length === 0 && r.next['1651509']);
r = diffFeedStalls(open, [row({ statusShort: '2H', status: 'live' })], KO + 40 * 60);
check('se reporta cuando el proveedor se recupera', r.recovered.length === 1 && r.recovered[0][2] === '2H' && !r.next['1651509']);
r = diffFeedStalls(open, [], KO + 3 * 3600);
check('fuera de la ventana: se conserva un día (no se re-alerta)', !!r.next['1651509'] && r.recovered.length === 0);
r = diffFeedStalls(open, [], KO + 25 * 3600);
check('después de un día: se olvida', !r.next['1651509']);
r = diffFeedStalls({}, [row({ popularity: 5, league: 'Division di Honor' })], KO + 60 * 60);
check('ligas menores: sin alerta', r.opened.length === 0);
r = diffFeedStalls({}, [row({ id: '1651506', statusShort: 'FT', status: 'finished' })], KO + 120 * 60);
check('partido que sí se siguió (Atlas–Toluca): sin alerta', r.opened.length === 0);

console.log(failures ? `\n${failures} FALLAS` : '\nTodo bien');
process.exit(failures ? 1 : 0);
