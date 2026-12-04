// Los 13 íconos que la app ya ofrece (los mismos de AppIconScreen y del
// prototipo, `D.IC`) y el cambio con el módulo nativo `expo-dynamic-app-icon`.
//
// El módulo es nativo y este mismo código llega por OTA a binarios que no lo
// tienen: se pide perezoso, dentro de try/catch, y sin él no se hace nada.
import { useSyncExternalStore } from 'react';
import type { ImageSourcePropType } from 'react-native';

let setAppIconNative: ((name: string) => string | false) | null = null;
let getAppIconNative: (() => string) | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('expo-dynamic-app-icon');
  setAppIconNative = mod.setAppIcon;
  getAppIconNative = mod.getAppIcon;
} catch {
  /* sin el módulo nativo no se puede cambiar el ícono */
}

/** `key` es el nombre que ve la app; 'DEFAULT' es el de fábrica. */
export const APP_ICONS: { key: string; label: string; source: ImageSourcePropType }[] = [
  { key: 'DEFAULT', label: 'Original', source: require('../../../assets/icon.png') },
  { key: 'Mexico', label: 'México', source: require('../../../assets/appIcons/Mexico.png') },
  { key: 'Argentina', label: 'Argentina', source: require('../../../assets/appIcons/Argentina.png') },
  { key: 'Portugal', label: 'Portugal', source: require('../../../assets/appIcons/Portugal.png') },
  { key: 'Aguilas', label: 'Águilas', source: require('../../../assets/appIcons/America.png') },
  { key: 'Rebano', label: 'Rebaño', source: require('../../../assets/appIcons/Chivas.png') },
  { key: 'Blaugrana', label: 'Blaugrana', source: require('../../../assets/appIcons/Barca.png') },
  { key: 'Madrid', label: 'Madrid', source: require('../../../assets/appIcons/Madrid.png') },
  { key: 'City', label: 'City', source: require('../../../assets/appIcons/City.png') },
  { key: 'Dorado', label: 'Dorado', source: require('../../../assets/appIcons/Dorado.png') },
  { key: 'Blanco', label: 'Blanco', source: require('../../../assets/appIcons/Blanco.png') },
  { key: 'Futbol', label: 'Fútbol', source: require('../../../assets/appIcons/Futbol.png') },
  { key: 'Clasico', label: 'Clásico', source: require('../../../assets/appIcons/Version2.png') },
];

// Nombre de la app → nombre registrado en app.json (los de color van por su archivo).
const NATIVE_KEY: Record<string, string> = { Aguilas: 'America', Rebano: 'Chivas', Blaugrana: 'Barca', Clasico: 'Version2' };

export const canChangeAppIcon = (): boolean => !!setAppIconNative;

/** El ícono puesto ahora, con el nombre que ve la app. */
export function currentAppIcon(): string {
  let native = 'DEFAULT';
  try {
    native = getAppIconNative?.() ?? 'DEFAULT';
  } catch {
    /* sin módulo: el de fábrica */
  }
  const inverse = Object.entries(NATIVE_KEY).find(([, n]) => n === native);
  const key = inverse ? inverse[0] : native;
  return APP_ICONS.some(i => i.key === key) ? key : 'DEFAULT';
}

/** Cambia el ícono; devuelve el que quedó puesto (o null si no se pudo). */
export function applyAppIcon(key: string): string | null {
  if (!setAppIconNative) return null;
  try {
    const r = setAppIconNative(NATIVE_KEY[key] ?? key);
    if (r === false) return null;
    shown = currentAppIcon();
    listeners.forEach(l => l());
    return shown;
  } catch {
    return null;
  }
}

export const appIconOf = (key: string) => APP_ICONS.find(i => i.key === key) ?? APP_ICONS[0];

// El Perfil y la pantalla del ícono muestran el mismo: al cambiarlo se avisa a los dos.
let shown: string | null = null;
const listeners = new Set<() => void>();
function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
export function useAppIcon(): string {
  return useSyncExternalStore(subscribe, () => (shown ??= currentAppIcon()));
}
