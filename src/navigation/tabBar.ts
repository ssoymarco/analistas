// Barra inferior de la versión 2: lo que cambia según el teléfono.
// Decisiones del dueño en docs/REDISENO_V2.md, paso 3.
import { useContext } from 'react';
import { Platform } from 'react-native';
import { BottomTabBarHeightContext } from 'react-native-bottom-tabs';
import { isLiquidGlassAvailable } from 'expo-glass-effect';

/**
 * ¿El teléfono dibuja Liquid Glass? Solo iPhone con iOS 26 o posterior (y la
 * app compilada con Xcode 26). En cualquier otro caso, `false`.
 */
export const HAS_LIQUID_GLASS: boolean = (() => {
  if (Platform.OS !== 'ios') return false;
  try {
    return isLiquidGlassAvailable();
  } catch {
    return false;
  }
})();

/**
 * Dónde vive la búsqueda. En iPhone con iOS 26 va dentro de la barra, como el
 * botón redondo de búsqueda del sistema. En iPhones con iOS anterior y en
 * Android se queda arriba, en el encabezado: ahí una quinta pestaña se vería
 * como una pestaña más.
 */
export const SEARCH_IN_TAB_BAR = HAS_LIQUID_GLASS;

/** Colores de la barra de Material 3 en Android (los del prototipo). */
export function androidTabBarColors(isDark: boolean) {
  return isDark
    ? { bar: '#1c1c1e', indicator: '#154f3d', ripple: 'rgba(255,255,255,0.10)' }
    : { bar: '#ececec', indicator: '#94f2d3', ripple: 'rgba(0,0,0,0.08)' };
}

/**
 * Cuánto del fondo de la pantalla queda debajo de la barra inferior.
 *
 * En iPhone el contenido pasa por debajo de la barra (así se ve a través del
 * vidrio), de modo que lo que va fijo al fondo (un anuncio, «Volver a hoy»,
 * un aviso) tiene que subirse este alto. En Android la barra ocupa su propio
 * renglón y el valor es 0. Fuera de las pestañas (bienvenida) también es 0.
 *
 * Las listas no lo necesitan: llevan `contentInsetAdjustmentBehavior="automatic"`
 * y el sistema les da el margen.
 */
export function useTabBarSpace(): number {
  const height = useContext(BottomTabBarHeightContext);
  return Platform.OS === 'ios' ? height ?? 0 : 0;
}
