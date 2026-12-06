// Armazón del campeonato y de los perfiles de Fórmula 1 (`.view` de Motor): la
// barra de arriba con «volver», el título con la bandera y, en los perfiles,
// compartir; debajo, el encabezado que se va con el desplazamiento y las
// pestañas que se quedan pegadas arriba.
import React, { useCallback, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useV2 } from '../../../theme/v2';
import { reportTabBarScroll, useTabBarSpace } from '../../../navigation/tabBar';
import { haptics } from '../../../utils/haptics';
import { SwipeView } from '../../../ui/v2/SwipeView';
import { PTabs } from '../../bk/profiles/parts';

export function F1Shell<K extends string>({
  top, head, tabs, tab, onTab, children, overlay, gap = 10,
}: {
  top: React.ReactNode;
  head: React.ReactNode;
  tabs: { key: K; label: string }[] | null;
  tab: K;
  onTab: (k: K) => void;
  children: React.ReactNode;
  overlay?: React.ReactNode;
  gap?: number;
}) {
  const v = useV2();
  const tabBarSpace = useTabBarSpace();
  const scrollRef = useRef<ScrollView>(null);
  const headH = useRef(0);
  const y = useRef(0);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    reportTabBarScroll(e);
    y.current = e.nativeEvent.contentOffset.y;
  }, []);

  const goTab = (k: K) => {
    haptics.selection();
    onTab(k);
    // Si las pestañas ya estaban pegadas arriba, la nueva empieza desde su inicio.
    if (y.current > headH.current) scrollRef.current?.scrollTo({ y: headH.current, animated: false });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      {top}
      <ScrollView
        ref={scrollRef}
        stickyHeaderIndices={tabs ? [1] : undefined}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentContainerStyle={{ paddingBottom: tabBarSpace }}
      >
        <View onLayout={e => { headH.current = e.nativeEvent.layout.height; }}>{head}</View>
        {tabs ? <PTabs tabs={tabs} value={tab} onChange={goTab} /> : <View />}
        {tabs ? (
          <SwipeView style={[s.pane, { gap }]} keys={tabs.map(x => x.key)} current={tab} onChange={goTab}>{children}</SwipeView>
        ) : (
          <View style={[s.pane, { gap }]}>{children}</View>
        )}
      </ScrollView>
      {overlay}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  pane: { paddingTop: 12, paddingHorizontal: 16, paddingBottom: 30 },
});
