// ── ExpoLiveActivity — API JS del puente ActivityKit ─────────────────────────
//
// ⚠️ GUARD OTA CROSS-RUNTIME (mismo patrón que SubscriptionContext /
// AppIconScreen): este bundle JS se publica por OTA también a runtimes cuyo
// binario NO trae el módulo nativo (1.2.x / 1.3.0). `requireNativeModule`
// lanzaría — por eso se resuelve lazy dentro de try/catch y toda la API
// degrada a no-op con isSupported() === false. El botón "Seguir en vivo"
// simplemente no aparece en binarios viejos.

import { Platform } from 'react-native';
import type {
  MatchActivityAttributes,
  MatchActivityState,
} from '../../src/data/liveActivityContract';

type PushTokenEvent = { matchId: string; activityId: string; token: string; sport?: string };
type ActivityStartedEvent = { matchId: string; activityId: string; sport: string };
type PushToStartTokenEvent = { token: string };

/** Una tarjeta activa (v3): su clave del contrato y su deporte. */
export type ActiveActivity = { matchId: string; sport: string; activityId?: string };
/** Push token conocido de una tarjeta activa (v3). */
export type ActivityTokenInfo = { matchId: string; activityId: string; token: string; sport?: string };

interface NativeLiveActivityModule {
  isSupported(): boolean;
  areActivitiesEnabled(): boolean;
  getActiveMatchIds(): string[];
  prepareTeamCrests(
    matchId: string,
    homeUrl: string | null,
    awayUrl: string | null,
  ): Promise<[boolean, boolean]>;
  startMatchActivity(attrsJson: string, stateJson: string): Promise<string>;
  updateMatchActivity(matchId: string, stateJson: string): Promise<void>;
  endMatchActivity(
    matchId: string,
    finalStateJson: string | null,
    immediate: boolean,
  ): Promise<void>;
  /** Versión del contrato de datos del widget instalado (binarios 1.5.0+). */
  getContractVersion?: () => number;
  // ── v3 (build 2.0): opcionales — los binarios anteriores no los tienen ──
  getActiveActivities?: () => ActiveActivity[];
  getActivityTokens?: () => ActivityTokenInfo[];
  getPushToStartToken?: () => Promise<string | null>;
  prepareCrest?: (key: string, url: string) => Promise<boolean>;
  addListener(
    event: 'onActivityPushToken',
    listener: (e: PushTokenEvent) => void,
  ): { remove: () => void };
  addListener(
    event: 'onActivityStarted',
    listener: (e: ActivityStartedEvent) => void,
  ): { remove: () => void };
  addListener(
    event: 'onPushToStartToken',
    listener: (e: PushToStartTokenEvent) => void,
  ): { remove: () => void };
}

let native: NativeLiveActivityModule | null = null;
if (Platform.OS === 'ios') {
  try {
    // Lazy require para que Metro no lo resuelva en runtimes sin el módulo.
    const { requireNativeModule } = require('expo-modules-core');
    native = requireNativeModule('ExpoLiveActivity');
  } catch {
    native = null; // binario sin el módulo (runtime viejo) → feature apagada
  }
}

/** true solo si: iOS + binario con el módulo + iOS 16.2+. */
export function isLiveActivitySupported(): boolean {
  try {
    return !!native && native.isSupported();
  } catch {
    return false;
  }
}

/**
 * Versión del contrato que entiende el widget de ESTE binario: 3 con todos los
 * deportes (build 2.0), 2 desde el rediseño de fútbol (expulsados, jugadas por
 * lado, estadísticas); 1 en los binarios anteriores, que no la reportan. El JS llega por OTA a ambos, así que nada
 * del contrato v2 se da por hecho sin preguntar aquí.
 */
export function getLiveActivityContractVersion(): number {
  try {
    const v = Number(native?.getContractVersion?.());
    return Number.isFinite(v) && v >= 1 ? v : 1;
  } catch {
    return 1;
  }
}

/** El usuario puede tener las Live Activities apagadas en Ajustes de iOS. */
export function areActivitiesEnabled(): boolean {
  try {
    return !!native && native.areActivitiesEnabled();
  } catch {
    return false;
  }
}

/** matchIds con Activity viva (persiste entre reinicios del app). */
export function getActiveMatchIds(): string[] {
  try {
    return native ? native.getActiveMatchIds() : [];
  } catch {
    return [];
  }
}

/** Descarga los escudos al App Group (best-effort) ANTES de iniciar la
 *  Activity — el widget no puede hacer red; los lee del contenedor. */
export async function prepareTeamCrests(
  matchId: string,
  homeUrl: string | null,
  awayUrl: string | null,
): Promise<void> {
  if (!native) return;
  try {
    await native.prepareTeamCrests(matchId, homeUrl, awayUrl);
  } catch {
    // Sin escudos el widget cae a bandera emoji / punto de color.
  }
}

/** Inicia (o reutiliza) la Activity del partido. Devuelve activityId. */
export async function startMatchActivity(
  attrs: MatchActivityAttributes,
  state: MatchActivityState,
): Promise<string | null> {
  if (!native) return null;
  return native.startMatchActivity(JSON.stringify(attrs), JSON.stringify(state));
}

/** Update local (foreground). Los updates remotos van por APNs. */
export async function updateMatchActivity(
  matchId: string,
  state: MatchActivityState,
): Promise<void> {
  if (!native) return;
  return native.updateMatchActivity(matchId, JSON.stringify(state));
}

/** Termina la Activity.
 *  immediate=true → desaparece al instante (toggle manual del usuario).
 *  immediate=false → marcador final visible 30 min más (fin natural, FT). */
export async function endMatchActivity(
  matchId: string,
  finalState?: MatchActivityState,
  immediate: boolean = false,
): Promise<void> {
  if (!native) return;
  return native.endMatchActivity(
    matchId,
    finalState ? JSON.stringify(finalState) : null,
    immediate,
  );
}

/** Push token de la Activity (puede rotar — upsertear registro cada vez). */
export function addPushTokenListener(
  listener: (e: PushTokenEvent) => void,
): { remove: () => void } {
  if (!native) return { remove: () => {} };
  try {
    return native.addListener('onActivityPushToken', listener);
  } catch {
    return { remove: () => {} };
  }
}

// ── v3: todos los deportes, automáticas (push-to-start) y escudos por equipo ──
// Todo degrada a no-op / null / [] en binarios sin estas funciones (los JS
// nuevos llegan por OTA también a binarios 1.5.x con contrato 2).

const NOOP = { remove: () => {} };

/** Tarjetas activas con su deporte (para el tope de tres). En binarios
 *  anteriores, las de fútbol a partir de getActiveMatchIds. */
export function getActiveActivities(): ActiveActivity[] {
  try {
    if (native?.getActiveActivities) return native.getActiveActivities();
    return getActiveMatchIds().map(matchId => ({ matchId, sport: 'fb' }));
  } catch {
    return [];
  }
}

/** Push tokens ya conocidos de las tarjetas activas (incluye las que arrancó
 *  el servidor): sirve para registrar los que se emitieron antes de escuchar. */
export function getActivityTokens(): ActivityTokenInfo[] {
  try {
    return native?.getActivityTokens ? native.getActivityTokens() : [];
  } catch {
    return [];
  }
}

/** iOS 17.2+: token push-to-start (hex). null si el binario o el iOS no lo
 *  tienen, o si ActivityKit aún no lo entrega (llega después por evento). */
export async function getPushToStartToken(): Promise<string | null> {
  try {
    return native?.getPushToStartToken ? await native.getPushToStartToken() : null;
  } catch {
    return null;
  }
}

/** El token push-to-start puede llegar tarde o rotar: upsertear cada vez. */
export function addPushToStartTokenListener(
  listener: (e: PushToStartTokenEvent) => void,
): { remove: () => void } {
  if (!native?.getPushToStartToken) return NOOP;
  try {
    return native.addListener('onPushToStartToken', listener);
  } catch {
    return NOOP;
  }
}

/** Apareció una tarjeta (la que arrancó el servidor con la app cerrada, o una
 *  de la app). Su push token llega aparte, por addPushTokenListener. */
export function addActivityStartedListener(
  listener: (e: ActivityStartedEvent) => void,
): { remove: () => void } {
  if (!native?.getActiveActivities) return NOOP;
  try {
    return native.addListener('onActivityStarted', listener);
  } catch {
    return NOOP;
  }
}

/** Guarda en el grupo de apps el escudo de un equipo que sigues
 *  (`key` = 'bk-145', el `crest` del contrato) para las automáticas.
 *  Si ya está y tiene menos de 7 días, no lo vuelve a bajar. */
export async function prepareCrest(key: string, url: string): Promise<boolean> {
  try {
    return native?.prepareCrest ? await native.prepareCrest(key, url) : false;
  } catch {
    return false;
  }
}
