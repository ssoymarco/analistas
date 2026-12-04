// Estado compartido del cambio de deporte: si la hoja «Cambiar de deporte»
// está abierta (la abre la primera pestaña de la barra) y lo que se dice junto
// a cada deporte en la hoja y en el menú («41 partidos hoy», «● En vivo»…).
import { useSyncExternalStore } from 'react';
import type { SportId } from '../ui/v2/icons';

export type SportStatus = { text: string; live?: boolean };

let open = false;
let status: Partial<Record<SportId, SportStatus>> = {};
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function openSportSheet(): void {
  if (open) return;
  open = true;
  emit();
}

export function closeSportSheet(): void {
  if (!open) return;
  open = false;
  emit();
}

export function useSportSheetOpen(): boolean {
  return useSyncExternalStore(subscribe, () => open);
}

/** Lo publica el inicio de cada deporte con lo de hoy. */
export function setSportStatus(sport: SportId, next: SportStatus | undefined): void {
  const prev = status[sport];
  if (prev?.text === next?.text && prev?.live === next?.live) return;
  status = { ...status, [sport]: next };
  emit();
}

export function useSportStatus(): Partial<Record<SportId, SportStatus>> {
  return useSyncExternalStore(subscribe, () => status);
}
