// Hoja de Motor (`.sheet` del prototipo), la misma de «Cambiar de deporte»: en
// iPhone una hoja de vidrio que flota a 8 de los bordes con esquinas de 32; en
// Android una hoja de Material 3 pegada abajo. Título, ✕ y el contenido, que
// se desplaza cuando no cabe (hasta el 86 % de la pantalla).
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Glass } from '../../../ui/v2/Glass';

const IOS = Platform.OS === 'ios';

export function F1Sheet({ visible, title, onClose, children, scroll = true }: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** false: el contenido maneja sus propios toques (el trazado que se acerca). */
  scroll?: boolean;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  const [mounted, setMounted] = useState(visible);
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (visible) setMounted(true);
    Animated.timing(anim, {
      toValue: visible ? 1 : 0,
      duration: visible ? 320 : 220,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible, anim]);

  if (!mounted) return null;

  const maxH = height * 0.86 - (IOS ? 8 : 0);
  const head = (
    <>
      <View
        style={[
          IOS ? s.grab : s.grabAndroid,
          { backgroundColor: IOS ? (v.isDark ? 'rgba(255,255,255,0.3)' : 'rgba(17,17,17,0.3)') : alphaHex(v.t2, 0.4) },
        ]}
      />
      <View style={s.head}>
        <Text numberOfLines={1} style={[IOS ? s.title : s.titleAndroid, { color: v.t1 }]}>{title}</Text>
        <Pressable onPress={onClose} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('f1h.close')}>
          <Glass radius={18} shadow="0px 2px 10px rgba(0,0,0,0.22)" androidColor="transparent" style={s.close}>
            <Text style={[s.closeText, { color: IOS ? v.t1 : v.t2 }]}>✕</Text>
          </Glass>
        </Pressable>
      </View>
    </>
  );
  const content = scroll ? (
    <ScrollView style={{ flexGrow: 0 }} showsVerticalScrollIndicator={false} bounces={false}>{children}</ScrollView>
  ) : children;

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [Math.min(maxH, 700), 0] });

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: anim }]}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: IOS ? v.scrim : 'rgba(0,0,0,0.32)' }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('f1h.close')}
        />
      </Animated.View>
      <Animated.View style={[IOS ? s.pos : s.posAndroid, { transform: [{ translateY }] }]} pointerEvents="box-none">
        {IOS ? (
          <Glass variant="sheet" radius={32} style={[s.sheet, { maxHeight: maxH }]}>
            {head}
            {content}
          </Glass>
        ) : (
          <View style={[s.sheetAndroid, { maxHeight: maxH, backgroundColor: v.isDark ? v.card : '#f4f4f4', paddingBottom: 34 + insets.bottom }]}>
            {head}
            {content}
          </View>
        )}
      </Animated.View>
    </Modal>
  );
}

function alphaHex(hex: string, a: number): string {
  const n = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${n[0]},${n[1]},${n[2]},${a})`;
}

const s = StyleSheet.create({
  pos: { position: 'absolute', left: 8, right: 8, bottom: 8 },
  sheet: { paddingTop: 8, paddingHorizontal: 16, paddingBottom: 26 },
  grab: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, marginBottom: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  title: { flexShrink: 1, fontSize: 16, fontWeight: '800', lineHeight: lh(16), letterSpacing: -0.16 },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 14, lineHeight: lh(14) },
  posAndroid: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheetAndroid: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16 },
  grabAndroid: { alignSelf: 'center', width: 32, height: 4, borderRadius: 2, marginTop: 14, marginBottom: 12 },
  titleAndroid: { flexShrink: 1, fontSize: 18, fontWeight: '600', lineHeight: lh(18) },
});
