// Barra inferior de iPhone, dibujada por la app con el material de vidrio.
//
// Forma (la del prototipo): una cápsula con las pestañas y, aparte, un botón
// redondo de búsqueda. Al bajar en una lista se encoge a dos botones redondos:
// la pestaña actual a la izquierda y la búsqueda a la derecha.
//
// En iOS 26 el fondo es Liquid Glass de verdad (expo-glass-effect); en iOS
// anterior, una superficie casi opaca con la misma forma.
import React, { useEffect, useState } from 'react';
import { Image, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import type { ImageSourcePropType, StyleProp, ViewStyle } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { GlassView } from 'expo-glass-effect';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Text } from '../ui/Text';
import { useDarkMode } from '../contexts/DarkModeContext';
import {
  HAS_LIQUID_GLASS,
  TAB_BAR_HEIGHT,
  setTabBarMinimized,
  tabBarBottomOffset,
  useTabBarMinimized,
} from './tabBar';

const SEARCH_ROUTE = 'Buscar';
const SIDE_MARGIN = 16;
const GAP = 10;

function palette(isDark: boolean) {
  return isDark
    ? {
        // Velo sobre el vidrio: da cuerpo a la cápsula aunque debajo haya negro.
        veil: HAS_LIQUID_GLASS ? 'rgba(44,44,46,0.55)' : 'rgba(30,30,32,0.94)',
        border: 'rgba(255,255,255,0.16)',
        selected: 'rgba(255,255,255,0.14)',
        active: '#ffffff',
        inactive: '#a4a4ab',
      }
    : {
        veil: HAS_LIQUID_GLASS ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.94)',
        border: 'rgba(0,0,0,0.10)',
        selected: 'rgba(0,0,0,0.08)',
        active: '#111111',
        inactive: '#6b6b6b',
      };
}

/** Superficie de vidrio con borde: la cápsula o un botón redondo. */
function Surface({
  isDark,
  style,
  children,
}: {
  isDark: boolean;
  style: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const p = palette(isDark);
  const veil = (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, s.veil, { backgroundColor: p.veil, borderColor: p.border }]}
    />
  );
  if (HAS_LIQUID_GLASS) {
    return (
      <GlassView glassEffectStyle="regular" colorScheme={isDark ? 'dark' : 'light'} style={style}>
        {veil}
        {children}
      </GlassView>
    );
  }
  return (
    <View style={style}>
      {veil}
      {children}
    </View>
  );
}

function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', () => setVisible(true));
    const hide = Keyboard.addListener('keyboardWillHide', () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

type Props = BottomTabBarProps & {
  /** Ícono de cada pestaña, por nombre de ruta (dibujos de assets/tabs/). */
  icons: Record<string, ImageSourcePropType>;
};

export function GlassTabBar({ state, descriptors, navigation, icons }: Props) {
  const { isDark } = useDarkMode();
  const insets = useSafeAreaInsets();
  const minimized = useTabBarMinimized();
  const keyboardVisible = useKeyboardVisible();
  const p = palette(isDark);

  const focusedRoute = state.routes[state.index];
  const searchRoute = state.routes.find(r => r.name === SEARCH_ROUTE);
  const mainRoutes = state.routes.filter(r => r.name !== SEARCH_ROUTE);
  const onSearch = focusedRoute.name === SEARCH_ROUTE;

  // Al cambiar de pestaña la barra vuelve completa.
  useEffect(() => {
    setTabBarMinimized(false);
  }, [state.index]);

  if (keyboardVisible) return null;

  const labelOf = (key: string, fallback: string): string => {
    const label = descriptors[key]?.options.tabBarLabel;
    return typeof label === 'string' ? label : fallback;
  };
  const press = (route: (typeof state.routes)[number]) => {
    const isFocused = route.key === focusedRoute.key;
    setTabBarMinimized(false);
    // `tabPress` es lo que hace que tocar la pestaña en la que ya estás
    // regrese a su inicio (lo atiende la pila de esa pestaña).
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!isFocused && !event.defaultPrevented) {
      Haptics.selectionAsync().catch(() => {});
      navigation.navigate(route.name, route.params);
    }
  };

  const searchButton = searchRoute ? (
    <Pressable
      onPress={() => press(searchRoute)}
      accessibilityRole="button"
      accessibilityLabel={labelOf(searchRoute.key, searchRoute.name)}
      accessibilityState={{ selected: onSearch }}
      hitSlop={6}
    >
      <Surface isDark={isDark} style={s.circle}>
        {onSearch && <View style={[s.circleSelected, { backgroundColor: p.selected }]} />}
        <Image source={icons[searchRoute.name]} style={[s.icon, { tintColor: p.active }]} />
      </Surface>
    </Pressable>
  ) : null;

  const showMinimized = minimized && !onSearch;

  return (
    <View
      pointerEvents="box-none"
      style={[s.container, { paddingBottom: tabBarBottomOffset(insets.bottom) }]}
    >
      {showMinimized ? (
        <>
          <Pressable
            onPress={() => setTabBarMinimized(false)}
            accessibilityRole="button"
            accessibilityLabel={labelOf(focusedRoute.key, focusedRoute.name)}
            hitSlop={6}
          >
            <Surface isDark={isDark} style={s.circle}>
              <Image source={icons[focusedRoute.name]} style={[s.icon, { tintColor: p.active }]} />
            </Surface>
          </Pressable>
          <View style={s.spacer} pointerEvents="none" />
        </>
      ) : (
        <Surface isDark={isDark} style={s.pill}>
          {mainRoutes.map(route => {
            const isFocused = route.key === focusedRoute.key;
            const color = isFocused ? p.active : p.inactive;
            const label = labelOf(route.key, route.name);
            return (
              <Pressable
                key={route.key}
                onPress={() => press(route)}
                onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: isFocused }}
                style={[s.tab, isFocused && { backgroundColor: p.selected }]}
              >
                <Image source={icons[route.name]} style={[s.icon, { tintColor: color }]} />
                <Text numberOfLines={1} allowFontScaling={false} style={[s.label, { color }]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </Surface>
      )}
      {searchButton}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SIDE_MARGIN,
    gap: GAP,
  },
  pill: {
    flex: 1,
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_HEIGHT / 2,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
  },
  circle: {
    width: TAB_BAR_HEIGHT,
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_HEIGHT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleSelected: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 4,
    bottom: 4,
    borderRadius: TAB_BAR_HEIGHT / 2,
  },
  veil: {
    borderRadius: TAB_BAR_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  spacer: { flex: 1 },
  tab: {
    flex: 1,
    height: TAB_BAR_HEIGHT - 8,
    borderRadius: (TAB_BAR_HEIGHT - 8) / 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  icon: { width: 24, height: 24 },
  label: { fontSize: 10.5, fontWeight: '600', letterSpacing: 0.1 },
});
