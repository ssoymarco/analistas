// Sombra suave al pie de cada pestaña, debajo de la barra de vidrio.
//
// En iOS 26 el contenido pasa por detrás de la barra y el vidrio casi no lo
// difumina: sin esto, los textos de la lista se enciman con los íconos de la
// barra. El sistema pone un degradado así por su cuenta en apps nativas («scroll
// edge effect»), pero no reconoce las listas de React Native, así que se dibuja
// aquí. Ocupa exactamente el alto de la barra: no tapa nada de lo que va fijo
// encima de ella (anuncios, «Volver a hoy»).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColors } from '../theme/useTheme';
import { HAS_LIQUID_GLASS, useTabBarSpace } from './tabBar';

function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(ch => ch + ch).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function TabBarFade() {
  const c = useThemeColors();
  const height = useTabBarSpace();
  if (!HAS_LIQUID_GLASS || height <= 0) return null;
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[withAlpha(c.bg, 0), withAlpha(c.bg, 0.82), withAlpha(c.bg, 0.96)]}
      locations={[0, 0.42, 1]}
      style={[styles.fade, { height }]}
    />
  );
}

/** Envuelve la pila de una pestaña y le pone la sombra al pie. */
export function withTabBarFade(Navigator: React.ComponentType): React.ComponentType {
  const Wrapped = () => (
    <View style={styles.fill}>
      <Navigator />
      <TabBarFade />
    </View>
  );
  Wrapped.displayName = `WithTabBarFade(${Navigator.displayName ?? Navigator.name ?? 'Tab'})`;
  return Wrapped;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
