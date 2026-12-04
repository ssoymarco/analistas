// El deporte que se está viendo en la primera pestaña: Fútbol, Favoritos…
// Lo cambian el menú del título y la hoja «Cambiar de deporte» (y, en
// Favoritos, los renglones de «Más de cada deporte»). Como en el prototipo,
// la app abre en Fútbol y no recuerda el último deporte entre una vez y otra.
import { useSyncExternalStore } from 'react';
import type { SportId } from '../ui/v2/icons';

let current: SportId = 'fb';
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function getCurrentSport(): SportId {
  return current;
}

export function setCurrentSport(sport: SportId): void {
  if (sport === current) return;
  current = sport;
  listeners.forEach(l => l());
}

export function useCurrentSport(): SportId {
  return useSyncExternalStore(subscribe, () => current);
}
