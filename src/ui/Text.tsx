// Texto de la app con la letra de la versión 2.
//
// Son el `Text` y el `TextInput` de React Native con Geist por defecto. Todas
// las pantallas los importan de aquí en lugar de 'react-native': así la letra
// se cambia en un solo lugar. El estilo de quien los usa manda: si pide otra
// familia (por ejemplo las cifras condensadas de un marcador), se respeta.
import React from 'react';
import {
  Animated,
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import { fonts } from '../theme/fonts';

const base = StyleSheet.create({
  text: { fontFamily: fonts.text },
});

export const Text = React.forwardRef<RNText, TextProps>(function Text({ style, ...rest }, ref) {
  return <RNText ref={ref} {...rest} style={[base.text, style]} />;
});

export const TextInput = React.forwardRef<RNTextInput, TextInputProps>(function TextInput(
  { style, ...rest },
  ref,
) {
  return <RNTextInput ref={ref} {...rest} style={[base.text, style]} />;
});

/** Sustituye a `Animated.Text`. */
export const AnimatedText = Animated.createAnimatedComponent(Text);

// Los mismos nombres sirven como tipo (por ejemplo en `useRef<TextInput>`).
export type Text = RNText;
export type TextInput = RNTextInput;

export type { TextProps, TextInputProps };
