// Barra inferior de la versión 2: lo que cambia según el teléfono.
// Decisiones del dueño en docs/REDISENO_V2.md, paso 3.
//
// iPhone: la barra la dibuja la app (GlassTabBar.tsx) con el vidrio real de
// iOS 26, para que la cápsula se vea igual que en el prototipo. La barra del
// sistema se probó primero y sobre fondo negro quedaba casi invisible.
// Android: barra nativa de Material 3 (react-native-bottom-tabs).
import { createContext, useContext, useMemo, useRef, useSyncExternalStore } from 'react';
import { LayoutAnimation, Platform } from 'react-native';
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

// ── Medidas de la barra de iPhone ─────────────────────────────────────────────

/** Alto de la cápsula y diámetro de los botones redondos. */
export const TAB_BAR_HEIGHT = 62;

/** Separación entre la barra y el borde inferior de la pantalla. */
export function tabBarBottomOffset(safeAreaBottom: number): number {
  return Math.max(safeAreaBottom - 12, 12);
}

/** Alto total que la barra ocupa al pie, con un respiro encima. */
export function tabBarSpaceFor(safeAreaBottom: number): number {
  return TAB_BAR_HEIGHT + tabBarBottomOffset(safeAreaBottom) + 8;
}

/** La pone MainTabs en iPhone. Fuera de las pestañas vale 0. */
export const TabBarSpaceContext = createContext(0);

/**
 * Cuánto del fondo de la pantalla queda debajo de la barra inferior.
 *
 * En iPhone el contenido pasa por detrás de la barra (así se ve a través del
 * vidrio), de modo que lo que va fijo al fondo (un anuncio, «Volver a hoy»,
 * un aviso) tiene que subirse este alto. En Android la barra ocupa su propio
 * renglón y el valor es 0. Fuera de las pestañas (bienvenida) también es 0.
 *
 * Las listas usan `useTabBarScrollProps()` en lugar de esto.
 */
export function useTabBarSpace(): number {
  return useContext(TabBarSpaceContext);
}

// ── Barra encogida («Solo la actual») ─────────────────────────────────────────
// Al bajar en una lista la barra se reduce a un botón con la pestaña actual (y
// el de búsqueda); al subir, o al tocar ese botón, vuelve completa.

let minimized = false;
const listeners = new Set<() => void>();

export function setTabBarMinimized(next: boolean): void {
  if (next === minimized) return;
  minimized = next;
  LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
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

/** Cuánto hay que arrastrar para que la barra se encoja o regrese. */
const MINIMIZE_DISTANCE = 28;

type ScrollEvent = NativeSyntheticEvent<NativeScrollEvent>;

/**
 * Props para la lista principal de una pantalla que vive dentro de las
 * pestañas: `<ScrollView {...tabBarScroll} …>`.
 *
 * En iPhone le dan a la lista el margen inferior de la barra (así el último
 * renglón no queda tapado) y avisan cuando se baja o se sube, para encoger o
 * regresar la barra. En Android no hacen nada: la barra no tapa el contenido.
 */
export function useTabBarScrollProps(): Partial<ScrollViewProps> {
  const space = useTabBarSpace();
  const dragStart = useRef(0);
  return useMemo(() => {
    if (Platform.OS !== 'ios' || space <= 0) return {};
    return {
      contentInsetAdjustmentBehavior: 'never',
      contentInset: { bottom: space },
      scrollIndicatorInsets: { bottom: space },
      onScrollBeginDrag: (e: ScrollEvent) => {
        dragStart.current = e.nativeEvent.contentOffset.y;
      },
      onScrollEndDrag: (e: ScrollEvent) => {
        const y = e.nativeEvent.contentOffset.y;
        const moved = y - dragStart.current;
        if (y <= 0 || moved < -MINIMIZE_DISTANCE) setTabBarMinimized(false);
        else if (moved > MINIMIZE_DISTANCE) setTabBarMinimized(true);
      },
    };
  }, [space]);
}
