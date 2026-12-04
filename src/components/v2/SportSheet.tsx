// Hoja «Cambiar de deporte» que abre la primera pestaña de la barra, igual a la
// del prototipo (`.sheet`): en iPhone una hoja de vidrio que flota a 8 de los
// bordes, con esquinas de 32 y asa de 36×5; en Android una hoja de Material 3
// pegada abajo, con esquinas superiores de 28.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { Glass } from '../../ui/v2/Glass';
import type { SportId } from '../../ui/v2/icons';
import { SportFoot, SportRows } from './SportMenu';
import { closeSportSheet, useSportSheetOpen } from '../../navigation/sportSheet';
import { useCurrentSport } from '../../navigation/currentSport';

const IOS = Platform.OS === 'ios';

export function SportSheet({ current: forced }: { current?: SportId }) {
  const v = useV2();
  const selected = useCurrentSport();
  const current = forced ?? selected;
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const open = useSportSheetOpen();

  // La hoja sube al abrir y baja al cerrar; el velo aparece con ella.
  const [mounted, setMounted] = useState(open);
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (open) setMounted(true);
    Animated.timing(anim, {
      toValue: open ? 1 : 0,
      duration: open ? 320 : 220,
      easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !open) setMounted(false);
    });
  }, [open, anim]);

  if (!mounted) return null;

  const body = (
    <>
      <View
        style={[
          IOS ? s.grab : s.grabAndroid,
          { backgroundColor: IOS ? (v.isDark ? 'rgba(255,255,255,0.3)' : 'rgba(17,17,17,0.3)') : withAlpha(v.t2, 0.4) },
        ]}
      />
      <View style={s.head}>
        <Text style={[IOS ? s.title : s.titleAndroid, { color: v.t1 }]}>{t('sports.changeSport')}</Text>
        <Pressable onPress={closeSportSheet} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('sports.closeMenu')}>
          <Glass radius={18} shadow="0px 2px 10px rgba(0,0,0,0.22)" androidColor="transparent" style={s.close}>
            <Text style={[s.closeText, { color: IOS ? v.t1 : v.t2 }]}>✕</Text>
          </Glass>
        </Pressable>
      </View>
      <SportRows current={current} onSelect={closeSportSheet} inSheet />
      <SportFoot onPress={closeSportSheet} inSheet />
    </>
  );

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [520, 0] });

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={closeSportSheet}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: anim }]}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: IOS ? v.scrim : 'rgba(0,0,0,0.32)' }]}
          onPress={closeSportSheet}
          accessibilityRole="button"
          accessibilityLabel={t('sports.closeMenu')}
        />
      </Animated.View>
      <Animated.View style={[IOS ? s.pos : s.posAndroid, { transform: [{ translateY }] }]} pointerEvents="box-none">
        {IOS ? (
          <Glass variant="sheet" radius={32} style={s.sheet}>
            {body}
          </Glass>
        ) : (
          <View
            style={[
              s.sheetAndroid,
              { backgroundColor: v.isDark ? v.card : '#f4f4f4', paddingBottom: 34 + insets.bottom },
            ]}
          >
            {body}
          </View>
        )}
      </Animated.View>
    </Modal>
  );
}

function withAlpha(hex: string, alpha: number): string {
  const n = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${n[0]},${n[1]},${n[2]},${alpha})`;
}

const s = StyleSheet.create({
  pos: { position: 'absolute', left: 8, right: 8, bottom: 8 },
  sheet: { paddingTop: 8, paddingHorizontal: 16, paddingBottom: 26 },
  grab: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, marginBottom: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  title: { fontSize: 16, fontWeight: '800', lineHeight: lh(16), letterSpacing: -0.16 },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 14, lineHeight: lh(14) },

  // Android · Material 3
  posAndroid: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheetAndroid: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16 },
  grabAndroid: { alignSelf: 'center', width: 32, height: 4, borderRadius: 2, marginTop: 14, marginBottom: 12 },
  titleAndroid: { fontSize: 18, fontWeight: '600', lineHeight: lh(18) },
});
