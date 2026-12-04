// Punto que late, como el de «EN VIVO» del prototipo (`.livebadge i`):
// 1.6 s por ciclo, baja a 25 % de opacidad a la mitad.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

export function PulseDot({ size = 5, color }: { size?: number; color: string }) {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.25, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity }} />;
}
