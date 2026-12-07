// Los partidos de la prueba de reglas: los grabados de verdad y los de guion.
//
// Un partido es { id, nombre, origen, meta, lecturas }. Cada lectura es lo que el proveedor contestaba en ese
// momento, en el formato compacto de las grabaciones: { t, st, el, ex, g:[local, visita], ev:[[minuto, extra,
// equipo, tipo, detalle, jugador, asistencia, comentario]], pen:[local, visita], x:{ alineaciones, retraso } }.
// Los de guion cubren lo que no pasó en los grabados (gol anulado, roja anulada, penales, retrasos…).
const fs = require('fs');
const path = require('path');

const MEDICIONES = path.resolve(__dirname, '../../../docs/prototipos/f1/mediciones');
const META = JSON.parse(fs.readFileSync(path.join(__dirname, 'grabados.json'), 'utf8'));

function grabados() {
  return Object.keys(META).map(id => {
    const lecturas = fs.readFileSync(path.join(MEDICIONES, `fb_${id}.jsonl`), 'utf8').trim().split('\n').map(l => JSON.parse(l));
    const meta = { ...META[id] };
    // Jugadores a seguir en la prueba: los que anotaron o fueron expulsados (con id conocido).
    const ult = lecturas[lecturas.length - 1].ev;
    meta.clave = [...new Set(ult.filter(e => (e[3] === 'Goal' && !/missed|own/i.test(e[4])) || (e[3] === 'Card' && /red/i.test(e[4]))).map(e => meta.jugadores[e[5]]).filter(Boolean))].slice(0, 8);
    const fin = lecturas[lecturas.length - 1];
    return { id, origen: 'grabado', nombre: `${meta.local.name} ${fin.g[0] ?? '-'}-${fin.g[1] ?? '-'} ${meta.visita.name} (${meta.liga.name}, grabado)`, meta, lecturas };
  });
}

// ── Guiones ─────────────────────────────────────────────────────────────────
const K = 1796300000;                       // hora de inicio de los partidos de guion (segundos)
const LIGA_MX = { id: 262, name: 'Liga MX', country: 'Mexico', season: 2026, round: 'Apertura - 17' };
const AME = 2287, MTY = 2282;
const JUG = { 'H. Martín': 101, 'K. Álvarez': 102, 'E. Cerrillo': 103, 'A. Cervantes': 104, 'B. Rodríguez': 105, 'L. Orellano': 201, 'G. Berterame': 202, 'S. Canales': 203, 'J. Corona': 204, 'O. Ocampos': 205 };

/** Arma las lecturas de un guion: cada paso es [segundos desde el inicio, cambio sobre el estado]. */
function guion(id, nombre, meta, pasos) {
  const s = { st: 'NS', el: null, ex: null, g: [null, null], ev: [], pen: null };
  const lecturas = pasos.map(([seg, cambio]) => {
    const x = {};
    if (cambio) cambio(s, x);
    return { t: meta.ts + seg, st: s.st, el: s.el, ex: s.ex, g: [...s.g], ev: s.ev.map(e => [...e]), pen: s.pen ? [...s.pen] : null, ...(Object.keys(x).length ? { x } : {}) };
  });
  return { id: String(id), origen: 'guion', nombre: `${nombre} (guion)`, meta, lecturas };
}
const ev = (min, equipo, tipo, detalle, jugador, asist = null, com = null) => [min, null, equipo, tipo, detalle, jugador, asist, com];
const metaMx = (clave, extra = {}) => ({
  ts: K, liga: LIGA_MX, local: { id: AME, name: 'Club America' }, visita: { id: MTY, name: 'Monterrey' }, jugadores: JUG, clave,
  titulares: [{ id: 101, name: 'H. Martín', equipo: AME }, { id: 102, name: 'K. Álvarez', equipo: AME }, { id: 201, name: 'L. Orellano', equipo: MTY }, { id: 202, name: 'G. Berterame', equipo: MTY }],
  ...extra,
});

function guiones() {
  const completo = guion(900001, 'América 3-3 Monterrey, penales 3-4: partido con de todo', metaMx([101, 102, 201]), [
    [-3600, (s, x) => { x.alineaciones = true; }],
    [-1200],
    [-930],                                                                                   // faltan 15 min y medio: recordatorio
    [-60],
    [0, s => { s.st = '1H'; s.el = 1; s.g = [0, 0]; }],
    [600, s => { s.el = 10; s.g = [0, 1]; s.ev.push(ev(10, MTY, 'Goal', 'Normal Goal', 'L. Orellano')); }],
    [615],
    [720, s => { s.el = 12; s.g = [0, 0]; s.ev.pop(); s.ev.push(ev(12, MTY, 'Var', 'Goal cancelled', 'L. Orellano')); }],   // el VAR lo anula 2 min después
    [1200, s => { s.el = 20; s.g = [1, 0]; s.ev.push(ev(20, AME, 'Goal', 'Penalty', 'H. Martín')); }],
    [1500, s => { s.el = 25; s.g = [1, 1]; s.ev.push(ev(25, MTY, 'Goal', 'Own Goal', 'K. Álvarez')); }],                 // autogol de América
    [1800, s => { s.el = 30; s.ev.push(ev(30, AME, 'Card', 'Yellow Card', 'E. Cerrillo', null, 'Foul')); }],
    [2100, s => { s.el = 35; s.ev.push(ev(35, AME, 'Card', 'Red Card', 'K. Álvarez', null, 'Serious foul')); }],
    [2115],
    [2160, s => { s.el = 36; s.ev = s.ev.filter(e => !(e[3] === 'Card' && e[4] === 'Red Card')); }],                      // la roja desaparece
    [2175],                                                                                   // segunda lectura sin la roja: anulada
    [2700, s => { s.st = 'HT'; s.el = 45; }],
    [3600, s => { s.st = '2H'; s.el = 46; }],
    [3900, s => { s.el = 51; s.ev.push(ev(51, AME, 'Goal', 'Missed Penalty', 'H. Martín')); }],
    [4500, s => { s.el = 61; s.ev.push(ev(61, AME, 'subst', 'Substitution 1', 'A. Cervantes', 'E. Cerrillo')); }],
    [4800, s => { s.el = 66; s.ev.push(ev(66, MTY, 'subst', 'Substitution 1', 'J. Corona', 'O. Ocampos'), ev(66, MTY, 'subst', 'Substitution 2', 'S. Canales', 'G. Berterame')); }],   // cambio doble
    [5100, s => { s.el = 71; s.g = [1, 3]; s.ev.push(ev(70, MTY, 'Goal', 'Normal Goal', 'L. Orellano'), ev(71, MTY, 'Goal', 'Normal Goal', 'G. Berterame')); }],                    // dos goles entre dos lecturas
    [5700, s => { s.el = 81; s.ev.push(ev(81, MTY, 'Card', 'Red Card', 'O. Ocampos', null, 'Violent conduct')); }],
    [6000, s => { s.el = 86; s.g = [2, 3]; s.ev.push(ev(86, AME, 'Goal', 'Normal Goal', 'H. Martín')); }],
    [6180, s => { s.el = 89; s.g = [3, 3]; s.ev.push(ev(89, AME, 'Goal', 'Normal Goal', 'B. Rodríguez')); }],
    [6360, s => { s.st = 'ET'; s.el = 91; }],
    [8400, s => { s.st = 'P'; s.el = 120; }],
    [8700, s => { s.ev.push(ev(120, AME, 'Goal', 'Missed Penalty', 'H. Martín', null, 'Penalty Shootout'), ev(120, MTY, 'Goal', 'Penalty', 'L. Orellano', null, 'Penalty Shootout')); }],   // en la tanda no hay avisos de penal fallado ni de gol
    [9000, s => { s.st = 'PEN'; s.pen = [3, 4]; }],
    [9060],
  ]);

  const goleada = guion(900002, 'América 0-3 Monterrey: goleada por tres', metaMx([201]), [
    [45, s => { s.st = '1H'; s.el = 1; s.g = [0, 0]; }],                                      // el servidor lo ve por primera vez ya empezado
    [600, s => { s.el = 10; s.g = [0, 1]; s.ev.push(ev(10, MTY, 'Goal', 'Normal Goal', 'L. Orellano')); }],
    [1500, s => { s.el = 25; s.g = [0, 2]; s.ev.push(ev(25, MTY, 'Goal', 'Normal Goal', 'G. Berterame')); }],
    [2700, s => { s.st = 'HT'; s.el = 45; }],
    [3600, s => { s.st = '2H'; s.el = 46; }],
    [4200, s => { s.el = 56; s.g = [0, 3]; s.ev.push(ev(56, MTY, 'Goal', 'Normal Goal', 'L. Orellano')); }],
    [6300, s => { s.st = 'FT'; s.el = 90; }],
    [6360],
  ]);

  const retraso = guion(900003, 'América vs Monterrey: se retrasa y luego se aplaza', metaMx([]), [
    [-3000, (s, x) => { x.retraso = '1 h 30 min'; }],
    [-2400],
    [-1800, (s, x) => { x.retraso = 'postponed'; }],
  ]);

  const suspendido = guion(900004, 'América 0-0 Monterrey: suspendido al 30', metaMx([]), [
    [-60],
    [0, s => { s.st = '1H'; s.el = 1; s.g = [0, 0]; }],
    [1800, s => { s.st = 'SUSP'; s.el = 30; }],
    [1860],
  ]);

  const tarde = guion(900005, 'América 0-1 Monterrey: el servidor lo ve por primera vez al minuto 60', metaMx([201]), [
    [4400, s => { s.st = '2H'; s.el = 60; s.g = [0, 0]; s.ev.push(ev(20, AME, 'Card', 'Yellow Card', 'E. Cerrillo'), ev(40, AME, 'Card', 'Red Card', 'K. Álvarez')); }],
    [4460],
    [4800, s => { s.el = 66; s.g = [0, 1]; s.ev.push(ev(66, MTY, 'Goal', 'Normal Goal', 'L. Orellano')); }],
    [6300, s => { s.st = 'FT'; s.el = 90; }],
  ]);

  const sub17 = guion(900006, 'México Sub-17 1-0 Brasil Sub-17', {
    ts: K, liga: { id: 587, name: 'World Cup - U17', country: 'World', season: 2026, round: 'Group Stage - 1' },
    local: { id: 9001, name: 'Mexico U17' }, visita: { id: 9002, name: 'Brazil U17' }, jugadores: { 'G. Mora': 301 }, clave: [], titulares: [],
    mayores: { 9001: '16', 9002: '6' },
  }, [
    [-60],
    [0, s => { s.st = '1H'; s.el = 1; s.g = [0, 0]; }],
    [900, s => { s.el = 15; s.g = [1, 0]; s.ev.push(ev(15, 9001, 'Goal', 'Normal Goal', 'G. Mora')); }],
    [2700, s => { s.st = 'HT'; s.el = 45; }],
    [3600, s => { s.st = '2H'; s.el = 46; }],
    [6300, s => { s.st = 'FT'; s.el = 90; }],
  ]);

  // Vuelta de una eliminatoria que termina empatada a los 90 y no tiene prórroga (se decidió por el global): el
  // «Final» sale unos minutos después del «terminado» (H18). Lecturas antes del inicio para los tres recordatorios (H1).
  const vuelta = guion(900007, 'América 1-1 Monterrey, vuelta de cuartos: empate a los 90 sin prórroga', metaMx([201, 101], {
    liga: { ...LIGA_MX, round: 'Apertura - Quarter-finals' },
  }), [
    [-2400],
    [-1820],                                                                                  // faltan 30 min y 20 s: recordatorio de 30
    [-1500],
    [-920],                                                                                   // faltan 15 min y 20 s: recordatorio de 15
    [-600],
    [-320],                                                                                   // faltan 5 min y 20 s: recordatorio de 5
    [0, s => { s.st = '1H'; s.el = 1; s.g = [0, 0]; }],
    [1200, s => { s.el = 20; s.g = [0, 1]; s.ev.push(ev(20, MTY, 'Goal', 'Normal Goal', 'L. Orellano')); }],
    [2700, s => { s.st = 'HT'; s.el = 45; }],
    [3600, s => { s.st = '2H'; s.el = 46; }],
    [5400, s => { s.el = 76; s.g = [1, 1]; s.ev.push(ev(76, AME, 'Goal', 'Normal Goal', 'H. Martín')); }],
    [6300, s => { s.st = 'FT'; s.el = 90; }],
    [6330],
    [6600],
  ]);

  // Final a partido único empatada a los 90 (dueño, 7-dic-2026, «opción A»): «Fin de los 90 minutos» en el acto;
  // el proveedor dice «terminado» y cinco minutos después aparece la prórroga. Un solo «Final», el de verdad.
  const prorroga = guion(900008, 'América 2-1 Monterrey, final: fin de los 90, prórroga y final', metaMx([201, 101], {
    liga: { ...LIGA_MX, round: 'Apertura - Final' },
  }), [
    [-60],
    [0, s => { s.st = '1H'; s.el = 1; s.g = [0, 0]; }],
    [1200, s => { s.el = 20; s.g = [0, 1]; s.ev.push(ev(20, MTY, 'Goal', 'Normal Goal', 'L. Orellano')); }],
    [2700, s => { s.st = 'HT'; s.el = 45; }],
    [3600, s => { s.st = '2H'; s.el = 46; }],
    [5400, s => { s.el = 76; s.g = [1, 1]; s.ev.push(ev(76, AME, 'Goal', 'Normal Goal', 'H. Martín')); }],
    [6300, s => { s.st = 'FT'; s.el = 90; }],
    [6360],
    [6600, s => { s.st = 'ET'; s.el = 91; }],
    [7500, s => { s.el = 105; s.g = [2, 1]; s.ev.push(ev(105, AME, 'Goal', 'Normal Goal', 'H. Martín')); }],
    [8700, s => { s.st = 'AET'; s.el = 120; }],
    [8760],
  ]);

  // La misma final sin prórroga a la vista: «Fin de los 90 minutos» y, pasada la espera, el «Final».
  const sinProrroga = guion(900009, 'América 1-1 Monterrey, final: fin de los 90 y el final tras la espera', metaMx([201, 101], {
    liga: { ...LIGA_MX, round: 'Apertura - Final' },
  }), [
    [-60],
    [0, s => { s.st = '1H'; s.el = 1; s.g = [0, 0]; }],
    [1200, s => { s.el = 20; s.g = [0, 1]; s.ev.push(ev(20, MTY, 'Goal', 'Normal Goal', 'L. Orellano')); }],
    [2700, s => { s.st = 'HT'; s.el = 45; }],
    [3600, s => { s.st = '2H'; s.el = 46; }],
    [5400, s => { s.el = 76; s.g = [1, 1]; s.ev.push(ev(76, AME, 'Goal', 'Normal Goal', 'H. Martín')); }],
    [6300, s => { s.st = 'FT'; s.el = 90; }],
    [6360],
    [6780],                                                                                   // 8 minutos después: se acabó la espera
    [6840],
  ]);

  return [completo, goleada, retraso, suspendido, tarde, sub17, vuelta, prorroga, sinProrroga];
}

module.exports = { grabados, guiones };
