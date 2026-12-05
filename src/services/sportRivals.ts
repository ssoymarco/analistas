/**
 * services/sportRivals.ts
 *
 * Modo Rival de básquetbol, NFL y Motor: quién es tu rival en cada deporte. Se
 * guarda solo en el teléfono, cada deporte con su clave (las mismas que ya
 * usaban los perfiles), y lo leen los perfiles (botón «😈 Modo Rival», su hoja)
 * y los avisos (services/sportTopics.ts, que suscribe `bk_rival_{id}`,
 * `nfl_rival_{id}` y `f1_rival_d{id}` / `f1_rival_t{id}`).
 *
 *   bk  → id del equipo («145»)
 *   nfl → id del equipo («17»)
 *   f1  → «d106» piloto, «t5» escudería (como el prototipo)
 *
 * El de fútbol vive en FavoritesContext (rivalTeamIds), con sus propios temas.
 */
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type RivalSport = 'bk' | 'nfl' | 'f1';

const KEYS: Record<RivalSport, string> = {
  bk: 'analistas_bk_rivals',
  nfl: 'analistas_nfl_rivals',
  f1: 'analistas_f1_rivals',
};

const sets: Record<RivalSport, Set<string>> = { bk: new Set(), nfl: new Set(), f1: new Set() };
const loaded: Record<RivalSport, boolean> = { bk: false, nfl: false, f1: false };
const listeners = new Set<() => void>();
let loading: Promise<void> | null = null;
let version = 0;

const emit = () => { version++; listeners.forEach(l => l()); };

/** Lee los tres deportes una vez (lo piden el primer perfil o los avisos). */
export function loadRivals(): Promise<void> {
  if (!loading) {
    loading = Promise.all((Object.keys(KEYS) as RivalSport[]).map(sp =>
      AsyncStorage.getItem(KEYS[sp])
        .then(raw => {
          const list = raw ? (JSON.parse(raw) as unknown) : [];
          if (Array.isArray(list) && list.length) sets[sp] = new Set([...sets[sp], ...list.map(String)]);
        })
        .catch(() => {})
        .finally(() => { loaded[sp] = true; }),
    )).then(() => emit());
  }
  return loading;
}

export function rivalsLoaded(): boolean {
  return loaded.bk && loaded.nfl && loaded.f1;
}

export function getRivals(sp: RivalSport): Set<string> {
  return sets[sp];
}

export function setRival(sp: RivalSport, key: string, on: boolean): void {
  const next = new Set(sets[sp]);
  if (on) next.add(key); else next.delete(key);
  sets[sp] = next;
  AsyncStorage.setItem(KEYS[sp], JSON.stringify([...next])).catch(() => {});
  emit();
}

const subscribe = (l: () => void) => { loadRivals(); listeners.add(l); return () => { listeners.delete(l); }; };

/** Los rivales de un deporte; se vuelve a dibujar cuando cambian. */
export function useRivalSet(sp: RivalSport): Set<string> {
  const snap = () => sets[sp];
  return useSyncExternalStore(subscribe, snap, snap);
}

/** Cambia cada vez que cambia algún rival (para los avisos). */
export function useRivalsVersion(): number {
  const snap = () => version;
  return useSyncExternalStore(subscribe, snap, snap);
}
