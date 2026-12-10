// Avisos directos al teléfono (functions/src/push-direct.ts): el registro por paquetes, las
// condiciones y el envío por token. Nada sale del proceso: FCM y Firestore son grabadoras.
//   cd functions && npm run build && node ../scripts/fb-tests/push-direct.check.js
process.env.GCLOUD_PROJECT = 'demo-analistas';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:1'; // nunca se marca: las llamadas a la base se reemplazan
const path = require('path');
const fn = process.argv[2] || path.resolve(__dirname, '../../functions');
const lib = p => require(path.join(fn, 'lib', p));

let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' — ' + extra}`); if (!ok) failed++; };

const adminInit = lib('admin-init.js');
const sent = [];       // envíos a temas / condiciones
const multicast = [];  // envíos a tokens
const topicOps = [];   // (des)suscripciones hechas por el servidor
const gone = new Set();
Object.defineProperty(adminInit.admin, 'messaging', { configurable: true, value: () => ({
  send: async m => { sent.push(m); return 'ok'; },
  sendEachForMulticast: async m => {
    multicast.push(m);
    const responses = m.tokens.map(t => (gone.has(t)
      ? { success: false, error: { code: 'messaging/registration-token-not-registered' } } : { success: true }));
    const bad = responses.filter(r => !r.success).length;
    return { successCount: m.tokens.length - bad, failureCount: bad, responses };
  },
  subscribeToTopic: async (tokens, topic) => { topicOps.push(`+${topic}`); return { successCount: tokens.length, failureCount: 0, errors: [] }; },
  unsubscribeFromTopic: async (tokens, topic) => { topicOps.push(`-${topic}`); return { successCount: tokens.length, failureCount: 0, errors: [] }; },
}) });

// Firestore en memoria: lo justo para lo que usa el módulo.
const docs = new Map();
let reads = 0;
const isDelete = v => !!v && typeof v === 'object' && /Delete/.test(v.constructor?.name ?? '');
const merge = (into, from) => {
  for (const [k, v] of Object.entries(from)) {
    if (isDelete(v)) delete into[k];
    else if (v && typeof v === 'object' && !Array.isArray(v)) into[k] = merge({ ...(into[k] ?? {}) }, v);
    else into[k] = v;
  }
  return into;
};
const snapOf = p => ({ exists: docs.has(p), id: p.split('/').pop(), data: () => docs.get(p) });
const listSnap = paths => ({ empty: !paths.length, size: paths.length, forEach: f => paths.forEach(p => f(snapOf(p))) });
adminInit.db.doc = p => ({ path: p });
adminInit.db.getAll = async (...refs) => { reads += refs.length; return refs.map(r => snapOf(r.path)); };
adminInit.db.collection = col => ({
  get: async () => { const hit = [...docs.keys()].filter(p => p.startsWith(col + '/') && !p.slice(col.length + 1).includes('/')); reads += Math.max(1, hit.length); return listSnap(hit); },
  where: (field, _op, value) => ({ get: async () => listSnap([...docs.keys()].filter(p => p.startsWith(col + '/') && docs.get(p)[field] === value)) }),
});
adminInit.db.batch = () => {
  const ops = [];
  return {
    set: (ref, data, opts) => ops.push(() => docs.set(ref.path, opts?.merge ? merge({ ...(docs.get(ref.path) ?? {}) }, data) : { ...data })),
    delete: ref => ops.push(() => docs.delete(ref.path)),
    commit: async () => ops.forEach(op => op()),
  };
};

const direct = lib('push-direct.js');
const shared = lib('shared/push-direct.js');
const notify = lib('football/notify.js');
const { FbTopics } = lib('shared/football/model.js');

const tokenOf = n => `token-${n}-${'x'.repeat(30)}`;
const A = tokenOf('a'), B = tokenOf('b'), C = tokenOf('c');
const teamTopics = id => [FbTopics.goals(id, 'd0'), FbTopics.cards(id, 'd0'), FbTopics.live(id, 'd0'), FbTopics.kickoff(id), FbTopics.reminders(id)];
const packets = group => [...docs.entries()].filter(([p]) => p.startsWith(`push_groups/${group}/p/`)).flatMap(([, d]) => Object.entries(d.d ?? {}));
const goalCondition = notify.conditionFor([FbTopics.goals('42', 'd0'), FbTopics.goals('541', 'd0')], '1635610');
const copy = { title: '⚽ ¡GOL de Real Madrid!', body: "19' Arsenal 1-[3] Real Madrid" };
const pushed = () => multicast.flatMap(m => m.tokens);

(async () => {
  // ── piezas puras
  check('grupo: equipo', JSON.stringify(shared.topicGroup('fb_team_541_goals_d0')) === '{"group":"fb_team_541","rest":"goals_d0"}');
  check('grupo: silencio de un partido', shared.topicGroup('fb_mute_1635610').group === 'fb_mute_1635610' && shared.topicGroup('fb_mute_1635610').rest === '');
  check('grupo: tema sin número', shared.topicGroup('f1_all_race').group === 'f1_all_race');
  check('temas del proveedor anterior: fuera', !shared.isDirectTopic('team_3468_goals_d0') && shared.isDirectTopic('bk_team_17_final'));
  const tree = direct.parseCondition(goalCondition);
  check('condición de gol: la sigue quien sigue a un equipo', direct.satisfies(tree, new Set(['fb_team_541_goals_d0'])));
  check('condición de gol: no quien silenció el partido', !direct.satisfies(tree, new Set(['fb_team_541_goals_d0', 'fb_mute_1635610'])));
  check('condición de gol: no quien tiene los goles apagados', !direct.satisfies(tree, new Set(['fb_team_541_live_d0'])));
  const lead5 = direct.parseCondition(notify.reminderCondition([FbTopics.reminders('42'), FbTopics.reminders('541')], '1635610', 5));
  const lead15 = direct.parseCondition(notify.reminderCondition([FbTopics.reminders('42'), FbTopics.reminders('541')], '1635610', 15));
  check('recordatorio de 5 min: solo a quien lo eligió', direct.satisfies(lead5, new Set(['fb_team_42_reminders', 'fb_lead_5'])) && !direct.satisfies(lead5, new Set(['fb_team_42_reminders'])));
  check('recordatorio de 15 min: a los demás', direct.satisfies(lead15, new Set(['fb_team_42_reminders'])) && !direct.satisfies(lead15, new Set(['fb_team_42_reminders', 'fb_lead_5'])));
  check('condición mal escrita: no se entiende', direct.parseCondition("'a' in topics &&") === null && direct.parseCondition('') === null);
  check('paréntesis y negación anidados', direct.satisfies(direct.parseCondition("!('a_1' in topics) && ('b_1' in topics || !('c_1' in topics))"), new Set()));

  // ── fuera del carril: no cambia nada
  let r = await direct.handlePushSync({ fcmToken: A, topics: teamTopics('541'), platform: 'ios' }, 'uidA');
  check('fuera del carril: responde direct=false', r.direct === false);
  check('fuera del carril: no entra en ningún paquete', packets('fb_team_541').length === 0);
  check('fuera del carril: el teléfono queda apuntado', docs.get(`push_devices/${direct.deviceKey(A)}`)?.active === false);
  check('fuera del carril: un gol no le llega por token', (await direct.deliverDirect(goalCondition, copy, {}, 'g1', 'goal')) === 0 && pushed().length === 0);

  // ── el dueño lo pone en el carril (scripts/avisos-directos.sh): direct=true en su documento
  docs.get(`push_devices/${direct.deviceKey(A)}`).direct = true;
  r = await direct.handlePushSync({ fcmToken: A, topics: teamTopics('541'), platform: 'ios' }, 'uidA');
  check('en el carril: responde direct=true', r.direct === true);
  check('en el carril: un solo registro por equipo, con todos sus avisos', packets('fb_team_541').length === 1 && packets('fb_team_541')[0][1].startsWith('cards_d0,goals_d0,kickoff,live_d0,reminders|'));
  reads = 0;
  check('gol: le llega por token', (await direct.deliverDirect(goalCondition, copy, { type: 'goal' }, 'g2', 'goal')) === 1 && pushed().join() === A);
  check('gol: lleva el mismo identificador que el aviso por tema', multicast[0].apns.headers['apns-collapse-id'] === 'g2');
  check('gol: tres lecturas (los dos equipos y el silencio del partido)', reads === 3, String(reads));
  multicast.length = 0;

  // ── abrir el carril a todos
  docs.set('push_meta/config', { directAll: true });
  await direct.handlePushSync({ fcmToken: B, topics: [...teamTopics('42'), ...teamTopics('541')], platform: 'ios' }, null);
  await direct.handlePushSync({ fcmToken: C, topics: [...teamTopics('42'), FbTopics.mute('1635610')], platform: 'android' }, null);
  await direct.deliverDirect(goalCondition, copy, { type: 'goal' }, 'g3', 'goal');
  check('quien sigue a los dos equipos recibe uno solo; quien silenció el partido, ninguno', pushed().sort().join() === [A, B].sort().join(), pushed().join());
  multicast.length = 0;

  // ── cambia lo que sigue
  await direct.handlePushSync({ fcmToken: B, topics: teamTopics('42').filter(t => !t.includes('goals')), platform: 'ios' }, null);
  check('dejar de seguir a un equipo lo saca de su paquete', !packets('fb_team_541').some(([k]) => k === direct.deviceKey(B)));
  await direct.deliverDirect(goalCondition, copy, { type: 'goal' }, 'g4', 'goal');
  check('apagar los goles: ya no llega el gol', pushed().join() === A, pushed().join());
  multicast.length = 0;
  const before = docs.get(`push_devices/${direct.deviceKey(B)}`).updatedAt;
  docs.get(`push_devices/${direct.deviceKey(B)}`).updatedAt = before - 100;
  await direct.handlePushSync({ fcmToken: B, topics: teamTopics('42').filter(t => !t.includes('goals')), platform: 'ios' }, null);
  check('la misma lista otra vez: no escribe nada', docs.get(`push_devices/${direct.deviceKey(B)}`).updatedAt === before - 100);

  // ── Modo Estadio: el servidor saca al teléfono del partido
  await direct.subscribeTokens([A], FbTopics.mute('1635610'));
  check('sesión: también se suscribe en FCM', topicOps.includes('+fb_mute_1635610'));
  await direct.deliverDirect(goalCondition, copy, { type: 'goal' }, 'g5', 'goal');
  check('sesión: el aviso directo ya no le llega (lo entrega la sesión)', pushed().length === 0, pushed().join());
  await direct.handlePushSync({ fcmToken: A, topics: teamTopics('541'), platform: 'ios' }, 'uidA');
  await direct.deliverDirect(goalCondition, copy, { type: 'goal' }, 'g6', 'goal');
  check('sesión: lo que declara la app no borra lo que sostiene el servidor', pushed().length === 0, pushed().join());
  await direct.unsubscribeTokens([A], FbTopics.mute('1635610'));
  await direct.deliverDirect(goalCondition, copy, { type: 'goal' }, 'g7', 'goal');
  check('fin de la sesión: vuelve a llegarle', pushed().join() === A, pushed().join());
  multicast.length = 0;

  // ── entra al carril con una sesión ya abierta
  const D = tokenOf('d');
  docs.set('fb_estadio/1635610_x', { matchId: '1635610', token: D, endsAt: Math.floor(Date.now() / 1000) + 3600 });
  await direct.handlePushSync({ fcmToken: D, topics: teamTopics('541'), platform: 'ios' }, null);
  await direct.deliverDirect(goalCondition, copy, { type: 'goal' }, 'g8', 'goal');
  check('entrar al carril a medio partido con Modo Estadio: no se duplica', !pushed().includes(D) && pushed().includes(A), pushed().join());
  multicast.length = 0;

  // ── token nuevo
  const A2 = tokenOf('a2');
  docs.delete('push_meta/config');
  r = await direct.handlePushSync({ fcmToken: A2, prevToken: A, topics: teamTopics('541'), platform: 'ios' }, 'uidA');
  check('token nuevo: sigue en el carril', r.direct === true && docs.get(`push_devices/${direct.deviceKey(A2)}`)?.direct === true);
  check('token nuevo: el viejo desaparece', !docs.has(`push_devices/${direct.deviceKey(A)}`) && !packets('fb_team_541').some(([, v]) => v.endsWith(`|${A}`)));
  docs.set('push_meta/config', { directAll: true });

  // ── la app se desinstaló
  gone.add(D);
  await direct.unsubscribeTokens([D], FbTopics.mute('1635610'));
  await direct.unsubscribeTokens([D], FbTopics.hold('1635610'));
  await direct.deliverDirect(goalCondition, copy, { type: 'goal' }, 'g9', 'goal');
  check('teléfono que ya no existe: se borra del registro y de sus paquetes', !docs.has(`push_devices/${direct.deviceKey(D)}`) && !packets('fb_team_541').some(([, v]) => v.endsWith(`|${D}`)));
  multicast.length = 0;

  // ── por la puerta real de los avisos (sendFcm)
  sent.length = 0; reads = 0;
  await notify.sendFcm({ condition: goalCondition }, copy, { type: 'goal', matchId: '1635610' }, 'g10');
  check('sendFcm: sale por tema y por token a la vez', sent.length === 1 && pushed().join() === A2, `${sent.length} ${pushed().join()}`);
  multicast.length = 0; sent.length = 0; reads = 0;
  await notify.sendFcm({ condition: notify.conditionFor(['team_3468_goals_d0']) }, copy, { type: 'goal', legacy: '1' }, 'lg10');
  check('sendFcm: la copia para versiones viejas no gasta lecturas ni va por token', sent.length === 1 && reads === 0 && pushed().length === 0);
  await notify.sendFcm({ topic: 'bk_team_17_final' }, copy, { type: 'final' }, 'bk1');
  check('otros deportes: un tema suelto también se entiende', sent.length === 2 && pushed().length === 0);
  await direct.handlePushSync({ fcmToken: B, topics: ['bk_team_17_final', 'bk_team_17_start'], platform: 'ios' }, null);
  await notify.sendFcm({ topic: 'bk_team_17_final' }, copy, { type: 'final' }, 'bk2');
  check('otros deportes: llega por token', pushed().join() === B, pushed().join());

  // ── cerrar el carril
  docs.delete('push_meta/config');
  r = await direct.handlePushSync({ fcmToken: B, topics: ['bk_team_17_final'], platform: 'ios' }, null);
  check('carril cerrado: responde direct=false y sale de los paquetes', r.direct === false && packets('bk_team_17').length === 0);

  if (failed) { console.error(`\n${failed} fallo(s)`); process.exit(1); }
  console.log('\nOK');
})().catch(e => { console.error(e); process.exit(1); });
