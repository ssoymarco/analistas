/**
 * services/pushDirect.ts
 *
 * Avisos directos al teléfono, lado de la app (contrato y motivo en
 * functions/src/shared/push-direct.ts; servidor en functions/src/push-direct.ts).
 *
 * Los temas de FCM reparten por tandas: un aviso tardaba de 30 a 100 segundos en llegar,
 * y el mismo aviso mandado al token del teléfono llega en un par de segundos. En el
 * «carril directo» el teléfono ya no se suscribe a temas: le declara al servidor (`pushSync`)
 * los temas que tendría, y el servidor le manda cada aviso por token.
 *
 * Quién decide es el servidor: cada sincronización responde si este teléfono va en el
 * carril. Al entrar, el teléfono sale de sus temas reales (para no recibir cada aviso dos
 * veces); al salir, vuelve a suscribirse. Lo que no se pudo hacer (sin red) queda apuntado
 * y se reintenta en la siguiente sincronización.
 *
 * Aquí no se sabe qué temas tiene el teléfono: eso lo lleva fcmTopics.ts, que llama a
 * `declareTopics` con la lista completa cada vez que cambia y al abrir la app.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import messaging from '@react-native-firebase/messaging';
import { getFunctions, httpsCallable } from 'firebase/functions';
import app from './firebase';
import { fcmReady } from './fcmInit';
import { addBreadcrumb } from './sentry';
import type { PushSyncRequest, PushSyncResponse } from '../../functions/src/shared/push-direct';

const STATE_KEY = 'analistas_push_direct_v1';
const REGION = 'us-central1';
const CALL_TIMEOUT_MS = 20_000;
/** Varios cambios seguidos (seguir tres equipos) son una sola llamada. */
const DEBOUNCE_MS = 1500;

interface State {
  /** Este teléfono va en el carril directo. */
  on: boolean;
  /** Token y temas de la última sincronización que el servidor aceptó. */
  token: string | null;
  sig: string;
  /** Temas reales de FCM que faltan por dejar (al entrar al carril)… */
  leave: string[];
  /** …o por recuperar (al salir). */
  join: string[];
}

let state: State = { on: false, token: null, sig: '', leave: [], join: [] };
let loading: Promise<void> | null = null;

/** Lee del teléfono si va en el carril. Una sola vez; las demás llamadas esperan a esa. */
export function loadDirectLane(): Promise<void> {
  if (!loading) {
    loading = AsyncStorage.getItem(STATE_KEY)
      .then(raw => { if (raw) state = { ...state, ...JSON.parse(raw) }; })
      .catch(() => {});
  }
  return loading;
}

/** ¿Va este teléfono en el carril directo? (Después de `loadDirectLane`.) */
export function directLane(): boolean {
  return state.on;
}

async function save(): Promise<void> {
  await AsyncStorage.setItem(STATE_KEY, JSON.stringify(state)).catch(() => {});
}

// ── Transporte (las pruebas lo cambian) ──────────────────────────────────────

type Transport = (req: PushSyncRequest) => Promise<PushSyncResponse>;

let transport: Transport = async req => {
  const fn = httpsCallable<PushSyncRequest, PushSyncResponse>(getFunctions(app, REGION), 'pushSync', { timeout: CALL_TIMEOUT_MS });
  return (await fn(req)).data;
};

export function setPushSyncTransport(t: Transport): void {
  transport = t;
}

// ── Sincronización ───────────────────────────────────────────────────────────

let pending: string[] | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let running: Promise<void> | null = null;
/** Ya se habló con el servidor desde que abrió la app (así se entera de si entró o salió del carril). */
let syncedThisRun = false;

async function inBatches(items: string[], op: (t: string) => Promise<boolean>): Promise<string[]> {
  const failed: string[] = [];
  for (let i = 0; i < items.length; i += 10) {
    const slice = items.slice(i, i + 10);
    const ok = await Promise.all(slice.map(t => op(t).catch(() => false)));
    slice.forEach((t, j) => { if (!ok[j]) failed.push(t); });
  }
  return failed;
}

/** Deja (o recupera) en FCM los temas reales que quedaron apuntados. */
async function settle(topics: string[]): Promise<void> {
  if (!state.leave.length && !state.join.length) return;
  const m = messaging();
  if (state.leave.length) {
    state.leave = await inBatches(state.leave, async t => { await m.unsubscribeFromTopic(t); return true; });
  }
  if (state.join.length) {
    // Lo que se dejó de seguir mientras tanto ya no se recupera.
    const wanted = new Set(topics);
    state.join = await inBatches(state.join.filter(t => wanted.has(t)), async t => { await m.subscribeToTopic(t); return true; });
  }
  await save();
}

async function sync(topics: string[]): Promise<void> {
  await loadDirectLane();
  const token = await fcmReady();
  if (!token) return;
  const sorted = [...new Set(topics)].sort();
  const sig = sorted.join('\n');
  if (!syncedThisRun || state.token !== token || state.sig !== sig) {
    let res: PushSyncResponse;
    try {
      res = await transport({
        fcmToken: token, topics: sorted,
        ...(state.token && state.token !== token ? { prevToken: state.token } : {}),
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
      });
    } catch (err) {
      addBreadcrumb('fcm', 'pushSync failed', { err: String(err) });
      return; // se reintenta en el siguiente cambio o al volver a abrir
    }
    syncedThisRun = true;
    if (res.direct !== state.on) {
      // Al entrar, el servidor ya manda por token: se dejan los temas reales. Al salir, se recuperan.
      state.leave = res.direct ? sorted : [];
      state.join = res.direct ? [] : sorted;
      addBreadcrumb('fcm', res.direct ? 'direct lane on' : 'direct lane off', { topics: sorted.length });
    }
    state = { ...state, on: res.direct, token, sig };
    await save();
  }
  await settle(sorted);
}

function drain(): Promise<void> {
  if (running) return running;
  const run = (async () => {
    while (pending) {
      const next = pending;
      pending = null;
      await sync(next);
    }
  })().finally(() => { if (running === run) running = null; });
  running = run;
  return run;
}

/**
 * Los temas que este teléfono tiene (o tendría, en el carril) en este momento, todos los
 * deportes. Se llama con la lista completa cada vez que cambia y una vez al abrir la app.
 */
export function declareTopics(topics: string[]): void {
  pending = topics;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { timer = null; drain().catch(() => {}); }, DEBOUNCE_MS);
}

/** Para las pruebas: manda ya lo pendiente y espera a que termine. */
export async function flushDirectSync(): Promise<void> {
  if (timer) { clearTimeout(timer); timer = null; }
  await drain();
}
