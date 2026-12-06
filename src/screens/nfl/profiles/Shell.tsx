// Armazón común de los tres perfiles de la NFL (`.view` del módulo NFL): barra
// de arriba con «volver» y, al bajar, el nombre en chico con su escudo o el balón (`.mini`),
// el encabezado que se va con el desplazamiento y las pestañas que se quedan
// pegadas arriba. El prototipo no pone botón a la derecha: queda el hueco.
import React, { useCallback, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { useV2 } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { RoundButton } from '../../../ui/v2/RoundButton';
import { BackIcon } from '../../../ui/v2/icons';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { reportTabBarScroll, useTabBarSpace } from '../../../navigation/tabBar';
import { haptics } from '../../../utils/haptics';
import { SwipeView } from '../../../ui/v2/SwipeView';
import { PTabs } from '../../bk/profiles/parts';

/** Desde cuánto desplazamiento aparece el nombre chico arriba (`top.compact`). */
const COMPACT_AT = 150;

export function Shell<K extends string>({
  miniLogo, miniIcon, miniName, hero, tabs, tab, onTab, children, overlay,
}: {
  miniLogo?: string;
  /** En lugar del escudo (el balón de la liga). */
  miniIcon?: React.ReactNode;
  miniName: string;
  hero: React.ReactNode;
  tabs: { key: K; label: string }[] | null;
  tab: K;
  onTab: (k: K) => void;
  children: React.ReactNode;
  overlay?: React.ReactNode;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const tabBarSpace = useTabBarSpace();
  const scrollRef = useRef<ScrollView>(null);
  const heroH = useRef(0);
  const y = useRef(0);
  const [compact, setCompact] = useState(false);
  const compactRef = useRef(false);
  const anim = useRef(new Animated.Value(0)).current;

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    reportTabBarScroll(e);
    y.current = e.nativeEvent.contentOffset.y;
    const c = y.current > COMPACT_AT;
    if (c === compactRef.current) return;
    compactRef.current = c;
    setCompact(c);
    Animated.timing(anim, { toValue: c ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [anim]);

  const goTab = (k: K) => {
    haptics.selection();
    onTab(k);
    // Si las pestañas ya estaban pegadas arriba, la nueva empieza desde su inicio.
    if (y.current > heroH.current) scrollRef.current?.scrollTo({ y: heroH.current, animated: false });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      <View style={s.top}>
        <RoundButton size={36} onPress={() => navigation.goBack()} accessibilityLabel={t('nflp.back')}>
          {c => <BackIcon size={20} color={c} />}
        </RoundButton>
        <View style={[s.tt, { pointerEvents: 'none' }]} accessibilityElementsHidden={!compact}>
          <Animated.View
            style={[
              s.mini,
              { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [7, 0] }) }] },
            ]}
          >
            {miniIcon ?? (!!miniLogo && <TeamLogo logo={miniLogo} size={24} />)}
            <Text numberOfLines={1} allowFontScaling={false} style={[s.miniB, { color: v.t1 }]}>{miniName}</Text>
          </Animated.View>
        </View>
        <View style={s.ib} />
      </View>

      <ScrollView
        ref={scrollRef}
        stickyHeaderIndices={tabs ? [1] : undefined}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentContainerStyle={{ paddingBottom: tabBarSpace }}
      >
        <View style={s.phero} onLayout={e => { heroH.current = e.nativeEvent.layout.height; }}>{hero}</View>
        {tabs ? <PTabs tabs={tabs} value={tab} onChange={goTab} /> : <View />}
        {tabs ? (
          <SwipeView style={s.pane} keys={tabs.map(x => x.key)} current={tab} onChange={goTab}>{children}</SwipeView>
        ) : (
          <View style={s.pane}>{children}</View>
        )}
      </ScrollView>
      {overlay}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 8 },
  tt: { flex: 1, minWidth: 0, height: 36 },
  mini: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  miniB: { ...scoreFont(15, '800'), lineHeight: 18, flexShrink: 1 },
  ib: { width: 36, height: 36 },
  phero: { alignItems: 'center', gap: 6, paddingTop: 4, paddingHorizontal: 16, paddingBottom: 16 },
  pane: { gap: 10, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 30 },
});
