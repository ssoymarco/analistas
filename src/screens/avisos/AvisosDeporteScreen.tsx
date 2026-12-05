// «Notificaciones de fútbol» (`notif({sp:'fb'})` del prototipo): lo que abre la
// campana del encabezado de Fútbol y el renglón Fútbol del índice.
//
// Cada interruptor mueve los ajustes que la app ya guarda (NotificationPrefs):
// el de arriba es «Recibir avisos de fútbol» (`footballEnabled`: apaga solo lo
// de fútbol; el general vive en el índice), y los agrupados mueven juntas las clases que el servidor
// manda juntas (ver `useFootballToggles`).
import React, { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { useV2 } from '../../theme/v2';
import { SportIcon } from '../../ui/v2/icons';
import { useTabBarScrollProps } from '../../navigation/tabBar';
import { MODO_RIVAL_ENABLED } from '../../config/features';
import { AvisosTop, Cap, LeadRow, NavRow, Pc, Sec, SLabel, SwRow } from './parts';
import { PermissionRow } from './PermissionRow';
import { EstadioListSheet } from './EstadioListSheet';
import { joinNames, useFootballToggles, useRivalNames } from './data';

const REMINDER_OPTIONS = [5, 15, 30] as const;

export function AvisosDeporteScreen() {
  const v = useV2();
  const { t } = useTranslation();
  const scroll = useTabBarScrollProps();
  const { prefs, togglePref, setMatchReminderMinutes, cards, flow, rival, toggleCards, toggleFlow, toggleRival } = useFootballToggles();
  const rivals = useRivalNames();
  const [estadio, setEstadio] = useState(false);
  const off = !prefs.footballEnabled;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      <AvisosTop title={t('ax.fbTitle')} />
      <ScrollView {...scroll} showsVerticalScrollIndicator={false} contentContainerStyle={s.pane}>
        <PermissionRow />

        <Pc>
          <SwRow
            first
            icon={<SportIcon sport="fb" size={20} color={v.t2} />}
            label={t('ax.fbOn')}
            desc={t('ax.fbOnDesc')}
            on={prefs.footballEnabled}
            onPress={() => togglePref('footballEnabled')}
          />
        </Pc>

        <SLabel>{t('notifications.sectionBeforeMatch')}</SLabel>
        <Pc dis={off}>
          <SwRow
            first
            icon="⏰"
            label={t('notifications.matchReminder')}
            desc={t('notifications.matchReminderDescription')}
            on={prefs.matchReminder}
            onPress={() => togglePref('matchReminder')}
          />
          {prefs.matchReminder && (
            <LeadRow
              label={t('notifications.matchReminderDelayLabel')}
              options={REMINDER_OPTIONS}
              value={prefs.matchReminderMinutes}
              onPick={setMatchReminderMinutes}
            />
          )}
        </Pc>

        <SLabel>{t('notifications.sectionEvents')}</SLabel>
        <Pc dis={off}>
          <SwRow first icon="⚽" label={t('notifications.goals')} desc={t('notifications.goalsDescription')} on={prefs.goals} onPress={() => togglePref('goals')} />
          <SwRow icon="🟨" label={t('notifications.cards')} desc={t('notifications.cardsDescription')} on={cards} onPress={toggleCards} />
          <SwRow icon="🔄" label={t('notifications.matchFlow')} desc={t('ax.flowDesc')} on={flow} onPress={toggleFlow} />
        </Pc>

        <SLabel>{t('notifications.sectionMatchState')}</SLabel>
        <Pc dis={off}>
          <SwRow first icon="🏁" label={t('notifications.matchStart')} on={prefs.matchStart} onPress={() => togglePref('matchStart')} />
          <SwRow icon="📋" label={t('notifications.lineups')} on={prefs.lineups} onPress={() => togglePref('lineups')} />
        </Pc>

        <SLabel>{t('notifications.sectionEstadio')}</SLabel>
        <Sec>
          <NavRow icon="🏟️" label={t('ax.estRow')} desc={t('ax.estRowDesc')} onPress={() => setEstadio(true)} last />
        </Sec>

        {MODO_RIVAL_ENABLED && (
          <>
            <SLabel>{t('ax.rivalSection')}</SLabel>
            <Pc dis={off}>
              <SwRow
                first
                icon="😈"
                label={t('ax.rival')}
                desc={rivals.length ? t('ax.rivalWho', { names: joinNames(rivals, t('ax.and')) }) : t('ax.rivalNone')}
                on={rival}
                onPress={toggleRival}
              />
            </Pc>
          </>
        )}

        <Cap>{t('ax.fbFoot')}</Cap>
      </ScrollView>
      <EstadioListSheet open={estadio} onClose={() => setEstadio(false)} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  pane: { gap: 10, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 30 },
});
