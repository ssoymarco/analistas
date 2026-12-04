// Hoja «😈 Modo Rival» de un piloto o una escudería de Fórmula 1: la misma hoja que
// la de fútbol y la NFL (`sheet()` con `rv:` en el prototipo) con los avisos de
// Motor (`RVA.d` y `RVA.t`): cuando abandona, cuando termina fuera de los puntos
// y cuando cae en la Q1 (piloto); cuando abandona uno de sus autos y cuando no
// suma puntos (escudería). Los textos comunes son los de fútbol (`tx.rival.*`).
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Glass } from '../../../ui/v2/Glass';

const IOS = Platform.OS === 'ios';
const ROWS = {
  d: [['💥', 'out'], ['📉', 'noPts'], ['🐢', 'q1']],
  t: [['💥', 'out'], ['📉', 'noPts']],
} as const;

export function F1RivalSheet({
  visible,
  onClose,
  onActivate,
  kind,
  name,
  icon,
  following,
}: {
  visible: boolean;
  onClose: () => void;
  onActivate: () => void;
  kind: 'd' | 't';
  name: string;
  /** La cara del piloto (38) o el escudo de la escudería (36). */
  icon: React.ReactNode;
  /** Lo sigue: al activarlo se deja de seguir. */
  following: boolean;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  // La hoja sube al abrir y baja al cerrar; el velo aparece con ella.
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

  const body = (
    <>
      <View
        style={[
          IOS ? s.grab : s.grabAndroid,
          { backgroundColor: IOS ? (v.isDark ? 'rgba(255,255,255,0.3)' : 'rgba(17,17,17,0.3)') : v.t3 },
        ]}
      />
      <View style={s.head}>
        <Text style={[IOS ? s.title : s.titleAndroid, { color: v.t1 }]}>{t('tx.rival.title')}</Text>
        <Pressable onPress={onClose} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('tx.rival.close')}>
          <Glass radius={18} shadow="0px 2px 10px rgba(0,0,0,0.22)" androidColor="transparent" style={s.close}>
            <Text style={[s.closeText, { color: IOS ? v.t1 : v.t2 }]}>✕</Text>
          </Glass>
        </Pressable>
      </View>
      <View style={s.rvh}>
        <View style={s.rvi}>{icon}</View>
        <View style={s.rvTx}>
          <Text numberOfLines={1} style={[s.rvName, { color: v.t1 }]}>{name}</Text>
          <Text style={[s.rvSmall, { color: v.t3 }]}>{t('tx.rival.mark')}</Text>
        </View>
      </View>
      <Text style={[s.cap, { color: v.t3, marginTop: 2, marginBottom: 10 }]}>{t(`f1p.rival.intro_${kind}`)}</Text>
      {following && (
        <View style={[s.note, { backgroundColor: v.surface, borderColor: v.border }]}>
          <Text style={[s.noteText, { color: v.t3 }]}>
            <Text style={{ color: v.t2, fontWeight: '700' }}>{t('tx.rival.followingStrong')} </Text>
            {t('tx.rival.following')}
          </Text>
        </View>
      )}
      <View style={[s.sec, { backgroundColor: v.card }]}>
        {ROWS[kind].map(([e, k], i) => (
          <View key={k} style={[s.row, i < ROWS[kind].length - 1 && { borderBottomWidth: 1, borderBottomColor: v.border }]}>
            <Text allowFontScaling={false} style={s.rowE}>{e}</Text>
            <View style={s.rowTx}>
              <Text style={[s.rowB, { color: v.t1 }]}>{t(`f1p.rival.${kind}_${k}`)}</Text>
              <Text style={[s.rowSmall, { color: v.t3 }]}>{t(`f1p.rival.${kind}_${k}Sub`)}</Text>
            </View>
          </View>
        ))}
      </View>
      <Text style={[s.cap, { color: v.t3, marginTop: 10 }]}>{t('tx.rival.foot')}</Text>
      <Pressable onPress={onActivate} accessibilityRole="button" style={[s.cta, { backgroundColor: v.brand }]}>
        <Text style={[s.ctaText, { color: v.onBrand }]}>{t('tx.rival.cta')}</Text>
      </Pressable>
    </>
  );

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [640, 0] });

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: anim }]}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: IOS ? v.scrim : 'rgba(0,0,0,0.32)' }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('tx.rival.close')}
        />
      </Animated.View>
      <Animated.View style={[IOS ? s.pos : s.posAndroid, { transform: [{ translateY }], pointerEvents: 'box-none' }]}>
        {IOS ? (
          <Glass variant="sheet" radius={32} style={s.sheet}>
            {body}
          </Glass>
        ) : (
          <View style={[s.sheetAndroid, { backgroundColor: v.isDark ? v.card : '#f4f4f4', paddingBottom: 34 + insets.bottom }]}>
            {body}
          </View>
        )}
      </Animated.View>
    </Modal>
  );
}

const s = StyleSheet.create({
  pos: { position: 'absolute', left: 8, right: 8, bottom: 8 },
  sheet: { paddingTop: 8, paddingHorizontal: 16, paddingBottom: 26 },
  grab: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, marginBottom: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  title: { fontSize: 16, fontWeight: '800', lineHeight: lh(16), letterSpacing: -0.16 },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 14, lineHeight: lh(14) },

  rvh: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 2, paddingBottom: 8 },
  rvi: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  rvTx: { flex: 1, minWidth: 0 },
  rvName: { fontSize: 16, fontWeight: '800', lineHeight: lh(16) },
  rvSmall: { fontSize: 11.5, lineHeight: lh(11.5) },
  cap: { fontSize: 11, lineHeight: lh(11) },
  note: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 11, marginBottom: 10 },
  noteText: { fontSize: 11.5, lineHeight: lh(11.5) },
  sec: { borderRadius: 12, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 16 },
  rowE: { fontSize: 17, lineHeight: lh(17) },
  rowTx: { flex: 1, minWidth: 0 },
  rowB: { fontSize: 14.5, fontWeight: '700', lineHeight: lh(14.5) },
  rowSmall: { fontSize: 11.5, lineHeight: lh(11.5) },
  cta: { alignItems: 'center', justifyContent: 'center', borderRadius: 12, padding: 12, marginTop: 12 },
  ctaText: { fontSize: 14, fontWeight: '800', lineHeight: lh(14) },

  // Android · Material 3
  posAndroid: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheetAndroid: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16 },
  grabAndroid: { alignSelf: 'center', width: 32, height: 4, borderRadius: 2, marginTop: 14, marginBottom: 12, opacity: 0.4 },
  titleAndroid: { fontSize: 18, fontWeight: '600', lineHeight: lh(18) },
});
