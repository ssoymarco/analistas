// Notificaciones (`notif()` del prototipo). Una sola ruta, `NotificationSettings`:
//   - sin parámetros (desde Perfil o desde la campana de Favoritos), el índice
//     «Notificaciones»: qué es esto, el interruptor general y un renglón por
//     deporte con lo que tiene encendido;
//   - con `{ sport: 'fb' }` (la campana de Fútbol, o el renglón del índice),
//     «Notificaciones de fútbol» (AvisosDeporteScreen);
//   - con `{ sport: 'bk' | 'nfl' | 'f1' | 'bb' }`, «Notificaciones de básquetbol /
//     NFL / motor / béisbol» (AvisosSportScreen).
// El índice lista solo los deportes que ya existen en la app (config/sports.ts).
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
import { AvisosSportScreen } from './AvisosSportScreen';
import { footballSummary, useFootballToggles } from './data';
import { sportSummary } from './sportData';
import { sportEntry } from '../../config/sports';
import { useSportNotif } from '../../services/sportNotif';

/** Parámetros de la ruta `NotificationSettings`. */
export type AvisosParams = { sport?: 'fb' | 'bk' | 'nfl' | 'f1' | 'bb' } | undefined;

export function AvisosScreen() {
  const route = useRoute();
  const sport = (route.params as AvisosParams)?.sport;
  if (sport === 'fb') return <AvisosDeporteScreen />;
  if (sport === 'bk' || sport === 'nfl' || sport === 'f1' || sport === 'bb') return <AvisosSportScreen sport={sport} />;
  return <AvisosIndex />;
}

/** Los renglones del índice después de Fútbol, en el orden del prototipo. */
const OTHER: Array<{ id: 'bk' | 'nfl' | 'f1' | 'bb'; nameKey: string }> = [
  { id: 'bk', nameKey: 'sports.basketball' },
  { id: 'nfl', nameKey: 'sports.nfl' },
  { id: 'bb', nameKey: 'sports.baseball' },
  { id: 'f1', nameKey: 'sports.motor' },
];

function AvisosIndex() {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const scroll = useTabBarScrollProps();
  const { prefs, togglePref } = useFootballToggles();
  const fbSummary = footballSummary(prefs, {
    off: t('ax.sumOff'), goals: t('ax.sumGoals'), cards: t('ax.sumCards'), end: t('ax.sumEnd'),
  });
  const sp = useSportNotif();
  const others = OTHER.filter(o => sportEntry(o.id).built);
  const push = (sport: string) => (navigation as unknown as { push: (n: string, p: object) => void }).push('NotificationSettings', { sport });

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
            onPress={() => push('fb')}
            last={!others.length}
          />
          {others.map((o, i) => (
            <NavRow
              key={o.id}
              icon={<SportIcon sport={o.id} size={20} color={v.t2} />}
              label={t(o.nameKey)}
              desc={sportSummary(o.id, sp.prefs, t)}
              onPress={() => push(o.id)}
              last={i === others.length - 1}
            />
          ))}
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
