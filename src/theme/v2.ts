// Colores de la versión 2: las variables del prototipo, con sus mismos valores
// (docs/prototipos/multideporte/template.html y docs/prototipos/f1/v2.css,
// oscuro «Gris iOS» y claro «Neutro»).
//
// Todo lo que se construye para la versión 2 toma sus colores de aquí, con
// `useV2()`. La paleta anterior (`useThemeColors`) se queda para las pantallas
// que aún no se rehacen.
import { useMemo } from 'react';
import { useDarkMode } from '../contexts/DarkModeContext';

export interface V2Tokens {
  isDark: boolean;
  bg: string;
  surface: string;
  card: string;
  elev: string;
  border: string;
  border2: string;
  t1: string;
  t2: string;
  t3: string;
  accent: string;
  accentDim: string;
  live: string;
  liveDim: string;
  emerald: string;
  emeraldDim: string;
  brand: string;
  onBrand: string;
  amber: string;
  /** Vidrio de la barra y de los botones redondos (--v2g…). */
  glass: { fill: string; ring: string; highlight: string; shadow: string; selected: string };
  /** Vidrio de hojas y menús (--v2sh…). `hairline` es la raya entre renglones. */
  sheet: { fill: string; ring: string; hairline: string; shadow: string };
  /** Velo detrás de hojas y menús. */
  scrim: string;
}

const dark: V2Tokens = {
  isDark: true,
  bg: '#000000',
  surface: '#141415',
  card: '#1c1c1e',
  elev: '#2c2c2e',
  border: 'rgba(255,255,255,0.10)',
  border2: 'rgba(255,255,255,0.06)',
  t1: '#ffffff',
  t2: '#d6d6db',
  t3: '#98989f',
  accent: '#60a5fa',
  accentDim: 'rgba(59,130,246,0.16)',
  live: '#f87171',
  liveDim: 'rgba(239,68,68,0.14)',
  emerald: '#34d399',
  emeraldDim: 'rgba(16,185,129,0.14)',
  brand: '#00E096',
  onBrand: '#0D0D0D',
  amber: '#fbbf24',
  glass: {
    fill: 'rgba(52,52,56,0.50)',
    ring: 'rgba(255,255,255,0.15)',
    highlight: 'rgba(255,255,255,0.30)',
    shadow: '0px 10px 30px rgba(0,0,0,0.55)',
    selected: 'rgba(255,255,255,0.13)',
  },
  sheet: {
    fill: 'rgba(38,38,41,0.70)',
    ring: 'rgba(255,255,255,0.14)',
    hairline: 'rgba(255,255,255,0.10)',
    shadow: '0px 18px 50px rgba(0,0,0,0.5)',
  },
  scrim: 'rgba(0,0,0,0.3)',
};

const light: V2Tokens = {
  isDark: false,
  bg: '#f7f7f7',
  surface: '#f2f2f2',
  card: '#ffffff',
  elev: '#ffffff',
  border: 'rgba(0,0,0,0.09)',
  border2: 'rgba(0,0,0,0.05)',
  t1: '#111111',
  t2: '#474747',
  t3: '#6b6b6b',
  accent: '#2563eb',
  accentDim: 'rgba(37,99,235,0.10)',
  live: '#dc2626',
  liveDim: 'rgba(239,68,68,0.09)',
  emerald: '#059669',
  emeraldDim: 'rgba(16,185,129,0.12)',
  brand: '#00E096',
  onBrand: '#0D0D0D',
  amber: '#b45309',
  glass: {
    fill: 'rgba(255,255,255,0.60)',
    ring: 'rgba(255,255,255,0.85)',
    highlight: '#ffffff',
    shadow: '0px 8px 26px rgba(0,0,0,0.16)',
    selected: 'rgba(0,0,0,0.075)',
  },
  sheet: {
    fill: 'rgba(250,250,250,0.76)',
    ring: 'rgba(255,255,255,0.9)',
    hairline: 'rgba(0,0,0,0.06)',
    shadow: '0px 14px 44px rgba(0,0,0,0.2)',
  },
  scrim: 'rgba(0,0,0,0.18)',
};

export function v2Tokens(isDark: boolean): V2Tokens {
  return isDark ? dark : light;
}

export function useV2(): V2Tokens {
  const { isDark } = useDarkMode();
  return useMemo(() => v2Tokens(isDark), [isDark]);
}

/** En el prototipo el renglón mide 1.45 veces la letra; así cuadran las alturas. */
export function lh(fontSize: number): number {
  return Math.round(fontSize * 1.45 * 100) / 100;
}
