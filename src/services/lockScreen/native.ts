// Lo nuevo del puente de ActivityKit para la v3 (todos los deportes, build 2.0):
// el token push-to-start, las tarjetas que arranca el servidor y los escudos por
// equipo. El puente (modules/expo-live-activity) los agrega en el build nuevo;
// este JS también llega por OTA a binarios que no los tienen, así que cada
// función pregunta primero si existe y, si no, no hace nada.
import { Platform } from 'react-native';
import * as bridge from '../../../modules/expo-live-activity';
import type { LiveActivitySport } from '../../data/liveActivityContract';

type Sub = { remove: () => void };
const NOOP: Sub = { remove: () => {} };

/* eslint-disable @typescript-eslint/no-explicit-any */
const api = bridge as unknown as Record<string, any>;
const has = (name: string) => Platform.OS === 'ios' && typeof api[name] === 'function';
/* eslint-enable @typescript-eslint/no-explicit-any */

/** El deporte de una clave de tarjeta ('bk-145' → 'bk'; sin prefijo → fútbol). */
export function sportOfKey(key: string): LiveActivitySport {
  const m = /^(bk|nfl|f1)-/.exec(key);
  return (m ? m[1] : 'fb') as LiveActivitySport;
}

/** Token push-to-start (iOS 17.2+). null si el binario o el iPhone no lo tienen. */
export async function getPushToStartToken(): Promise<string | null> {
  if (!has('getPushToStartToken')) return null;
  try {
    const tok = await Promise.resolve(api.getPushToStartToken());
    return typeof tok === 'string' && tok ? tok : null;
  } catch {
    return null;
  }
}

export function addPushToStartTokenListener(cb: (token: string) => void): Sub {
  if (!has('addPushToStartTokenListener')) return NOOP;
  try {
    return api.addPushToStartTokenListener((e: unknown) => {
      const tok = typeof e === 'string' ? e : (e as { token?: string } | null)?.token;
      if (tok) cb(tok);
    }) ?? NOOP;
  } catch {
    return NOOP;
  }
}

/** Una tarjeta que arrancó el sistema (push-to-start del servidor). */
export function addActivityStartedListener(
  cb: (e: { matchId: string; activityId: string; sport: LiveActivitySport }) => void,
): Sub {
  if (!has('addActivityStartedListener')) return NOOP;
  try {
    return api.addActivityStartedListener((e: { matchId?: string; activityId?: string; sport?: string }) => {
      if (!e?.matchId) return;
      cb({ matchId: e.matchId, activityId: e.activityId ?? '', sport: (e.sport as LiveActivitySport) || sportOfKey(e.matchId) });
    }) ?? NOOP;
  } catch {
    return NOOP;
  }
}

/** Guarda el escudo de un equipo en el grupo de apps ('bk-145'). */
export async function prepareCrest(key: string, url: string): Promise<void> {
  if (!has('prepareCrest')) return;
  try {
    await api.prepareCrest(key, url);
  } catch {
    // Sin escudo el widget usa el círculo con las siglas.
  }
}

/** Las tarjetas vivas en el teléfono, con su deporte. */
export function getActiveActivities(): Array<{ matchId: string; sport: LiveActivitySport }> {
  try {
    if (has('getActiveActivities')) {
      const list = api.getActiveActivities() as Array<{ matchId?: string; sport?: string }> | null;
      if (Array.isArray(list)) {
        return list
          .filter(x => !!x?.matchId)
          .map(x => ({ matchId: String(x.matchId), sport: (x.sport as LiveActivitySport) || sportOfKey(String(x.matchId)) }));
      }
    }
    return bridge.getActiveMatchIds().map(matchId => ({ matchId, sport: sportOfKey(matchId) }));
  } catch {
    return [];
  }
}
