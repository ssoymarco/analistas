// Seguir y Modo Rival en los perfiles de Fórmula 1.
//
// Seguir usa las claves por deporte de `FavoritesContext` («f1:player:106» para un
// piloto y «f1:team:5» para una escudería), las que leen Favoritos y Siguiendo.
//
// Modo Rival todavía no tiene lugar en `FavoritesContext` (el de fútbol suscribe
// avisos de fútbol): aquí se guarda solo en el teléfono, con su propia clave
// («d106» piloto, «t5» escudería, como el prototipo), hasta que la fase de avisos
// de Motor lo lleve al contexto. Igual que en los demás deportes, seguir y ser
// rival no van juntos.
import { useCallback, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sportFollowKey, useFavorites } from '../../../contexts/FavoritesContext';

export type F1Kind = 'd' | 't';
const kindOf = (k: F1Kind) => (k === 'd' ? 'player' : 'team');

export function useF1Follow(kind: F1Kind, id: string) {
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const key = sportFollowKey('f1', kindOf(kind), id);
  const on = isFollowingSport(key);
  const toggle = useCallback(() => {
    // Si era rival y ahora lo sigue, deja de ser rival.
    if (!on && rivals.has(kind + id)) setRival(kind + id, false);
    toggleFollowSport(key);
  }, [on, kind, id, key, toggleFollowSport]);
  return { on, toggle };
}

// ── Rivales (solo en el teléfono) ───────────────────────────────────────────

const RIVALS_KEY = 'analistas_f1_rivals';
let rivals = new Set<string>();
const listeners = new Set<() => void>();
let loaded = false;

function load() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(RIVALS_KEY)
    .then(raw => {
      const list = raw ? (JSON.parse(raw) as string[]) : [];
      if (list.length) { rivals = new Set([...rivals, ...list]); listeners.forEach(l => l()); }
    })
    .catch(() => {});
}

function setRival(k: string, on: boolean) {
  const next = new Set(rivals);
  if (on) next.add(k); else next.delete(k);
  rivals = next;
  AsyncStorage.setItem(RIVALS_KEY, JSON.stringify([...next])).catch(() => {});
  listeners.forEach(l => l());
}

const subscribe = (l: () => void) => { load(); listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => rivals;

export function useF1Rival(kind: F1Kind, id: string) {
  const set = useSyncExternalStore(subscribe, snapshot, snapshot);
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const key = sportFollowKey('f1', kindOf(kind), id);
  const on = set.has(kind + id);
  /** Activa (y deja de seguirlo si lo seguía) o quita el rival. */
  const toggle = useCallback(() => {
    if (!on && isFollowingSport(key)) toggleFollowSport(key);
    setRival(kind + id, !on);
  }, [on, kind, id, key, isFollowingSport, toggleFollowSport]);
  return { on, toggle };
}
