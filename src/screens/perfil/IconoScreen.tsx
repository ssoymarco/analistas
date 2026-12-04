// Ícono de la app (versión 2): copia de la pantalla del prototipo (ap.js
// `icon()`). Los 13 íconos de siempre; quien no es Titular los ve con candado
// y al tocarlos va a Hazte Titular. El cambio lo hace el módulo nativo
// (appIcons.ts); el teléfono avisa con su propio mensaje.
import React, { useCallback } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { useTabBarScrollProps } from '../../navigation/tabBar';
import type { PerfilStackParamList } from '../../navigation/AppNavigator';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { haptics } from '../../utils/haptics';
import { Appr, IconPic, TickIcon, TopBar, ps } from './parts';
import { APP_ICONS, appIconOf, applyAppIcon, useAppIcon } from './appIcons';

export function IconoScreen() {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PerfilStackParamList>>();
  const tabBarScroll = useTabBarScrollProps();
  const { isProUser } = useSubscription();
  const current = useAppIcon();
  const sel = isProUser ? current : 'DEFAULT';
  const preview = appIconOf(sel);

  const goTitular = useCallback(() => navigation.navigate('HazteTitular', { source: 'icon' }), [navigation]);
  const pick = useCallback(
    (key: string) => {
      if (key === current) return;
      if (applyAppIcon(key)) haptics.success();
    },
    [current],
  );

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: v.bg }]} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      <TopBar title={t('pfx.appIcon')} onBack={() => navigation.goBack()} />
      <ScrollView {...tabBarScroll} style={s.scroll} contentContainerStyle={ps.pane} showsVerticalScrollIndicator={false}>
        <View style={s.apiv}>
          <View style={s.hs}>
            <IconPic source={preview.source} size={76} shadow="0px 8px 20px rgba(0,0,0,0.28)" />
            <Text style={[s.hsT, { color: v.t1 }]}>Analistas</Text>
          </View>
          <Text style={[s.apivP, { color: v.t3 }]}>{t('pfx.iconPreview')}</Text>
        </View>

        {!isProUser && <Appr title={t('pfx.iconLockTitle')} sub={t('pfx.iconLockSub')} cta={t('pfx.seePlans')} onPress={goTitular} />}

        <View style={s.apig} accessibilityRole="radiogroup" accessibilityLabel={t('pfx.appIcon')}>
          {APP_ICONS.map(ic => {
            const on = ic.key === sel;
            const lock = !isProUser && ic.key !== 'DEFAULT';
            return (
              <Pressable
                key={ic.key}
                onPress={() => (lock ? goTitular() : pick(ic.key))}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={ic.label}
                style={({ pressed }) => [s.cell, { backgroundColor: v.card, borderColor: on ? v.emerald : 'transparent' }, pressed && { opacity: 0.8 }]}
              >
                <IconPic source={ic.source} size={68} style={lock && { opacity: 0.72 }} />
                <Text numberOfLines={1} style={[s.cellT, { color: on ? v.t1 : v.t2 }, on && { fontWeight: '800' }]}>{ic.label}</Text>
                {on ? (
                  <View style={[s.em, { backgroundColor: v.emerald }]}>
                    <TickIcon size={12} color="#04130c" width={3.2} />
                  </View>
                ) : lock ? (
                  <View style={[s.em, { backgroundColor: v.elev }]}>
                    <Text style={s.emL}>🔒</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <Text style={[s.cap, { color: v.t3 }]}>{Platform.OS === 'android' ? t('appIcon.androidNote') : t('pfx.iconNote')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flex: 1 },

  apiv: { alignItems: 'center', gap: 8, paddingTop: 10, paddingBottom: 18 },
  hs: { alignItems: 'center', gap: 7, paddingTop: 22, paddingHorizontal: 34, paddingBottom: 14, borderRadius: 24 },
  hsT: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  apivP: { fontSize: 12.5, lineHeight: lh(12.5) },

  apig: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  cell: {
    width: '31.5%',
    alignItems: 'center',
    gap: 8,
    paddingTop: 14,
    paddingHorizontal: 4,
    paddingBottom: 11,
    borderRadius: 16,
    borderWidth: 2,
  },
  cellT: { fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
  em: { position: 'absolute', top: 7, right: 7, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  emL: { fontSize: 10, lineHeight: lh(10) },

  cap: { fontSize: 11, lineHeight: lh(11), textAlign: 'center', marginTop: 14, paddingHorizontal: 4 },
});
