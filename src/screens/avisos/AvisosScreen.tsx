// Notificaciones (`notif()` del prototipo). Una sola ruta, `NotificationSettings`:
//   - sin parámetros (desde Perfil o desde la campana de Favoritos), el índice
//     «Notificaciones»: qué es esto, el interruptor general y un renglón por
//     deporte con lo que tiene encendido;
//   - con `{ sport: 'fb' }` (la campana de Fútbol, o el renglón del índice),
//     «Notificaciones de fútbol» (AvisosDeporteScreen).
// El índice lista solo los deportes que ya existen en la app.
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { SportIcon } from '../../ui/v2/icons';
import { useTabBarScrollProps } from '../../navigation/tabBar';
import { AvisosTop, NavRow, Pc, Sec, SLabel, SwRow } from './parts';
import { PermissionRow } from './PermissionRow';
import { AvisosDeporteScreen } from './AvisosDeporteScreen';
import { footballSummary, useFootballToggles } from './data';

/** Parámetros de la ruta `NotificationSettings`. */
export type AvisosParams = { sport?: 'fb' } | undefined;

export function AvisosScreen() {
  const route = useRoute();
  const sport = (route.params as AvisosParams)?.sport;
  return sport === 'fb' ? <AvisosDeporteScreen /> : <AvisosIndex />;
}

function AvisosIndex() {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const scroll = useTabBarScrollProps();
  const { prefs, togglePref } = useFootballToggles();
  const fbSummary = footballSummary(prefs, {
    off: t('ax.sumOff'), goals: t('ax.sumGoals'), cards: t('ax.sumCards'), end: t('ax.sumEnd'),
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      <AvisosTop title={t('notifications.title')} />
      <ScrollView {...scroll} showsVerticalScrollIndicator={false} contentContainerStyle={s.pane}>
        {/* `.blk.nin` */}
        <View style={[s.nin, { backgroundColor: v.card }]}>
          <Text style={[s.ninB, { color: v.t1 }]}>{t('notifications.introTitle')}</Text>
          <Text style={[s.ninText, { color: v.t3 }]}>{t('ax.introBody')}</Text>
        </View>

        <PermissionRow />

        <Pc>
          <SwRow
            first
            icon="🔔"
            label={t('notifications.notificationsEnabled')}
            desc={t('notifications.notificationsEnabledDescription')}
            on={prefs.notificationsEnabled}
            onPress={() => togglePref('notificationsEnabled')}
          />
        </Pc>

        <SLabel>{t('ax.bySport')}</SLabel>
        <Sec>
          <NavRow
            icon={<SportIcon sport="fb" size={20} color={v.t2} />}
            label={t('sports.football')}
            desc={fbSummary}
            onPress={() => (navigation as unknown as { push: (n: string, p: object) => void }).push('NotificationSettings', { sport: 'fb' })}
            last
          />
        </Sec>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  pane: { gap: 10, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 30 },
  nin: { borderRadius: 14, padding: 14 },
  ninB: { fontSize: 15, fontWeight: '800', lineHeight: lh(15), marginBottom: 3 },
  ninText: { fontSize: 12.5, lineHeight: lh(12.5) },
});
