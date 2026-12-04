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
import type { ImageSourcePropType } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Text } from '../ui/Text';
import { useV2 } from '../theme/v2';
import { openSportSheet } from './sportSheet';
import { Glass } from '../ui/v2/Glass';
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

/** ¿La pestaña tiene pantallas abiertas encima de su inicio (un partido, un perfil)? */
function isDeep(route: { state?: { index?: number } }): boolean {
  return (route.state?.index ?? 0) > 0;
}
const RADIUS = TAB_BAR_HEIGHT / 2;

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
  const v = useV2();
  const insets = useSafeAreaInsets();
  const minimizedNow = useTabBarMinimized();
  const keyboardVisible = useKeyboardVisible();
  const p = { selected: v.glass.selected, active: v.t1, inactive: v.t3 };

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
  //
  // Al terminar, la opacidad se fija con un número y no con el valor animado:
  // si la barra se abría al mismo tiempo que se cambiaba de pantalla, iOS se
  // quedaba con la opacidad 0 y solo se veía la pestaña actual.
  const fade = useRef(new Animated.Value(minimized ? 0 : 1)).current;
  // `settledFor`: el estado (recogida o completa) cuya animación ya terminó.
  const [settledFor, setSettledFor] = useState(minimized);
  useEffect(() => {
    const ms = minimized ? 200 : TAB_BAR_ANIM_MS;
    Animated.timing(fade, {
      toValue: minimized ? 0 : 1,
      duration: ms,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    // Con un reloj y no con el aviso de fin: si iOS corta la animación, el
    // aviso puede no llegar y la barra se quedaría a medias.
    const timer = setTimeout(() => setSettledFor(minimized), ms + 40);
    return () => clearTimeout(timer);
  }, [fade, minimized]);
  const restOpacity = settledFor === minimized ? (minimized ? 0 : 1) : fade;

  if (keyboardVisible) return null;

  const labelOf = (key: string, fallback: string): string => {
    const label = descriptors[key]?.options.tabBarLabel;
    return typeof label === 'string' ? label : fallback;
  };

  // Una pantalla puede cambiar el ícono de su pestaña con `tabBarIcon` (la
  // primera pestaña muestra el del deporte que se ve: Partidos o Favoritos).
  const iconOf = (route: (typeof state.routes)[number]): ImageSourcePropType => {
    const own = descriptors[route.key]?.options.tabBarIcon;
    const src: unknown = typeof own === 'function' ? own({ focused: false, color: '', size: 0 }) : undefined;
    return typeof src === 'number' || (!!src && typeof src === 'object' && 'uri' in src)
      ? (src as ImageSourcePropType)
      : icons[route.name];
  };

  const press = (route: (typeof state.routes)[number]) => {
    // Tocar la barra recogida solo la abre, como en iOS.
    if (minimized) {
      setTabBarMinimized(false);
      return;
    }
    const isFocused = route.key === focusedRoute.key;
    // La primera pestaña, tocada estando en su inicio, abre el cambio de deporte.
    if (isFocused && route.key === mainRoutes[0]?.key && !isDeep(route)) {
      openSportSheet();
      return;
    }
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
      <Glass radius={RADIUS} style={[s.glass, minimized ? s.pillMin : s.pill]}>
        <View style={s.tabs}>
          {mainRoutes.map(route => {
            const isFocused = route.key === focusedRoute.key;
            const color = isFocused ? p.active : p.inactive;
            const label = labelOf(route.key, route.name);
            const gone = minimized && !isFocused;
            // «▴»: la primera pestaña avisa que, tocándola, cambia de deporte.
            const hint = isFocused && route.key === mainRoutes[0]?.key && !isDeep(route);
            return (
              <Animated.View
                key={route.key}
                style={[gone ? s.tabGone : s.tab, !isFocused && { opacity: restOpacity }]}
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
                  <Image source={iconOf(route)} style={[s.icon, { tintColor: color }]} />
                  {!minimized && (
                    <Text numberOfLines={1} allowFontScaling={false} style={[s.label, { color }]}>
                      {label}
                      {hint && <Text style={[s.hint, { color: v.t3 }]}> ▴</Text>}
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
          <Glass radius={RADIUS} style={[s.glass, s.search]}>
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
  glass: { height: TAB_BAR_HEIGHT },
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
  hint: { fontSize: 8 },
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
