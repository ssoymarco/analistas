// Barra de Analistas que lleva la imagen compartida de la alineación, arriba y
// abajo de la cancha. Solo aparece en la imagen, no en la pantalla.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';

export function ShareBanner() {
  return (
    <View style={s.bar}>
      <View style={s.mark}>
        <Text allowFontScaling={false} style={s.markText}>A</Text>
      </View>
      <View>
        <Text allowFontScaling={false} style={s.title}>ANALISTAS APP</Text>
        <Text allowFontScaling={false} style={s.sub}>analistasapp.com · DESCARGA YA</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bar: { height: 40, backgroundColor: '#3b82f6', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  mark: { width: 24, height: 24, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  markText: { fontSize: 13, fontWeight: '900', color: '#fff', includeFontPadding: false },
  title: { fontSize: 13, fontWeight: '800', color: '#fff', letterSpacing: 0.6, lineHeight: 16 },
  sub: { fontSize: 9, fontWeight: '600', color: 'rgba(255,255,255,0.78)', letterSpacing: 0.4, lineHeight: 12 },
});
