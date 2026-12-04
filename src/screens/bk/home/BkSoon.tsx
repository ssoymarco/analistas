// Pantalla provisional «En construcción» para las rutas de básquetbol que aún
// no existen (la registra el inicio para poder abrir partidos y perfiles; la
// pantalla real la reemplaza en su archivo).
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';

export function BkSoon() {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation();
  return (
    <SafeAreaView style={[s.f, { backgroundColor: v.bg }]} edges={['top']}>
      <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={s.back} accessibilityRole="button">
        <Text style={[s.backT, { color: v.t1 }]}>‹</Text>
      </Pressable>
      <View style={s.c}>
        <Text style={s.big}>🏀</Text>
        <Text style={[s.title, { color: v.t1 }]}>{t('bkh.soon')}</Text>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  f: { flex: 1 },
  back: { paddingHorizontal: 16, paddingVertical: 8 },
  backT: { fontSize: 30, lineHeight: 34 },
  c: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80 },
  big: { fontSize: 44, lineHeight: lh(44) },
  title: { fontSize: 17, fontWeight: '700', lineHeight: lh(17), marginTop: 8 },
});
