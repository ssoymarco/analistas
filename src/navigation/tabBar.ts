// Barra inferior de la versión 2: lo que cambia según el teléfono.
// Decisiones del dueño en docs/REDISENO_V2.md, paso 3.
//
// iPhone: la barra la dibuja la app (GlassTabBar.tsx), igual que la del
// prototipo: cápsula translúcida con desenfoque. La barra del sistema se probó
// primero y sobre fondo negro quedaba casi invisible.
// Android: barra nativa de Material 3 (react-native-bottom-tabs).
import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollViewProps } from 'react-native';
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
 * Android se queda arriba, en el encabezado.
 */
export const SEARCH_IN_TAB_BAR = HAS_LIQUID_GLASS;

/** Colores de la barra de Material 3 en Android (los del prototipo). */
export function androidTabBarColors(isDark: boolean) {
  return isDark
    ? { bar: '#1c1c1e', indicator: '#154f3d', ripple: 'rgba(255,255,255,0.10)' }
    : { bar: '#ececec', indicator: '#94f2d3', ripple: 'rgba(0,0,0,0.08)' };
}

// ── Medidas de la barra de iPhone (las del prototipo, docs/prototipos/f1/v2.css) ──

/** Alto de la cápsula y diámetro de los botones redondos. */
export const TAB_BAR_HEIGHT = 60;
/** Margen a los lados de la pantalla. */
export const TAB_BAR_SIDE = 14;
/** Hueco entre la cápsula y el botón de búsqueda. */
export const TAB_BAR_GAP = 8;

/** Separación entre la barra y el borde inferior de la pantalla. */
export function tabBarBottomOffset(safeAreaBottom: number): number {
  return safeAreaBottom > 0 ? 16 : 12;
}

/** Alto que la barra ocupa al pie, con un respiro encima (90 en el prototipo). */
export function tabBarSpaceFor(safeAreaBottom: number): number {
  return TAB_BAR_HEIGHT + tabBarBottomOffset(safeAreaBottom) + 14;
}

/** La pone MainTabs en iPhone. Fuera de las pestañas vale 0. */
export const TabBarSpaceContext = createContext(0);

/**
 * Cuánto del fondo de la pantalla queda debajo de la barra inferior.
 *
 * En iPhone el contenido pasa por detrás de la barra (así se ve a través del
 * vidrio), de modo que lo que va fijo al fondo (un botón flotante, un aviso)
 * tiene que subirse este alto. En Android la barra ocupa su propio renglón y
 * el valor es 0. Fuera de las pestañas (bienvenida) también es 0.
 *
 * Las listas usan `useTabBarScrollProps()` en lugar de esto.
 */
export function useTabBarSpace(): number {
  return useContext(TabBarSpaceContext);
}

// ── Barra encogida («Solo la actual») ─────────────────────────────────────────
// Al bajar en una lista la cápsula se recoge hasta quedar solo la pestaña
// actual; al subir, o al tocarla, vuelve completa. Mismas reglas y mismos
// tiempos que el prototipo (v2.js y v2.css).

/** Duración del recogido, en milisegundos (.32s en el prototipo). */
export const TAB_BAR_ANIM_MS = 320;

let minimized = false;
const listeners = new Set<() => void>();

export function setTabBarMinimized(next: boolean): void {
  if (next === minimized) return;
  minimized = next;
  // El ancho lo anima la propia barra (GlassTabBar). Antes lo animaba el
  // sistema con LayoutAnimation, que se aplica a TODO lo que cambie en el
  // siguiente dibujo: si coincidía con abrir o cerrar una pantalla, iOS dejaba
  // las pestañas con ancho 0 y la barra mostraba solo la actual, sin poder
  // tocar las demás.
  listeners.forEach(l => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTabBarMinimized(): boolean {
  return useSyncExternalStore(subscribe, () => minimized);
}

type ScrollEvent = NativeSyntheticEvent<NativeScrollEvent>;

let lastTarget: unknown = null;
let lastTop = 0;

/**
 * Le cuenta a la barra cuánto se desplazó la lista. Las listas que ya tienen
 * su propio `onScroll` la llaman desde ahí; las demás la reciben con
 * `useTabBarScrollProps()`.
 *
 * Regla del prototipo: se ignoran movimientos de menos de 6 puntos; bajando y
 * con más de 60 puntos recorridos, se recoge; subiendo, vuelve.
 */
export function reportTabBarScroll(e: ScrollEvent): void {
  if (Platform.OS !== 'ios') return;
  const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
  if (!contentOffset) return;
  const top = contentOffset.y;
  const target = (e as { target?: unknown }).target ?? null;
  if (target !== lastTarget) {
    // Otra lista: se toma su posición como punto de partida.
    lastTarget = target;
    lastTop = top;
    return;
  }
  // El rebote al final de la lista no cuenta como «subir».
  if (contentSize && layoutMeasurement && top + layoutMeasurement.height > contentSize.height + 1) return;
  const moved = top - lastTop;
  if (Math.abs(moved) < 6) return;
  lastTop = top;
  setTabBarMinimized(moved > 0 && top > 60);
}

/**
 * Props para la lista principal de una pantalla que vive dentro de las
 * pestañas: `<ScrollView {...tabBarScroll} …>`.
 *
 * En iPhone le dan a la lista el margen inferior de la barra (así el último
 * renglón no queda tapado) y avisan del desplazamiento para recoger la barra.
 * Si la lista ya tiene su propio `onScroll`, ese debe llamar a
 * `reportTabBarScroll(e)`. En Android no hacen nada: la barra no tapa nada.
 */
export function useTabBarScrollProps(): Partial<ScrollViewProps> {
  const space = useTabBarSpace();
  return useMemo(() => {
    if (Platform.OS !== 'ios' || space <= 0) return {};
    return {
      contentInsetAdjustmentBehavior: 'never',
      contentInset: { bottom: space },
      scrollIndicatorInsets: { bottom: space },
      scrollEventThrottle: 16,
      onScroll: reportTabBarScroll,
    };
  }, [space]);
}
