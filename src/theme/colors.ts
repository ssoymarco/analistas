// Colores del tema, en oscuro y en claro.

export interface ColorPalette {
  bg: string;
  surface: string;
  surfaceElevated: string;
  card: string;
  border: string;
  borderLight: string;
  accent: string;
  accentDim: string;
  live: string;
  liveDim: string;
  finished: string;
  upcoming: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textAccent: string;
  tabActive: string;
  tabInactive: string;
  tabBg: string;
  topBarBg: string;
  dateNavBg: string;
  dateNavActive: string;
  dateNavInactive: string;
  tabFilterActiveBg: string;
  tabFilterActiveText: string;
  tabFilterInactiveText: string;
  leagueHeaderBg: string;
  emerald: string;
  emeraldDim: string;
}

// Versión 2 (docs/REDISENO_V2.md, paso 1): grises neutros, sin tinte azul.
// Oscuro «Gris iOS»: fondo negro puro y tarjetas en los grises del sistema del iPhone.
// Los colores de acento (azul, verde, rojo de «en vivo») no cambian.
export const darkColors: ColorPalette = {
  bg:              '#000000',
  surface:         '#141415',
  surfaceElevated: '#2c2c2e',
  card:            '#1c1c1e',
  border:      'rgba(255,255,255,0.10)',
  borderLight: 'rgba(255,255,255,0.06)',
  accent:    '#3b82f6',
  accentDim: 'rgba(59,130,246,0.15)',
  live:    '#ef4444',
  liveDim: 'rgba(239,68,68,0.12)',
  finished: '#98989f',
  upcoming: '#60a5fa',
  textPrimary:   '#ffffff',
  textSecondary: '#d6d6db',
  textTertiary:  '#98989f',
  textAccent:    '#3b82f6',
  tabActive:   '#ffffff',
  tabInactive: '#98989f',
  tabBg:       '#000000',
  topBarBg:        '#000000',
  dateNavBg:       '#141415',
  dateNavActive:   '#ffffff',
  dateNavInactive: '#98989f',
  tabFilterActiveBg:    '#ffffff',
  tabFilterActiveText:  '#000000',
  tabFilterInactiveText:'#98989f',
  leagueHeaderBg: '#141415',
  emerald:    '#10b981',
  emeraldDim: 'rgba(16,185,129,0.12)',
};

// Claro «Neutro»: parejo con el oscuro, sin el tinte frío de antes.
export const lightColors: ColorPalette = {
  bg:              '#f7f7f7',
  surface:         '#f2f2f2',
  surfaceElevated: '#ffffff',
  card:            '#ffffff',
  border:      'rgba(0,0,0,0.09)',
  borderLight: 'rgba(0,0,0,0.05)',
  accent:    '#3b82f6',
  accentDim: 'rgba(59,130,246,0.08)',
  live:    '#ef4444',
  liveDim: 'rgba(239,68,68,0.06)',
  finished: '#6b6b6b',
  upcoming: '#3b82f6',
  textPrimary:   '#111111',
  textSecondary: '#474747',
  textTertiary:  '#6b6b6b',
  textAccent:    '#3b82f6',
  tabActive:   '#3b82f6',
  tabInactive: '#6b6b6b',
  tabBg:       '#ffffff',
  topBarBg:        '#ffffff',
  dateNavBg:       '#f7f7f7',
  dateNavActive:   '#111111',
  dateNavInactive: '#6b6b6b',
  tabFilterActiveBg:    '#3b82f6',
  tabFilterActiveText:  '#ffffff',
  tabFilterInactiveText:'#6b6b6b',
  leagueHeaderBg: '#f2f2f2',
  emerald:    '#10b981',
  emeraldDim: 'rgba(16,185,129,0.06)',
};

export function getColors(isDark: boolean): ColorPalette {
  return isDark ? darkColors : lightColors;
}

// Default export (dark) for backward compatibility during migration
export const colors = darkColors;
