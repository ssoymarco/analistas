// Hojas del Gran Premio, iguales a las del prototipo (`sheet()`): la misma
// hoja de vidrio de la app (como la de Modo Rival), con título y ✕.
//   F1Sheet    el marco (sube al abrir, baja al cerrar)
//   PickBody   «Seguir pilotos y escuderías» (`pick`)
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { Glass } from '../../../../ui/v2/Glass';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import type { GpCtx } from '../ctx';
import { Dv, Tk } from './Atoms';

const IOS = Platform.OS === 'ios';

export function F1Sheet({
  visible,
  onClose,
  title,
  closeLabel,
  scroll,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  /** El contenido se desplaza (listas largas). */
  scroll?: boolean;
  children: React.ReactNode;
}) {
  const v = useV2();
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
    }).start(({ finished }) => { if (finished && !visible) setMounted(false); });
  }, [visible, anim]);
  if (!mounted) return null;

  const maxBody = height * 0.86 - 90;
  const body = (
    <>
      <View style={[IOS ? s.grab : s.grabAndroid, { backgroundColor: IOS ? (v.isDark ? 'rgba(255,255,255,0.3)' : 'rgba(17,17,17,0.3)') : v.t3 }]} />
      <View style={s.head}>
        <Text numberOfLines={1} style={[IOS ? s.title : s.titleAndroid, { color: v.t1 }]}>{title}</Text>
        <Pressable onPress={onClose} hitSlop={6} accessibilityRole="button" accessibilityLabel={closeLabel}>
          <Glass radius={18} shadow="0px 2px 10px rgba(0,0,0,0.22)" androidColor="transparent" style={s.close}>
            <Text style={[s.closeText, { color: IOS ? v.t1 : v.t2 }]}>✕</Text>
          </Glass>
        </Pressable>
      </View>
      {scroll ? <ScrollView style={{ maxHeight: maxBody }} showsVerticalScrollIndicator={false}>{children}</ScrollView> : children}
    </>
  );
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: anim }]}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: IOS ? v.scrim : 'rgba(0,0,0,0.32)' }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
        />
      </Animated.View>
      <Animated.View style={[IOS ? s.pos : s.posAndroid, { transform: [{ translateY }], pointerEvents: 'box-none' }]}>
        {IOS ? (
          <Glass variant="sheet" radius={32} style={s.sheet}>{body}</Glass>
        ) : (
          <View style={[s.sheetAndroid, { backgroundColor: v.isDark ? v.card : '#f4f4f4', paddingBottom: 34 + insets.bottom }]}>{body}</View>
        )}
      </Animated.View>
    </Modal>
  );
}

/** «Seguir pilotos y escuderías»: la lista del campeonato con un botón Seguir en cada uno. */
export function PickBody({
  c,
  isFollowing,
  toggle,
}: {
  c: GpCtx;
  isFollowing: (kind: 'd' | 't', id: string) => boolean;
  toggle: (kind: 'd' | 't', id: string) => void;
}) {
  const v = useV2();
  const { t, table: tb, book } = c;
  const [kind, setKind] = useState<'d' | 't'>('d');
  // El orden se fija al abrir (o al cambiar de lista): los que sigues, arriba.
  const [order, setOrder] = useState<string[]>([]);
  useEffect(() => {
    const ids = kind === 'd' ? tb.d.filter(e => e.t).map(e => e.id) : tb.t.map(e => e.id);
    setOrder(kind === 'd' ? [...ids].sort((x, y) => Number(isFollowing('d', y)) - Number(isFollowing('d', x))) : ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, tb]);
  const fbtn = (on: boolean, onPress: () => void, name: string) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${on ? t('f1g.following') : t('f1g.follow')} ${name}`}
      style={[s.fbtn, on ? { backgroundColor: v.emeraldDim, borderColor: 'transparent' } : { borderColor: v.isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.2)' }]}
    >
      <Text style={[s.fbtnText, { color: on ? v.emerald : v.t1 }]}>{on ? t('f1g.following') : t('f1g.follow')}</Text>
    </Pressable>
  );
  return (
    <>
      <View style={[s.tseg, { backgroundColor: v.surface }]} accessibilityRole="tablist">
        {(['d', 't'] as const).map(k => {
          const on = kind === k;
          return (
            <Pressable key={k} onPress={() => setKind(k)} accessibilityRole="tab" accessibilityState={{ selected: on }}
              style={[s.tsegBtn, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}>
              <Text style={[s.tsegText, { color: on ? v.t1 : v.t3 }]}>{k === 'd' ? t('f1g.drivers') : t('f1g.teams')}</Text>
            </Pressable>
          );
        })}
      </View>
      {order.map((id, i) => {
        if (kind === 'd') {
          const e = tb.d.find(x => x.id === id);
          if (!e) return null;
          const dr = book.driver(id);
          return (
            <View key={id} style={[s.swr, i > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }]}>
              <Dv driver={dr} color={book.color(e.t)} />
              <View style={s.tx}>
                <Text numberOfLines={1} style={[s.txB, { color: v.t1 }]}>{dr.n}</Text>
                <View style={s.txSmall}>
                  <Tk color={book.color(e.t)} />
                  <Text numberOfLines={1} style={[s.txSmallText, { color: v.t3 }]}>{`${book.team(e.t)?.n ?? '—'} · ${c.ord(e.pos)}, ${e.pts} ${t('f1g.pts')}`}</Text>
                </View>
              </View>
              {fbtn(isFollowing('d', id), () => toggle('d', id), dr.n)}
            </View>
          );
        }
        const e = tb.t.find(x => x.id === id);
        if (!e) return null;
        const tm = book.team(id);
        return (
          <View key={id} style={[s.swr, i > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }]}>
            <View style={s.lg2}><TeamLogo logo={tm?.logo ?? undefined} size={30} /></View>
            <View style={s.tx}>
              <Text numberOfLines={1} style={[s.txB, { color: v.t1 }]}>{tm?.n ?? id}</Text>
              <Text numberOfLines={1} style={[s.txSmallText, { color: v.t3 }]}>{t('f1g.mineTeam', { pos: c.ord(e.pos), pts: e.pts })}</Text>
            </View>
            {fbtn(isFollowing('t', id), () => toggle('t', id), tm?.n ?? id)}
          </View>
        );
      })}
      <View style={[s.note, { backgroundColor: v.surface, borderColor: v.border }]}>
        <Text style={[s.noteText, { color: v.t3 }]}>
          {t('f1g.pickNoteA')}
          <Text style={{ color: v.t2, fontWeight: '700' }}>{t('f1g.pickNoteAll')}</Text>
          {t('f1g.pickNoteB')}
        </Text>
      </View>
    </>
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
  posAndroid: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheetAndroid: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16 },
  grabAndroid: { alignSelf: 'center', width: 32, height: 4, borderRadius: 2, marginTop: 14, marginBottom: 12, opacity: 0.4 },
  titleAndroid: { flexShrink: 1, fontSize: 18, fontWeight: '600', lineHeight: lh(18) },

  tseg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12, marginBottom: 6 },
  tsegBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8, borderRadius: 9 },
  tsegText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  swr: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  lg2: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  tx: { flex: 1, minWidth: 0 },
  txB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  txSmall: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  txSmallText: { fontSize: 11.5, lineHeight: 15.5, flexShrink: 1 },
  fbtn: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1.5 },
  fbtnText: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  note: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 11, marginTop: 10 },
  noteText: { fontSize: 11.5, lineHeight: lh(11.5) },
});
