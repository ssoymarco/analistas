// «Pantalla de bloqueo» (iOS) / «Aviso fijo» (Android) de todos los deportes:
// el botón + / ✓ de la fila de modos del partido (`laPill` / `laRow` del
// prototipo, docs/prototipos/f1/app.js) y lo que hace por debajo.
//
//  · Encendido de entrada si sigues a alguno de los dos equipos (en Motor, a
//    cualquier piloto o escudería). Tocarlo lo cambia SOLO para ese partido; se
//    guarda en el teléfono (`on` / `off`) y en `laDevices/{uid}_{deviceId}`, que
//    el servidor lee para arrancar solas las de lo que sigues (iOS 17.2+ con
//    push-to-start; Android, el aviso fijo por FCM).
//  · Encenderlo en vivo arranca la tarjeta ya. Antes de empezar: si el servidor
//    puede arrancarla (token push-to-start o Android), solo se anota; si no,
//    se arranca aquí con la cuenta regresiva cuando faltan 2 h o menos.
//  · Tope de tres a la vez (decisión del dueño, 5-dic-2026): primero las que se
//    encendieron a mano, luego las automáticas. Con tres puestas, una nueva a
//    mano quita la automática más reciente; si las tres son a mano, no entra.
//  · Al tocar una tarjeta se abre el partido: analistas://la/{clave} (deepLinks).
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getSavedFCMToken } from '../fcmInit';
import {
  areActivitiesEnabled,
  addPushTokenListener,
  endMatchActivity,
  getLiveActivityContractVersion,
  isLiveActivitySupported,
  prepareTeamCrests,
  startMatchActivity,
  updateMatchActivity,
} from '../../../modules/expo-live-activity';
import {
  cancelLiveScore,
  clearCanceledMarker,
  isAndroidLiveScoreSupported,
  listLiveScoreKeys,
  requestLiveScorePermission,
  showOrUpdateLiveScore,
} from '../liveScoreNotification';
import {
  LIVE_ACTIVITY_CONTRACT_V3,
  LIVE_ACTIVITY_MAX,
  type LiveActivitySport,
  type MatchActivityState,
} from '../../data/liveActivityContract';
import { getDeviceId, getUidEventually, registrationRef, writeRegistration } from '../../hooks/useLiveActivity';
import {
  addActivityStartedListener,
  addPushToStartTokenListener,
  getActiveActivities,
  getPushToStartToken,
  prepareCrest,
  sportOfKey,
} from './native';
import type { LockSpec } from './builders';
import i18n from '../../i18n';

export type { LockSpec } from './builders';

const IOS = Platform.OS === 'ios';
const LIST_MAX = 100;

/** iOS con el widget de todos los deportes (build 2.0), o Android con el aviso fijo. */
export function lockSupported(): boolean {
  if (Platform.OS === 'android') return isAndroidLiveScoreSupported();
  return isLiveActivitySupported() && getLiveActivityContractVersion() >= LIVE_ACTIVITY_CONTRACT_V3;
}

const contractVersion = () => (IOS ? getLiveActivityContractVersion() : LIVE_ACTIVITY_CONTRACT_V3);

// ── Lo que la persona cambió a mano, partido por partido ─────────────────────

const OV_KEY = 'lockScreen.overrides.v1';
type Overrides = { on: string[]; off: string[] };
let ov: Overrides = { on: [], off: [] };
let ovLoaded = false;
const ovListeners = new Set<() => void>();
let ovVersion = 0;

function emit() {
  ovVersion++;
  ovListeners.forEach(fn => fn());
}

function loadOverrides(): void {
  if (ovLoaded) return;
  ovLoaded = true;
  AsyncStorage.getItem(OV_KEY).then(raw => {
    if (!raw) return;
    try {
      const v = JSON.parse(raw) as Partial<Overrides>;
      ov = { on: Array.isArray(v.on) ? v.on : [], off: Array.isArray(v.off) ? v.off : [] };
      emit();
    } catch { /* guardado dañado: se empieza de cero */ }
  }).catch(() => {});
}

/** true / false si la persona lo cambió en ese partido; undefined si no. */
export function lockOverride(key: string): boolean | undefined {
  if (ov.on.includes(key)) return true;
  if (ov.off.includes(key)) return false;
  return undefined;
}

export function isLockOn(key: string, auto: boolean): boolean {
  return lockOverride(key) ?? auto;
}

function writeOverride(key: string, value: boolean | undefined): void {
  const on = ov.on.filter(k => k !== key);
  const off = ov.off.filter(k => k !== key);
  if (value === true) on.push(key);
  if (value === false) off.push(key);
  ov = { on: on.slice(-LIST_MAX), off: off.slice(-LIST_MAX) };
  AsyncStorage.setItem(OV_KEY, JSON.stringify(ov)).catch(() => {});
  emit();
  scheduleDeviceSync();
}

function useOverridesVersion(): number {
  loadOverrides();
  return useSyncExternalStore(
    fn => { ovListeners.add(fn); return () => { ovListeners.delete(fn); }; },
    () => ovVersion,
  );
}

// ── Las que se encendieron a mano (las demás que estén puestas son automáticas) ──

const MANUAL_KEY = 'lockScreen.manual.v1';
let manual: string[] = [];
AsyncStorage.getItem(MANUAL_KEY).then(raw => {
  try { if (raw) manual = (JSON.parse(raw) as string[]).filter(k => typeof k === 'string'); } catch { /* nada */ }
}).catch(() => {});

function setManual(key: string, on: boolean): void {
  manual = manual.filter(k => k !== key);
  if (on) manual.push(key);
  manual = manual.slice(-50);
  AsyncStorage.setItem(MANUAL_KEY, JSON.stringify(manual)).catch(() => {});
}

// ── Las que ya se pusieron alguna vez en este teléfono ───────────────────────
// Si la persona quita una automática de su pantalla, abrir el partido no la vuelve a poner.

const STARTED_KEY = 'lockScreen.started.v1';
let started: string[] = [];
const startedReady: Promise<void> = AsyncStorage.getItem(STARTED_KEY).then(raw => {
  try { if (raw) started = (JSON.parse(raw) as string[]).filter(k => typeof k === 'string'); } catch { /* nada */ }
}).catch(() => {});

function markStarted(key: string): void {
  if (started.includes(key)) return;
  started = [...started, key].slice(-LIST_MAX);
  AsyncStorage.setItem(STARTED_KEY, JSON.stringify(started)).catch(() => {});
}

// ── El dispositivo para las automáticas: laDevices/{uid}_{deviceId} ─────────

const device: { follows: string[]; startToken: string | null } = { follows: [], startToken: null };
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let lastWritten = '';

export function scheduleDeviceSync(): void {
  if (!lockSupported()) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => { syncTimer = null; writeDevice().catch(() => {}); }, 1500);
}

async function writeDevice(): Promise<void> {
  const uid = await getUidEventually();
  if (!uid) return;
  const fcmToken = await getSavedFCMToken();
  if (!fcmToken) return;
  const deviceId = await getDeviceId();
  const data = {
    userId: uid,
    platform: IOS ? 'ios' : 'android',
    fcmToken,
    ...(IOS && device.startToken ? { startToken: device.startToken } : {}),
    contractVersion: contractVersion(),
    follows: device.follows.slice(0, LIST_MAX),
    on: ov.on.slice(-LIST_MAX),
    off: ov.off.slice(-LIST_MAX),
    enabled: IOS ? areActivitiesEnabled() : true,
  };
  const sig = JSON.stringify(data);
  if (sig === lastWritten) return;
  await setDoc(doc(db, 'laDevices', `${uid}_${deviceId}`), { ...data, updatedAt: serverTimestamp() }, { merge: true });
  lastWritten = sig;
}

/** Lo que sigue la persona, en el orden de Siguiendo ('fb:123', 'bk:145', 'f1d:…'). */
export function setLockFollows(follows: string[]): void {
  if (follows.join('|') === device.follows.join('|')) return;
  device.follows = follows;
  scheduleDeviceSync();
}

/** Escudos de lo que sigues en el grupo de apps (para las que arranca el servidor). */
// v2: los de fútbol se guardaban con la dirección del proveedor anterior (otro equipo, o ninguno).
const CREST_KEY = 'lockScreen.crests.v2';
let crestsDone: Set<string> | null = null;
export async function cacheFollowedCrests(list: Array<{ key: string; url: string }>): Promise<void> {
  if (!IOS || !lockSupported() || !list.length) return;
  if (!crestsDone) {
    try { crestsDone = new Set(JSON.parse((await AsyncStorage.getItem(CREST_KEY)) || '[]') as string[]); } catch { crestsDone = new Set(); }
  }
  const todo = list.filter(x => !crestsDone!.has(x.key)).slice(0, 40);
  if (!todo.length) return;
  for (const x of todo) {
    await prepareCrest(x.key, x.url);
    crestsDone.add(x.key);
  }
  AsyncStorage.setItem(CREST_KEY, JSON.stringify([...crestsDone].slice(-300))).catch(() => {});
}

/**
 * Escudos de un partido (`crest_{clave}_{lado}.png`): la tarjeta no puede bajar nada de la red, así
 * que hay que dejárselos guardados. Antes solo se guardaban al arrancarla desde el teléfono; la que
 * arranca el servidor (encendida a mano antes de empezar, o de un equipo que sigues) salía con
 * siglas en los equipos que no sigues (Bills–Patriots, capturas del dueño, 6-dic-2026).
 * Una vez por partido y sesión; la tarjeta los pinta en su siguiente actualización.
 */
const crestsAsked = new Set<string>();
export async function ensureLockCrests(key: string, crests?: { left: string | null; right: string | null }): Promise<void> {
  if (!IOS || !lockSupported() || crestsAsked.has(key)) return;
  crestsAsked.add(key);
  try {
    const c = crests ?? await crestsOfKey(key);
    if (c && (c.left || c.right)) await prepareTeamCrests(key, c.left, c.right);
    else crestsAsked.delete(key);
  } catch {
    crestsAsked.delete(key);
  }
}

/** Los escudos de una tarjeta que no puso esta pantalla, leídos del partido. El visitante va a la
 *  izquierda en NBA, NFL y béisbol; el local, en fútbol (functions/src/la). */
async function crestsOfKey(key: string): Promise<{ left: string | null; right: string | null } | null> {
  const sport = sportOfKey(key);
  if (sport === 'f1') return null;
  const id = sport === 'fb' ? key : key.slice(sport.length + 1);
  const col = sport === 'fb' ? 'fb_matches' : `${sport}_games`;
  const snap = await getDoc(doc(db, col, id));
  if (!snap.exists()) return null;
  const g = snap.data() as Record<string, { logo?: string } | undefined>;
  const url = (u: string | undefined) => (u && /^https?:\/\//.test(u) ? u : null);
  const home = url((g.homeTeam ?? g.home)?.logo);
  const away = url((g.awayTeam ?? g.away)?.logo);
  return sport === 'fb' ? { left: home, right: away } : { left: away, right: home };
}

// ── Registro de cada tarjeta: liveActivities/{clave}_{uid}_{deviceId} ───────

async function register(key: string, extra: Record<string, unknown>): Promise<void> {
  try {
    const reg = await registrationRef(key);
    if (!reg) return;
    const fcmToken = await getSavedFCMToken();
    await writeRegistration(reg.ref, {
      fcmToken: fcmToken ?? null,
      matchId: key,
      platform: IOS ? 'ios' : 'android',
      userId: reg.uid,
      ended: false,
      contractVersion: contractVersion(),
      sport: sportOfKey(key),
      origin: manual.includes(key) ? 'manual' : 'auto',
      deviceId: await getDeviceId(),
      ...extra,
    });
  } catch { /* sin registro, la tarjeta sigue viva en el teléfono pero no se actualiza con la app cerrada */ }
}

async function markEnded(key: string): Promise<void> {
  try {
    const reg = await registrationRef(key);
    if (reg) await setDoc(reg.ref, { ended: true, userId: reg.uid, matchId: key }, { merge: true });
  } catch { /* nada */ }
}

// ── Encender y apagar ────────────────────────────────────────────────────────

export async function runningLockKeys(): Promise<string[]> {
  if (IOS) return getActiveActivities().map(x => x.matchId);
  return listLiveScoreKeys();
}

/** Quita la tarjeta del teléfono al instante (sin tocar lo que la persona eligió).
 *  En Android deja la marca que impide que un aviso en camino la reviva. */
async function stop(key: string, state?: MatchActivityState, wasRunning = true): Promise<void> {
  try {
    if (IOS) { if (wasRunning) await endMatchActivity(key, state, true); }
    else await cancelLiveScore(key);
  } catch { /* nada */ }
  justStarted.delete(key);
  setManual(key, false);
  if (wasRunning) markEnded(key).catch(() => {});
}

/** Arranca la tarjeta ahora desde el teléfono. `byHand` false: es de un equipo que sigues y el
 *  arranque del servidor no llegó. 'full': ya hay tres puestas a mano. */
export function startLock(spec: LockSpec, byHand = true): Promise<'ok' | 'full' | 'failed'> {
  // Un solo arranque a la vez por partido. Al encenderla a mano corrían dos: el del botón y el de
  // «debería estar puesta y no lo está»; cada uno bajaba los escudos y luego pedía la tarjeta, y
  // el segundo aún no veía la del primero: salían dos iguales (captura del dueño, 6-dic-2026).
  // Recién puesta, iOS tarda un instante en contarla entre las activas: en ese rato no se pide otra.
  const running = starting.get(spec.key);
  if (running) return running;
  if (Date.now() - (justStarted.get(spec.key) ?? 0) < JUST_STARTED_MS) return Promise.resolve('ok');
  const p = startLockNow(spec, byHand)
    .then(r => { if (r === 'ok') justStarted.set(spec.key, Date.now()); return r; })
    .finally(() => { starting.delete(spec.key); });
  starting.set(spec.key, p);
  return p;
}
const starting = new Map<string, Promise<'ok' | 'full' | 'failed'>>();
const justStarted = new Map<string, number>();
const JUST_STARTED_MS = 5000;

async function startLockNow(spec: LockSpec, byHand: boolean): Promise<'ok' | 'full' | 'failed'> {
  try {
    if (!IOS && !(await requestLiveScorePermission())) return 'failed';
    if (IOS && !areActivitiesEnabled()) return 'failed';
    const running = (await runningLockKeys()).filter(k => k !== spec.key);
    if (running.length >= LIVE_ACTIVITY_MAX) {
      if (!byHand) return 'full'; // una automática no le quita el lugar a otra
      const autos = running.filter(k => !manual.includes(k));
      if (!autos.length) return 'full';
      await stop(autos[autos.length - 1]);
    }
    if (IOS) {
      crestsAsked.add(spec.key);
      if (spec.crests.left || spec.crests.right) await prepareTeamCrests(spec.key, spec.crests.left, spec.crests.right);
      const id = await startMatchActivity(spec.attrs, spec.state);
      if (!id) return 'failed';
    } else {
      await clearCanceledMarker(spec.key);
      await showOrUpdateLiveScore(spec.android, spec.state);
    }
    if (byHand) setManual(spec.key, true);
    markStarted(spec.key);
    register(spec.key, { origin: byHand ? 'manual' : 'auto', createdAt: serverTimestamp() }).catch(() => {});
    return 'ok';
  } catch {
    return 'failed';
  }
}

// ── Arranque de la app: tokens y tarjetas que arrancó el servidor ───────────

let inited = false;
export function initLockScreen(): () => void {
  if (inited || !lockSupported()) return () => {};
  inited = true;
  loadOverrides();
  const subs: Array<{ remove: () => void }> = [];
  if (IOS) {
    // Token de cada tarjeta (también las automáticas): sin él el servidor no puede actualizarla.
    subs.push(addPushTokenListener(({ matchId, token }) => {
      markStarted(matchId);
      register(matchId, { activityPushToken: token, createdAt: serverTimestamp() }).catch(() => {});
    }));
    subs.push(addActivityStartedListener(({ matchId }) => {
      markStarted(matchId);
      register(matchId, { createdAt: serverTimestamp() }).catch(() => {});
      ensureLockCrests(matchId).catch(() => {});
    }));
    // Las que ya están puestas (el servidor las arrancó con la app cerrada).
    runningLockKeys().then(ks => { for (const k of ks) ensureLockCrests(k).catch(() => {}); }).catch(() => {});
    subs.push(addPushToStartTokenListener(tok => { device.startToken = tok; scheduleDeviceSync(); }));
    getPushToStartToken().then(tok => { if (tok) { device.startToken = tok; scheduleDeviceSync(); } }).catch(() => {});
  }
  // Al volver a la app: pudo apagar las Live Activities en Ajustes, o rotar el token de FCM.
  const app = AppState.addEventListener('change', s => { if (s === 'active') scheduleDeviceSync(); });
  scheduleDeviceSync();
  return () => { subs.forEach(s => s.remove()); app.remove(); inited = false; };
}

/** El servidor puede arrancarla solo (iOS con push-to-start, o Android). */
function remoteStart(): boolean {
  return !IOS || !!device.startToken;
}

const WINDOW_BEFORE = 2 * 3600e3;
const inWindow = (startsAt: number | null) => startsAt != null && startsAt - Date.now() < WINDOW_BEFORE;
/** El servidor decide a quién se la arranca una sola vez, 15 min antes del inicio (functions/src/la/auto.ts).
 *  Lo que se enciende a mano después de eso ya no lo ve: lo arranca el teléfono. */
const SERVER_DECIDED_BEFORE = 16 * 60e3;
const serverAlreadyDecided = (startsAt: number | null) => startsAt != null && startsAt - Date.now() < SERVER_DECIDED_BEFORE;
/** Encendida a mano antes de empezar: ¿la pone el teléfono ahora? */
const startsHereBeforeKickoff = (startsAt: number | null) =>
  inWindow(startsAt) && (!remoteStart() || serverAlreadyDecided(startsAt));

// ── El botón del partido ─────────────────────────────────────────────────────

export function useLockScreen(spec: LockSpec | null, auto: boolean) {
  useOverridesVersion();
  const supported = lockSupported();
  const key = spec?.key ?? '';
  const on = !!key && isLockOn(key, auto);
  const live = !!spec && (spec.state.phase as string) !== 'pre';
  const [running, setRunning] = useState(false);
  const specRef = useRef(spec);
  specRef.current = spec;

  // ¿Ya está puesta? (persiste entre reinicios; las automáticas también cuentan)
  useEffect(() => {
    if (!supported || !key) return;
    let alive = true;
    const check = () => runningLockKeys().then(ks => { if (alive) setRunning(ks.includes(key)); }).catch(() => {});
    check();
    const sub = AppState.addEventListener('change', s => { if (s === 'active') check(); });
    return () => { alive = false; sub.remove(); };
  }, [supported, key]);

  // Encendida o ya puesta: sus escudos quedan guardados (la que arranca el servidor no los trae).
  useEffect(() => {
    const sp = specRef.current;
    if (!supported || !sp || sp.finished || !(on || running)) return;
    ensureLockCrests(sp.key, sp.crests).catch(() => {});
  }, [supported, key, on, running]);

  // Debería estar puesta y no lo está: se pone al abrir el partido.
  //  · Encendida a mano: en vivo, o antes de empezar si el servidor ya no la va a arrancar.
  //  · De un equipo que sigues: la arranca el servidor; si el partido ya va en vivo y el arranque
  //    no llegó, se pone aquí una sola vez (si la persona la quitó, no vuelve).
  const tried = useRef('');
  useEffect(() => {
    const sp = specRef.current;
    if (!supported || !sp || running || sp.finished || tried.current === sp.key) return;
    if (!isLockOn(sp.key, auto)) return;
    const byHand = lockOverride(sp.key) === true;
    if (byHand ? !live && !startsHereBeforeKickoff(sp.startsAt) : !live) return;
    let alive = true;
    (async () => {
      await startedReady;
      if (!alive || tried.current === sp.key) return;
      if (!byHand && started.includes(sp.key)) return;
      if ((await runningLockKeys()).includes(sp.key)) { if (alive) setRunning(true); return; }
      if (!alive) return;
      tried.current = sp.key;
      const r = await startLock(sp, byHand);
      if (r === 'ok' && alive) setRunning(true);
    })().catch(() => {});
    return () => { alive = false; };
  }, [supported, running, live, key, on, auto]);

  // Con la app abierta, lo que cambia en el partido pasa a la tarjeta; al final se cierra sola.
  const stateSig = spec ? JSON.stringify(spec.state) : '';
  useEffect(() => {
    const sp = specRef.current;
    if (!supported || !sp || !running) return;
    if (IOS) {
      if (sp.finished) endMatchActivity(sp.key, sp.state, false).catch(() => {});
      else updateMatchActivity(sp.key, sp.state).catch(() => {});
    } else {
      showOrUpdateLiveScore(sp.android, sp.state).catch(() => {});
    }
  }, [supported, running, stateSig]);

  /** Cambia el botón y devuelve el aviso breve que dice qué pasó. */
  const toggle = useCallback(async (): Promise<string> => {
    const sp = specRef.current;
    if (!sp) return '';
    const t = i18n.t.bind(i18n);
    const android = !IOS;
    const prev = lockOverride(sp.key);
    const next = !isLockOn(sp.key, auto);
    if (!next) {
      writeOverride(sp.key, false);
      if (running || android) await stop(sp.key, sp.state, running);
      setRunning(false);
      return t(sp.sport === 'f1' ? 'liveActivity.offGp' : 'liveActivity.offMatch');
    }
    writeOverride(sp.key, true);
    if (android) await clearCanceledMarker(sp.key);
    if (live || startsHereBeforeKickoff(sp.startsAt)) {
      const r = await startLock(sp);
      if (r !== 'ok') {
        writeOverride(sp.key, prev);
        return t(r === 'full'
          ? (android ? 'liveActivity.fullAndroid' : 'liveActivity.full')
          : (android ? 'liveActivity.failedAndroid' : 'liveActivity.failed'));
      }
      setRunning(true);
    }
    return t(live
      ? (android ? 'liveActivity.onLiveAndroid' : 'liveActivity.onLive')
      : (android ? 'liveActivity.onPreAndroid' : 'liveActivity.onPre'));
  }, [auto, running, live]);

  return { show: supported && !!spec && !spec.finished, on, toggle };
}

/** Claves de lo que sigues para `laDevices` y los escudos que hay que guardar. */
export function lockFollowsOf(followedTeamIds: string[], followedSportKeys: string[]): {
  follows: string[];
  crests: Array<{ key: string; url: string }>;
} {
  const follows: string[] = [];
  const crests: Array<{ key: string; url: string }> = [];
  for (const id of followedTeamIds) {
    follows.push(`fb:${id}`);
    const n = Number(id);
    if (Number.isFinite(n)) crests.push({ key: `fb-${id}`, url: `https://media.api-sports.io/football/teams/${n}.png` });
  }
  const BY: Record<string, (id: string) => void> = {
    'bk:team:': id => { follows.push(`bk:${id}`); crests.push({ key: `bk-${id}`, url: `https://media.api-sports.io/basketball/teams/${id}.png` }); },
    'nfl:team:': id => { follows.push(`nfl:${id}`); crests.push({ key: `nfl-${id}`, url: `https://media.api-sports.io/american-football/teams/${id}.png` }); },
    // Béisbol: la clave ya es del club (Charros vale en LMB y LMP, functions/src/la/live.ts).
    'bb:team:': id => { follows.push(`bb:${id}`); crests.push({ key: `bb-${id}`, url: `https://media.api-sports.io/baseball/teams/${id}.png` }); },
    'f1:player:': id => { follows.push(`f1d:${id}`); },
    'f1:team:': id => { follows.push(`f1t:${id}`); },
  };
  for (const k of followedSportKeys) {
    const pre = Object.keys(BY).find(p => k.startsWith(p));
    if (pre) BY[pre](k.slice(pre.length));
  }
  return { follows: follows.slice(0, LIST_MAX), crests };
}

export const lockSportOf = (key: string): LiveActivitySport => sportOfKey(key);
