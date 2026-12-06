/**
 * services/followMute.ts
 *
 * La campana de cada renglón de Siguiendo (`S.mute` del prototipo; aprobada por
 * el dueño el 2-dic-2026): apagar los avisos de un equipo, jugador, piloto o
 * evento sin dejar de seguirlo. Sigue apareciendo en Favoritos.
 *
 * Se guarda solo en el teléfono, con la misma clave del renglón:
 *   fútbol          → «t541» equipo, «p278» jugador
 *   otros deportes  → «bk:team:145», «nfl:player:9», «f1:league:f1»…
 *   solo un evento  → «ev:nfl:1234», «ev:f1:abu-dhabi»
 *
 * Lo leen los avisos: services/fcmTopics.ts (fútbol) y
 * services/sportTopicsCore.ts (los demás) dejan lo apagado sin temas.
 * Dejar de seguir algo borra su marca: si se vuelve a seguir, avisa.
 */
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'analistas_follow_mute_v1';

let muted = new Set<string>();
let loaded = false;
let loading: Promise<void> | null = null;
let version = 0;
const listeners = new Set<() => void>();
const emit = () => { version++; listeners.forEach(l => l()); };

export function loadFollowMute(): Promise<void> {
  if (!loading) {
    loading = AsyncStorage.getItem(KEY)
      .then(raw => {
        const list = raw ? (JSON.parse(raw) as unknown) : [];
        if (Array.isArray(list) && list.length) muted = new Set([...muted, ...list.map(String)]);
      })
      .catch(() => {})
      .then(() => { loaded = true; emit(); });
  }
  return loading;
}

export function followMuteLoaded(): boolean {
  return loaded;
}

export function getFollowMute(): Set<string> {
  return muted;
}

export function setFollowMute(key: string, on: boolean): void {
  if (muted.has(key) === on) return;
  const next = new Set(muted);
  if (on) next.add(key); else next.delete(key);
  muted = next;
  AsyncStorage.setItem(KEY, JSON.stringify([...next])).catch(() => {});
  emit();
}

const subscribe = (l: () => void) => { loadFollowMute(); listeners.add(l); return () => { listeners.delete(l); }; };

/** Lo apagado; se vuelve a dibujar cuando cambia. */
export function useFollowMute(): Set<string> {
  const snap = () => muted;
  return useSyncExternalStore(subscribe, snap, snap);
}

/** Cambia cada vez que se apaga o enciende algo (para los avisos). */
export function useFollowMuteVersion(): number {
  const snap = () => version;
  return useSyncExternalStore(subscribe, snap, snap);
}
