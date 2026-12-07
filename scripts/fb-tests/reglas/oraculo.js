// La tabla de reglas aprobada (docs/NOTIFICACIONES_REGLAS.md), en código.
//
// No usa nada del servidor: lee las lecturas de un partido, saca lo que de verdad pasó (eventosDe) y dice qué
// avisos le tocan a cada teléfono de mentira según la tabla (esperadoPara). La prueba compara eso con lo que el
// servidor real mandó. Si la tabla cambia, se cambia aquí.

const tanda = e => /shootout/i.test(e[7] || '');
const esGol = e => e[3] === 'Goal' && !/missed/i.test(e[4]) && !tanda(e);
const esFallo = e => e[3] === 'Goal' && /missed penalty/i.test(e[4]) && !tanda(e);
const esRoja = e => e[3] === 'Card' && /red|second yellow/i.test(e[4]);
const esAmarilla = e => e[3] === 'Card' && /yellow/i.test(e[4]) && !/second/i.test(e[4]);
const esCambio = e => e[3] === 'subst';
const EN_JUEGO = new Set(['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE']);
const FINAL = new Set(['FT', 'AET', 'PEN', 'AWD', 'WO']);

/** «¿Cuánto antes?» del recordatorio (fila F1): 5, 15 o 30 minutos, con 30 segundos de margen (H1). */
const RECORDATORIOS = [5, 15, 30];
const MARGEN_RECORDATORIO = 0.5;
/**
 * Eliminatoria empatada al acabar los 90: el «Final» espera estos segundos por si vienen tiempos extra o penales
 * (H18; en Leverkusen–Leipzig la prórroga apareció 6 minutos después del «terminado»).
 */
const ESPERA_FINAL = 8 * 60;
/**
 * Donde el empate no se juega: cuartos y semifinales de la Liguilla (Liga MX, Expansión y Femenil), en las que
 * avanza el mejor ubicado de la tabla. Ahí el «Final» no espera (Guadalajara 1-1 Monterrey, 6-dic-2026).
 */
const SIN_PRORROGA = liga => ['262', '263', '673'].includes(String(liga && liga.id)) && /quarter|semi/i.test((liga && liga.round) || '');
const ELIMINATORIA = r => !/regular season|group|league (stage|phase)|apertura - \d|clausura - \d/i.test(r || '')
  && /round of \d|1\/\d|quarter|semi|final|knock.?out|play.?offs?|preliminary|qualifying|replay|\d+(st|nd|rd|th) round/i.test(r || '');
/** Goleada del rival: por 3 goles o más (decisión del dueño, 3-dic-2026). */
const GOLEADA = 3;

/**
 * Lo que pasó en el partido, lectura por lectura. Cada evento: { t, tipo, fila, lado, marcador, jugador, ... }.
 * `tipo` usa los mismos nombres que el servidor pone en el aviso (data.type) para poder compararlos.
 */
function eventosDe(p) {
  const L = p.meta.local.id, V = p.meta.visita.id, id = n => (n && p.meta.jugadores[n]) || null;
  const lado = e => (e[2] === L ? 'home' : 'away');
  const deLado = (ev, s, f) => ev.filter(e => lado(e) === s && f(e));
  const out = [], visto = {};
  // El final de verdad es el primer estado final después de la última lectura con el balón en juego
  // (hay partidos que pasan por «FT» a los 90 antes de irse a la prórroga).
  let ultimoEnJuego = -1;
  p.lecturas.forEach((r, i) => { if (EN_JUEGO.has(r.st)) ultimoEnJuego = i; });
  const iFinal = p.lecturas.findIndex((r, i) => i > ultimoEnJuego && FINAL.has(r.st) && ultimoEnJuego >= 0);
  let prev = null, rojas = { home: 0, away: 0 }, bajo = { home: 0, away: 0 }, tQuita = { home: 0, away: 0 }, tRoja = { home: 0, away: 0 }, tGol = 0;

  p.lecturas.forEach((r, i) => {
    const g = [r.g[0] || 0, r.g[1] || 0], base = { t: r.t, marcador: g };
    const pon = e => out.push({ ...base, ...e });
    if (r.x && r.x.alineaciones) {
      pon({ tipo: 'lineups', fila: 'F2' });
      for (const j of p.meta.titulares) pon({ tipo: 'playerLineup', fila: 'F3', jugador: j.id, lado: j.equipo === L ? 'home' : 'away' });
    }
    if (r.x && r.x.retraso) pon({ tipo: 'kickoffDelayed', fila: r.x.retraso === 'postponed' ? 'F5' : 'F4' });
    if (r.st === 'NS') {
      const faltan = (p.meta.ts - r.t) / 60;
      for (const min of RECORDATORIOS) {
        // Sale en la primera lectura entre 30 s antes y 2 min después de la hora elegida (el sondeo corre cada minuto);
        // más tarde ya no («comienza en 15 min» a 1 minuto del inicio sería falso).
        if (!visto['rec' + min] && faltan > min - 2 && faltan <= min + MARGEN_RECORDATORIO) { visto['rec' + min] = true; pon({ tipo: 'matchReminder', fila: 'F1', antes: min }); }
      }
      prev = { ...r, g, sinEmpezar: true };
      return;
    }
    const cuenta = f => ({ home: deLado(r.ev, 'home', f).length, away: deLado(r.ev, 'away', f).length });
    const c = { gol: cuenta(esGol), roja: cuenta(esRoja), ama: cuenta(esAmarilla), cam: cuenta(esCambio), fallo: cuenta(esFallo) };
    const ceros = () => ({ gol: { home: 0, away: 0 }, roja: { home: 0, away: 0 }, ama: { home: 0, away: 0 }, cam: { home: 0, away: 0 }, fallo: { home: 0, away: 0 } });
    let a;
    if (!prev) {
      // Primera vez que se ve el partido, ya empezado: «Empieza» solo si van 5 minutos o menos; lo anterior no se avisa.
      if (r.st === '1H' && (r.el || 0) <= 5) pon({ tipo: 'matchStart', fila: 'F6' });
      rojas = { ...c.roja };
      prev = { ...r, g, c };
      return;
    }
    if (prev.sinEmpezar) {
      if (r.st === '1H') pon({ tipo: 'matchStart', fila: 'F6' });
      a = { st: 'NS', g: [0, 0], c: ceros() };
    } else a = prev;

    // Goles: un aviso por lectura y equipo aunque hayan caído dos (decisión del dueño); el del jugador, uno por gol.
    // El dato de quién anotó puede llegar una lectura después que el marcador: el aviso del jugador se espera
    // cuando ya se sabe quién fue (`tarde`), y el del equipo no debe nombrar al goleador de un gol anterior.
    ['home', 'away'].forEach((s, k) => {
      const goles = deLado(r.ev, s, esGol), nuevos = goles.slice(a.c.gol[s]), sube = g[k] > a.g[k];
      if (sube) {
        const u = nuevos[nuevos.length - 1];
        const clase = u && /own goal/i.test(u[4]) ? 'F9' : u && /penalty/i.test(u[4]) ? 'F8' : 'F7';
        pon({ tipo: 'goal', fila: clase, lado: s, nuevos: nuevos.map(e => e[5]), viejos: goles.slice(0, a.c.gol[s]).map(e => e[5]) }); tGol = r.t;
      }
      for (const e of nuevos) if (!/own goal/i.test(e[4]) && id(e[5])) pon({ tipo: 'playerGoal', fila: 'F11', lado: s, jugador: id(e[5]), tGol: r.t, varios: nuevos.length > 1, tarde: !sube });
    });
    if (g[0] + g[1] < a.g[0] + a.g[1]) pon({ tipo: 'goalCancelled', fila: 'F10', lado: g[0] < a.g[0] ? 'home' : 'away', tOriginal: tGol });

    if (a.st === '1H' && r.st === 'HT' && !visto.ht) { visto.ht = true; pon({ tipo: 'halftime', fila: 'F17' }); }
    if (a.st === 'HT' && r.st === '2H' && !visto.h2) { visto.h2 = true; pon({ tipo: 'secondHalfStart', fila: 'F18' }); }
    if (r.st === 'ET' && !visto.et) { visto.et = true; pon({ tipo: 'extraTimeStart', fila: 'F19' }); }
    if (r.st === 'P' && !visto.pen) { visto.pen = true; pon({ tipo: 'penaltiesStart', fila: 'F20' }); }
    if (['SUSP', 'INT', 'ABD'].includes(r.st) && ['1H', '2H', 'ET', 'P', 'LIVE'].includes(a.st) && !visto.susp) { visto.susp = true; pon({ tipo: 'matchSuspended', fila: 'F21' }); }

    // Eliminatoria empatada que llega a «terminado» a los 90: «Fin de los 90 minutos» en el acto, una vez
    // (dueño, 7-dic-2026); el «Final» de verdad sale después de la espera, o viene la prórroga.
    if (r.st === 'FT' && [...EN_JUEGO, 'SUSP', 'INT'].includes(a.st) && g[0] === g[1] && !visto.r90
        && ELIMINATORIA(p.meta.liga.round) && !SIN_PRORROGA(p.meta.liga)) {
      visto.r90 = true; pon({ tipo: 'regulationEnd', fila: 'F27' });
    }

    if (i === iFinal) {
      // Eliminatoria empatada en «terminado»: el «Final» sale después de la espera (si no vino la prórroga).
      const espera = r.st === 'FT' && g[0] === g[1] && ELIMINATORIA(p.meta.liga.round) && !SIN_PRORROGA(p.meta.liga) ? ESPERA_FINAL : 0;
      pon({ tipo: 'matchEnd', fila: 'F22', t: r.t + espera });
      if (g[0] !== g[1] && r.st !== 'AWD' && r.st !== 'WO') {
        const s = g[0] < g[1] ? 'home' : 'away', grande = Math.abs(g[0] - g[1]) >= GOLEADA;
        pon({ tipo: grande ? 'rivalBigLoss' : 'rivalLoss', fila: grande ? 'F24' : 'F23', lado: s, margen: Math.abs(g[0] - g[1]) });
      } else if (r.st === 'PEN' && r.pen && r.pen[0] !== r.pen[1]) {
        pon({ tipo: 'rivalLoss', fila: 'F23', lado: r.pen[0] < r.pen[1] ? 'home' : 'away', margen: 0 });
      }
    }

    for (const s of ['home', 'away']) {
      const nuevas = deLado(r.ev, s, esRoja).slice(a.c.roja[s]);
      if (c.roja[s] > a.c.roja[s] && c.roja[s] > rojas[s]) {
        for (const e of nuevas) {
          pon({ tipo: 'redCard', fila: 'F12', lado: s });
          if (id(e[5])) pon({ tipo: 'playerRedCard', fila: 'F14', lado: s, jugador: id(e[5]) });
          pon({ tipo: 'rivalRedCard', fila: 'F25', lado: s });
        }
        rojas[s] = c.roja[s]; bajo[s] = 0; tRoja[s] = r.t;
      }
      // Roja anulada: la cuenta se queda abajo dos lecturas seguidas (así no se inventa por un tropiezo de los datos).
      if (c.roja[s] >= rojas[s]) bajo[s] = 0;
      else {
        bajo[s]++;
        if (bajo[s] === 1) tQuita[s] = r.t;
        if (bajo[s] >= 2) { pon({ tipo: 'redCardCancelled', fila: 'F13', lado: s, tOriginal: tRoja[s], tQuita: tQuita[s] }); rojas[s] = c.roja[s]; bajo[s] = 0; }
      }
      // Amarillas y cambios: un aviso por equipo y lectura que nombra a todos (dos amarillas juntas, cambio doble o triple).
      if (c.ama[s] > a.c.ama[s]) pon({ tipo: 'yellowCard', fila: 'F15', lado: s, n: c.ama[s] - a.c.ama[s] });
      if (c.cam[s] > a.c.cam[s]) pon({ tipo: 'substitution', fila: 'F16', lado: s, n: c.cam[s] - a.c.cam[s] });
      for (let n = a.c.fallo[s]; n < c.fallo[s]; n++) pon({ tipo: 'rivalPenMiss', fila: 'F26', lado: s });
    }
    prev = { ...r, g, c };
  });
  // Partido que pasó por un estado «final» y luego siguió (prórroga): sirve para clasificar lo que falle ahí.
  const finalFalso = p.lecturas.some((r, i) => i < ultimoEnJuego && FINAL.has(r.st));
  for (const e of out) e.finalFalso = finalFalso;
  return out;
}

const PREVIOS = new Set(['lineups', 'playerLineup', 'matchReminder', 'kickoffDelayed', 'matchStart']);
const INTERRUPTOR = {
  goal: 'goals', goalCancelled: 'goals', redCard: 'redCards', redCardCancelled: 'redCards', yellowCard: 'yellowCards',
  substitution: 'substitutions', halftime: 'fases', secondHalfStart: 'fases', extraTimeStart: 'fases', penaltiesStart: 'fases', regulationEnd: 'fases',
  matchSuspended: 'fases', matchEnd: 'fases', matchStart: 'matchStart', kickoffDelayed: 'matchStart', lineups: 'lineups',
  matchReminder: 'matchReminder',
};
const DEL_JUGADOR = { playerGoal: 'goal', playerRedCard: 'redCard', playerLineup: 'lineups' };
const DEL_RIVAL = { rivalLoss: 'rivalResult', rivalBigLoss: 'rivalResult', rivalRedCard: 'rivalRedCard', rivalPenMiss: 'rivalPenMiss' };

/** Clave para emparejar un aviso esperado con uno recibido. */
function claveDe(tipo, lado, marcador, jugador) {
  const previo = PREVIOS.has(tipo);
  return [tipo, previo && tipo !== 'playerLineup' ? '' : (lado || ''), previo ? '' : `${marcador[0]}-${marcador[1]}`, DEL_JUGADOR[tipo] ? String(jugador || '') : ''].join('|');
}

/**
 * Los avisos que la tabla dice que recibe este teléfono en este partido: [{ t, clave, tipo, fila }].
 * `u`: { equipos, rivales, jugadores, prefs (completas), silenciado, estadio (minutos), campana, ajustes }.
 */
function esperadoPara(u, p, eventos) {
  const general = u.prefs, P = { ...u.prefs, ...(u.ajustes || {}) };          // C4: el ajuste de este partido manda
  if (!general.notificationsEnabled || u.silenciado) return [];              // C4 y C5 (silenciar apaga todo, también al jugador)
  const L = String(p.meta.local.id), V = String(p.meta.visita.id);
  const sigue = !!u.campana || u.equipos.includes(L) || u.equipos.includes(V); // C1 y C11: sin herencia de selecciones
  const on = tipo => { const k = INTERRUPTOR[tipo]; return k === 'fases' ? (P.halftime || P.matchEnd) : !!P[k]; };
  const eq = s => (s === 'home' ? L : V);
  const espera = u.estadio ? u.estadio * 60 : 0;
  const out = [];
  for (const e of eventos) {
    let toca = false;
    if (INTERRUPTOR[e.tipo]) toca = sigue && on(e.tipo);                                   // C2 y C3: todo el partido, un solo aviso
    if (e.tipo === 'matchReminder' && e.antes !== (RECORDATORIOS.includes(+P.matchReminderMinutes) ? +P.matchReminderMinutes : 15)) toca = false; // H1
    else if (DEL_JUGADOR[e.tipo]) toca = u.jugadores.includes(String(e.jugador)) && !(sigue && on(DEL_JUGADOR[e.tipo])); // C9
    else if (DEL_RIVAL[e.tipo]) {
      toca = u.rivales.includes(eq(e.lado)) && !!general[DEL_RIVAL[e.tipo]];
      if (e.tipo === 'rivalRedCard' && sigue && on('redCard')) toca = false;               // F25: ya le llega la roja normal
    }
    if (!toca) continue;
    out.push({ t: e.t + (PREVIOS.has(e.tipo) ? 0 : espera), clave: claveDe(e.tipo, e.lado, e.marcador, e.jugador), tipo: e.tipo, fila: e.fila, ev: e });
  }
  if (!espera) return out;
  // C7 con Modo Estadio: si se anuló antes de que llegara el aviso retrasado, no llega ninguno de los dos.
  const fuera = new Set();
  for (const x of out) {
    const anula = x.tipo === 'goalCancelled' ? ['goal', 'playerGoal'] : x.tipo === 'redCardCancelled' ? ['redCard', 'playerRedCard', 'rivalRedCard'] : null;
    if (!anula) continue;
    const cuando = x.ev.tQuita || x.ev.t;
    if (cuando - x.ev.tOriginal >= espera) continue;
    fuera.add(x);
    for (const y of out) if (anula.includes(y.tipo) && y.ev.t === x.ev.tOriginal && y.ev.lado === x.ev.lado) fuera.add(y);
  }
  // Un aviso de jugador o de rival por un gol o una roja que se anuló a tiempo tampoco llega, aunque no siga al equipo.
  for (const e of eventos) {
    const anula = e.tipo === 'goalCancelled' ? ['playerGoal'] : e.tipo === 'redCardCancelled' ? ['playerRedCard', 'rivalRedCard'] : null;
    if (!anula || (e.tQuita || e.t) - e.tOriginal >= espera) continue;
    for (const y of out) if (anula.includes(y.tipo) && y.ev.t === e.tOriginal && y.ev.lado === e.lado) fuera.add(y);
  }
  return out.filter(x => !fuera.has(x));
}

/** Título que la tabla aprobada pide para cada tipo de aviso. */
const TITULO = {
  goal: /^⚽ (¡GOL de .+!|¡Gol de penal de .+!|Autogol de .+)$/u,
  goalCancelled: /^🚫 (El VAR anula gol|Gol anulado) de .+$/u,
  matchStart: /^⚽ ¡Empieza el partido!$/u,
  kickoffDelayed: /^⏰ Partido (retrasado|aplazado)$/u,
  halftime: /^⏱️ Medio tiempo$/u,
  secondHalfStart: /^¡Arranca el segundo tiempo!$/u,
  matchEnd: /^🏁 Final del partido$/u,
  redCard: /^🟥 TARJETA ROJA$/u,
  redCardCancelled: /^🟥↩️ Se anula la expulsión de .+$/u,
  yellowCard: /^🟨 Tarjeta amarilla$/u,
  substitution: /^🔄 Cambios? · .+$/u,
  extraTimeStart: /^⏱️ ¡Prórroga!$/u,
  regulationEnd: /^⏱️ Fin de los 90 minutos$/u,
  penaltiesStart: /^🥅 ¡Tanda de penales!$/u,
  matchSuspended: /^⚠️ Partido suspendido$/u,
  matchReminder: /^⏰ ¡El partido comienza pronto!$/u,
  lineups: /^📋 Alineaciones confirmadas$/u,
  rivalLoss: /^😈 .+ perdió$/u,
  rivalBigLoss: /^😈 ¡Goleada al .+!$/u,
  rivalRedCard: /^🟥😈 Roja al .+$/u,
  rivalPenMiss: /^😈 .+ falló un penal$/u,
  playerGoal: /^⚽ ¡Gol (de penal )?de .+!$/u,
  playerRedCard: /^🟥 Expulsado: .+$/u,
  playerLineup: /^📋 .+ es titular$/u,
};
/** Texto del aviso contra la tabla: null si está bien, o qué no coincide. */
function textoMal(tipo, titulo, cuerpo) {
  if (!TITULO[tipo]) return `tipo de aviso que no está en la tabla: ${tipo}`;
  if (!TITULO[tipo].test(titulo)) return `título «${titulo}»`;
  if (tipo === 'rivalBigLoss' && /🤭/u.test(cuerpo)) return `texto con «🤭»: «${cuerpo}»`;
  return null;
}

module.exports = { eventosDe, esperadoPara, claveDe, textoMal, PREVIOS, INTERRUPTOR, DEL_JUGADOR, GOLEADA };
