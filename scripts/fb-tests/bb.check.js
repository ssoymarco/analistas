// Servidor de béisbol (bb_*), sin red: reglas en vivo, repetición de una medición real, avisos, tablas y la
// Live Activity. Firestore y FCM se reemplazan por memoria; el proveedor, por los archivos del prototipo.
//   cd functions && npm run build && node ../scripts/fb-tests/bb.check.js
// Datos (solo lectura): docs/prototipos/f1/mediciones/bb_lmp_1202.tar.gz (lecturas cada 30 s del 2-dic-2026:
// LVBP, LIDOM y LBPRC; aquí se hacen pasar por LMP) y docs/prototipos/f1/bb_api.tar.gz (temporadas completas).
process.env.GCLOUD_PROJECT = 'demo-analistas';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:1';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const fn = process.argv[2] || path.resolve(__dirname, '../../functions');
const lib = p => require(path.join(fn, 'lib', p));
const repo = path.resolve(__dirname, '../..');

let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' — ' + extra}`); if (!ok) failed++; };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

// ── Datos ────────────────────────────────────────────────────────────────────
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bbcheck-'));
execFileSync('tar', ['xzf', path.join(repo, 'docs/prototipos/f1/mediciones/bb_lmp_1202.tar.gz'), '-C', tmp]);
execFileSync('tar', ['xzf', path.join(repo, 'docs/prototipos/f1/bb_api.tar.gz'), '-C', tmp, 'api_bb/games_1_2026.json', 'api_bb/games_21_2026.json', 'api_bb/games_22_2026.json']);
const api = n => JSON.parse(fs.readFileSync(path.join(tmp, 'api_bb', n + '.json'), 'utf8')).response;
const lines = fs.readFileSync(path.join(tmp, 'bb_lmp_1202/lecturas.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const sec = s => Math.floor(Date.parse(s) / 1000);

// ── Memoria en lugar de Firestore ────────────────────────────────────────────
function memStore(clock) {
  const docs = new Map();
  return {
    docs,
    async get(p) { return docs.has(p) ? JSON.parse(JSON.stringify(docs.get(p))) : null; },
    async getAll(ps) { return Promise.all(ps.map(p => this.get(p))); },
    async query(col, f, v) { return [...docs.entries()].filter(([p, d]) => p.startsWith(col + '/') && d[f] === v).map(([, d]) => d); },
    async set(ws) { for (const w of ws) docs.set(w.path, JSON.parse(JSON.stringify(w.replace ? w.data : { ...(docs.get(w.path) || {}), ...w.data }))); },
    async appendToArray(p, f, vs) { const d = docs.get(p) || {}; d[f] = [...new Set([...(d[f] || []), ...vs])]; docs.set(p, d); },
    async acquireLease() { return true; },
    async releaseLease() {},
    now: () => clock.ms,
  };
}

const model = lib('shared/baseball/model.js');
const mapping = lib('baseball/mapping.js');
const live = lib('baseball/live.js');
const detect = lib('baseball/detect.js');
const notify = lib('baseball/notify.js');
const poll = lib('baseball/poll-live.js');
const standings = lib('baseball/standings.js');
const syncMod = lib('baseball/sync.js');
const odds = lib('baseball/odds.js');
const onDemand = lib('baseball/on-demand.js');
const laBb = lib('la/bb.js');
const common = lib('la/common.js');

async function main() {
  // ── Piezas puras ──────────────────────────────────────────────────────────
  eq('códigos de entradas', model.encodeInnings([0, 3, null, 10, 12]), '03.ac');
  eq('códigos de vuelta', model.decodeInnings('03.ac'), [0, 3, null, 10, 12]);
  eq('lectura ida y vuelta', model.parseReading('100,7,0102.....,1000.....,5,0,4,1,0,0'), [100, 7, '0102.....', '1000.....', 5, 0, 4, 1, 0, 0]);
  eq('clave LA de béisbol', common.sportOfKey('bb-123'), 'bb');
  const raw0 = lines[0].g;
  const s0 = mapping.snapOf(raw0);
  eq('alta / baja por casillas', mapping.halfOf({ ...s0, st: 7, a: [0, 0, 0, 0, 0, 0, 2, null, null], h: [1, 0, 2, 1, 0, 0, null, null, null] }), 0);
  eq('baja cuando el local ya abrió su casilla', mapping.halfOf({ ...s0, st: 7, a: [0, 0, 0, 0, 0, 0, 2, null, null], h: [1, 0, 2, 1, 0, 0, 0, null, null] }), 1);

  // ── Reglas: copia vieja y final en entradas extra ─────────────────────────
  const S = (st, a, h, aH = 5, hH = 5, ax = null, hx = null) => ({ st, a: model.decodeInnings(a), h: model.decodeInnings(h), ax, hx, aH, aE: 0, hH, hE: 0 });
  let r = live.applyRules(S(5, '01100....', '0000.....', 6), {}, 1000);
  r = live.applyRules(S(5, '01100....', '0000.....', 5), r.mem, 1030); // los hits retroceden
  check('copia vieja: se ignora', r.use === null && r.stale);
  r = live.applyRules(S(5, '01100....', '0000.....', 6), r.mem, 1060);
  check('vuelve la buena: se acepta y se suelta la retenida', r.use && r.mem.pend === undefined);
  let m = r.mem;
  for (const t of [1090, 1200, 1300]) m = live.applyRules(S(5, '01100....', '0000.....', 4), m, t).mem;
  r = live.applyRules(S(5, '01100....', '0000.....', 4), m, 1400);
  check('retroceso de más de 5 min: corrección aceptada', r.use && r.use.aH === 4);
  r = live.applyRules(S(99, '000000100', '00000010.'), {}, 2000);
  eq('FT empatado = entradas extra', r.use.st, 10);
  r = live.applyRules(S(99, '000000100', '000000100', 5, 5, 1, 0), {}, 2000);
  eq('FT en extra con la visita arriba: espera', r.use.st, 10);
  r = live.applyRules(S(99, '000000100', '000000100', 5, 5, 1, 0), r.mem, 2000 + 20 * 60);
  eq('… 20 min igual: final', r.use.st, 99);
  r = live.applyRules(S(99, '000000100', '000000100', 5, 5, 0, 1), {}, 3000);
  eq('FT en extra con el local arriba (dejó en el terreno): final', r.use.st, 99);
  r = live.applyRules(S(99, '000000102', '00000000.'), {}, 3000);
  eq('FT con la visita arriba y el local sin batear la 9.ª: espera', r.use.st, 9);
  r = live.applyRules(S(99, '000000000', '00000010.'), {}, 3000);
  eq('FT con el local arriba sin batear la 9.ª: final normal', r.use.st, 99);

  // ── Repetición de la medición por el poller completo ──────────────────────
  // Los juegos de la medición se hacen pasar por LMP (liga 22, temporada 2026) para que el poller los lea.
  const byT = new Map();
  for (const l of lines) {
    const g = { ...l.g, league: { ...l.g.league, id: 22, season: 2026 } };
    const t = sec(l.t);
    byT.set(t, [...(byT.get(t) || []), g]);
  }
  const times = [...byT.keys()].sort((a, b) => a - b);
  const clock = { ms: times[0] * 1000 };
  const store = memStore(clock);
  const ids = [...new Set(lines.map(l => String(l.g.id)))];
  const first = new Map();
  for (const l of lines) if (!first.has(String(l.g.id))) first.set(String(l.g.id), l.g);
  await store.set([{ path: 'bb_meta/liveGate', data: { entries: ids.map(id => [first.get(id).timestamp, '22', '2026', id, 'IN1'].join(',')) } }]);
  // Cada lectura de la medición es una consulta del poller (lo que el proveedor contestó a esa hora).
  const events = [];
  const laBuilt = [];
  let stale = 0, calls = 0;
  for (const t of times) {
    clock.ms = t * 1000;
    const r2 = await poll.pollBaseballLive(store, {
      polls: 1, intervalMs: 0, sleep: async () => {},
      fetchDate: async () => byT.get(t),
      onEvents: evs => { events.push(...evs); },
      onPoll: games => { for (const g of games) laBuilt.push(laBb.buildBbState(g, null, null, t)); },
    });
    stale += r2.stale; calls += r2.calls;
  }
  check(`repetición: ${times.length} lecturas, ${calls} consultas (una por fecha UTC en la ventana)`, calls >= times.length && calls <= 2 * times.length);
  check(`copias viejas ignoradas: ${stale}`, stale > 0);
  const finals = [];
  for (const id of ids) {
    const d = await store.get(`bb_game_details/${id}`);
    const g = await store.get(`bb_games/${id}`);
    const last = [...lines].reverse().find(l => String(l.g.id) === id).g;
    if (!d || !g) { check(`juego ${id} guardado`, false); continue; }
    const v = live.liveView(d.readings);
    const segs = d.segs.map(model.parseSeg);
    const sumC = k => segs.reduce((n, s) => n + s.C[k], 0);
    check(`${id}: carreras por media entrada = marcador (${g.awayScore}-${g.homeScore})`, sumC(0) === g.awayScore && sumC(1) === g.homeScore,
      `segs ${sumC(0)}-${sumC(1)}`);
    check(`${id}: marcador final = proveedor`, g.awayScore === last.scores.away.total && g.homeScore === last.scores.home.total,
      `${g.awayScore}-${g.homeScore} vs ${last.scores.away.total}-${last.scores.home.total}`);
    if (!v.partial) {
      const sumH = k => segs.reduce((n, s) => n + s.H[k], 0);
      check(`${id}: hits por media entrada = hits del juego`, sumH(0) === g.awayHits && sumH(1) === g.homeHits);
    }
    check(`${id}: lecturas sin repetir`, new Set(d.readings.map(x => x.slice(x.indexOf(',')))).size === d.readings.length);
    if (g.status === 'finished') finals.push(id);
  }
  check(`juegos terminados: ${finals.length} de ${ids.length}`, finals.length > 0);
  const kinds = events.reduce((o, e) => ({ ...o, [e.kind]: (o[e.kind] || 0) + 1 }), {});
  console.log('     avisos:', JSON.stringify(kinds));
  // Un juego que el poller vio por primera vez ya terminado no manda final (arranque en frío).
  const seenFinal = new Set(ids.filter(id => mapping.snapOf(first.get(id)).st === 99 && mapping.snapOf(first.get(id)).a.join() !== mapping.snapOf(first.get(id)).h.join()));
  check(`avisos: carreras, final y rival (${seenFinal.size} ya terminado al llegar)`, kinds.runs > 0 && kinds.final + seenFinal.size >= finals.length && kinds.final <= finals.length && kinds.rival === kinds.final);
  check('sin avisos de inicio (el poller llegó con los juegos empezados)', !kinds.start);
  check('una sola vez el final por juego', new Set(events.filter(e => e.kind === 'final').map(e => e.gameId)).size === kinds.final);
  for (const e of events) {
    const n = (notify.conditionFor(e).match(/ in topics/g) || []).length;
    if (n > 5) { check(`condición de ${e.dedupId} con ≤ 5 temas`, false, notify.conditionFor(e)); break; }
  }
  check('todas las condiciones con ≤ 5 temas', true);
  const lastSt = laBuilt[laBuilt.length - 1];
  check('Live Activity: pizarra, hits y errores', laBuilt.some(b => Array.isArray(b.state.inn) && b.state.hits && b.state.errors));
  check('Live Activity: estado «▲ / ▼ n.ª» en vivo', laBuilt.some(b => /^[▲▼] \d\.ª$/.test(b.state.status || '')));
  check('Live Activity: final con aviso', lastSt && laBuilt.some(b => b.end && b.alert('x') && b.state.status.startsWith('Final')));

  // ── Avisos de un juego armado a mano ──────────────────────────────────────
  const team = (id, s) => ({ id, name: s, shortName: s, code: s.slice(0, 3).toUpperCase(), colorHex: '#123456', logo: '' });
  const G = o => ({ id: '9', leagueId: '1', lg: 'mlb', season: '2026', timestamp: 0, status: 'live', statusShort: 'IN5', inning: 5, half: 1, home: team('18', 'Dodgers'), away: team('25', 'Yankees'), homeScore: 0, awayScore: 0, homeInnings: [], awayInnings: [], homeExtra: null, awayExtra: null, homeHits: 0, awayHits: 0, homeErrors: 0, awayErrors: 0, winner: null, kind: 'r', ...o });
  const mem0 = { ts: 0, lg: '1', st: 'IN5', as: 2, hs: 1, lead: 0 };
  let evs = detect.detectGameEvents(mem0, G({ awayScore: 2, homeScore: 3 }), { ...mem0 });
  eq('E4 le da la vuelta', evs.map(e => e.title), ['🔄 Dodgers le da la vuelta', '⚾ 2 carreras de Dodgers']);
  eq('E4 texto', evs[0].body, 'Yankees 2-3 Dodgers · baja de la 5.ª');
  check('la carrera que cambia la ventaja no llega a quien tiene los dos', /!\('bb_team_18_flip' in topics\) && !\('bb_team_25_flip' in topics\)|!\('bb_team_25_flip' in topics\) && !\('bb_team_18_flip' in topics\)/.test(notify.conditionFor(evs[1])), notify.conditionFor(evs[1]));
  evs = detect.detectGameEvents(mem0, G({ awayScore: 2, homeScore: 2 }), { ...mem0 });
  eq('E4 empata', evs[0].title, '🔄 Dodgers empata');
  evs = detect.detectGameEvents({ ...mem0, as: 0, hs: 0, lead: undefined }, G({ awayScore: 1, homeScore: 0, half: 0 }), { ...mem0 });
  eq('la primera carrera no es cambio de ventaja', evs.map(e => e.kind), ['runs']);
  evs = detect.detectGameEvents({ ...mem0, st: 'IN8' }, G({ inning: 8, half: 0, awayScore: 2, homeScore: 1, statusShort: 'IN8' }), { ...mem0 });
  eq('E5 cierre apretado', evs.map(e => e.title), ['🔥 Cierre apretado · Yankees 2-1 Dodgers · alta de la 8.ª']);
  evs = detect.detectGameEvents({ ...mem0, st: 'IN9', as: 3, hs: 3, close: 1 }, G({ inning: 10, half: 2, awayScore: 3, homeScore: 3, statusShort: 'IN10' }), { ...mem0, close: 1 });
  eq('E6 entradas extra', evs.map(e => e.title), ['➕ ¡Entradas extra! · Yankees 3-3 Dodgers']);
  const series = { id: 's', kind: 'r', n: 3, of: 3, games: ['7', '8', '9'] };
  evs = detect.detectGameEvents({ ...mem0, st: 'IN9', as: 3, hs: 3, lead: 1, close: 1 }, G({ status: 'finished', statusShort: 'FT', inning: null, awayScore: 3, homeScore: 4, winner: 'home', series }), { ...mem0, close: 1 }, { away: 1, home: 2 });
  eq('E7 final con la serie', evs.find(e => e.kind === 'final').title, '🏁 Final · Yankees 3-4 Dodgers · Dodgers gana la serie 2-1');
  eq('E8 rival', evs.find(e => e.kind === 'rival').title, '😈 Yankees perdió');
  evs = detect.detectGameEvents({ ...mem0, st: 'IN9', as: 0, hs: 4 }, G({ status: 'finished', statusShort: 'FT', inning: null, awayScore: 0, homeScore: 4, winner: 'home', kind: 'ws', series: { ...series, kind: 'ws', best: 7, n: 6, of: 6 } }), { ...mem0 }, { away: 2, home: 4 });
  eq('E8 el más fuerte: eliminado', evs.find(e => e.kind === 'rival').title, '😈 Yankees queda eliminado');
  eq('E1 recordatorio', [detect.reminderEvent(G({ status: 'scheduled' }), 15).title, detect.reminderEvent(G({ status: 'scheduled' }), 15).body, notify.conditionFor(detect.reminderEvent(G({}), 5))],
    ['⏰ Está por empezar', 'Yankees vs Dodgers · MLB · en 15 min', "('bb_team_25_reminder' in topics || 'bb_team_18_reminder' in topics || 'bb_game_9' in topics) && 'bb_lead_5' in topics && !('bb_mute_9' in topics)"]);
  {
    const pb = detect.detectGameEvents({ ...mem0, st: 'NS', as: null, hs: null }, G({ inning: 1, half: 0 }), { ...mem0 })[0];
    eq('E2 play ball: el título solo y abajo el juego y la liga', [pb.title, pb.body], ['⚾ ¡Play ball!', 'Yankees en Dodgers · MLB']);
  }

  // ── Calendario, series y tablas con temporadas completas ──────────────────
  const mlb = api('games_1_2026');
  const { docs, sr } = mapping.mapSeason(mlb, '1', '2026', sec('2026-12-05T00:00:00Z'));
  const k = sr.series.reduce((o, s) => ({ ...o, [s.kind]: (o[s.kind] || 0) + 1 }), {});
  console.log('     series MLB 2026:', JSON.stringify(k));
  eq('postemporada MLB: 4 comodines, 4 divisionales, 2 de campeonato, 1 Serie Mundial', [k.wc, k.ds, k.cs, k.ws], [4, 4, 2, 1]);
  const idx = mapping.buildSeasonIndex('1', '2026', docs, sr);
  const st = standings.computeStandings(idx);
  const al = st.groups.find(g => g.name === 'Liga Americana');
  check('MLB: 6 divisiones y 2 ligas con 6 sembrados', st.groups.filter(g => g.kind === 'division').length === 6 && al.rows.filter(r => r.seed).length === 6);
  // La tabla del proveedor llega en ceros también en MLB: se comprueba que cuadre consigo misma.
  const divRows = st.groups.filter(g => g.kind === 'division').flatMap(g => g.rows);
  check(`MLB: 30 equipos, 161–162 juegos cada uno, ganados = perdidos (${st.played} juegos)`, divRows.length === 30
    && divRows.every(r => r.won + r.lost >= 161 && r.won + r.lost <= 162) && divRows.reduce((n, r) => n + r.won - r.lost, 0) === 0
    && divRows.reduce((n, r) => n + r.won, 0) === st.played, JSON.stringify(divRows.filter(r => r.won + r.lost !== 162).map(r => [r.teamId, r.won + r.lost])));
  const lmb = mapping.mapSeason(api('games_21_2026'), '21', '2026', sec('2026-12-05T00:00:00Z'));
  const stl = standings.computeStandings(mapping.buildSeasonIndex('21', '2026', lmb.docs, lmb.sr));
  eq('LMB: zonas Norte y Sur', stl.groups.map(g => [g.name, g.rows.length]), [['Zona Norte', 10], ['Zona Sur', 10]]);
  const lk = lmb.sr.series.reduce((o, s) => ({ ...o, [s.kind]: (o[s.kind] || 0) + 1 }), {});
  console.log('     series LMB 2026:', JSON.stringify(lk));
  const lmpRaw = api('games_22_2026');
  const now22 = Math.max(...lmpRaw.filter(g => g.status.short === 'FT').map(g => g.timestamp)) + 3600;
  const lmp = mapping.mapSeason(lmpRaw, '22', '2026', now22);
  const tent = lmp.docs.filter(d => d.tentative);
  check(`LMP: «cancelado» con fecha futura = programado (${tent.length})`, tent.length > 0 && tent.every(d => d.status === 'scheduled' && d.statusShort === 'NS'));
  eq('LMP: temporada «2026-27»', [lmp.docs[0].seasonLabel, docs[0].seasonLabel], ['2026-27', '2026']);
  const charros = lmp.docs.find(d => d.home.code === 'JAL');
  eq('LMP: Charros es el perfil 100303 del club 303', [charros.home.id, charros.home.club], ['100303', '303']);
  const lmbCharros = lmb.docs.find(d => d.home.code === 'JAL');
  eq('LMB: Charros es el club mismo (303, sin club)', [lmbCharros.home.id, lmbCharros.home.club], ['303', undefined]);
  const chG = { ...charros, status: 'live', statusShort: 'IN3', inning: 3, half: 1 };
  const chE = detect.detectGameEvents({ ts: 0, lg: '22', st: 'NS', as: null, hs: null }, chG, { ts: 0, lg: '22', st: 'IN3', as: 0, hs: 0 });
  check('Charros en la LMP avisa por los temas del club (bb_team_303_*)', chE[0].topics.includes('bb_team_303_start') && !chE[0].topics.some(t => t.includes('100303')), JSON.stringify(chE[0].topics));
  eq('Live Activity: escudo del club (el local va a la derecha = away del contrato)', laBb.bbAttributes(charros, null).away.crest, 'bb-303');
  const stp = standings.computeStandings(mapping.buildSeasonIndex('22', '2026', lmp.docs, lmp.sr), now22);
  const nm = id => lmp.docs.flatMap(d => [d.home, d.away]).find(t => t.id === id).shortName;
  eq('LMP: tabla de puntos, primera y segunda vuelta', stp.groups.map(g => g.kind), ['points', 'half1', 'half2']);
  eq('LMP: puntos por lugar', stp.pointsByPlace, [10, 9, 8, 7, 6, 5.5, 5, 4.5, 4, 3.5]);
  eq('LMP: la segunda vuelta empieza el 24-nov (por fecha)', new Date(stp.half2From * 1000).toISOString().slice(0, 10), '2026-11-24');
  const h1 = stp.groups.find(g => g.kind === 'half1');
  const row = r => `${nm(r.teamId)} ${r.won}-${r.lost} ${r.points}`;
  // Tabla oficial de la primera vuelta que cita el prototipo (3d4e4ee): Naranjeros 21-14, 10 pts … Mayos 9-26, 3.5 pts.
  eq('LMP: primera vuelta = oficial (extremos que cita el prototipo)', [row(h1.rows[0]), row(h1.rows[9])], ['Naranjeros 21-14 10', 'Mayos 9-26 3.5']);
  eq('LMP: primera vuelta completa (desempates: %, entre ellos, carreras anotadas/permitidas)', h1.rows.map(row), ['Naranjeros 21-14 10', 'Algodoneros 19-13 9',
    'Águilas 20-15 8', 'Tomateros 19-16 7', 'Cañeros 19-16 6', 'Yaquis 18-17 5.5', 'Charros 18-17 5', 'Venados 14-18 4.5', 'Jaguares 15-20 4', 'Mayos 9-26 3.5']);
  check('LMP: Guasave y Mazatlán con 32 juegos en la primera vuelta (corte por fecha)', ['Algodoneros', 'Venados'].every(n => { const r = h1.rows.find(x => nm(x.teamId) === n); return r.won + r.lost === 32; }));
  const h2 = stp.groups.find(g => g.kind === 'half2');
  check('LMP: la vuelta en curso ya da puntos («si terminara hoy»)', h1.over && h2.started && !h2.over && h2.rows.every(r => typeof r.points === 'number'));
  const pts = stp.groups[0].rows;
  check('LMP: puntos = 1.ª + 2.ª y corte en el 8.º', pts.every(r => r.points === r.points1 + r.points2) && stp.groups[0].cut === 8 && pts.filter(r => r.seed).length === 8);
  const q1 = stp.playoffs.rounds[0];
  eq('LMP: playoffs proyectados 1-8, 2-7, 3-6, 4-5', [stp.playoffs.projected, q1.label, q1.best, q1.series.map(x => [x.seedA, x.seedB])], [true, 'Primera ronda', 7, [[1, 8], [2, 7], [3, 6], [4, 5]]]);
  eq('LMP: el mejor sembrado abre en casa (equipo A)', q1.series[0].teamA, pts[0].teamId);
  // Series reales (enero): una primera ronda ficticia que gana el 8.º 4-3.
  const idx22 = mapping.buildSeasonIndex('22', '2026', lmp.docs, lmp.sr);
  const [A, B] = [pts[0].teamId, pts[7].teamId];
  const fake = [1, 2, 3, 4, 5, 6, 7].map(n => model.encodeIndexGame({ id: `9${n}`, ts: 1798000000 + n * 86400, away: n % 2 ? B : A, home: n % 2 ? A : B, st: 'FT',
    as: n <= 3 ? (n % 2 ? 1 : 2) : (n % 2 ? 5 : 0), hs: n <= 3 ? (n % 2 ? 2 : 1) : (n % 2 ? 0 : 5), kind: 'q1', series: 999, ai: '', hi: '', ax: null, hx: null, aH: null, aE: null, hH: null, hE: null }));
  const real = standings.computeStandings({ ...idx22, games: [...idx22.games, ...fake], series: [...idx22.series, 'q1:7:91 92 93 94 95 96 97'] }, now22);
  const rs = real.playoffs.rounds[0].series[0];
  eq('LMP: serie real con marcador y ganador', [real.playoffs.projected, rs.teamA, rs.winsA, rs.winsB, rs.winner], [false, A, 3, 4, B]);

  // ── Sincronización completa del calendario con el proveedor de mentira ────
  const clock2 = { ms: now22 * 1000 };
  const store2 = memStore(clock2);
  await store2.set([{ path: 'bb_meta/seasons', data: { leagues: { '22': { season: '2026', start: '2026-10-14', end: '2026-12-31' } }, at: clock2.ms } }]);
  const apis = lib('baseball/apisports.js');
  let fakeCalls = 0;
  const realFetch = global.fetch;
  global.fetch = async url => { fakeCalls++; const u = new URL(url); const body = u.pathname === '/games' ? lmpRaw : []; return { status: 200, ok: true, headers: new Map([['x-ratelimit-requests-remaining', '7000']]), json: async () => ({ errors: [], response: body }) }; };
  process.env.APISPORTS_BASEBALL_KEY = 'dummy';
  const sy = await syncMod.syncCalendar(store2);
  global.fetch = realFetch;
  check(`bbSync de la LMP: 1 consulta (${fakeCalls}), ${sy.rowsWritten} documentos`, fakeCalls === 1 && sy.rowsWritten > 300);
  check('bbSync: índice, tabla y compuerta', !!(await store2.get('bb_season_index/22_2026')) && !!(await store2.get('bb_standings/22_2026')) && Array.isArray((await store2.get('bb_meta/liveGate')).entries));
  void apis;

  // ── A pedido: la temporada de una liga fuera de temporada y un juego que no está guardado ────────────────────
  const lmbRaw = api('games_21_2026');
  const asked = [];
  global.fetch = async url => {
    const u = new URL(url); const id = u.searchParams.get('id'); const lgq = u.searchParams.get('league');
    asked.push(id ? `id=${id}` : `${lgq}_${u.searchParams.get('season')}`);
    const body = id ? [...mlb, ...lmbRaw, ...lmpRaw].filter(g => String(g.id) === id) : lgq === '1' ? mlb : lgq === '21' ? lmbRaw : lgq === '22' ? lmpRaw : [];
    return { status: 200, ok: true, headers: new Map([['x-ratelimit-requests-remaining', '7000']]), json: async () => ({ errors: [], response: body }) };
  };
  // Diciembre de 2026: la MLB (el proveedor ya va en 2027) y la LMB (sigue en 2026, terminada) están fuera de temporada;
  // la app todavía muestra su 2026. La LMP está en temporada.
  const seasonsDoc = at => ({ path: 'bb_meta/seasons', data: { leagues: { '1': { season: '2027', start: '2027-03-25', end: '2027-11-01' }, '21': { season: '2026', start: '2026-04-16', end: '2026-09-15' }, '22': { season: '2026', start: '2026-10-14', end: '2026-12-31' } }, at } });
  const store3 = memStore(clock2);
  await store3.set([seasonsDoc(clock2.ms)]);
  eq('temporada que se muestra', [onDemand.shownSeason('1', Date.UTC(2026, 11, 6)), onDemand.shownSeason('1', Date.UTC(2027, 1, 20)), onDemand.shownSeason('1', Date.UTC(2027, 2, 2)), onDemand.shownSeason('22', Date.UTC(2027, 0, 15)), onDemand.shownSeason('22', Date.UTC(2027, 8, 2))], ['2026', '2026', '2027', '2026', '2027']);
  const rowsOf = st => [...st.docs.keys()].filter(k => k.startsWith('bb_games/')).length;
  let od = await onDemand.handleOnDemand(store3, { kind: 'season', leagueId: '1', season: '2026' });
  check(`MLB fuera de temporada: 1 consulta, índice, tabla y sus ${mlb.length} juegos (${rowsOf(store3)})`, od.ok && od.calls === 1 && rowsOf(store3) === mlb.length && !!(await store3.get('bb_season_index/1_2026')) && !!(await store3.get('bb_standings/1_2026')));
  od = await onDemand.handleOnDemand(store3, { kind: 'season', leagueId: '1', season: '2026' });
  eq('MLB fuera de temporada: la segunda vez, sin consultas', [od.source, od.calls, asked.length], ['cache', 0, 1]);
  // El índice ya estaba (se cargó antes sin juegos): se vuelve a bajar una vez para escribirlos.
  for (const k of [...store3.docs.keys()]) if (k.startsWith('bb_games/') || k === 'bb_meta/rows_1_2026') store3.docs.delete(k);
  od = await onDemand.handleOnDemand(store3, { kind: 'season', leagueId: '1', season: '2026' });
  check('MLB con índice pero sin juegos: se escriben todos', od.source === 'fetched' && rowsOf(store3) === mlb.length);
  od = await onDemand.handleOnDemand(store3, { kind: 'season', leagueId: '21', season: '2026' });
  check(`LMB terminada (el proveedor sigue en 2026): se carga (${od.source}, ${od.calls})`, od.ok && od.source === 'fetched' && od.calls === 1 && !!(await store3.get('bb_season_index/21_2026')));
  const before = asked.length;
  od = await onDemand.handleOnDemand(store3, { kind: 'season', leagueId: '22', season: '2026' });
  eq('LMP en temporada: la lleva el calendario, sin consultas', [od.ok, od.source, asked.length - before], [true, 'cache', 0]);

  // Un juego de la temporada que se muestra, sin nada guardado: baja el juego y con él la temporada.
  const store4 = memStore(clock2);
  await store4.set([seasonsDoc(clock2.ms)]);
  const whole = mapping.mapSeason(mlb, '1', '2026', now22);
  const lastG = whole.docs.filter(d => d.status === 'finished' && d.series).pop();
  od = await onDemand.handleOnDemand(store4, { kind: 'game', gameId: lastG.id });
  eq('juego de la temporada que se muestra: 2 consultas y queda como en el calendario', [od.ok, od.calls, await store4.get(`bb_games/${lastG.id}`)], [true, 2, JSON.parse(JSON.stringify(lastG))]);

  // Abril de 2027: la MLB 2026 ya es temporada pasada (las fichas de «Temporadas anteriores»).
  const clock5 = { ms: Date.UTC(2027, 3, 10) };
  const store5 = memStore(clock5);
  await store5.set([seasonsDoc(clock5.ms)]);
  asked.length = 0;
  const old = mlb.filter(g => g.status.short === 'FT' && g.scores.home.total != null).pop();
  od = await onDemand.handleOnDemand(store5, { kind: 'game', gameId: String(old.id) });
  eq('juego pasado: 1 consulta, solo por su id', [od.ok, od.calls, asked], [true, 1, [`id=${old.id}`]]);
  const want = JSON.parse(JSON.stringify(mapping.mapGame(old, { nowSec: clock5.ms / 1000 }))); delete want.venue;
  eq('juego pasado: la pizarra del juego, sin estadio', await store5.get(`bb_games/${old.id}`), want);
  check('juego pasado: no guarda nada de la temporada', [...store5.docs.keys()].filter(k => !k.startsWith('bb_meta/')).length === 1);
  od = await onDemand.handleOnDemand(store5, { kind: 'game', gameId: String(old.id) });
  eq('juego pasado: la segunda vez, sin consultas', [od.ok, od.source, od.calls, asked.length], [true, 'cache', 0, 1]);
  const pend = mlb.find(g => g.status.short !== 'FT');
  if (pend) { od = await onDemand.handleOnDemand(store5, { kind: 'game', gameId: String(pend.id) }); check('juego pasado sin terminar: nada', !od.ok && !(await store5.get(`bb_games/${pend.id}`))); }
  od = await onDemand.handleOnDemand(store5, { kind: 'game', gameId: '999999999' });
  check('juego que no existe: nada', !od.ok && od.calls === 1);
  eq('juego: pedido mal hecho', (await onDemand.handleOnDemand(store5, { kind: 'game', gameId: 'x1' })).source, 'invalid');
  global.fetch = realFetch;

  // ── Momios y cara a cara ──────────────────────────────────────────────────
  const o = JSON.parse(fs.readFileSync(fs.readdirSync(path.join(tmp, 'bb_lmp_1202')).filter(f => f.includes('odds')).map(f => path.join(tmp, 'bb_lmp_1202', f))[0], 'utf8'));
  const rd = odds.readOdds(o, 1);
  check(`momios: % del local sin margen (${rd && rd.ph}) y sin nombres de casas`, rd && rd.ph > 0 && rd.ph < 100 && !JSON.stringify(rd).match(/Bet365|WilliamHill/));
  const h = onDemand.h2hDoc(mlb.filter(g => [g.teams.home.id, g.teams.away.id].sort().join() === '18,25'), '25', '18', 0);
  check(`cara a cara Yankees–Dodgers 2026: ${h.wins.join('-')}`, h.teams[0] === '18' && h.wins[0] + h.wins[1] === h.last.length);

  // ── Live Activity de un juego armado a mano ───────────────────────────────
  const gLive = G({ inning: 7, half: 0, awayScore: 4, homeScore: 3, awayInnings: [0, 1, 0, 2, 0, 0, 1], homeInnings: [1, 0, 0, 0, 2, 0], awayHits: 9, homeHits: 6, awayErrors: 0, homeErrors: 1 });
  const b = laBb.buildBbState(gLive, null, null, 0);
  eq('LA en vivo (la visita a la izquierda)', [b.state.homeScore, b.state.awayScore, b.state.status, b.state.inn, b.state.hits, b.state.errors, b.state.batting],
    [4, 3, '▲ 7.ª', [[0, 1, 0, 2, 0, 0, 1], [1, 0, 0, 0, 2, 0]], [9, 6], [0, 1], 0]);
  const gFin = G({ status: 'finished', statusShort: 'FT', inning: null, half: null, awayScore: 4, homeScore: 5, winner: 'home', awayInnings: [0, 1, 0, 2, 0, 0, 1, 0, 0], homeInnings: [1, 0, 0, 0, 2, 0, 0, 2, null], series: { id: 's', kind: 'r', n: 2, of: 3, games: ['8', '9', '10'] } });
  const bf = laBb.buildBbState(gFin, null, null, 0, { away: 0, home: 2 });
  eq('LA final', [bf.state.status, bf.state.inn[1][8], bf.state.lastEventText, bf.end], ['Final', null, 'Dodgers lidera la serie 2-0', true]);
  const at = laBb.bbAttributes(gFin, null);
  eq('LA atributos', [at.matchId, at.home.name, at.away.name, at.home.crest, at.leagueName, at.labels.runs], ['bb-9', 'Yankees', 'Dodgers', 'bb-25', 'MLB · Juego 2 de 3', 'C']);
  const ex = laBb.buildBbState(G({ inning: 10, half: 2, awayScore: 3, homeScore: 3, awayInnings: [0, 0, 0, 0, 0, 0, 3, 0, 0], homeInnings: [0, 0, 0, 0, 3, 0, 0, 0, 0], awayExtra: 0, homeExtra: 0 }), null, null, 0);
  eq('LA entradas extra: una casilla al final', [ex.state.status, ex.state.inn[0].length, ex.state.batting], ['Entradas extra', 10, undefined]);

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(failed ? `\n${failed} FAIL` : '\nTodo bien.');
  process.exit(failed ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
