// Cara de un jugador, igual en todos los deportes (`jfPic`, `JSIL` y `.jf` del prototipo):
// círculo sin aro sobre un fondo suave; la foto se mezcla con ese fondo (multiplicar), así da
// igual si llega con cuadro blanco o recortada. Sin foto: silueta propia. Donde el proveedor no
// da ninguna foto (NBA): las iniciales sobre el mismo círculo. En F1 el fondo es el color de la
// escudería. En oscuro el círculo sigue claro, con el brillo un poco abajo.
import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Text } from '../Text';
import { useV2 } from '../../theme/v2';

const BG_LIGHT = '#e6efe8';
const BG_DARK = '#d6dad7';
const SIL = '#b4c0b7';
const INI = '#5c6b61';
/** Fotos de NFL ya medidas: verdadera = foto real, falsa = cartel del proveedor. */
const NFL_REAL = new Map<string, boolean>();

export interface CaraJugadorProps {
  /** Dirección de la foto; vacía o sin cargar → silueta (o iniciales). */
  uri?: string | null;
  /** Foto que va dentro de la app (NBA: las que entrega el dueño). Gana sobre `uri` y las iniciales. */
  source?: number;
  size: number;
  /** Iniciales en lugar de silueta (NBA). */
  initials?: string;
  /** Fondo propio (F1: color de la escudería). */
  bg?: string;
  /** Color de la silueta cuando hay fondo propio. */
  silColor?: string;
  style?: StyleProp<ViewStyle>;
}

export function CaraJugador({ uri, source, size, initials, bg, silColor, style }: CaraJugadorProps) {
  const v = useV2();
  const [failed, setFailed] = useState(false);
  // El proveedor de NFL, cuando no tiene foto, manda un cartel «image not available» (150×150;
  // las fotos reales miden 250×194): hasta saber el tamaño no se pinta, y si es el cartel va la silueta.
  // El tamaño se pide con `Image.getSize` (el de `onLoad` no es fiable en iOS) y se recuerda.
  const nfl = !!uri && uri.includes('/american-football/players/');
  const [real, setReal] = useState<boolean | undefined>(() => (nfl ? NFL_REAL.get(uri!) : true));
  useEffect(() => {
    if (!nfl) { setReal(true); return; }
    const known = NFL_REAL.get(uri!);
    setReal(known);
    if (known !== undefined) return;
    let alive = true;
    Image.getSize(
      uri!,
      (w, h) => { const ok = !(w === h && w <= 150); NFL_REAL.set(uri!, ok); if (alive) setReal(ok); },
      () => { if (alive) setReal(false); },
    );
    return () => { alive = false; };
  }, [uri, nfl]);
  const has = !!uri && !failed && real === true;
  const back = bg ?? (v.isDark ? BG_DARK : BG_LIGHT);
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: back },
        v.isDark && !bg ? { filter: [{ brightness: 0.93 }] } : null,
        style,
      ]}
    >
      {source ? (
        <Image source={source} resizeMode="cover" style={[{ width: size, height: size }, { mixBlendMode: 'multiply' } as object]} />
      ) : has ? (
        <Image
          source={{ uri: uri! }}
          onError={() => setFailed(true)}
          resizeMode="cover"
          style={[{ width: size, height: size }, { mixBlendMode: 'multiply' } as object]}
        />
      ) : initials ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text allowFontScaling={false} style={{ fontSize: Math.round(size * 0.32), fontWeight: '800', color: INI, letterSpacing: 0.3 }}>
            {initials}
          </Text>
        </View>
      ) : (
        <Svg width={size} height={size} viewBox="0 0 40 40">
          <Circle cx={20} cy={15.5} r={7.4} fill={silColor ?? SIL} />
          <Path d="M5 41c.9-9.8 7.2-15 15-15s14.1 5.2 15 15z" fill={silColor ?? SIL} />
        </Svg>
      )}
    </View>
  );
}

/** La silueta común (`JSIL`), sola: la usan las caras de F1 sin foto, del tono de su escudería. */
export function Silueta({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Circle cx={20} cy={15.5} r={7.4} fill={color} />
      <Path d="M5 41c.9-9.8 7.2-15 15-15s14.1 5.2 15 15z" fill={color} />
    </Svg>
  );
}
