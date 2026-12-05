// Calendario de la temporada de Motor (`calendar` del prototipo): «‹  🏁 Calendario
// 2026», la cuenta («24 Grandes Premios · 22 corridos · 6 con sprint · 2
// cancelados») y una fila por Gran Premio con su ronda, bandera, nombre
// (SPRINT si lo tiene), ciudad y fechas; a la derecha el ganador, «EN VIVO» o
// el día y la hora de la carrera. El de la semana va en verde; los
// cancelados, atenuados.
//
// Los que aún no terminan llevan su campana a la derecha (abre «Avisos · Gran
// Premio de …»); los que ya pasaron y seguiste dicen «🔔 Lo seguiste».
import React, { useEffect } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text as RNText, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { RoundButton } from '../../../ui/v2/RoundButton';
import { BackIcon, SportIcon } from '../../../ui/v2/icons';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { useTabBarScrollProps } from '../../../navigation/tabBar';
import { BkLiveBadge } from '../../bk/home/BkCard';
import type { F1GpRow, F1SeasonDoc } from '../../../services/f1/types';
import { currentGP, gpState, isSprintWeekend, raceOf, rounds, stt } from './f1Model';
import { dwl, gpRange, hm } from './f1Labels';
import { Dv, TimePill } from './F1Bits';
import { F1Bell } from './F1BellSheet';
import { useF1Bells } from './useF1Bells';

export function F1Calendar({ sd, now, onBack, onGp, onToast, onBell }: {
  sd: F1SeasonDoc;
  now: number;
  onBack: () => void;
  onGp: (id: string) => void;
  onToast: (msg: string) => void;
  /** La campana de un Gran Premio. */
  onBell: (g: F1GpRow) => void;
}) {
  const bells = useF1Bells();
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const tabBarScroll = useTabBarScrollProps();
  const cur = currentGP(sd, now);
  const rs = rounds(sd);
  const run = rs.filter(g => gpState(sd, g, now) === 'done').length;
  const spr = rs.filter(isSprintWeekend).length;
  const canc = sd.gps.filter(g => g.x).length;

  // El botón de atrás de Android regresa al inicio.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onBack(); return true; });
    return () => sub.remove();
  }, [onBack]);

  return (
    <View style={{ flex: 1, backgroundColor: v.bg }}>
      <View style={s.top}>
        <RoundButton size={36} onPress={onBack} accessibilityLabel={t('f1h.back')}>
          {c => <BackIcon size={20} color={c} />}
        </RoundButton>
        <View style={s.tt}>
          <SportIcon sport="f1" size={15} color={v.t2} />
          <Text numberOfLines={1} style={[s.ttl, { color: v.t2 }]}>{t('f1h.cal.title', { y: sd.season })}</Text>
        </View>
        <View style={s.ib} />
      </View>
      <ScrollView {...tabBarScroll} style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <Text style={[s.calh, { color: v.t3 }]}>
          {t('f1h.cal.head', { n: rs.length, run, spr, canc })}
        </Text>
        <View style={[s.sec, { backgroundColor: v.card }]}>
          {sd.gps.map((g, i) => {
            const st = gpState(sd, g, now);
            const race = raceOf(g);
            const w = !g.x && race && stt(race, now) === 'done' ? g.win : undefined;
            const right = g.x ? <TimePill text={t('f1h.cal.cancelled')} />
              : w ? (
                <View style={s.wn}>
                  <Dv sd={sd} id={w.d} team={w.t} size={28} />
                  <Text style={[s.wnT, { color: v.t1 }]}>{sd.drivers[w.d]?.s ?? '?'}</Text>
                </View>
              ) : st === 'live' ? <BkLiveBadge />
                : race ? <TimePill text={`${dwl(race.d, t)} ${hm(race.d, timeFormat)}`} /> : null;
            const followed = !g.x && st === 'done' && bells.gOn(g);
            return (
              <View
                key={g.id}
                style={[
                  s.cr,
                  i < sd.gps.length - 1 && { borderBottomWidth: 1, borderBottomColor: v.border },
                  g.id === cur.id && { backgroundColor: v.emeraldDim },
                  g.x && s.x,
                ]}
              >
                <Pressable
                  onPress={() => (g.x ? onToast(t('f1h.cal.cancelledToast')) : onGp(g.id))}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.crm, pressed && { opacity: 0.7 }]}
                >
                  <Text style={[s.rn, { color: v.t3 }]}>{g.r || '–'}</Text>
                  <RNText style={s.f}>{g.fl}</RNText>
                  <View style={s.tx}>
                    <View style={s.bRow}>
                      <Text numberOfLines={1} style={[s.b, { color: v.t1 }]}>{g.n}</Text>
                      {isSprintWeekend(g) && (
                        <View style={[s.spt, { backgroundColor: v.accentDim }]}>
                          <Text style={[s.sptT, { color: v.accent }]}>SPRINT</Text>
                        </View>
                      )}
                    </View>
                    <Text numberOfLines={1} style={[s.sm, { color: v.t3 }]}>
                      {followed
                        ? <><Text style={[s.gfl, { color: v.emerald }]}>{t('av5.followed')}</Text>{` · ${gpRange(g, t)}`}</>
                        : `${g.city} · ${gpRange(g, t)}`}
                    </Text>
                  </View>
                  {right}
                </Pressable>
                {!g.x && st !== 'done' && <F1Bell on={bells.gOn(g)} onPress={() => onBell(g)} label={t('av5.gpBell')} style={s.bl} />}
              </View>
            );
          })}
        </View>
        <View style={{ height: 106 }} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 8 },
  tt: { flex: 1, height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  ttl: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  ib: { width: 36, height: 36 },
  calh: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), paddingTop: 4, paddingHorizontal: 16, paddingBottom: 12 },
  sec: { marginHorizontal: 16, marginBottom: 8, borderRadius: 12, overflow: 'hidden' },
  cr: { flexDirection: 'row', alignItems: 'center' },
  bl: { marginRight: 12, marginLeft: -6 },
  gfl: { fontWeight: '700' },
  crm: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14 },
  x: { opacity: 0.5 },
  rn: { width: 20, textAlign: 'center', fontSize: 12, fontWeight: '800', lineHeight: lh(12) },
  f: { fontSize: 22, lineHeight: 22 },
  tx: { flex: 1, minWidth: 0 },
  bRow: { flexDirection: 'row', alignItems: 'center' },
  b: { flexShrink: 1, fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  spt: { marginLeft: 6, paddingVertical: 1, paddingHorizontal: 5, borderRadius: 5 },
  sptT: { fontSize: 8.5, fontWeight: '800', lineHeight: lh(8.5), letterSpacing: 0.51 },
  sm: { fontSize: 11, lineHeight: lh(11) },
  wn: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  wnT: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },
});
