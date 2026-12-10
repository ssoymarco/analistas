// Avisos directos al teléfono, lado de la app (src/services/pushDirect.ts y fcmTopics.ts): qué le
// declara el teléfono al servidor, y qué hace con sus temas reales de FCM al entrar y al salir del
// carril. La llamada al servidor es una grabadora; el almacenamiento vive en memoria.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { calls } from './stubs/messaging';
import {
  reconcileSubscriptions, safeUnsubscribe, SPORT_TOPICS_KEY, subscribeMatchMute, subscribeTeamTopics, topicsReconciled,
  unsubscribeTeamTopics,
} from '../../src/services/fcmTopics';
import { directLane, flushDirectSync, setPushSyncTransport } from '../../src/services/pushDirect';
import type { PushSyncRequest } from '../../functions/src/shared/push-direct';

let failed = 0;
const check = (name: string, ok: boolean, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' — ' + extra}`); if (!ok) failed++; };

const requests: PushSyncRequest[] = [];
let lane = false;
let offline = false;
setPushSyncTransport(async req => {
  if (offline) throw new Error('offline');
  requests.push(req);
  return { ok: true, direct: lane };
});
const last = () => requests[requests.length - 1];
const subs = () => calls.filter(c => c.op === 'sub').map(c => c.topic);
const unsubs = () => calls.filter(c => c.op === 'unsub').map(c => c.topic);
const reset = () => { calls.length = 0; };
const follow = { teamIds: ['541'], leagueIds: [], playerIds: ['278'], rivalTeamIds: [], muteMatchIds: [] };

async function main() {
  // ── fuera del carril: todo como siempre, y el servidor se entera de la lista
  await reconcileSubscriptions(follow);
  await flushDirectSync();
  check('antes de que los dos registros estén al día no se declara nada', requests.length === 0);
  await AsyncStorage.setItem(SPORT_TOPICS_KEY, JSON.stringify(['bk_team_17_final']));
  await topicsReconciled('sp');
  await flushDirectSync();
  check('fuera del carril: se suscribe de verdad en FCM', subs().includes('fb_team_541_goals_d0') && subs().includes('fb_player_278_goals'));
  check('fuera del carril: declara fútbol y los demás deportes juntos', last().topics.includes('fb_team_541_goals_d0') && last().topics.includes('bk_team_17_final'), last().topics.join());
  check('fuera del carril: no va en el carril', !directLane());
  const n = requests.length;
  await reconcileSubscriptions(follow);
  await flushDirectSync();
  check('la misma lista otra vez: no vuelve a llamar al servidor', requests.length === n);

  // ── el servidor lo mete al carril
  lane = true; reset();
  await subscribeTeamTopics('42', 'd0', ['goals', 'live']);
  await flushDirectSync();
  check('entra al carril', directLane());
  const declared = last().topics;
  check('al entrar: deja en FCM todos los temas que tenía', declared.every(t => unsubs().includes(t)) && unsubs().includes('fb_team_541_goals_d0') && unsubs().includes('bk_team_17_final'), unsubs().join());

  reset();
  await subscribeTeamTopics('50', 'd0', ['goals']);
  await flushDirectSync();
  check('en el carril: seguir un equipo no toca FCM', calls.length === 0, JSON.stringify(calls));
  check('en el carril: seguir un equipo se declara al servidor', last().topics.includes('fb_team_50_goals_d0'));
  await unsubscribeTeamTopics('50');
  await subscribeMatchMute('1635610');
  await flushDirectSync();
  check('en el carril: dejar de seguir y silenciar un partido también se declaran', !last().topics.some(t => t.startsWith('fb_team_50_')) && last().topics.includes('fb_mute_1635610') && calls.length === 0, last().topics.join());
  check('en el carril: un tema del proveedor anterior sí se deja de verdad en FCM', (await safeUnsubscribe('team_3468_goals_d0')) && unsubs().join() === 'team_3468_goals_d0');

  // ── sin red: lo pendiente no se pierde
  offline = true; reset();
  await subscribeTeamTopics('33', 'd0', ['goals']);
  await flushDirectSync();
  const failedAt = requests.length;
  offline = false;
  await subscribeTeamTopics('85', 'd0', ['goals']);
  await flushDirectSync();
  check('sin red: el siguiente cambio lleva también lo que no se pudo mandar', requests.length === failedAt + 1 && last().topics.includes('fb_team_33_goals_d0') && last().topics.includes('fb_team_85_goals_d0'));

  // ── el servidor lo saca del carril (se apagó la prueba)
  lane = false; reset();
  await subscribeTeamTopics('2', 'd0', ['goals']);
  await flushDirectSync();
  check('sale del carril', !directLane());
  check('al salir: recupera en FCM todos sus temas', last().topics.every(t => subs().includes(t)) && subs().includes('fb_team_541_goals_d0'), subs().join());
  reset();
  await subscribeTeamTopics('3', 'd0', ['goals']);
  check('fuera del carril otra vez: seguir un equipo vuelve a suscribir en FCM', subs().includes('fb_team_3_goals_d0'));

  if (failed) { console.error(`\n${failed} fallo(s)`); process.exit(1); }
  console.log('\nOK');
}
main().catch(e => { console.error(e); process.exit(1); });
