// Etiqueta «En vivo» (`.fblv` del prototipo): junto al título de un bloque o al
// inicio de una nota.
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { useV2 } from '../../../../theme/v2';

export function LiveTag({ upper, style }: { /** En el título de un bloque va en mayúsculas, como el título. */ upper?: boolean; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <View style={[s.tag, { backgroundColor: v.liveDim }, style]}>
      <Text style={[s.text, { color: v.live }, upper && { textTransform: 'uppercase' }]}>{t('matchTabs.live')}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  tag: { paddingVertical: 2, paddingHorizontal: 6, borderRadius: 6 },
  text: { fontSize: 9.5, fontWeight: '800', lineHeight: 13, letterSpacing: 0.57 },
});
