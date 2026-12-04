// Botón flotante «↩ Hoy», común a todos los deportes, igual al del prototipo
// (`.gotoday`): aparece al alejarse tres días o más de hoy. En iPhone es de
// vidrio verde; en Android, verde sólido.
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { useTabBarSpace } from '../../navigation/tabBar';

/** Días de distancia desde hoy a partir de los cuales aparece el botón. */
export const GO_TODAY_MIN_DAYS = 3;

export function GoTodayButton({ onPress }: { onPress: () => void }) {
  const v = useV2();
  const { t } = useTranslation();
  const tabBarSpace = useTabBarSpace();
  const ios = Platform.OS === 'ios';
  // El verde del tema al 74 % (oscuro) u 86 % (claro), como `color-mix` en el prototipo.
  const tint = v.isDark ? 'rgba(52,211,153,0.74)' : 'rgba(5,150,105,0.86)';

  return (
    <View pointerEvents="box-none" style={[s.wrap, { bottom: Math.max(tabBarSpace, 24) }]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t('dates.goToToday')}
        style={({ pressed }) => [
          s.btn,
          ios
            ? { boxShadow: '0px 6px 18px rgba(0,0,0,0.35)' }
            : { backgroundColor: v.emerald, boxShadow: '0px 4px 8px rgba(0,0,0,0.3)' },
          pressed && { opacity: 0.85 },
        ]}
      >
        {ios && (
          <View style={s.clip} pointerEvents="none">
            <BlurView intensity={70} tint={v.isDark ? 'dark' : 'systemUltraThinMaterialLight'} style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />
          </View>
        )}
        <Text style={s.text}>{t('dates.goToTodayCal')}</Text>
        {ios && (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              s.edge,
              { boxShadow: 'inset 0px 0px 0px 1px rgba(255,255,255,0.22), inset 0px 1px 0px 0px rgba(255,255,255,0.42)' },
            ]}
          />
        )}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  btn: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 18 },
  clip: { ...StyleSheet.absoluteFillObject, borderRadius: 18, overflow: 'hidden' },
  edge: { borderRadius: 18 },
  text: { fontSize: 12, fontWeight: '700', lineHeight: lh(12), letterSpacing: -0.2, color: '#ffffff' },
});
