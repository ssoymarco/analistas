// Deslizar el dedo a los lados sobre el contenido de un partido cambia a la
// pestaña de al lado (decisión del dueño, 6-dic-2026; el prototipo no lo tiene
// porque es una página web). Va en fútbol, NBA, NFL y el Gran Premio de F1.
//
// Solo cuenta un gesto claramente horizontal (más del doble de lo que baja) y
// largo o rápido; lo que se desliza por dentro (carruseles, cancha, cuadro)
// se queda con su propio gesto, porque su ScrollView lo toma primero.
import { useMemo, useRef } from 'react';
import { PanResponder, type GestureResponderHandlers } from 'react-native';

const START = 14; // px de movimiento horizontal para empezar a escuchar
const DIST = 70; // px para cambiar de pestaña
const SPEED = 0.45; // px/ms: un deslizón rápido también cuenta

export function useSwipeTabs<K extends string>(keys: K[], current: K, go: (key: K) => void): GestureResponderHandlers {
  const ref = useRef({ keys, current, go });
  ref.current = { keys, current, go };
  return useMemo(() => {
    const horizontal = (dx: number, dy: number) => Math.abs(dx) > START && Math.abs(dx) > Math.abs(dy) * 2;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => horizontal(g.dx, g.dy),
      onPanResponderTerminationRequest: () => true,
      onPanResponderRelease: (_, g) => {
        if (!horizontal(g.dx, g.dy)) return;
        if (Math.abs(g.dx) < DIST && Math.abs(g.vx) < SPEED) return;
        const { keys: ks, current: cur, go: fn } = ref.current;
        const i = ks.indexOf(cur);
        const next = ks[i + (g.dx < 0 ? 1 : -1)];
        if (i >= 0 && next) fn(next);
      },
    }).panHandlers;
  }, []);
}
