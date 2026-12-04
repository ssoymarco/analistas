// Seguir y Modo Rival en los perfiles de básquetbol.
//
// Seguir usa las claves por deporte de `FavoritesContext` («bk:team:145»,
// «bk:player:612», «bk:league:12»), las mismas que lee Favoritos.
//
// Modo Rival de básquetbol todavía no tiene lugar en `FavoritesContext` (el de
// fútbol suscribe avisos de fútbol): aquí se guarda solo en el teléfono, con su
// propia clave, hasta que la fase de avisos de básquetbol lo lleve al contexto.
// Igual que en fútbol, seguir y ser rival no van juntos.
import { useCallback, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sportFollowKey, useFavorites, type SportFollowKind } from '../../../contexts/FavoritesContext';

export function useBkFollow(kind: SportFollowKind, id: string) {
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const key = sportFollowKey('bk', kind, id);
  const on = isFollowingSport(key);
  const toggle = useCallback(() => {
    // Si era rival y ahora lo sigue, deja de ser rival.
    if (kind === 'team' && !on && rivals.has(id)) setRival(id, false);
    toggleFollowSport(key);
  }, [kind, on, id, key, toggleFollowSport]);
  return { on, toggle };
}

// ── Rivales (solo en el teléfono) ───────────────────────────────────────────

const RIVALS_KEY = 'analistas_bk_rivals';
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

function setRival(teamId: string, on: boolean) {
  const next = new Set(rivals);
  if (on) next.add(teamId); else next.delete(teamId);
  rivals = next;
  AsyncStorage.setItem(RIVALS_KEY, JSON.stringify([...next])).catch(() => {});
  listeners.forEach(l => l());
}

const subscribe = (l: () => void) => { load(); listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => rivals;

export function useBkRival(teamId: string) {
  const set = useSyncExternalStore(subscribe, snapshot, snapshot);
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const key = sportFollowKey('bk', 'team', teamId);
  const on = set.has(teamId);
  /** Activa (y deja de seguirlo si lo seguía) o quita el rival. */
  const toggle = useCallback(() => {
    if (!on && isFollowingSport(key)) toggleFollowSport(key);
    setRival(teamId, !on);
  }, [on, teamId, key, isFollowingSport, toggleFollowSport]);
  return { on, toggle };
}
