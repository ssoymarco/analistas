// Barra inferior de iPhone, dibujada por la app.
//
// Es la barra «Vidrio» del prototipo, con sus mismas medidas, colores y
// tiempos (docs/prototipos/f1/v2.css, «Paso 3 · Barra inferior y botones»):
//  · una cápsula translúcida con desenfoque, con las pestañas dentro;
//  · aparte, a la derecha, el botón redondo de búsqueda;
//  · al bajar en una lista la cápsula se recoge, animada, hasta quedar solo la
//    pestaña actual; al subir o al tocarla vuelve completa.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import type { ImageSourcePropType, StyleProp, ViewStyle } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Text } from '../ui/Text';
import { useDarkMode } from '../contexts/DarkModeContext';
import {
  TAB_BAR_ANIM_MS,
  TAB_BAR_GAP,
  TAB_BAR_HEIGHT,
  TAB_BAR_SIDE,
  setTabBarMinimized,
  tabBarBottomOffset,
  useTabBarMinimized,
} from './tabBar';

const SEARCH_ROUTE = 'Buscar';
const RADIUS = TAB_BAR_HEIGHT / 2;

/** Variables del prototipo: --v2g, --v2gl, --v2gh, --v2gs, --v2go, --t1, --t3. */
function palette(isDark: boolean) {
  return isDark
    ? {
        fill: 'rgba(52,52,56,0.50)',
        ring: 'rgba(255,255,255,0.15)',
        highlight: 'rgba(255,255,255,0.30)',
        shadow: '0px 10px 30px rgba(0,0,0,0.55)',
        selected: 'rgba(255,255,255,0.13)',
        active: '#ffffff',
        inactive: '#98989f',
      }
    : {
        fill: 'rgba(255,255,255,0.60)',
        ring: 'rgba(255,255,255,0.85)',
        highlight: '#ffffff',
        shadow: '0px 8px 26px rgba(0,0,0,0.16)',
        selected: 'rgba(0,0,0,0.075)',
        active: '#111111',
        inactive: '#6b6b6b',
      };
}

/**
 * La superficie de vidrio: desenfoque de lo que pasa por detrás, relleno
 * translúcido, sombra, y encima el filo de luz (anillo y brillo superior).
 */
function Glass({
  isDark,
  style,
  children,
}: {
  isDark: boolean;
  style: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const p = palette(isDark);
  return (
    <View style={[s.glass, { boxShadow: p.shadow }, style]}>
      <View style={s.clip} pointerEvents="none">
        {/* En oscuro el desenfoque es el «dark» del sistema: el material
            ultrafino aclaraba lo de atrás y la barra salía más gris que en el
            prototipo (medido en la captura del dueño, 4-dic-2026). */}
        <BlurView
          intensity={70}
          tint={isDark ? 'dark' : 'systemUltraThinMaterialLight'}
          style={StyleSheet.absoluteFill}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: p.fill }]} />
      </View>
      {children}
      <View
        pointerEvents="none"
        style={[s.edge, { boxShadow: `inset 0px 0px 0px 1px ${p.ring}, inset 0px 1px 0px 0px ${p.highlight}` }]}
      />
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
  const minimizedNow = useTabBarMinimized();
  const keyboardVisible = useKeyboardVisible();
  const p = palette(isDark);

  const focusedRoute = state.routes[state.index];
  const searchRoute = state.routes.find(r => r.name === SEARCH_ROUTE);
  const mainRoutes = state.routes.filter(r => r.name !== SEARCH_ROUTE);
  const onSearch = focusedRoute.name === SEARCH_ROUTE;
  // En la pestaña de búsqueda no hay «pestaña actual» que dejar: no se recoge.
  const minimized = minimizedNow && !onSearch;

  // Al cambiar de pestaña o de pantalla la barra vuelve completa.
  useEffect(() => {
    setTabBarMinimized(false);
  }, [state]);

  // Las pestañas que se van se desvanecen (opacity .2s en el prototipo); el
  // ancho de la cápsula lo anima el sistema (ver setTabBarMinimized).
  const fade = useRef(new Animated.Value(minimized ? 0 : 1)).current;
  useEffect(() => {
    Animated.timing(fade, {
      toValue: minimized ? 0 : 1,
      duration: minimized ? 200 : TAB_BAR_ANIM_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [fade, minimized]);

  if (keyboardVisible) return null;

  const labelOf = (key: string, fallback: string): string => {
    const label = descriptors[key]?.options.tabBarLabel;
    return typeof label === 'string' ? label : fallback;
  };

  const press = (route: (typeof state.routes)[number]) => {
    // Tocar la barra recogida solo la abre, como en iOS.
    if (minimized) {
      setTabBarMinimized(false);
      return;
    }
    const isFocused = route.key === focusedRoute.key;
    // `tabPress` es lo que hace que tocar la pestaña en la que ya estás
    // regrese a su inicio (lo atiende la pila de esa pestaña).
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!isFocused && !event.defaultPrevented) {
      Haptics.selectionAsync().catch(() => {});
      navigation.navigate(route.name, route.params);
    }
  };

  const pressSearch = () => {
    if (!searchRoute) return;
    const event = navigation.emit({ type: 'tabPress', target: searchRoute.key, canPreventDefault: true });
    if (!onSearch && !event.defaultPrevented) {
      Haptics.selectionAsync().catch(() => {});
      navigation.navigate(searchRoute.name, searchRoute.params);
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[s.container, { paddingBottom: tabBarBottomOffset(insets.bottom) }]}
    >
      <Glass isDark={isDark} style={minimized ? s.pillMin : s.pill}>
        <View style={s.tabs}>
          {mainRoutes.map(route => {
            const isFocused = route.key === focusedRoute.key;
            const color = isFocused ? p.active : p.inactive;
            const label = labelOf(route.key, route.name);
            const gone = minimized && !isFocused;
            return (
              <Animated.View
                key={route.key}
                style={[gone ? s.tabGone : s.tab, !isFocused && { opacity: fade }]}
                pointerEvents={gone ? 'none' : 'auto'}
              >
                <Pressable
                  onPress={() => press(route)}
                  onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: isFocused }}
                  style={[s.tabButton, isFocused && { backgroundColor: p.selected }]}
                >
                  <Image source={icons[route.name]} style={[s.icon, { tintColor: color }]} />
                  {!minimized && (
                    <Text numberOfLines={1} allowFontScaling={false} style={[s.label, { color }]}>
                      {label}
                    </Text>
                  )}
                </Pressable>
              </Animated.View>
            );
          })}
        </View>
      </Glass>
      {minimized && <View style={s.spacer} pointerEvents="none" />}
      {searchRoute && (
        <Pressable
          onPress={pressSearch}
          accessibilityRole="button"
          accessibilityLabel={labelOf(searchRoute.key, searchRoute.name)}
          accessibilityState={{ selected: onSearch }}
        >
          <Glass isDark={isDark} style={s.search}>
            <View style={[s.searchInner, onSearch && { backgroundColor: p.selected }]}>
              <Image source={icons[searchRoute.name]} style={[s.searchIcon, { tintColor: p.active }]} />
            </View>
          </Glass>
        </Pressable>
      )}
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
    paddingHorizontal: TAB_BAR_SIDE,
    gap: TAB_BAR_GAP,
  },
  glass: { height: TAB_BAR_HEIGHT, borderRadius: RADIUS },
  clip: { ...StyleSheet.absoluteFillObject, borderRadius: RADIUS, overflow: 'hidden' },
  edge: { ...StyleSheet.absoluteFillObject, borderRadius: RADIUS },
  pill: { flex: 1 },
  pillMin: { width: TAB_BAR_HEIGHT },
  spacer: { flex: 1 },
  tabs: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    padding: 4,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  tab: { flex: 1, minWidth: 0 },
  tabGone: { flexGrow: 0, flexShrink: 0, flexBasis: 0, width: 0, overflow: 'hidden' },
  tabButton: {
    flex: 1,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    overflow: 'hidden',
  },
  icon: { width: 22, height: 22 },
  label: { fontSize: 10, fontWeight: '600' },
  search: { width: TAB_BAR_HEIGHT },
  searchInner: {
    flex: 1,
    margin: 4,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchIcon: { width: 23, height: 23 },
});
