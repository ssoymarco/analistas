// Deslizar el dedo a los lados cambia a lo de al lado: la pestaña vecina (partido,
// equipo, liga, jugador) o el día vecino (inicios de cada deporte y Favoritos).
// Decisión del dueño (6-dic-2026: «en todas las pantallas posibles… hazlo profesional»);
// el prototipo no lo tiene porque es una página web.
//
// Cómo se siente (segunda versión, 6-dic-2026: al dueño no le gustó que el contenido se
// fuera de la pantalla apagándose y dejara un hueco negro):
//  - El contenido casi no se mueve: cede un poco bajo el dedo (un tercio de lo que avanza,
//    48 px como mucho) para que se note que responde, sin apagarse ni dejar hueco.
//  - Al soltar, lo nuevo aparece en su sitio de inmediato, con una entrada breve (16 px y
//    un parpadeo suave). Si de ese lado no hay nada, apenas cede y regresa.
//  - Cuenta un gesto horizontal (más ancho que alto por 1.4) desde los 10 px; cambia con
//    un quinto del ancho de la pantalla, o con un deslizón rápido aunque sea corto.
//  - Lo que se desliza por dentro (carruseles, cancha, cuadros, tablas anchas) se queda
//    con su gesto: su ScrollView lo toma primero.
import React, { useMemo, useRef } from 'react';
import { Animated, Easing, PanResponder, useWindowDimensions } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

const START = 10; // px horizontales para empezar a seguir al dedo
const RATIO = 1.4; // cuánto más ancho que alto debe ser el gesto
const FLICK = 0.32; // px/ms: un deslizón rápido…
const FLICK_MIN = 22; // …que haya avanzado al menos esto
const GIVE = 0.33; // cuánto cede el contenido bajo el dedo…
const GIVE_MAX = 48; // …y hasta dónde
const EDGE = 0.1; // cuando de ese lado no hay nada
const EDGE_MAX = 14;
const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n));

type Common = { children: React.ReactNode; style?: StyleProp<ViewStyle>; disabled?: boolean };
type TabsProps<K extends string> = Common & { keys: readonly K[]; current: K; onChange: (key: K) => void };
type StepProps = Common & { onPrev?: (() => void) | null; onNext?: (() => void) | null };

export function SwipeView<K extends string>(props: TabsProps<K> | StepProps) {
  const { width } = useWindowDimensions();
  const x = useRef(new Animated.Value(0)).current;
  const o = useRef(new Animated.Value(1)).current;
  const busy = useRef(false);
  const live = useRef({ props, width });
  live.current = { props, width };

  const handlers = useMemo(() => {
    /** Lo que hay hacia ese lado (−1 anterior, +1 siguiente), o nada. */
    const step = (dir: 1 | -1): (() => void) | null => {
      const p = live.current.props;
      if (p.disabled) return null;
      if ('keys' in p) {
        const i = p.keys.indexOf(p.current);
        const next = i >= 0 ? p.keys[i + dir] : undefined;
        return next !== undefined ? () => p.onChange(next) : null;
      }
      return (dir === 1 ? p.onNext : p.onPrev) ?? null;
    };
    const back = () => Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 0, speed: 22 }).start();
    const horizontal = (dx: number, dy: number) => Math.abs(dx) > START && Math.abs(dx) > Math.abs(dy) * RATIO;

    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => !busy.current && !live.current.props.disabled && horizontal(g.dx, g.dy),
      onPanResponderTerminationRequest: () => true,
      onPanResponderMove: (_, g) => {
        // El dedo va a la izquierda (dx < 0) para ver lo siguiente.
        const can = step(g.dx < 0 ? 1 : -1);
        x.setValue(can ? clamp(g.dx * GIVE, GIVE_MAX) : clamp(g.dx * EDGE, EDGE_MAX));
      },
      onPanResponderRelease: (_, g) => {
        const w = live.current.width;
        const dir: 1 | -1 = g.dx < 0 ? 1 : -1;
        const fn = step(dir);
        const far = Math.abs(g.dx) > w * 0.2;
        // Rápido y en el mismo sentido en que venía el dedo.
        const flick = Math.abs(g.vx) > FLICK && Math.abs(g.dx) > FLICK_MIN && Math.sign(g.vx) === Math.sign(g.dx);
        if (!fn || !(far || flick)) { back(); return; }
        busy.current = true;
        fn();
        x.setValue(dir * 16);
        o.setValue(0.25);
        Animated.parallel([
          Animated.timing(x, { toValue: 0, duration: 170, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
          Animated.timing(o, { toValue: 1, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        ]).start(() => { busy.current = false; });
      },
      onPanResponderTerminate: back,
    }).panHandlers;
  }, [x, o]);

  return (
    <Animated.View style={[props.style, { opacity: o, transform: [{ translateX: x }] }]} {...handlers}>
      {props.children}
    </Animated.View>
  );
}

/** El día de al lado ('2026-12-06' ± n), en hora local. */
export function shiftIsoDay(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}
