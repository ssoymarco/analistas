// Live Activities de todos los deportes (contrato v3), lado servidor. Sin red: FCM y Firestore
// se reemplazan por grabadoras en memoria.
//   cd functions && npm run build && node ../scripts/fb-tests/la.check.js
process.env.GCLOUD_PROJECT = 'demo-analistas';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:1'; // nunca se marca: las llamadas usadas se reemplazan
process.env.LA_SPORTS_ENABLED = 'true';
process.env.LA_AUTOSTART_ENABLED = 'true';
const path = require('path');
const fn = process.argv[2] || path.resolve(__dirname, '../../functions');
const lib = p => require(path.join(fn, 'lib', p));

let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' — ' + extra}`); if (!ok) failed++; };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

// ── Firestore y FCM en memoria ────────────────────────────────────────────────
const adminInit = lib('admin-init.js');
const sent = [];
Object.defineProperty(adminInit.admin, 'messaging', { configurable: true, value: () => ({ send: async m => { sent.push(m); return 'ok'; } }) });

const store = new Map(); // path → data
let nowMsFake = Date.now();
const resolve = (prev, data) => {
  const out = { ...prev };
  for (const [k, v] of Object.entries(data)) {
    const kind = v && v.constructor && v.constructor.name;
    if (kind === 'ServerTimestampTransform') out[k] = { toMillis: () => nowMsFake };
    else if (kind === 'ArrayUnionTransform') out[k] = [...new Set([...(prev[k] || []), ...(v.elements || [])])];
    else out[k] = v;
  }
  return out;
};
const snapOf = p => ({ id: p.split('/').pop(), ref: refOf(p), exists: store.has(p), data: () => store.get(p) });
function refOf(p) {
  return {
    id: p.split('/').pop(), path: p,
    get: async () => snapOf(p),
    set: async (d, o) => { store.set(p, resolve(o && o.merge ? (store.get(p) || {}) : {}, d)); },
    delete: async () => { store.delete(p); },
  };
}
function query(col, filters, lim) {
  return {
    where: (f, op, v) => query(col, [...filters, [f, op, v]], lim),
    limit: n => query(col, filters, n),
    get: async () => {
      let docs = [...store.keys()].filter(p => p.startsWith(col + '/') && p.split('/').length === 2).filter(p => filters.every(([f, op, v]) => {
        const x = store.get(p)[f];
        if (op === '==') return x === v;
        if (op === 'in') return v.includes(x);
        if (op === 'array-contains') return Array.isArray(x) && x.includes(v);
        if (op === 'array-contains-any') return Array.isArray(x) && x.some(y => v.includes(y));
        throw new Error('op ' + op);
      }));
      if (lim) docs = docs.slice(0, lim);
      const snaps = docs.map(snapOf);
      return { docs: snaps, empty: !snaps.length, size: snaps.length, forEach: f => snaps.forEach(f) };
    },
  };
}
adminInit.db.collection = col => ({ doc: id => refOf(`${col}/${id}`), ...query(col, []) });
adminInit.db.doc = refOf;
adminInit.db.getAll = async (...refs) => refs.map(r => snapOf(r.path));
adminInit.db.batch = () => { const ops = []; return { set: (r, d, o) => ops.push(() => r.set(d, o)), commit: async () => { for (const op of ops) await op(); } }; };

const common = lib('la/common.js');
const bk = lib('la/bk.js');
const nfl = lib('la/nfl.js');
const f1 = lib('la/f1.js');
const send = lib('la/send.js');
const auto = lib('la/auto.js');
const fbLa = lib('football/live-activities.js');

async function main() {
  // ── Piezas puras ──────────────────────────────────────────────────────────────
  eq('cuartos sin reloj', [1, 2, 3, 4, 5].map(common.quarterName), ['1.er cuarto', '2.º cuarto', '3.er cuarto', '4.º cuarto', 'Tiempo extra']);
  eq('marcador por cuarto', common.quarterLine([28, 31], [24, 30]), '1C 28–24 · 2C 31–30');
  eq('apellido', [common.surname('L. Dončić'), common.surname('Puka Nacua'), common.surname('S. Gilgeous-Alexander')], ['Dončić', 'Nacua', 'Gilgeous-Alexander']);

  const t0 = 1_000_000;
  const prev = { t: t0, c: 'C', k: 'K' };
  eq('igual → nada', common.decideSend(prev, 'C', 'K', t0 + 5_000), 'same');
  eq('primer envío → ya', common.decideSend(null, 'C', 'K2', t0), 'now');
  eq('cambio menor antes del minuto → espera', common.decideSend(prev, 'C', 'K2', t0 + 30_000), 'wait');
  eq('cambio menor al minuto → ya', common.decideSend(prev, 'C', 'K2', t0 + 60_000), 'now');
  eq('cambio urgente → ya', common.decideSend(prev, 'C2', 'K2', t0 + 1_000), 'now');
  eq('final → ya', common.decideSend(prev, 'C', 'K2', t0 + 1_000, true), 'now');
  eq('lastState v3 ida y vuelta', common.decodeSent(common.encodeSent(prev)), prev);
  eq('lastState de fútbol no se confunde', common.decodeSent('[1,0,"1H"]'), null);

  const S = (id, manual, prio) => ({ id, manual, prio });
  eq('tope: hay lugar', common.planSlot([S('a', false, 1)], { manual: false }, 3), { kind: 'start' });
  eq('tope: lleno, automática espera', common.planSlot([S('a', false, 1), S('b', false, 0), S('c', true, -1)], { manual: false }, 3), { kind: 'pending' });
  eq('tope: lleno, a mano saca a la automática de menor prioridad', common.planSlot([S('a', false, 1), S('b', false, 4), S('c', true, -1)], { manual: true }, 3), { kind: 'evict', id: 'b' });
  eq('tope: lleno de a mano → espera', common.planSlot([S('a', true, -1), S('b', true, -1), S('c', true, -1)], { manual: true }, 3), { kind: 'pending' });
  eq('prioridad por Siguiendo', common.followPrio(['fb:1', 'bk:145', 'bk:142'], ['bk:142', 'bk:145']), 1);
  eq('orden de la pasada', auto.orderTuples([{ manual: false, prio: 2, kickoff: 1 }, { manual: true, prio: -1, kickoff: 9 }, { manual: false, prio: 0, kickoff: 5 }]).map(x => x.prio), [-1, 0, 2]);

  // ── NBA ───────────────────────────────────────────────────────────────────────
  const now = 2_000_000_000;
  const team = (id, code, sn, name) => ({ id, code, shortName: sn, name, logo: `https://x/${id}.png` });
  const g = {
    id: '501', sport: 'basketball', leagueId: '12', league: 'NBA', leagueLogo: '', season: '2026-2027', phase: 'regular',
    homeTeam: team('142', 'HOU', 'Rockets', 'Houston Rockets'), awayTeam: team('145', 'LAL', 'Lakers', 'Los Angeles Lakers'),
    homeScore: null, awayScore: null, homeQuarters: [], awayQuarters: [], status: 'scheduled', statusShort: 'NS',
    period: null, clockMinute: null, periodMinutes: 12, timestamp: now + 600, date: '', venue: 'Toyota Center', winner: null,
  };
  const attrs = bk.bkAttributes(g, { groups: [{ name: 'W', kind: 'conference', rows: [{ teamId: '145', won: 14, lost: 6 }, { teamId: '142', won: 15, lost: 5 }] }] });
  eq('NBA: visitante a la izquierda, récord y escudo', [attrs.home.name, attrs.home.shortName, attrs.home.sub, attrs.home.crest, attrs.away.name, attrs.away.sub], ['Lakers', 'LAL', '14-6', 'bk-145', 'Rockets', '15-5']);
  eq('NBA: clave y liga', [attrs.matchId, attrs.sport, attrs.leagueName], ['bk-501', 'bk', 'NBA · Temporada regular']);
  check('NBA: textos fijos en español', attrs.labels.startsIn === 'Empieza en' && attrs.labels.today === 'Hoy');
  const pre = bk.buildBkState(g, null, { latest: { homeWinPct: 54 } }, now);
  eq('NBA antes: cuenta regresiva, inclinación (izq = visitante) y estadio', [pre.state.phase, pre.state.kickoffAt, pre.state.lean, pre.state.lastEventText, pre.state.status], ['pre', now + 600, [46, 0, 54], 'Toyota Center', undefined]);

  const live = { ...g, status: 'live', statusShort: 'Q3', period: 3, clockMinute: 7, homeScore: 91, awayScore: 98, homeQuarters: [24, 30, 37], awayQuarters: [28, 31, 39] };
  const samples = [[now - 400, 3, 1, 85, 89], [now - 300, 3, 3, 85, 92], [now - 200, 3, 4, 85, 95], [now - 100, 3, 6, 91, 95], [now - 20, 3, 7, 91, 98]];
  const pl = (id, name, t, pts, reb, ast) => ({ id, name, fullName: name, team: t, starter: true, sec: 0, pts, reb, ast, fg2m: 0, fg2a: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0 });
  const box = (tpm, reb, tov) => ({ fg2m: 0, fg2a: 0, tpm, tpa: 0, ftm: 0, fta: 0, reb, oreb: null, dreb: null, ast: 0, stl: 0, blk: 0, tov, pf: null });
  const det = { gameId: '501', leagueId: '12', season: '', homeBox: box(8, 29, 11), awayBox: box(11, 34, 7),
    players: [pl('1', 'L. Dončić', 'away', 31, 8, 9), pl('2', 'A. Şengün', 'home', 24, 10, 5), pl('3', 'L. James', 'away', 20, 7, 7)],
    startersMarked: true, timeline: samples.map(x => x.join(',')), boxFetchedAt: 0 };
  const lv = bk.buildBkState(live, det, null, now);
  eq('NBA en vivo: solo el cuarto, sin reloj', [lv.state.phase, lv.state.status, lv.state.periodStartedAt, lv.state.minute], ['LIVE', '3.er cuarto', undefined, undefined]);
  eq('NBA en vivo: marcador con el visitante a la izquierda', [lv.state.homeScore, lv.state.awayScore], [98, 91]);
  eq('NBA en vivo: máximo anotador por lado', [lv.state.homeEvents, lv.state.awayEvents], ['Dončić 31 pts', 'Şengün 24 pts']);
  eq('NBA en vivo: triples, rebotes y pérdidas', lv.state.stats, [{ k: 'Triples', a: '11', b: '8' }, { k: 'Rebotes', a: '34', b: '29' }, { k: 'Pérdidas', a: '7', b: '11' }]);
  eq('NBA racha sin respuesta', bk.bkMomentum([{ t: 1, l: 10, r: 10 }, { t: 2, l: 13, r: 10 }, { t: 3, l: 16, r: 10 }, { t: 4, l: 19, r: 10 }], 5, ['Lakers', 'Rockets']), { ev: '🔥 Racha de 9–0 de Lakers' });
  const lc = bk.bkMomentum([{ t: 1, l: 90, r: 82 }, { t: 2, l: 90, r: 85 }, { t: 3, l: 93, r: 88 }, { t: 4, l: 93, r: 93 }, { t: now - 30, l: 93, r: 96 }, { t: now - 10, l: 93, r: 101 }], now, ['Lakers', 'Rockets']);
  eq('NBA cambio de ventaja con su racha, encendido', lc, { ev: '🔁 Rockets toma la ventaja · racha de 19–3', hot: 1 });
  eq('NBA cambio de ventaja viejo: ya no se enciende', bk.bkMomentum([{ t: 1, l: 10, r: 12 }, { t: now - 400, l: 14, r: 12 }, { t: now - 300, l: 16, r: 14 }], now, ['A', 'B']), {});
  const ht = bk.buildBkState({ ...live, statusShort: 'HT', period: 2, homeQuarters: [24, 30], awayQuarters: [28, 31] }, det, null, now);
  eq('NBA medio tiempo: marcador por cuarto', [ht.state.phase, ht.state.status, ht.state.lastEventText], ['BRK', 'Medio tiempo', '1C 28–24 · 2C 31–30']);
  const fin = bk.buildBkState({ ...live, status: 'finished', statusShort: 'FT', winner: 'away', homeScore: 112, awayScore: 118 }, det, null, now);
  eq('NBA final: figura del que ganó', [fin.state.phase, fin.end, fin.state.lastEventText], ['FT', true, '⭐ Dončić · 31 pts · 8 reb · 9 ast']);
  check('NBA final: avisa una vez', !!fin.alert(lv.core) && fin.alert(fin.core) === null && fin.alert(null) === null);
  // El inicio: la tarjeta que estaba en la previa avisa al pasar a en vivo (una sola vez).
  const q1 = bk.buildBkState({ ...live, statusShort: 'Q1', period: 1, clockMinute: 1, homeScore: 2, awayScore: 2, homeQuarters: [2], awayQuarters: [2] }, null, null, now);
  eq('NBA: la tarjeta avisa del inicio', [q1.alert(pre.core), q1.alert(q1.core), q1.alert(null), lv.alert(q1.core)],
    [{ title: '🏀 ¡Empieza!', body: 'Lakers vs Rockets' }, null, null, null]);
  check('NBA canasta normal no es urgente (una por minuto)', bk.buildBkState({ ...live, homeScore: 93 }, det, null, now).core === lv.core);
  const lnbp = bk.bkAttributes({ ...g, leagueId: '63', league: 'LNBP' }, null);
  eq('LNBP: también el visitante a la izquierda (como la app)', lnbp.home.name, 'Lakers');

  // ── NFL ───────────────────────────────────────────────────────────────────────
  const nt = (id, code, sn) => ({ id, code, shortName: sn, name: sn, conference: null, division: null, logo: '' });
  const ng = { id: '9001', sport: 'nfl', leagueId: '1', season: '2026', stage: 'reg', round: 'reg_13', roundLabel: 'Semana 13',
    homeTeam: nt('31', 'LAR', 'Rams'), awayTeam: nt('17', 'KC', 'Chiefs'), homeScore: 20, awayScore: 17, homeQuarters: [7, 6, 7], awayQuarters: [3, 7, 7],
    status: 'live', statusShort: 'Q3', quarter: 3, clock: '04:12', timestamp: now - 5400, date: '', venue: 'SoFi Stadium', city: 'Los Ángeles', neutralVenue: false, winner: null };
  const qb = (id, name, teamId, att, yds, td) => ({ id, name, teamId, group: 'passing', s: { att, yds, td } });
  const nst = (yards, fd, to) => ({ yards, firstDowns: fd, turnovers: to });
  const nd = { gameId: '9001', season: '2026', plays: [{ quarter: 3, clock: '04:20', teamId: '31', playerId: '7', playerName: 'Puka Nacua', type: 'TD', text: 'Puka Nacua 12 Yd pass from Matthew Stafford (Joshua Karty Kick)', home: 20, away: 17 }],
    homeStats: nst(312, 18, 0), awayStats: nst(287, 15, 1), players: [qb('1', 'P. Mahomes', '17', 30, 214, 1), qb('2', 'M. Stafford', '31', 28, 187, 2)],
    timeline: [[now - 200, 3, 400, 13, 17].join(','), [now - 30, 3, 250, 20, 17].join(',')], statsTimeline: [], playsFetchedAt: 0, statsFetchedAt: 0, playersFetchedAt: 0 };
  const na = nfl.nflAttributes(ng, { rows: [{ teamId: '17', won: 8, lost: 3, ties: 0 }, { teamId: '31', won: 7, lost: 4, ties: 0 }] });
  eq('NFL: visitante a la izquierda', [na.matchId, na.home.name, na.home.sub, na.away.name, na.leagueName], ['nfl-9001', 'Chiefs', '8-3', 'Rams', 'NFL · Semana 13']);
  const nl = nfl.buildNflState(ng, nd, null, now);
  eq('NFL en vivo: el cuarto sin reloj', [nl.state.status, nl.state.homeScore, nl.state.awayScore], ['3.er cuarto', 17, 20]);
  eq('NFL en vivo: pase del mariscal', [nl.state.homeEvents, nl.state.awayEvents], ['Mahomes 214 yd · 1 TD', 'Stafford 187 yd · 2 TD']);
  eq('NFL en vivo: la última anotación', nl.state.lastEventText, '🏈 Touchdown de Rams · Nacua, pase de 12 yd');
  eq('NFL en vivo: el lado que anotó, encendido', nl.state.hot, 1);
  eq('NFL franja', nl.state.stats, [{ k: 'Yardas', a: '287', b: '312' }, { k: '1.º y 10', a: '15', b: '18' }, { k: 'Pérdidas', a: '1', b: '0' }]);
  const before = nfl.buildNflState({ ...ng, homeScore: 13 }, nd, null, now);
  const nIni = nfl.buildNflState({ ...ng, status: 'scheduled', statusShort: 'NS', homeScore: 0, awayScore: 0, quarter: null }, null, null, now);
  const nq1 = nfl.buildNflState({ ...ng, statusShort: 'Q1', quarter: 1, homeScore: 0, awayScore: 0 }, null, null, now);
  eq('NFL: la tarjeta avisa del inicio', [nIni.state.phase, (nq1.alert(nIni.core) || {}).title, nq1.alert(nq1.core)], ['pre', '🏈 ¡Patada inicial!', null]);
  check('NFL anotación: urgente y con aviso', before.core !== nl.core && /Touchdown de Rams/.test((nl.alert(before.core) || {}).title || ''));
  const nf = nfl.buildNflState({ ...ng, status: 'finished', statusShort: 'FT', winner: 'away', awayScore: 27, homeScore: 23, players: undefined },
    { ...nd, players: [qb('1', 'P. Mahomes', '17', 40, 312, 3)] }, null, now);
  eq('NFL final: el mariscal del que ganó', [nf.end, nf.state.lastEventText], [true, '⭐ Mahomes · 312 yd · 3 pases de anotación']);
  const npre = nfl.buildNflState({ ...ng, status: 'scheduled', statusShort: 'NS', homeScore: null, awayScore: null, timestamp: now + 900 }, null, { ph: 53 }, now);
  eq('NFL antes', [npre.state.phase, npre.state.lean, npre.state.lastEventText], ['pre', [47, 0, 53], 'SoFi Stadium · Los Ángeles']);
  eq('NFL gol de campo', nfl.playShort({ playerName: 'Harrison Butker', type: 'FG', text: 'Harrison Butker 45 Yd Field Goal' }), 'Butker, 45 yd');

  // ── F1 ────────────────────────────────────────────────────────────────────────
  const names = { drivers: { ver: { n: 'Max Verstappen', s: 'Verstappen', a: 'VER', t: 'rb' }, nor: { n: 'Lando Norris', s: 'Norris', a: 'NOR', t: 'mcl' }, ant: { n: 'Kimi Antonelli', s: 'Antonelli', a: 'ANT', t: 'mer' }, per: { n: 'Sergio Pérez', s: 'Pérez', a: 'PER', t: 'cad' } },
    teams: { rb: { c: '#3671C6' }, mcl: { c: '#FF8000' }, mer: { c: '#27F4D2' }, cad: { c: '#C9A227' } } };
  const row = (d, t, p, extra = {}) => ({ d, t, p, tm: null, l: 34, g: 0, pit: 0, ...extra });
  const s1 = { k: 'race', id: '777', d: new Date((now + 900) * 1000).toISOString(), st: 'live', end: 0, laps: 58, lap: 34,
    R: [row('nor', 'mcl', 1, { g: 2 }), row('ver', 'rb', 2, { gs: 2.4, g: 1, pit: 1 }), row('ant', 'mer', 3, { gs: 6.1, g: 3 }), row('per', 'cad', 9, { gs: 41.8, g: 14 })] };
  let mem = f1.f1Observe({}, s1, 'Lap 34', names, now - 60);
  const s2 = { ...s1, lap: 41, R: [row('ver', 'rb', 1, { g: 1, pit: 1 }), row('nor', 'mcl', 2, { gs: 0.9, g: 2, pit: 1 }), row('ant', 'mer', 3, { gs: 7.3, g: 3 }), row('per', 'cad', 8, { gs: 44, g: 14 })] };
  mem = f1.f1Observe(mem, s2, 'Lap 41', names, now);
  eq('F1 nuevo líder', mem.ev, '⚡ Nuevo líder · Verstappen pasa a Norris');
  const fl = f1.buildF1State(s2, names, mem, 'Lap 41', 'per', now);
  eq('F1 en vivo: vuelta y estado', [fl.state.phase, fl.state.status, fl.state.lap, fl.state.laps, fl.state.hot], ['LIVE', 'Vuelta 41/58', 41, 58, 0]);
  eq('F1 podio', fl.state.podium, [{ code: 'VER', gap: 'Líder', colorHex: '#3671C6' }, { code: 'NOR', gap: '+0.9', colorHex: '#FF8000' }, { code: 'ANT', gap: '+7.3', colorHex: '#27F4D2' }]);
  eq('F1 tu piloto', fl.state.mine, { code: 'PER', name: 'Pérez', colorHex: '#C9A227', pos: 8, gap: '+44.0', gained: 6 });
  eq('F1 el piloto de una escudería seguida: su mejor colocado', f1.f1MineOf(['fb:1', 'f1t:mcl'], s2.R, names), 'nor');
  const red = f1.buildF1State(s2, names, f1.f1Observe(mem, s2, 'Red Flagged', names, now + 10), 'Red Flagged', null, now + 10);
  eq('F1 bandera roja', [red.state.phase, red.state.status, red.state.statusShort, red.state.lastEventText], ['BRK', 'Carrera detenida', 'Bandera roja', '🔴 Bandera roja en la vuelta 41']);
  const fpre = f1.buildF1State({ ...s1, st: 'sched', lap: 0, R: [], grid: [{ d: 'ver', t: 'rb', p: 1, tm: '1:22.100' }, { d: 'nor', t: 'mcl', p: 2, tm: '1:22.184' }, { d: 'ant', t: 'mer', p: 3, tm: '1:22.312' }, { d: 'per', t: 'cad', p: 14, tm: '1:23.000' }] }, names, {}, null, 'per', now);
  eq('F1 antes: parrilla y salida', [fpre.state.phase, fpre.state.podium.map(x => x.gap), fpre.state.mine.gap, fpre.state.lastEventText], ['pre', ['Pole', '+0.084', '+0.212'], 'Sale 14.º', 'Parrilla de salida · 58 vueltas']);
  const ffin = f1.buildF1State({ ...s2, st: 'done', fl: { d: 'nor', time: '1:25.912' } }, names, mem, 'Completed', null, now);
  eq('F1 final', [ffin.end, ffin.state.podium[0].gap, ffin.state.lastEventText], [true, 'Ganador', '⏱ Vuelta rápida · Norris 1:25.912']);

  // ── Fútbol: el número encendido (solo v3) ─────────────────────────────────────
  eq('fútbol: lado que anotó', [fbLa.scoringSide('[1,0,"2H"]', { homeScore: 2, awayScore: 0 }), fbLa.scoringSide('[1,0,"2H"]', { homeScore: 1, awayScore: 1 }), fbLa.scoringSide('[1,0,"2H"]', { homeScore: 1, awayScore: 0 })], [0, 1, null]);

  // ── Envío: una por minuto, lo urgente ya, el final con `end` ─────────────────
  const regPath = 'liveActivities/bk-501_u1_d1';
  store.set(regPath, { fcmToken: 'fcm1', activityPushToken: 'apt1', matchId: 'bk-501', platform: 'ios', userId: 'u1', ended: false, sport: 'bk', contractVersion: 3, deviceId: 'd1' });
  store.set('liveActivities/bk-501_u2_d2', { fcmToken: 'fcm2', matchId: 'bk-501', platform: 'android', userId: 'u2', ended: false, sport: 'bk', contractVersion: 3, deviceId: 'd2' });
  const game = st => ({ key: 'bk-501', sport: 'bk', build: () => st, attrs, logos: { home: 'L.png', away: 'R.png' } });
  const T = 1_800_000_000_000;
  let regs = await send.regsFor(['bk-501']);
  let n = await send.sendGames([game(lv)], regs, T);
  const ios1 = sent.find(m => m.apns);
  const and1 = sent.find(m => m.data);
  check('envío: iOS y Android', n === 2 && !!ios1 && !!and1, `n=${n}`);
  eq('iOS: update con su token', [ios1.apns.live_activity_token, ios1.apns.payload.aps.event, ios1.apns.headers['apns-push-type'], ios1.apns.payload.aps['content-state'].status], ['apt1', 'update', 'liveactivity', '3.er cuarto']);
  const aa = JSON.parse(and1.data.attributes);
  eq('Android: datos con deporte, atributos y escudos', [and1.data.type, and1.data.sport, aa.sport, aa.home.logo, JSON.parse(and1.data.state).status], ['live_activity_update', 'bk', 'bk', 'L.png', '3.er cuarto']);
  sent.length = 0;
  const lv2 = bk.buildBkState({ ...live, homeScore: 93 }, det, null, now);
  regs = await send.regsFor(['bk-501']);
  n = await send.sendGames([game(lv2)], regs, T + 20_000);
  eq('canasta a los 20 s: espera', n, 0);
  regs = await send.regsFor(['bk-501']);
  n = await send.sendGames([game(lv2)], regs, T + 61_000);
  check('al minuto: sale', n === 2 && sent.every(m => !m.apns || m.apns.headers['apns-priority'] === '5'), `n=${n}`);
  sent.length = 0;
  regs = await send.regsFor(['bk-501']);
  n = await send.sendGames([game(ht)], regs, T + 70_000);
  check('medio tiempo: urgente, en el momento', n === 2 && sent.find(m => m.apns).apns.headers['apns-priority'] === '10', `n=${n}`);
  sent.length = 0;
  regs = await send.regsFor(['bk-501']);
  n = await send.sendGames([game(fin)], regs, T + 75_000);
  const end = sent.find(m => m.apns);
  check('final: end con aviso y queda cerrado', n === 2 && end.apns.payload.aps.event === 'end' && !!end.apns.payload.aps.alert && store.get(regPath).ended === true
    && sent.find(m => m.data).data.type === 'live_activity_end');
  sent.length = 0;
  regs = await send.regsFor(['bk-501']);
  n = await send.sendGames([game(fin)], regs, T + 200_000);
  eq('ya cerrada: nada más', n, 0);

  // ── Automáticas: push-to-start, Android, tope de tres ────────────────────────
  sent.length = 0;
  const dev = (id, o) => store.set(`laDevices/u_${id}_${id}`, { userId: 'u_' + id, platform: 'ios', fcmToken: 'f_' + id, startToken: 's_' + id, contractVersion: 3, follows: [], on: [], off: [], enabled: true, ...o });
  dev('A', { follows: ['bk:145'] });
  dev('B', { platform: 'android', startToken: undefined, follows: ['fb:9', 'bk:142'] });
  dev('C', { contractVersion: 2, follows: ['bk:145'] });
  dev('D', { follows: ['bk:145'], off: ['bk-600'] });
  dev('E', { follows: ['bk:142'], startToken: undefined });
  dev('F', { follows: ['bk:145'] });
  dev('G', { follows: ['bk:9', 'bk:145', 'bk:8'], on: ['bk-600'] });
  dev('H', { follows: ['nfl:1'], on: ['bk-600'] });
  for (const [i, [, o]] of [['f1', 'manual'], ['f2', 'auto'], ['f3', 'auto']].entries()) store.set(`liveActivities/x${i}_u_F_F`, { matchId: 'x' + i, ended: false, deviceId: 'F', origin: o, platform: 'android', fcmToken: 'f_F', userId: 'u_F' });
  store.set('liveActivities/g1_u_G_G', { matchId: 'bk-1', ended: false, deviceId: 'G', origin: 'auto', platform: 'ios', fcmToken: 'f_G', activityPushToken: 'apt_G', userId: 'u_G', sport: 'bk' });
  store.set('liveActivities/g2_u_G_G', { matchId: 'bk-2', ended: false, deviceId: 'G', origin: 'auto', platform: 'ios', fcmToken: 'f_G', activityPushToken: 'apt_G2', userId: 'u_G', sport: 'bk' });
  store.set('liveActivities/g3_u_G_G', { matchId: 'fb-3', ended: false, deviceId: 'G', origin: 'manual', platform: 'ios', fcmToken: 'f_G', activityPushToken: 'apt_G3', userId: 'u_G' });
  store.set('la_auto/bk-1', { done: true, teams: ['bk:9'] });
  store.set('la_auto/bk-2', { done: true, teams: ['bk:8'] });
  const kick = Math.floor(Date.now() / 1000) + 10 * 60;
  const ag = { key: 'bk-600', sport: 'bk', kickoff: kick, over: false, teams: ['bk:142', 'bk:145'], title: '🏀 Lakers en Rockets', logos: { home: 'L.png', away: 'R.png' },
    build: async () => ({ attrs: { ...attrs, matchId: 'bk-600' }, state: pre.state }) };
  await auto.autoStartPass([{ ...ag, kickoff: kick + 30 * 60 }]);
  eq('automáticas: nada antes de 15 min', sent.length, 0);
  await auto.autoStartPass([ag]);
  const starts = sent.filter(m => m.apns && m.apns.payload.aps.event === 'start');
  eq('push-to-start a A, G y H (E sin token de arranque, C viejo, D apagado, F lleno)', starts.map(m => m.token).sort(), ['f_A', 'f_G', 'f_H']);
  const st = starts.find(m => m.token === 'f_A');
  eq('push-to-start: forma', [st.apns.live_activity_token, st.apns.payload.aps['attributes-type'], st.apns.payload.aps.attributes.matchId, st.apns.payload.aps['input-push-token'], !!st.apns.payload.aps.alert],
    ['s_A', 'MatchActivityAttributes', 'bk-600', 1, true]);
  const andStart = sent.find(m => m.data && m.token === 'f_B');
  eq('Android: el aviso fijo arranca con datos', [andStart && andStart.data.type, andStart && andStart.data.origin], ['live_activity_update', 'auto']);
  eq('registros que deja (sin token de tarjeta aún)', ['A', 'B', 'G', 'H'].map(id => { const r = store.get(`liveActivities/bk-600_u_${id}_${id}`); return r && `${r.origin}/${r.sport}/${r.ended}`; }),
    ['auto/bk/false', 'auto/bk/false', 'manual/bk/false', 'manual/bk/false']);
  check('G lleno: la encendida a mano saca a su automática de menor prioridad (bk-2)', store.get('liveActivities/g2_u_G_G').ended === true && store.get('liveActivities/g1_u_G_G').ended === false
    && sent.some(m => m.apns && m.apns.live_activity_token === 'apt_G2' && m.apns.payload.aps.event === 'end'));
  check('la que salió queda en la fila de su partido', (store.get('la_auto/bk-2').pending || []).includes('u_G_G'));
  eq('F queda pendiente (lleno con una a mano y dos automáticas)', store.get('la_auto/bk-600').pending, ['u_F_F']);
  sent.length = 0;
  await auto.autoStartPass([ag]);
  eq('segunda pasada: sin repetir ni releer a los seguidores', sent.length, 0);
  store.set('liveActivities/x2_u_F_F', { ...store.get('liveActivities/x2_u_F_F'), ended: true });
  await auto.autoStartPass([ag]);
  check('al terminar una de F, entra la pendiente', sent.some(m => m.token === 'f_F' && m.apns && m.apns.payload.aps.event === 'start') && store.get('la_auto/bk-600').pending.length === 0);

  // ── Fútbol: estadísticas para los partidos pequeños que alguien tiene en una tarjeta ──
  {
    const pace = lib('football/pace.js');
    const live = st => st === '1H' || st === '2H' || st === 'HT';
    const base = { nowSec: 10_000, everySec: 240, priority: 20, isLive: live };
    const matches = { 1: { st: '2H', pp: 1 }, 2: { st: '1H', pp: 50 }, 3: { st: 'FT', pp: 0 }, 4: { st: '2H', pp: 0, g: 9_000 }, 5: { st: 'HT' } };
    eq('pide solo los pequeños en juego (ni los prioritarios, ni los terminados, ni los que salieron de la lista)',
      pace.watchedDue({ ...base, watched: ['1', '2', '3', '4', '5', '5', '77'], matches, enrichedAt: {} }), ['1', '5']);
    eq('no repite antes de 4 minutos', pace.watchedDue({ ...base, watched: ['1', '5'], matches, enrichedAt: { 1: 9_900, 5: 9_700 } }), ['5']);
    const quiet = 9_000 + pace.WATCH_QUIET_SEC - 240;
    eq('sin estadísticas: espera 15 minutos', [9_000 + pace.WATCH_QUIET_SEC - 1, 9_000 + pace.WATCH_QUIET_SEC].map(nowSec =>
      pace.watchedDue({ ...base, nowSec, watched: ['1'], matches, enrichedAt: { 1: quiet } }).length), [0, 1]);
    const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String(100 + i), { st: '1H', pp: 0 }]));
    eq('una sola consulta: 20 como mucho', pace.watchedDue({ ...base, watched: Object.keys(many), matches: many, enrichedAt: {} }).length, 20);

    store.set('liveActivities/w1', { matchId: '1622860', ended: false, userId: 'w', deviceId: 'w', platform: 'ios' });
    store.set('liveActivities/w2', { matchId: '1622861', ended: true, userId: 'w', deviceId: 'w2', platform: 'ios' });
    const open = [...await fbLa.openFootballActivityIds()];
    check('tarjetas abiertas de fútbol: solo ids numéricos y sin las terminadas', open.includes('1622860') && !open.includes('1622861') && open.every(id => /^\d+$/.test(id)), JSON.stringify(open));
  }

  // ── Fútbol: la tarjeta como el prototipo (franja en vivo, goleadores en dos renglones, Figura) ──
  {
    const detect = lib('football/live-detect.js');
    const mapping = lib('football/mapping.js');
    const teams = { home: { id: 1, name: 'River Plate' }, away: { id: 2, name: 'Independiente' } };
    const fx = (short, events, extra = {}) => ({
      fixture: { id: 9, timestamp: 1000, status: { short } }, teams, goals: { home: 0, away: 0 }, events, ...extra,
    });
    const goal = (team, name, min) => ({ type: 'Goal', detail: 'Normal Goal', team: { id: team }, player: { name }, time: { elapsed: min } });
    const red = (team, name, min) => ({ type: 'Card', detail: 'Red Card', team: { id: team }, player: { name }, time: { elapsed: min } });

    // Las estadísticas de la última lectura de detalle siguen en la siguiente lectura del marcador.
    const prev = { ...detect.snapEntryFor(fx('2H', [])), ls: [55, 7, 4, 4, 2] };
    eq('la franja no se pierde entre lecturas', detect.snapEntryFor(fx('2H', []), prev).ls, [55, 7, 4, 4, 2]);

    const two = [goal(1, 'Paulinho', 12), goal(1, 'Jesús Angulo', 64), goal(2, 'Ángel Rotondi', 31)];
    eq('en vivo: un goleador por renglón', mapping.sideEventLines({ ...fx('2H', two), goals: { home: 2, away: 1 } }),
      { homeEvents: "⚽ Paulinho 12'\n⚽ Angulo 64'", awayEvents: "⚽ Rotondi 31'" });
    eq('en vivo con expulsado: goles arriba, roja abajo',
      mapping.sideEventLines({ ...fx('2H', [...two, red(1, 'Jesús Gallardo', 71)]), goals: { home: 2, away: 1 } }).homeEvents,
      "⚽ Paulinho 12', Angulo 64'\n🟥 Gallardo 71'");
    const many = [goal(1, 'Sebastián Driussi', 14), goal(1, 'Ángel Correa', 30), goal(1, 'Ángel Correa', 49), goal(1, 'Ángel Correa', 61),
      goal(1, 'Ángel Correa', 64), goal(1, 'Lucas Silva', 88)];
    eq('en vivo, tres goleadores: repartidos en dos renglones', mapping.sideEventLines({ ...fx('2H', many), goals: { home: 6, away: 0 } }).homeEvents,
      "⚽ Driussi 14'\n⚽ Correa 30', 49', 61', 64', Silva 88'");
    eq('al final: un solo renglón con los goles', mapping.sideEventLines({ ...fx('FT', [...two, red(1, 'Jesús Gallardo', 71)]), goals: { home: 2, away: 1 } }).homeEvents,
      "⚽ Paulinho 12', Angulo 64'");

    const rated = (name, rating) => ({ player: { id: 1, name }, statistics: [{ games: { rating: String(rating), minutes: 90 } }] });
    const players = [{ players: [rated('Ángel Correa', 9.4), rated('Lucas Silva', 7.1)] }, { players: [rated('Santiago Montiel', 7.8)] }];
    eq('Figura al final, y solo al final', [mapping.figureLine(fx('FT', [], { players })), mapping.figureLine(fx('2H', [], { players })), mapping.figureLine(fx('FT', []))],
      ['⭐ Figura: Á. Correa · 9.4', null, null]);
  }

  // ── Fútbol: el global de una eliminatoria a dos partidos (el resultado de la ida) ──
  {
    const detect = lib('football/live-detect.js');
    const firstLeg = lib('football/first-leg.js');
    const notify = lib('football/notify.js');
    const T = (id, name) => ({ id: String(id), name, shortName: name.slice(0, 3).toUpperCase(), logo: '' });
    const row = (id, ts, home, away, hs, as, extra = {}) => ({
      id: String(id), leagueId: '262', round: 'Apertura - Semi-finals', timestamp: ts, statusShort: 'FT',
      homeTeam: home, awayTeam: away, homeScore: hs, awayScore: as, ...extra,
    });
    const chi = T(2278, 'Guadalajara'), mty = T(2282, 'Monterrey'), ame = T(2287, 'América');
    const day = 86_400;
    const vuelta = row(2, 10 * day, chi, mty, 0, 0, { statusShort: '1H' });
    eq('la ida, vista desde el local de la vuelta', firstLeg.pickFirstLeg(vuelta, [row(1, 7 * day, mty, chi, 2, 1), vuelta]), [1, 2]);
    eq('sin ida no hay global: otro rival, otra ronda, hace un mes, o una ida que se fue a penales',
      [[row(1, 7 * day, mty, ame, 2, 1)], [row(1, 7 * day, mty, chi, 2, 1, { round: 'Apertura - Quarter-finals' })],
        [row(1, -20 * day, mty, chi, 2, 1)], [row(1, 7 * day, mty, chi, 1, 1, { statusShort: 'PEN' })], []]
        .map(rows => firstLeg.pickFirstLeg(vuelta, rows)), [null, null, null, null, null]);

    eq('ida: hay vuelta más adelante (y no si la vuelta se canceló o es otro rival)',
      [firstLeg.hasReturnLeg(row(1, 7 * day, mty, chi, 0, 0), [vuelta]), firstLeg.hasReturnLeg(row(1, 7 * day, mty, chi, 0, 0), [{ ...vuelta, statusShort: 'CANC' }]),
        firstLeg.hasReturnLeg(row(1, 7 * day, mty, ame, 0, 0), [vuelta]), firstLeg.hasReturnLeg(vuelta, [row(1, 7 * day, mty, chi, 0, 0)])],
      [true, false, false, false]);
    eq('Liga MX: en cuartos y semifinales el empate global no se juega; en la final sí',
      [detect.drawStands(262, 'Apertura - Semi-finals'), detect.drawStands('262', 'Clausura - Quarter-finals'), detect.drawStands(262, 'Apertura - Final'), detect.drawStands(2, 'Semi-finals')],
      [true, true, false, false]);

    const fx = (short, hs, as, league = { id: 262, round: 'Apertura - Final' }) => ({
      fixture: { id: 2, timestamp: 1000, status: { short, elapsed: 90, extra: null, long: '' }, periods: { first: null, second: null }, venue: { id: null, name: null, city: null }, referee: null, date: '2026-12-07T02:07:00+00:00', timezone: 'UTC' },
      league: { id: league.id, name: 'Liga MX', country: 'Mexico', season: 2026, round: league.round, logo: '', flag: '' },
      teams: { home: { id: 2278, name: 'Guadalajara', logo: '', winner: null }, away: { id: 2282, name: 'Monterrey', logo: '', winner: null } },
      goals: { home: hs, away: as },
      score: { halftime: { home: null, away: null }, fulltime: { home: null, away: null }, extratime: { home: null, away: null }, penalty: { home: null, away: null } },
      events: [],
    });
    // Termina con ida conocida `fl`: ¿sale el «Final» ya, o espera por si hay prórroga?
    const fin = (fl, hs, as, short = 'FT', league, lg) => {
      const snap = detect.detectChanges([fx('2H', hs, as, league)], {}, 5000).next;
      if (fl !== undefined) snap['2'].fl = fl;
      if (lg) snap['2'].lg = 1;
      const r = detect.detectChanges([fx(short, hs, as, league)], snap, 5060);
      return { end: r.changes.find(c => c.type === 'matchEnd'), hold: !!r.next['2'].fh, fl: r.next['2'].fl };
    };
    const gana = fin([1, 2], 1, 0);
    eq('1-0 tras un 1-2: global empatado, el «Final» espera', [!!gana.end, gana.hold, gana.fl], [false, true, [1, 2]]);
    const empata = fin([2, 0], 1, 1);
    eq('1-1 tras un 2-0: se acabó, con su global', [empata.hold, empata.end && empata.end.aggregate], [false, [3, 1]]);
    eq('sin ida: como antes (empate en eliminatoria espera, victoria no)', [fin(0, 1, 1).hold, fin(undefined, 1, 1).hold, fin(0, 1, 0).hold], [true, true, false]);
    // Guadalajara 1-1 Monterrey, global 1-1 (6-dic-2026): en la Liguilla no hay prórroga, sale al momento.
    const liguilla = fin([0, 0], 1, 1, 'FT', { id: 262, round: 'Apertura - Semi-finals' });
    eq('semifinal de Liga MX empatada en el global: el «Final» no espera', [liguilla.hold, !!liguilla.end, liguilla.end && liguilla.end.aggregate], [false, true, [1, 1]]);
    const ida = fin(0, 0, 0, 'FT', undefined, true);
    eq('partido de ida empatado: el «Final» no espera', [ida.hold, !!ida.end], [false, true]);
    eq('aviso del final con global', notify.buildCopy(empata.end).body, 'Guadalajara 1-1 (global 3-1) Monterrey · Liga MX');
    eq('aviso del final: global y penales', notify.buildCopy({ ...empata.end, aggregate: [2, 2], homePenScore: 4, awayPenScore: 3 }).body,
      'Guadalajara 1-1 (global 2-2, pen. 4-3) Monterrey · Liga MX');
    const aet = fin(undefined, 2, 1, 'AET');
    eq('aviso del final tras la prórroga', notify.buildCopy(aet.end).body, 'Guadalajara 2-1 (prórroga) Monterrey · Liga MX');
    // La tarjeta: el global es la ida más el marcador; antes de empezar, la ida; sin ida, nada.
    const doc = (short, hs, as, extra = {}) => ({ id: '2', statusShort: short, homeScore: hs, awayScore: as, timestamp: 1000,
      homeTeam: chi, awayTeam: mty, league: 'Liga MX', ...extra });
    const st = (d, v = 2) => { const x = fbLa.buildStateFromMatchDoc(d, v); return [x.aggHome, x.aggAway]; };
    eq('tarjeta: global en vivo, antes de empezar y sin ida',
      [st(doc('2H', 1, 0, { firstLeg: { home: 1, away: 2 } })), st(doc('NS', 0, 0, { firstLeg: { home: 1, away: 2 } })), st(doc('2H', 1, 0)), st(doc('2H', 1, 0, { firstLeg: null }))],
      [[2, 2], [1, 2], [undefined, undefined], [undefined, undefined]]);
    check('tarjeta: al llegar la ida se manda (cambia la clave)',
      fbLa.stateKey(fbLa.buildStateFromMatchDoc(doc('2H', 1, 0), 2)) !== fbLa.stateKey(fbLa.buildStateFromMatchDoc(doc('2H', 1, 0, { firstLeg: { home: 0, away: 0 } }), 2)));
    eq('aviso del final normal: sin paréntesis', notify.buildCopy(fin(undefined, 2, 1).end).body, 'Guadalajara 2-1 Monterrey · Liga MX');

    // ── «Fin de los 90 minutos» y la tarjeta mientras el «Final» espera (dueño, 7-dic-2026) ──
    // Final de Liga MX 1-1 tras un 1-1: empate global, puede haber prórroga.
    const s0 = detect.detectChanges([fx('2H', 1, 1)], {}, 5000).next;
    s0['2'].fl = [1, 1];
    const r1 = detect.detectChanges([fx('FT', 1, 1)], s0, 5060);
    const n90 = r1.changes.filter(c => c.type === 'regulationEnd');
    eq('fin de los 90: sale al momento, una vez, sin «Final»',
      [n90.length, r1.changes.some(c => c.type === 'matchEnd'), r1.next['2'].fh], [1, false, 5060]);
    eq('fin de los 90: el texto', notify.buildCopy(n90[0]),
      { title: '⏱️ Fin de los 90 minutos', body: 'Guadalajara 1-1 (global 2-2) Monterrey · Liga MX' });
    eq('fin de los 90: sin ida, sin paréntesis', notify.buildCopy({ ...n90[0], aggregate: undefined }).body, 'Guadalajara 1-1 Monterrey · Liga MX');
    eq('fin de los 90: mismo interruptor y Modo Estadio que el «Final»',
      [JSON.stringify(notify.route(n90[0])) === JSON.stringify(notify.route({ ...n90[0], type: 'matchEnd' })),
       notify.dedupFor(n90[0]) !== notify.dedupFor({ ...n90[0], type: 'matchEnd' })], [true, true]);
    const r2 = detect.detectChanges([fx('FT', 1, 1)], r1.next, 5120);
    eq('durante la espera: ni otro «fin de los 90» ni «Final»', r2.changes.map(c => c.type), []);
    const r3 = detect.detectChanges([fx('FT', 1, 1)], r2.next, 5060 + 8 * 60);
    eq('pasada la espera sin prórroga: el «Final» de verdad', [r3.changes.map(c => c.type), !!r3.next['2'].fh], [['matchEnd'], false]);
    const r4 = detect.detectChanges([fx('ET', 1, 1)], r2.next, 5300);
    eq('si viene la prórroga: «¡Prórroga!» y se suelta la espera', [r4.changes.map(c => c.type), !!r4.next['2'].fh], [['extraTimeStart'], false]);
    const r5 = detect.detectChanges([fx('AET', 2, 1)], detect.detectChanges([fx('ET', 2, 1)], r4.next, 6000).next, 6600);
    eq('y al acabar la prórroga: un solo «Final», sin repetir el de los 90',
      r5.changes.filter(c => c.type === 'matchEnd' || c.type === 'regulationEnd').map(c => c.type), ['matchEnd']);
    eq('donde no hay espera no hay «fin de los 90» (victoria, Liguilla, ida)',
      [detect.detectChanges([fx('FT', 2, 1)], detect.detectChanges([fx('2H', 2, 1)], {}, 5000).next, 5060).changes.map(c => c.type),
       detect.detectChanges([fx('FT', 1, 1, { id: 262, round: 'Apertura - Semi-finals' })], detect.detectChanges([fx('2H', 1, 1, { id: 262, round: 'Apertura - Semi-finals' })], {}, 5000).next, 5060).changes.map(c => c.type)],
      [['matchEnd', 'rivalLoss'], ['matchEnd']]);

    // La fila lleva desde cuándo espera el «Final»; la huella cambia al empezar y al terminar la espera.
    const mapping = lib('football/mapping.js');
    const fp = extra => mapping.matchFingerprint({ statusShort: 'FT', homeScore: 1, awayScore: 1, ...extra });
    check('fila: la espera cambia la huella al empezar y al terminar', fp({}) !== fp({ finalHoldAt: 5060 }) && fp({ finalHoldAt: 5060 }) !== fp({ finalHoldAt: null }));
    eq('fila: sin el dato, la huella de siempre', fp({}), mapping.matchFingerprint({ statusShort: 'FT', homeScore: 1, awayScore: 1, finalHoldAt: undefined }));
    const model = lib('shared/football/model.js');
    eq('en espera: solo «FT», con el dato y sin pasar de 12 minutos',
      [model.isFinalHeld({ statusShort: 'FT', finalHoldAt: 5060 }, 5100), model.isFinalHeld({ statusShort: 'FT', finalHoldAt: null }, 5100),
       model.isFinalHeld({ statusShort: 'FT' }, 5100), model.isFinalHeld({ statusShort: 'ET', finalHoldAt: 5060 }, 5100),
       model.isFinalHeld({ statusShort: 'FT', finalHoldAt: 5060 }, 5060 + 12 * 60)],
      [true, false, false, false, false]);

    // La tarjeta: en la espera NO es «Final» (no se cierra): fase de prórroga sin reloj y su texto.
    const ahora = Math.floor(Date.now() / 1000);
    const enJuego = fbLa.buildStateFromMatchDoc(doc('2H', 1, 1, { liveClock: { periodStartedAt: ahora - 2700, periodMinuteOffset: 45 } }), 3);
    const espera = fbLa.buildStateFromMatchDoc(doc('FT', 1, 1, { finalHoldAt: ahora - 30, minute: 90, liveClock: { periodStartedAt: ahora - 2700, periodMinuteOffset: 45 } }), 3);
    eq('tarjeta en la espera: sigue abierta, sin reloj, «Fin de los 90\'»',
      [espera.phase, espera.status, espera.statusShort, espera.periodStartedAt, espera.minute], ['ET', "Fin de los 90'", "90'", undefined, undefined]);
    const finReal = fbLa.buildStateFromMatchDoc(doc('FT', 1, 1, { finalHoldAt: null }), 3);
    const finViejo = fbLa.buildStateFromMatchDoc(doc('FT', 1, 1, { finalHoldAt: ahora - 13 * 60 }), 3);
    eq('tarjeta: acabada la espera (o con el dato viejo) es «Final»', [finReal.phase, finReal.status, finViejo.phase], ['FT', undefined, 'FT']);
    const prorroga = fbLa.buildStateFromMatchDoc(doc('ET', 1, 1, { finalHoldAt: null, liveClock: { periodStartedAt: ahora - 60, periodMinuteOffset: 90 } }), 3);
    const descanso = fbLa.buildStateFromMatchDoc(doc('BT', 1, 1, { finalHoldAt: null }), 3);
    const k = x => fbLa.stateKey(x);
    const m = doc('FT', 1, 1);
    eq('tarjeta: vibra «Fin de los 90 minutos» al entrar en la espera, y no otra vez',
      [fbLa.alertForTransition(k(enJuego), espera, m), fbLa.alertForTransition(k(espera), espera, m)],
      [{ title: 'Fin de los 90 minutos', body: 'GUA 1 - 1 MON' }, null]);
    eq('tarjeta: de la espera a la prórroga (o a su descanso) avisa «Tiempo extra», una vez',
      [fbLa.alertForTransition(k(espera), prorroga, m).title, fbLa.alertForTransition(k(espera), descanso, m).title, fbLa.alertForTransition(k(descanso), prorroga, m)],
      ['Tiempo extra', 'Tiempo extra', null]);
    eq('tarjeta: de la espera al «Final» de verdad', fbLa.alertForTransition(k(espera), finReal, m).title, 'Final del partido');
    check('tarjeta: la espera, su final y la prórroga son tres estados distintos (se mandan)',
      new Set([k(enJuego), k(espera), k(finReal), k(prorroga), k(descanso)]).size === 5);
  }

  console.log(failed ? `\n${failed} FAIL` : '\nTodo bien.');
  process.exit(failed ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
