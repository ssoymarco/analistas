/**
 * services/sportTopics.ts
 *
 * Avisos de básquetbol, NFL, Motor y béisbol: a qué temas de FCM se suscribe el teléfono.
 * El servidor ya detecta los avisos y los manda a estos temas (envío apagado con
 * BK_PUSH_ENABLED / NFL_PUSH_ENABLED / F1_PUSH_ENABLED / BB_PUSH_ENABLED): la app solo se suscribe.
 * Los nombres salen de los ayudantes del servidor (`BkTopics`, `NflTopics`,
 * `F1Topics`, `BbTopics`), así que no pueden desviarse. Ver docs/NBA_SERVIDOR.md,
 * docs/NFL_SERVIDOR.md, docs/F1_SERVIDOR.md (§8), docs/BEISBOL_SERVIDOR.md (§7) y docs/NOTIFICACIONES_REGLAS.md.
 *
 * Qué se suscribe (todo apagado si el interruptor general o el del deporte están
 * apagados; los partidos silenciados se conservan siempre):
 *
 *   Básquetbol  equipo seguido   bk_team_{id}_reminder | _start | _close | _final, según «Recordatorio»,
 *                                «Inicio del partido», «Cierre apretado» y «Final del partido»
 *               jugador seguido  bk_player_{id}_night («Jugador seguido»)
 *               rival            bk_rival_{id} («Avisos de tus rivales»)
 *               campana          bk_game_{id} (partido seguido solo)   ·   bk_mute_{id} (silenciado)
 *   NFL         equipo seguido   nfl_team_{id}_reminder | _inactives | _start | _scoring | _close | _final
 *               jugador seguido  nfl_player_{id}
 *               rival            nfl_rival_{id}
 *               campana          nfl_game_{id}   ·   nfl_mute_{id}
 *   Motor       toda la F1       f1_all_{fp|q|spr|race}, por cada grupo de sesiones encendido
 *               un Gran Premio   f1_ses_{sessionId}, cada sesión elegida con su campana
 *               piloto/escudería f1_drv_{id} / f1_team_{id}, y f1_fan mientras sigas a alguno
 *               interruptores    f1_on_rem + f1_lead_{5|15|30}, f1_on_res, f1_on_live, f1_on_rival
 *               rival            f1_rival_d{id} / f1_rival_t{id}
 *   Béisbol     equipo seguido   bb_team_{club}_reminder | _start | _runs | _flip | _close | _extra | _final
 *               rival            bb_rival_{club}
 *               campana          bb_game_{id}   ·   bb_mute_{id}   ·   bb_lead_{5|15|30}
 *
 * Fútbol tiene su propio registro (`analistas_fcm_subscribed_topics`, fcmTopics.ts),
 * que borra lo que no reconoce: por eso estos temas se apuntan aparte, en
 * `SPORT_TOPICS_KEY`, que se borra junto con el de fútbol cuando cambia el token
 * o la versión de los temas (fcmInit.ts), para volver a suscribir desde cero.
 */
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { safeSubscribe, safeUnsubscribe, SPORT_TOPICS_KEY, topicsReconciled } from './fcmTopics';
import { addBreadcrumb } from './sentry';
import { getSportNotif, sportNotifLoaded, useSportNotif } from './sportNotif';
import { sportTopics, sportTopicsDiff, type SportTopicsInput } from './sportTopicsCore';
import { getRivals, rivalsLoaded, useRivalsVersion } from './sportRivals';
import { useFavorites } from '../contexts/FavoritesContext';
import { useNotificationPrefs } from '../contexts/NotificationPrefsContext';
import { refreshSportEstadio, sportEstadioHeld, sportEstadioLoaded, useSportEstadioVersion } from './sportEstadio';
import { followMuteLoaded, getFollowMute, useFollowMuteVersion } from './followMute';

export { sportTopics, sportTopicsDiff, type SportTopicsInput };

// ── Registro y reconciliación ───────────────────────────────────────────────

async function readRegistry(): Promise<Set<string> | null> {
  try {
    const raw = await AsyncStorage.getItem(SPORT_TOPICS_KEY);
    if (raw == null) return null;
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return null;
  }
}

async function inBatches(items: string[], op: (t: string) => Promise<void>, size = 10): Promise<void> {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(op));
}

async function doReconcile(x: SportTopicsInput): Promise<void> {
  const { wanted, known } = sportTopics(x);
  const current = await readRegistry();
  const { toAdd, toRemove } = sportTopicsDiff(current, wanted, known);
  if (current && !toAdd.length && !toRemove.length) return;
  const next = new Set(current ?? []);
  // Primero se quita, luego se pone; lo que falla queda como estaba y se reintenta la próxima vez.
  await inBatches(toRemove, async t => { if (await safeUnsubscribe(t)) next.delete(t); });
  await inBatches(toAdd, async t => { if (await safeSubscribe(t)) next.add(t); });
  if (toAdd.length || toRemove.length) addBreadcrumb('fcm', 'sport topics reconciled', { add: toAdd.length, remove: toRemove.length });
  await AsyncStorage.setItem(SPORT_TOPICS_KEY, JSON.stringify([...next])).catch(() => {});
}

// Igual que fútbol: una pasada a la vez; si llegan más pedidos mientras corre,
// se hace una más con el último.
let inFlight: Promise<void> | null = null;
let pending: SportTopicsInput | null = null;

export function reconcileSportTopics(x: SportTopicsInput): Promise<void> {
  pending = x;
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      while (pending) {
        const next = pending;
        pending = null;
        try { await doReconcile(next); } catch { /* se reintenta en la próxima */ }
        await topicsReconciled('sp');
      }
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

/**
 * Mantiene los temas al día con lo que se sigue, los rivales, las campanas y los
 * ajustes de cada deporte. Va una vez, dentro de los proveedores (App.tsx).
 * Espera a que todo esté leído del teléfono, para no desuscribir de más al abrir.
 */
export function SportTopicsSync(): null {
  const { prefs, isHydrated } = useNotificationPrefs();
  const { followedSportKeys, sportFollowsLoaded } = useFavorites();
  const state = useSportNotif();
  const rv = useRivalsVersion();
  const ev = useSportEstadioVersion();
  const mv = useFollowMuteVersion();
  const [wake, setWake] = useState(0);

  // Al volver a la app se quitan los partidos y Grandes Premios que ya terminaron.
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => { if (st === 'active') setWake(n => n + 1); });
    return () => sub.remove();
  }, []);

  const keys = followedSportKeys.filter(k => k.startsWith('bk:') || k.startsWith('nfl:') || k.startsWith('f1:') || k.startsWith('bb:')).sort().join(',');
  const ready = isHydrated && sportFollowsLoaded && sportNotifLoaded() && rivalsLoaded() && sportEstadioLoaded() && followMuteLoaded();
  useEffect(() => {
    if (!ready) return;
    const input: SportTopicsInput = {
      enabled: prefs.notificationsEnabled,
      followedSportKeys: keys ? keys.split(',') : [],
      rivals: { bk: [...getRivals('bk')], nfl: [...getRivals('nfl')], f1: [...getRivals('f1')], bb: [...getRivals('bb')] },
      state: getSportNotif(),
      nowSec: Math.floor(Date.now() / 1000),
      held: sportEstadioHeld(),
      muted: [...getFollowMute()],
    };
    reconcileSportTopics(input).catch(() => {});
    // Modo Estadio de bk/NFL/béisbol: si cambiaron sus temas, el servidor recibe los nuevos.
    refreshSportEstadio(input).catch(() => {});
  }, [ready, prefs.notificationsEnabled, keys, state, rv, ev, mv, wake]);

  return null;
}

/**
 * Lo que necesita el Modo Estadio de básquetbol, NFL y béisbol para decirle al
 * servidor qué avisos le tocan a este teléfono (los mismos temas que arriba).
 */
export function useSportTopicsInput(): () => SportTopicsInput {
  const { prefs } = useNotificationPrefs();
  const { followedSportKeys } = useFavorites();
  return () => ({
    enabled: prefs.notificationsEnabled,
    followedSportKeys: followedSportKeys.filter(k => k.startsWith('bk:') || k.startsWith('nfl:') || k.startsWith('f1:') || k.startsWith('bb:')),
    rivals: { bk: [...getRivals('bk')], nfl: [...getRivals('nfl')], f1: [...getRivals('f1')], bb: [...getRivals('bb')] },
    state: getSportNotif(),
    nowSec: Math.floor(Date.now() / 1000),
    muted: [...getFollowMute()],
  });
}
