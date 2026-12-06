// «Notificaciones de básquetbol», «… de NFL», «… de béisbol» y «… de motor» (`notif({sp})` del
// prototipo, con las secciones de `NPD`): lo que abre la campana del encabezado
// de cada deporte y su renglón en el índice.
//
// Los interruptores se guardan en el teléfono (services/sportNotif.ts) y de ahí
// salen los temas de FCM (services/sportTopics.ts). La sección «Modo Estadio» abre la
// lista de los próximos partidos de tus equipos (EstadioListSheet con `sport`); en
// motor todavía no aparece (en el prototipo abre la campana del Gran Premio).
import React, { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useV2 } from '../../theme/v2';
import { SportIcon } from '../../ui/v2/icons';
import { useTabBarScrollProps } from '../../navigation/tabBar';
import { setSportPref, toggleSportPref, useSportNotif, type Lead, type NotifSport } from '../../services/sportNotif';
import { AvisosTop, Cap, LeadRow, NavRow, Pc, Sec, SLabel, SwRow } from './parts';
import { EstadioListSheet } from './EstadioListSheet';
import { PermissionRow } from './PermissionRow';
import { joinNames } from './data';
import { useSportRivalNames } from './sportData';

const REMINDER_OPTIONS = [5, 15, 30] as const;

/** Un renglón: clave del ajuste, ícono, texto y descripción (`NPD[sp].secs`). */
type Row = [key: string, icon: string, label: string, desc?: string];
type Sec = [label: string, rows: Row[]];

function sections(sp: NotifSport, t: TFunction): Sec[] {
  if (sp === 'bk') return [
    [t('av5.secBefore'), [['rem', '⏰', t('av5.rem'), t('av5.remDescBk')]]],
    [t('av5.secDuring'), [
      ['start', '▶️', t('av5.start')],
      ['close', '🔥', t('av5.close'), t('av5.closeBkDesc')],
      ['end', '🏁', t('av5.end')],
      ['player', '⭐', t('av5.player'), t('av5.playerBkDesc')],
    ]],
  ];
  if (sp === 'nfl') return [
    [t('av5.secBefore'), [['rem', '⏰', t('av5.rem'), t('av5.remDescNfl')]]],
    [t('av5.secState'), [['inact', '📋', t('av5.inact'), t('av5.inactDesc')], ['start', '▶️', t('av5.start')]]],
    [t('av5.secDuring'), [
      ['score', '🏈', t('av5.score'), t('av5.scoreDesc')],
      ['close', '🔥', t('av5.close'), t('av5.closeNflDesc')],
      ['end', '🏁', t('av5.end')],
      ['player', '⭐', t('av5.player'), t('av5.playerNflDesc')],
    ]],
  ];
  if (sp === 'bb') return [
    [t('av5.secBeforeBb'), [['rem', '⏰', t('av5.rem'), t('av5.remDescBb')]]],
    [t('av5.secDuringBb'), [
      ['start', '▶️', t('av5.startBb')],
      ['runs', '🏃', t('av5.runs'), t('av5.runsDesc')],
      ['flip', '🔄', t('av5.flip'), t('av5.flipDesc')],
      ['close', '🔥', t('av5.close'), t('av5.closeBbDesc')],
      ['extra', '➕', t('av5.extra')],
      ['end', '🏁', t('av5.endBb'), t('av5.endBbDesc')],
    ]],
  ];
  return [
    [t('av5.secBeforeSes'), [['rem', '⏰', t('av5.rem'), t('av5.remDescF1')]]],
    [t('av5.secWhich'), [
      ['fp', '🔧', t('av5.fp'), t('av5.fpDesc')],
      ['q', '⏱️', t('av5.q'), t('av5.qDesc')],
      ['spr', '⚡', t('av5.spr')],
      ['race', '🏁', t('av5.race')],
    ]],
    [t('av5.secWhat'), [['res', '🏆', t('av5.res'), t('av5.resDesc')], ['live', '🚦', t('av5.live'), t('av5.liveDesc')]]],
  ];
}

export function AvisosSportScreen({ sport }: { sport: NotifSport }) {
  const v = useV2();
  const { t } = useTranslation();
  const scroll = useTabBarScrollProps();
  const { prefs } = useSportNotif();
  const p = prefs[sport] as unknown as Record<string, boolean | number>;
  const rivals = useSportRivalNames(sport);
  const off = !p.on;
  const tog = (k: string) => toggleSportPref(sport, k as never);
  const [estadio, setEstadio] = useState(false);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      <AvisosTop title={t(`av5.${sport}Title`)} />
      <ScrollView {...scroll} showsVerticalScrollIndicator={false} contentContainerStyle={s.pane}>
        <PermissionRow />

        <Pc>
          <SwRow
            first
            icon={<SportIcon sport={sport} size={20} color={v.t2} />}
            label={t(`av5.${sport}On`)}
            desc={t(`av5.${sport}OnDesc`)}
            on={!!p.on}
            onPress={() => tog('on')}
          />
        </Pc>

        {sections(sport, t).map(([label, rows]) => (
          <React.Fragment key={label}>
            <SLabel>{label}</SLabel>
            <Pc dis={off}>
              {rows.map(([k, icon, l, desc], i) => (
                <SwRow key={k} first={i === 0} icon={icon} label={l} desc={desc} on={!!p[k]} onPress={() => tog(k)} />
              ))}
              {rows[0][0] === 'rem' && !!p.rem && (
                <LeadRow
                  label={t('notifications.matchReminderDelayLabel')}
                  options={REMINDER_OPTIONS}
                  value={Number(p.lead)}
                  onPick={m => setSportPref(sport, 'lead', m as Lead)}
                />
              )}
            </Pc>
          </React.Fragment>
        ))}

        {sport !== 'f1' && (
          <>
            <SLabel>{t('notifications.sectionEstadio')}</SLabel>
            <Sec>
              <NavRow icon="🏟️" label={t('ax.estRow')} desc={t(sport === 'bb' ? 'ax.estRowDescBb' : 'ax.estRowDesc')} onPress={() => setEstadio(true)} last />
            </Sec>
          </>
        )}

        <SLabel>{t('ax.rivalSection')}</SLabel>
        <Pc dis={off}>
          <SwRow
            first
            icon="😈"
            label={t('ax.rival')}
            desc={rivals.length
              ? t('ax.rivalWho', { names: joinNames(rivals, t('ax.and')) })
              : sport === 'f1' ? t('av5.rivalNoneF1') : t('ax.rivalNone')}
            on={!!p.rival}
            onPress={() => tog('rival')}
          />
        </Pc>

        <Cap>{t(sport === 'f1' ? 'av5.footF1' : sport === 'bb' ? 'av5.footBb' : 'av5.footTeams')}</Cap>
      </ScrollView>
      {sport !== 'f1' && <EstadioListSheet open={estadio} onClose={() => setEstadio(false)} sport={sport} />}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  pane: { gap: 10, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 30 },
});
