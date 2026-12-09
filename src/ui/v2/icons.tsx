// Dibujos de la versión 2: los mismos trazos del prototipo
// (docs/prototipos/f1/app.js, `SPI` y los botones del encabezado).
import React from 'react';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

export type SportId = 'mio' | 'fb' | 'bk' | 'nfl' | 'f1' | 'bb';

interface IconProps {
  size?: number;
  color: string;
}

function Stroke({
  size,
  color,
  width,
  children,
}: {
  size: number;
  color: string;
  width: number;
  children: React.ReactNode;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </Svg>
  );
}

/** Ícono de cada deporte (y la estrella de «Favoritos»). */
export function SportIcon({ sport, size = 20, color }: IconProps & { sport: SportId }) {
  switch (sport) {
    case 'mio':
      return (
        <Stroke size={size} color={color} width={1.9}>
          <Path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />
        </Stroke>
      );
    case 'fb':
      return (
        <Stroke size={size} color={color} width={1.9}>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M12 8.4l3.4 2.5-1.3 4H9.9l-1.3-4z" />
          <Path d="M12 8.4V3.2M15.4 10.9l5-1.6M14.1 14.9l3.1 4.2M9.9 14.9l-3.1 4.2M8.6 10.9l-5-1.6" />
        </Stroke>
      );
    case 'bk':
      return (
        <Stroke size={size} color={color} width={1.9}>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M12 3v18M3 12h18" />
          <Path d="M5.6 5.6a9 9 0 0 1 0 12.8M18.4 5.6a9 9 0 0 0 0 12.8" />
        </Stroke>
      );
    case 'nfl':
      return (
        <Stroke size={size} color={color} width={1.9}>
          <Path d="M4.5 19.5C3.5 11 11 3.5 19.5 4.5 20.5 13 13 20.5 4.5 19.5z" />
          <Path d="M9.6 14.4l4.8-4.8M10 12.2l1.8 1.8M11.1 11.1l1.8 1.8M12.2 10l1.8 1.8" />
        </Stroke>
      );
    case 'f1':
      return (
        <Stroke size={size} color={color} width={1.9}>
          <Path d="M5 21V4.5" />
          <Path d="M5 4.5c2.5-1.2 4.5-1.2 7 0s4.5 1.2 7 0v9c-2.5 1.2-4.5 1.2-7 0s-4.5-1.2-7 0" />
          <Path
            fill={color}
            stroke="none"
            d="M5 4.5c2.5-1.2 4.5-1.2 7 0V9c-2.5-1.2-4.5-1.2-7 0zM12 9c2.5 1.2 4.5 1.2 7 0v4.5c-2.5 1.2-4.5 1.2-7 0z"
          />
        </Stroke>
      );
    case 'bb':
      return (
        <Stroke size={size} color={color} width={1.9}>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M6.2 5.1c2.4 2 3.6 4.4 3.6 6.9s-1.2 4.9-3.6 6.9M17.8 5.1c-2.4 2-3.6 4.4-3.6 6.9s1.2 4.9 3.6 6.9" />
          <Path
            strokeWidth={1.3}
            d="M8.2 8.9l1.6-.6M8.8 12h1.7M8.2 15.1l1.6.6M15.8 8.9l-1.6-.6M15.2 12h-1.7M15.8 15.1l-1.6.6"
          />
        </Stroke>
      );
  }
}

/** Estadio (el renglón del estadio en las tarjetas): la tribuna ovalada con su entrada y dos banderas. */
export function StadiumIcon({ size = 12, color }: IconProps) {
  return (
    <Stroke size={size} color={color} width={1.7}>
      <Ellipse cx={12} cy={11.8} rx={9.2} ry={2.7} />
      <Path d="M2.8 11.8v6.6c0 1.2 2.7 2.2 6.4 2.5v-3.4h5.6v3.4c3.7-.3 6.4-1.3 6.4-2.5v-6.6" />
      <Path d="M6.6 9.5V2.8l4 1.6-4 1.6" />
      <Path d="M14.4 9.2V2.8l4 1.6-4 1.6" />
    </Stroke>
  );
}

/** Calendario con una estrella: «tus favoritos no compiten este día». */
export function CalendarStarIcon({ size = 30, color }: IconProps) {
  return (
    <Stroke size={size} color={color} width={1.7}>
      <Rect x={3} y={5} width={18} height={16} rx={3} />
      <Path d="M8 3v4M16 3v4" />
      <Path d="M12 10.2l1.25 2.5 2.75.4-2 1.95.47 2.75L12 16.5l-2.47 1.3.47-2.75-2-1.95 2.75-.4z" />
    </Stroke>
  );
}

export function ChevronDownIcon({ size = 16, color }: IconProps) {
  return (
    <Stroke size={size} color={color} width={2.6}>
      <Path d="m6 9 6 6 6-6" />
    </Stroke>
  );
}

export function BellIcon({ size = 18, color }: IconProps) {
  return (
    <Stroke size={size} color={color} width={2}>
      <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
      <Path d="M10.3 21a2 2 0 0 0 3.4 0" />
    </Stroke>
  );
}

export function SearchIcon({ size = 18, color }: IconProps) {
  return (
    <Stroke size={size} color={color} width={2}>
      <Circle cx={11} cy={11} r={7} />
      <Path d="m20 20-3.5-3.5" />
    </Stroke>
  );
}

export function CalendarIcon({ size = 18, color }: IconProps) {
  return (
    <Stroke size={size} color={color} width={2}>
      <Rect x={3} y={5} width={18} height={16} rx={2} />
      <Path d="M3 10h18M8 3v4M16 3v4" />
    </Stroke>
  );
}

export function CheckIcon({ size = 18, color }: IconProps) {
  return (
    <Stroke size={size} color={color} width={3}>
      <Path d="m5 12 5 5 9-10" />
    </Stroke>
  );
}

export function BackIcon({ size = 20, color }: IconProps) {
  return (
    <Stroke size={size} color={color} width={2.2}>
      <Path d="m15 5-7 7 7 7" />
    </Stroke>
  );
}

export function ShareIcon({ size = 17, color }: IconProps) {
  return (
    <Stroke size={size} color={color} width={2.2}>
      <Path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
    </Stroke>
  );
}

export function ClockIcon({ size = 15, color }: IconProps) {
  return (
    <Stroke size={size} color={color} width={2}>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 7v5l3 2" />
    </Stroke>
  );
}

/** Teléfono con la tarjeta abajo: botón «Pantalla de bloqueo» (`laIc` del prototipo). */
export function LockScreenIcon({ size = 15, color }: IconProps) {
  return (
    <Stroke size={size} color={color} width={2}>
      <Rect x={6.5} y={2.5} width={11} height={19} rx={3} />
      <Path d="M10.8 5.8h2.4" />
      <Rect x={9} y={12.5} width={6} height={4.5} rx={1.2} fill={color} stroke="none" />
    </Stroke>
  );
}
