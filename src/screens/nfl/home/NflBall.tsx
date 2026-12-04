// El balón de la NFL que el prototipo usa como logotipo de la liga (`LGI` de
// nfl.js): el proveedor no tiene logotipo de la liga. Va en verde junto a
// «NFL · Temporada regular» y en el título del partido.
import React from 'react';
import Svg, { Path } from 'react-native-svg';

export function NflBall({ size = 16, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 20c-1-7 5-16 16-16 1 7-5 16-16 16z" />
      <Path d="m9 15 6-6M10.5 11.5l2 2M12.5 9.5l2 2" />
    </Svg>
  );
}
