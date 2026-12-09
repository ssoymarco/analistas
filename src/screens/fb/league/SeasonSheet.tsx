// Hoja «Temporadas» (`SEAS.list` del prototipo, clases `.seal`, `.sear`, `.seav`):
// la temporada actual primero, marcada «En curso», y las anteriores debajo. La
// elegida lleva fondo azul tenue y palomita. El marco es el de las hojas de la
// versión 2: en iPhone, de vidrio y flotando a 8 de los bordes; en Android,
// Material 3 pegada abajo.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Glass } from '../../../ui/Glass';
import type { AvailableSeason } from '../../../services/football/leagueData';
import { withAlpha } from './SeasonPill';

const IOS = Platform.OS === 'ios';

export function SeasonSheet({ visible, title, seasons, selectedId, onSelect, onClose, subs, cap }: {
  visible: boolean;
  title: string;
  seasons: AvailableSeason[];
  selectedId: number | null;
  onSelect: (seasonId: number) => void;
  onClose: () => void;
  /** Lo que va a la derecha de cada temporada (`.sear .ch`: el campeón), por id. Sin `subs`, nada. */
  subs?: Record<number, React.ReactNode>;
  /** Nota al pie propia del deporte; sin ella, la de las ligas. */
  cap?: string;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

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
    }).start(({ finished }) => { if (finished && !visible) setMounted(false); });
  }, [visible, anim]);

  if (!mounted) return null;

  // Las que aún no empiezan no se pueden abrir.
  const list = seasons.filter(x => !x.pending || x.id === selectedId);
  const onBg = v.isDark ? 'rgba(96,165,250,0.12)' : withAlpha(v.accent, 0.12);

  const body = (
    <>
      <View
        style={[
          IOS ? s.grab : s.grabAndroid,
          { backgroundColor: IOS ? (v.isDark ? 'rgba(255,255,255,0.3)' : 'rgba(17,17,17,0.3)') : withAlpha(v.t2, 0.4) },
        ]}
      />
      <View style={s.head}>
        <Text numberOfLines={1} style={[IOS ? s.title : s.titleAndroid, { color: v.t1 }]}>{title}</Text>
        <Pressable onPress={onClose} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('lx.closeSheet')}>
          <Glass radius={18} shadow="0px 2px 10px rgba(0,0,0,0.22)" androidColor="transparent" style={s.close}>
            <Text style={[s.closeText, { color: IOS ? v.t1 : v.t2 }]}>✕</Text>
          </Glass>
        </Pressable>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
        <View style={s.seal} accessibilityRole="list">
          {list.map((x, i) => {
            const on = x.id === selectedId;
            const prevOn = i > 0 && list[i - 1].id === selectedId;
            return (
              <Pressable
                key={x.id}
                onPress={() => onSelect(x.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[
                  s.sear,
                  on && { backgroundColor: onBg },
                  i > 0 && !on && !prevOn && { boxShadow: `0px -1px 0px 0px ${v.border}` },
                ]}
              >
                <View style={s.tx}>
                  <Text numberOfLines={1} style={[s.txName, { color: v.t1 }]}>{x.name}</Text>
                  {x.current && (
                    <View style={s.seav}>
                      <View style={[s.seavDot, { backgroundColor: v.emerald }]} />
                      <Text style={[s.seavText, { color: v.emerald }]}>{t('lx.inProgress')}</Text>
                    </View>
                  )}
                </View>
                {!!subs && (
                  <View style={subs[x.id] ? s.ch : s.chEmpty}>{subs[x.id]}</View>
                )}
                <Text style={[s.ck, { color: v.accent }]}>{on ? '✓' : ''}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[s.cap, { color: v.t3 }]}>{cap ?? t('lx.seasonsCap')}</Text>
      </ScrollView>
    </>
  );

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [520, 0] });
  // `.sheet { max-height: 86% }` del prototipo (en iPhone, 86 % menos los 8 de margen); decisión del dueño, 6-dic-2026.
  const maxHeight = Math.min(height * 0.86 - (IOS ? 8 : 0), height - insets.top - (IOS ? 66 : 48));

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: anim }]}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: IOS ? v.scrim : 'rgba(0,0,0,0.32)' }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('lx.closeSheet')}
        />
      </Animated.View>
      <Animated.View style={[IOS ? s.pos : s.posAndroid, { transform: [{ translateY }] }]} pointerEvents="box-none">
        {IOS ? (
          <Glass variant="sheet" radius={32} style={[s.sheet, { maxHeight }]}>
            {body}
          </Glass>
        ) : (
          <View style={[s.sheetAndroid, { maxHeight, backgroundColor: v.isDark ? v.card : '#f4f4f4', paddingBottom: 34 + insets.bottom }]}>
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
  title: { flexShrink: 1, fontSize: 16, fontWeight: '800', lineHeight: lh(16), letterSpacing: -0.16 },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 14, lineHeight: lh(14) },

  // Lista (`.seal`)
  seal: { marginTop: 2, marginHorizontal: -4 },
  sear: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 12 },
  tx: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  txName: { fontSize: 14.5, fontWeight: '700', lineHeight: 21.025 },
  seav: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  seavDot: { width: 6, height: 6, borderRadius: 3 },
  seavText: { fontSize: 10.5, fontWeight: '800', lineHeight: 15.225, letterSpacing: 0.525, textTransform: 'uppercase' },
  ch: { width: 176, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 5 },
  chEmpty: { width: 0 },
  ck: { width: 18, fontSize: 14, fontWeight: '800', lineHeight: 20.3, textAlign: 'center' },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 6 },

  // Android · Material 3
  posAndroid: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheetAndroid: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16 },
  grabAndroid: { alignSelf: 'center', width: 32, height: 4, borderRadius: 2, marginTop: 14, marginBottom: 12 },
  titleAndroid: { flexShrink: 1, fontSize: 18, fontWeight: '600', lineHeight: lh(18) },
});
