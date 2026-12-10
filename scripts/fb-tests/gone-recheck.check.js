/**
 * Partidos que salen de la lista «en vivo» del proveedor mientras por id siguen «en juego»: cada
 * cuánto se vuelven a pedir para dar con su «Final». Sin emulador:
 *
 *   cd functions && npm run build && node ../scripts/fb-tests/gone-recheck.check.js
 *
 * Caso real: Arsenal–Real Madrid (1635610, 9-dic-2026). Salió de la lista a las 21:56 UTC, la fila
 * tuvo el final a las 21:57 y el aviso «Final del partido» salió a las 22:01, con la única revisión
 * de la regla anterior (una cada 5 minutos).
 */
const path = require('path');
const lib = path.resolve(__dirname, '../../functions/lib');
const { goneRecheckDue, GONE_FAST_SEC, GONE_FAST_EVERY_SEC, GONE_MID_SEC } = require(path.join(lib, 'football/pace.js'));

let failures = 0;
const check = (name, ok) => { if (!ok) failures++; console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}`); };

const T0 = 1796853360; // 2026-12-09 21:56:00 UTC: el partido sale de la lista
check('recién salido (sin marca): se pide ya', goneRecheckDue({}, T0, false));
check('5 s después: todavía no', !goneRecheckDue({ g: T0, gc: T0 }, T0 + 5, false));
check(`${GONE_FAST_EVERY_SEC} s después: sí, en cualquier lectura del minuto`, goneRecheckDue({ g: T0, gc: T0 }, T0 + GONE_FAST_EVERY_SEC, false));
check('a los 3 min 50 s sigue el ritmo rápido', goneRecheckDue({ g: T0, gc: T0 + 215 }, T0 + 230, false));
check('pasados los 4 min: ya no en lecturas intermedias', !goneRecheckDue({ g: T0, gc: T0 + 200 }, T0 + GONE_FAST_SEC + 20, false));
check('pasados los 4 min: sí en la primera lectura del minuto', goneRecheckDue({ g: T0, gc: T0 + 200 }, T0 + GONE_FAST_SEC + 20, true));
check('en el tramo de un minuto no se repite a los 20 s', !goneRecheckDue({ g: T0, gc: T0 + 300 }, T0 + 320, true));
check('pasados 15 min: no al minuto', !goneRecheckDue({ g: T0, gc: T0 + GONE_MID_SEC }, T0 + GONE_MID_SEC + 60, true));
check('pasados 15 min: sí a los 5 min', goneRecheckDue({ g: T0, gc: T0 + GONE_MID_SEC }, T0 + GONE_MID_SEC + 300, true));

// El caso real con lecturas cada 6 s (10 por minuto): cuántas revisiones en los primeros 5 minutos.
let asked = 0;
const e = { g: T0, gc: T0 };
for (let t = T0 + 6; t <= T0 + 300; t += 6) {
  if (goneRecheckDue(e, t, (t - T0) % 60 === 0)) { asked++; e.gc = t; }
}
check(`caso real: ${asked} revisiones en 5 minutos (antes: 1, al minuto 5)`, asked >= 12 && asked <= 20);

if (failures) { console.error(`\n${failures} fallo(s)`); process.exit(1); }
console.log('\nOK');
