// Prueba de la tabla de reglas de notificaciones de fútbol (docs/NOTIFICACIONES_REGLAS.md).
//
// Pasa partidos grabados de verdad y partidos de guion por el código REAL del servidor (detector, envío, Modo
// Estadio) y entrega cada aviso a «teléfonos de mentira» cuyos temas salen del código REAL de la app. Luego compara
// lo que recibió cada teléfono con lo que dice la tabla aprobada (reglas/oraculo.js): qué aviso, una sola vez y a
// qué hora. Nada sale del proceso: FCM, Cloud Tasks y Firestore son anotadores en memoria.
//
//   cd functions && npm ci && npm run build
//   cd ../scripts/fb-tests && npm install && node reglas.check.js          (resumen)
//   node reglas.check.js -v                                                 (con cada aviso de cada teléfono)
//
// Termina con error si aparece una diferencia que no esté en la lista de pendientes conocidos (CONOCIDOS, abajo),
// o si un pendiente conocido deja de fallar sin que se haya quitado de la lista.
process.env.GCLOUD_PROJECT = 'demo-analistas';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:1';   // nunca se marca: las llamadas a la base se reemplazan
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

// El servidor escribe su bitácora en la salida; aquí estorba.
for (const flujo of [process.stdout, process.stderr]) {
  const escribe = flujo.write.bind(flujo);
  flujo.write = (trozo, ...resto) => (typeof trozo === 'string' && /^\{"[^\n]*"severity":/.test(trozo) ? true : escribe(trozo, ...resto));
}

const here = __dirname, root = path.resolve(here, '../..');
const lib = p => require(path.join(root, 'functions', 'lib', p));
const VERBOSO = process.argv.includes('-v');
const { grabados, guiones } = require('./reglas/partidos.js');
const { eventosDe, esperadoPara, claveDe, textoMal, INTERRUPTOR, DEL_JUGADOR } = require('./reglas/oraculo.js');

// ── El lado de la app, con su código real ───────────────────────────────────
async function cargaApp() {
  const stub = n => path.join(here, 'stubs', n);
  const plugin = { name: 'stubs', setup(b) {
    const rel = (re, f) => b.onResolve({ filter: re }, a => (a.path.startsWith('.') ? { path: stub(f) } : null));
    b.onResolve({ filter: /^@react-native-async-storage\/async-storage$/ }, () => ({ path: stub('async-storage.ts') }));
    b.onResolve({ filter: /^@react-native-firebase\/messaging$/ }, () => ({ path: stub('messaging.ts') }));
    b.onResolve({ filter: /^react-native$/ }, () => ({ path: stub('react-native.ts') }));
    rel(/(^|\/)firebase$/, 'firebase.ts'); rel(/(^|\/)i18n$/, 'i18n.ts'); rel(/(^|\/)fcmInit$/, 'fcmInit.ts'); rel(/(^|\/)sentry$/, 'sentry.ts');
    rel(/(^|\/)teamFamilies$/, 'teamFamilies.ts'); rel(/(^|\/)NotificationPrefsContext$/, 'notificationPrefsContext.ts');
  } };
  const outfile = path.join(here, '.build', 'reglas-app.js');
  fs.mkdirSync(path.dirname(outfile), { recursive: true });
  await esbuild.build({ entryPoints: [path.join(here, 'reglas', 'app.ts')], outfile, bundle: true, platform: 'node', format: 'cjs', target: 'node20', nodePaths: [path.join(root, 'node_modules'), path.join(here, 'node_modules')], logLevel: 'error', plugins: [plugin] });
  return require(outfile);
}

// ── El servidor real, con FCM, Cloud Tasks y Firestore de mentira ───────────
const adminInit = lib('admin-init.js');
const mundo = { reloj: 0, telefonos: [], entregas: [], tareas: [], idsTarea: new Set(), docs: new Map() };
const cumple = (condicion, temas) => {
  const js = condicion.replace(/'([^']+)' in topics/g, (_, t) => (temas.has(t) ? 'true' : 'false'));
  if (!/^[\s()!&|truefals]+$/.test(js)) throw new Error('condición de FCM que no se entiende: ' + condicion);
  return Function(`return (${js});`)();
};
// `tapa`: el identificador con el que el teléfono reemplaza un aviso por otro (apns-collapse-id en iPhone, tag en Android).
const entrega = (tel, m) => mundo.entregas.push({ tel: tel.id, t: mundo.reloj, tipo: m.data.type, titulo: m.notification.title, cuerpo: m.notification.body, data: m.data,
  tapa: (m.apns && m.apns.headers && m.apns.headers['apns-collapse-id']) || (m.android && m.android.collapseKey) || null });
Object.defineProperty(adminInit.admin, 'messaging', { configurable: true, value: () => ({
  send: async m => {
    if (m.data && m.data.legacy === '1') return 'ok';                   // copia para versiones viejas de la app: otros temas
    const cond = m.condition || `'${m.topic}' in topics`;
    for (const tel of mundo.telefonos) if (cumple(cond, tel.temas)) entrega(tel, m);
    return 'ok';
  },
  sendEachForMulticast: async m => {
    for (const tok of m.tokens) { const tel = mundo.telefonos.find(x => x.token === tok); if (tel) entrega(tel, m); }
    return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) };
  },
  subscribeToTopic: async tokens => ({ successCount: tokens.length, failureCount: 0, errors: [] }),
  unsubscribeFromTopic: async tokens => ({ successCount: tokens.length, failureCount: 0, errors: [] }),
}) });
const docRef = p => ({
  path: p,
  get: async () => ({ exists: mundo.docs.has(p), data: () => mundo.docs.get(p) }),
  set: async d => { mundo.docs.set(p, { ...(mundo.docs.get(p) || {}), ...d }); },
  update: async d => { mundo.docs.set(p, { ...(mundo.docs.get(p) || {}), ...d }); },
  delete: async () => { mundo.docs.delete(p); },
});
adminInit.db.doc = docRef;
adminInit.db.getAll = async (...refs) => refs.map(r => ({ exists: mundo.docs.has(r.path), data: () => mundo.docs.get(r.path) }));

const notify = lib('football/notify.js');
const detect = lib('football/live-detect.js');
const mapping = lib('football/mapping.js');
const deliver = lib('deliver-delayed-push.js');
const familia = lib('football/team-family.js');
const { FbTopics } = lib('shared/football/model.js');

const cola = { enqueue: async (payload, opts) => {
  if (mundo.idsTarea.has(opts.id)) { const e = new Error('A task with this ID already exists'); e.code = 'functions/task-already-exists'; throw e; }
  mundo.idsTarea.add(opts.id);
  mundo.tareas.push({ vence: mundo.reloj + opts.scheduleDelaySeconds, payload });
} };
async function entregaVencidas(hasta) {
  const listas = mundo.tareas.filter(x => x.vence < hasta).sort((a, b) => a.vence - b.vence);
  mundo.tareas = mundo.tareas.filter(x => x.vence >= hasta);
  for (const x of listas) { mundo.reloj = x.vence; await deliver.handleDelayedPush(x.payload); }
}

/** La respuesta del proveedor para una lectura, en el formato que recibe el detector. */
function fixtureDe(p, r) {
  const m = p.meta, eq = e => ({ id: e.id, name: e.name, logo: '', winner: null }), nada = { home: null, away: null };
  return {
    fixture: { id: +p.id, timestamp: m.ts, status: { short: r.st, elapsed: r.el, extra: r.ex ?? null, long: '' }, periods: { first: null, second: null }, venue: { id: null, name: null, city: null }, referee: null, date: new Date(m.ts * 1000).toISOString(), timezone: 'UTC' },
    league: { id: m.liga.id, name: m.liga.name, country: m.liga.country, season: m.liga.season, round: m.liga.round, logo: '', flag: '' },
    teams: { home: eq(m.local), away: eq(m.visita) },
    goals: { home: r.g[0], away: r.g[1] },
    score: { halftime: nada, fulltime: nada, extratime: nada, penalty: r.pen ? { home: r.pen[0], away: r.pen[1] } : nada },
    events: r.ev.map(e => ({ time: { elapsed: e[0], extra: e[1] }, team: { id: e[2], name: '' }, player: { id: m.jugadores[e[5]] ?? null, name: e[5] }, assist: { id: m.jugadores[e[6]] ?? null, name: e[6] }, type: e[3], detail: e[4], comments: e[7] })),
  };
}

/** Pasa un partido por el servidor y devuelve lo que recibió cada teléfono. */
async function juega(p, telefonos) {
  Object.assign(mundo, { reloj: 0, telefonos, entregas: [], tareas: [], idsTarea: new Set(), docs: new Map() });
  familia.resetTeamFamilyForTests();
  if (p.meta.mayores) {
    // Lo que el servidor ya sabría de esas selecciones (así no pregunta al proveedor).
    const nombre = n => n.replace(/\s+U\d+$/, '').trim().toLowerCase();
    mundo.docs.set('fb_meta/nationalIds', { byName: { [nombre(p.meta.local.name)]: p.meta.mayores[p.meta.local.id], [nombre(p.meta.visita.name)]: p.meta.mayores[p.meta.visita.id] }, at: {} });
  }
  const sesiones = telefonos.filter(t => t.sesion).map(t => t.sesion);
  const fuente = { load: async ids => new Map(ids.includes(p.id) && sesiones.length ? [[p.id, sesiones]] : []), expire: async () => {} };
  let snap = {};
  for (const r of p.lecturas) {
    await entregaVencidas(r.t);
    mundo.reloj = r.t;
    const f = fixtureDe(p, r), fila = mapping.mapFixtureToMatch(f, { nowSec: r.t });
    const base = { matchId: p.id, homeTeam: fila.homeTeam, awayTeam: fila.awayTeam, homeScore: fila.homeScore, awayScore: fila.awayScore, league: fila.league, leagueId: fila.leagueId, leagueCountry: fila.leagueCountry, popularity: fila.popularity };
    const cambios = [];
    if (r.st === 'NS') {
      // Un partido sin empezar no sale en la lista de «en vivo»: el servidor solo lo conoce por el recordatorio.
      cambios.push(...detect.detectReminders([{ id: p.id, timestamp: p.meta.ts, homeTeam: fila.homeTeam, awayTeam: fila.awayTeam, league: fila.league, leagueId: fila.leagueId, leagueCountry: fila.leagueCountry, popularity: fila.popularity }], snap, r.t));
    } else {
      const res = detect.detectChanges([f], snap, r.t);
      snap = { ...snap, ...res.next };
      cambios.push(...res.changes);
      const rojas = s => r.ev.filter(e => e[2] === (s ? p.meta.visita.id : p.meta.local.id) && e[3] === 'Card' && /red|second yellow/i.test(e[4])).length;
      mundo.docs.set(`fb_matches/${p.id}`, { homeScore: r.g[0] || 0, awayScore: r.g[1] || 0, homeRedCards: rojas(0), awayRedCards: rojas(1) });
    }
    // Retrasos y alineaciones no los arma el detector (salen de la sincronización de partidos y del sondeo):
    // aquí se arma el cambio a mano y se prueba a quién se lo manda el servidor.
    if (r.x && r.x.retraso) cambios.push({ ...base, type: 'kickoffDelayed', delay: r.x.retraso });
    if (r.x && r.x.alineaciones) {
      cambios.push({ ...base, type: 'lineups' });
      await notify.dispatchPlayerLineups({ matchId: p.id, homeTeam: fila.homeTeam, awayTeam: fila.awayTeam, league: fila.league }, p.meta.titulares.map(j => ({ playerId: j.id, name: j.name, teamId: String(j.equipo) })));
    }
    await notify.dispatchFootballChanges(cambios, { queue: cola, sessions: fuente });
  }
  await entregaVencidas(Infinity);
  return mundo.entregas;
}

// ── Los teléfonos de mentira ────────────────────────────────────────────────
const TODO = { matchReminder: true, lineups: true, yellowCards: true, substitutions: true };
const SOLO_GOLES = { matchStart: false, halftime: false, matchEnd: false, redCards: false };
function usuariosDe(p) {
  const L = String(p.meta.local.id), V = String(p.meta.visita.id), J = p.meta.clave.map(String);
  const u = [
    { id: 'A', desc: 'Sigue al local, todo encendido', equipos: [L], prefs: TODO },
    { id: 'B', desc: 'Sigue a los dos equipos, todo encendido', equipos: [L, V], prefs: TODO },
    { id: 'C', desc: 'Sigue al visitante, solo «Goles» encendido', equipos: [V], prefs: SOLO_GOLES },
    { id: 'D', desc: 'Sigue al local y silenció el partido', equipos: [L], prefs: TODO, silenciado: true },
    { id: 'E', desc: 'Tiene al local de rival', rivales: [L] },
    { id: 'E2', desc: 'Tiene al visitante de rival', rivales: [V] },
    { id: 'F', desc: 'Sigue a jugadores del partido, a ningún equipo', jugadores: J },
    { id: 'G', desc: 'Sigue a esos jugadores y a los dos equipos', jugadores: J, equipos: [L, V], prefs: TODO },
    { id: 'G2', desc: 'Sigue a esos jugadores y solo al local', jugadores: J, equipos: [L], prefs: TODO },
    { id: 'H', desc: 'Sigue al local con Modo Estadio de 3 min', equipos: [L], prefs: TODO, estadio: 3 },
    { id: 'H2', desc: 'Local de rival y jugadores, con Modo Estadio de 3 min', rivales: [L], jugadores: J, estadio: 3 },
    { id: 'I', desc: 'No sigue nada de este partido', equipos: ['999999'], prefs: TODO },
    { id: 'J', desc: 'Sigue al local con el interruptor general apagado', equipos: [L], prefs: { ...TODO, notificationsEnabled: false } },
    { id: 'K', desc: 'No sigue a ningún equipo; encendió la campana del partido', campana: true, prefs: TODO },
    { id: 'M', desc: 'Sigue a jugadores y silenció el partido', jugadores: J, silenciado: true },
    { id: 'O', desc: 'Sigue al local con los interruptores de fábrica', equipos: [L] },
    { id: 'P', desc: 'Sigue al local y apagó «Goles» solo en este partido', equipos: [L], prefs: TODO, ajustes: { goals: false } },
    { id: 'Q', desc: 'Tiene al local de rival y sigue al visitante', rivales: [L], equipos: [V], prefs: TODO },
  ];
  if (p.meta.mayores) u.push({ id: 'L', desc: 'Sigue a la selección mayor del local', equipos: [p.meta.mayores[p.meta.local.id]], prefs: TODO });
  return u.map(x => ({ equipos: [], rivales: [], jugadores: [], silenciado: false, estadio: 0, campana: false, ajustes: null, ...x }));
}
async function armaTelefonos(app, p) {
  const out = [];
  for (const u of usuariosDe(p)) {
    const guardado = { equipos: u.equipos, rivales: u.rivales, jugadores: u.jugadores, prefs: u.prefs || {}, silenciados: u.silenciado ? [p.id] : [], ajustesPartido: u.ajustes ? { [p.id]: u.ajustes } : undefined };
    const temas = new Set(await app.temasDe(guardado));
    const tel = { ...u, prefs: { ...app.PREFS_DE_FABRICA, ...(u.prefs || {}) }, temas, token: `tok-${u.id}` };
    if (u.estadio) {
      // Encender Modo Estadio: el servidor mete el teléfono en los temas de silencio y de espera del partido y
      // guarda una sesión con lo que la app le pide (su código real).
      const pide = await app.estadioDe(guardado, { id: p.id, homeTeamId: String(p.meta.local.id), awayTeamId: String(p.meta.visita.id) });
      temas.add(FbTopics.mute(p.id)); temas.add(FbTopics.hold(p.id));
      tel.sesion = { id: `${p.id}_${u.id}`, matchId: p.id, token: tel.token, delayMin: u.estadio, ...pide, platform: 'ios', uid: null, startedAt: p.lecturas[0].t - 60, endsAt: p.lecturas[0].t + 1e7, updatedAt: 0 };
    }
    out.push(tel);
  }
  return out;
}

// ── Pendientes conocidos ────────────────────────────────────────────────────
// Diferencias entre el servidor de hoy y la tabla aprobada que ya están anotadas en docs/NOTIFICACIONES_REGLAS.md
// («Lo que hoy no cumple la regla»). Cada una dice a qué fila H pertenece. Al arreglar una, se quita de aquí.
const RESULTADO = new Set(['matchEnd', 'rivalLoss', 'rivalBigLoss']);
const CONOCIDOS = [
  { h: 'H3', que: 'La campana de un partido suelto no manda avisos', si: d => d.tel.campana && d.clase === 'falta' },
  { h: 'H2', que: 'El ajuste de un solo partido no se respeta con la app cerrada', si: d => d.tel.ajustes && d.clase === 'sobra' && d.tel.ajustes[INTERRUPTOR[d.tipo]] === false },
  { h: 'H2', que: 'El ajuste de un solo partido no se respeta con la app cerrada', si: d => d.tel.ajustes && d.clase === 'falta' && DEL_JUGADOR[d.tipo] && d.tel.ajustes[INTERRUPTOR[DEL_JUGADOR[d.tipo]]] === false },
  { h: 'H5', que: 'El aviso del jugador seguido llega aunque el partido esté silenciado', si: d => d.tel.silenciado && d.clase === 'sobra' && !!DEL_JUGADOR[d.tipo] && d.real },
  { h: 'H7', que: 'Goleada del rival: hoy es por 4 goles, no por 3', si: d => d.margen === 3 && ((d.clase === 'falta' && d.tipo === 'rivalBigLoss') || (d.clase === 'sobra' && d.tipo === 'rivalLoss')) },
  { h: 'H7', que: 'El texto de la goleada lleva «🤭»', si: d => d.clase === 'texto' && d.tipo === 'rivalBigLoss' },
  { h: 'H11', que: 'Textos por pulir: «Medio tiempo · Marcador:» y «Tanda de penaltis»', si: d => d.clase === 'texto' && (d.tipo === 'halftime' || d.tipo === 'penaltiesStart') },
  { h: 'H12', que: 'Quien sigue a la selección mayor recibe los avisos de la juvenil', si: d => d.tel.id === 'L' && d.clase === 'sobra' },
  // Lo que encontró esta prueba (3-dic-2026):
  { h: 'H14', que: 'El marcador sube antes de que llegue el dato del gol y el aviso nombra al goleador del gol anterior', si: d => d.clase === 'texto' && d.causa === 'goleador' },
  { h: 'H14', que: 'El marcador sube antes de que llegue el dato del gol y el aviso nombra al goleador del gol anterior', si: d => d.tipo === 'playerGoal' && ((d.clase === 'sobra' && !d.real) || (d.clase === 'falta' && d.ev.tarde)) },
  { h: 'H15', que: 'Dos goles del mismo equipo entre dos lecturas: quien sigue al primer goleador no recibe su aviso', si: d => d.tipo === 'playerGoal' && d.clase === 'falta' && d.ev.varios },
  { h: 'H16', que: 'Cambio doble o triple: solo se avisa de uno', si: d => d.tipo === 'substitution' && d.clase === 'falta' && d.ev.varios },
  { h: 'H17', que: 'Dos avisos iguales en el mismo minuto, uno por equipo: en el teléfono uno tapa al otro, y con Modo Estadio el segundo no sale', si: d => d.clase === 'tapado' || (d.clase === 'falta' && d.gemelo) },
  { h: 'H18', que: '«Final del partido» a los 90 cuando hay prórroga: el final verdadero y el resultado del rival ya no llegan', si: d => d.finalFalso && RESULTADO.has(d.tipo) && (d.clase === 'falta' || d.clase === 'sobra') },
  { h: 'H19', que: 'Sigues a un jugador y al equipo contrario: llegan el aviso del equipo y el del jugador', si: d => d.clase === 'sobra' && !!DEL_JUGADOR[d.tipo] && d.real && d.sigueEquipo },
  { h: 'H20', que: 'Modo Estadio: «Roja al rival» llega aunque la roja se haya anulado antes', si: d => d.clase === 'sobra' && d.tipo === 'rivalRedCard' && !!d.tel.estadio },
];

// ── Comparación ─────────────────────────────────────────────────────────────
const hora = (p, t) => { const s = t - p.meta.ts, a = Math.abs(s); return `${s < 0 ? '−' : '+'}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`; };
function compara(p, telefonos, entregas, eventos) {
  const difs = [], filas = new Map(), cuenta = [];
  const L = String(p.meta.local.id), V = String(p.meta.visita.id);
  const finalFalso = eventos.some(e => e.finalFalso);
  const claveEv = e => claveDe(e.tipo, e.lado, e.marcador, e.jugador);
  const reales = new Set(eventos.map(claveEv));
  const gemelo = e => eventos.some(o => o !== e && o.tipo === e.tipo && o.t === e.t && o.lado !== e.lado);
  for (const tel of telefonos) {
    const esp = esperadoPara(tel, p, eventos).sort((a, b) => a.t - b.t);
    const rec = entregas.filter(e => e.tel === tel.id).map(e => ({ ...e, clave: claveDe(e.tipo, e.data.scoringTeamSide || (e.tipo === 'playerLineup' ? ladoDe(p, e.data.playerId) : ''), [e.data.homeScore, e.data.awayScore], e.data.playerId) }));
    // Dos avisos con el mismo identificador que llegan juntos: el teléfono se queda solo con el último. (Si llegan
    // separados, el primero ya se vio; que el segundo lo reemplace en la lista está bien.)
    for (const r of rec) r.tapado = !!r.tapa && rec.some(o => o !== r && o.tapa === r.tapa && o.t - r.t >= 0 && o.t - r.t < 30 && rec.indexOf(o) > rec.indexOf(r));
    const libres = [...rec];
    const dif = d => difs.push({ tel, finalFalso, sigueEquipo: tel.equipos.includes(L) || tel.equipos.includes(V), ...d });
    let bien = 0;
    // Primero se emparejan los que llegaron a su hora; lo que sobre, con el de la misma clave más cercano.
    const par = new Map();
    for (const x of esp) { const i = libres.findIndex(r => r.clave === x.clave && Math.abs(r.t - x.t) <= 1); if (i >= 0) par.set(x, libres.splice(i, 1)[0]); }
    for (const x of esp) {
      const f = filas.get(x.fila) || { esperados: 0, llegaron: 0, origen: new Set() }; f.esperados++; f.origen.add(p.origen); filas.set(x.fila, f);
      let i = -1;
      if (!par.has(x)) libres.forEach((r, k) => { if (r.clave === x.clave && (i < 0 || Math.abs(r.t - x.t) < Math.abs(libres[i].t - x.t))) i = k; });
      if (i < 0 && !par.has(x)) { dif({ clase: 'falta', tipo: x.tipo, fila: x.fila, t: x.t, ev: x.ev, margen: x.ev.margen, gemelo: gemelo(x.ev), det: `debía llegar a las ${hora(p, x.t)}` }); continue; }
      const r = par.get(x) || libres.splice(i, 1)[0];
      if (r.tapado) { dif({ clase: 'tapado', tipo: x.tipo, fila: x.fila, t: r.t, ev: x.ev, det: `«${r.titulo} · ${r.cuerpo}» salió a las ${hora(p, r.t)}, pero otro aviso con el mismo identificador lo reemplazó en el teléfono` }); continue; }
      f.llegaron++; bien++;
      if (Math.abs(r.t - x.t) > 1) dif({ clase: 'hora', tipo: x.tipo, fila: x.fila, t: r.t, ev: x.ev, det: `llegó a las ${hora(p, r.t)} y debía llegar a las ${hora(p, x.t)}` });
      const mal = textoMal(r.tipo, r.titulo, r.cuerpo);
      if (mal) dif({ clase: 'texto', tipo: r.tipo, fila: x.fila, t: r.t, ev: x.ev, det: mal });
      // El aviso de gol solo puede nombrar a quien anotó ESE gol.
      if (r.tipo === 'goal' && r.data.scorerName && !x.ev.nuevos.includes(r.data.scorerName)) {
        dif({ clase: 'texto', causa: 'goleador', tipo: r.tipo, fila: x.fila, t: r.t, ev: x.ev, det: `«${r.cuerpo}» nombra a ${r.data.scorerName}, que anotó un gol anterior (el dato del gol nuevo todavía no llegaba)` });
      }
    }
    for (const r of libres) {
      const marcador = [+r.data.homeScore, +r.data.awayScore];
      dif({ clase: 'sobra', tipo: r.tipo, t: r.t, ev: {}, real: reales.has(r.clave), margen: Math.abs(marcador[0] - marcador[1]), det: `«${r.titulo} · ${r.cuerpo}» a las ${hora(p, r.t)}` });
    }
    cuenta.push({ tel, esperados: esp.length, recibidos: rec.length, bien, rec });
  }
  for (const d of difs) { const c = CONOCIDOS.find(k => k.si(d)); d.conocido = c ? c.h : null; d.que = c ? c.que : null; }
  return { difs, filas, cuenta };
}
const ladoDe = (p, jugador) => { const j = p.meta.titulares.find(x => String(x.id) === String(jugador)); return j && j.equipo === p.meta.local.id ? 'home' : 'away'; };

// ── Informe ─────────────────────────────────────────────────────────────────
const NOMBRE = { falta: 'No llegó', sobra: 'Llegó y no debía', hora: 'A otra hora', texto: 'Texto distinto', tapado: 'Otro aviso lo tapó' };
(async () => {
  const app = await cargaApp();
  const partidos = [...grabados(), ...guiones()];
  const filasTot = new Map(), nuevos = [], conocidosVistos = new Map();
  let esperados = 0, bien = 0, recibidos = 0;
  for (const p of partidos) {
    const telefonos = await armaTelefonos(app, p);
    const eventos = eventosDe(p);
    const entregas = await juega(p, telefonos);
    const { difs, filas, cuenta } = compara(p, telefonos, entregas, eventos);
    for (const [k, f] of filas) { const g = filasTot.get(k) || { esperados: 0, llegaron: 0, origen: new Set() }; g.esperados += f.esperados; g.llegaron += f.llegaron; f.origen.forEach(o => g.origen.add(o)); filasTot.set(k, g); }
    const e = cuenta.reduce((s, c) => s + c.esperados, 0), b = cuenta.reduce((s, c) => s + c.bien, 0), r = cuenta.reduce((s, c) => s + c.recibidos, 0);
    esperados += e; bien += b; recibidos += r;
    const sinConocer = difs.filter(d => !d.conocido);
    console.log(`\n${sinConocer.length ? 'FALLA' : 'ok   '} ${p.nombre}`);
    console.log(`      ${eventos.length} eventos · ${telefonos.length} teléfonos · avisos esperados ${e}, recibidos ${r}, iguales ${b}` + (difs.length ? ` · diferencias ${difs.length} (${difs.length - sinConocer.length} ya anotadas)` : ''));
    if (VERBOSO) for (const c of cuenta) {
      console.log(`      ${c.tel.id.padEnd(2)} ${c.tel.desc}: esperados ${c.esperados}, recibidos ${c.recibidos}`);
      for (const x of c.rec.sort((m, n) => m.t - n.t)) console.log(`           ${hora(p, x.t).padStart(8)}  ${x.titulo} · ${x.cuerpo}`);
    }
    for (const d of difs) {
      const linea = `${NOMBRE[d.clase]} · ${d.tel.id} (${d.tel.desc}) · ${d.tipo}${d.fila ? ' [' + d.fila + ']' : ''} · ${d.det}`;
      if (d.conocido) { const k = `${d.conocido} · ${d.que}`; conocidosVistos.set(k, (conocidosVistos.get(k) || 0) + 1); if (VERBOSO) console.log(`      (${d.conocido}) ${linea}`); }
      else { nuevos.push({ p, d }); console.log(`      NUEVO ${linea}`); }
    }
  }

  console.log('\n── Filas de la tabla que se probaron ──');
  const todas = Array.from({ length: 26 }, (_, i) => 'F' + (i + 1));
  for (const k of todas) {
    const f = filasTot.get(k);
    console.log(f ? `  ${k.padEnd(3)} ${String(f.llegaron).padStart(4)} de ${String(f.esperados).padStart(4)} avisos llegaron · con ${[...f.origen].sort().join(' y ')}` : `  ${k.padEnd(3)} sin probar`);
  }
  console.log('\n── Pendientes ya anotados que la prueba volvió a ver ──');
  for (const [k, n] of [...conocidosVistos].sort()) console.log(`  ${k}: ${n} ${n === 1 ? 'vez' : 'veces'}`);
  const sinVer = [...new Set(CONOCIDOS.map(c => c.h))].filter(h => ![...conocidosVistos.keys()].some(k => k.startsWith(h + ' ·')));
  for (const h of sinVer) console.log(`  ${h}: YA NO FALLA. Si se arregló, quítalo de CONOCIDOS y de la tabla.`);
  console.log(`\nTotal: ${partidos.length} partidos · avisos esperados ${esperados}, recibidos ${recibidos}, iguales ${bien} · diferencias nuevas ${nuevos.length}`);
  process.exit(nuevos.length || sinVer.length ? 1 : 0);
})().catch(err => { console.error(err); process.exit(1); });
