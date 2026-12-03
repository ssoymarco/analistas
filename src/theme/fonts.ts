// Tipografía de la versión 2 (docs/REDISENO_V2.md, paso 2).
//
// Geist para toda la app, en iPhone y en Android, y Barlow Condensed solo para
// marcadores y cifras grandes (17 px o más). Las dos se incrustan al compilar
// con el complemento de expo-font (app.config.js); los archivos están en
// assets/fonts/, uno por peso, porque Expo 54 no admite fuentes variables.
//
// Con la familia registrada así, `fontWeight` elige el archivo correcto en las
// dos plataformas: no hay que nombrar «Geist-Bold» a mano.
import type { TextStyle } from 'react-native';

export const fonts = {
  /** Texto de toda la app. Pesos 400 a 900. */
  text: 'Geist',
  /** Solo cifras: marcadores y números grandes. Pesos 600, 700 y 800. */
  score: 'Barlow Condensed',
} as const;

/** Cifras del mismo ancho, para que los marcadores y las tablas no brinquen. */
export const tabularNums: TextStyle = { fontVariant: ['tabular-nums'] };

/**
 * Estilo de un marcador o una cifra grande. `size` es el tamaño que tendría en
 * Geist: Barlow Condensed se dibuja un 12 % más grande para ocupar el mismo
 * alto, igual que en el prototipo.
 */
export function scoreFont(size: number, weight: '600' | '700' | '800' = '700'): TextStyle {
  return {
    fontFamily: fonts.score,
    fontSize: Math.round(size * 1.12),
    fontWeight: weight,
    fontVariant: ['tabular-nums'],
  };
}
