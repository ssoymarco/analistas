// «🗓️ Sesiones · Tu hora · Ciudad de México» del inicio de Motor (`sessions` /
// `sesRow` del prototipo): una fila por sesión con el día (atenuado si repite
// el de arriba), el nombre («SIGUE» en la que viene), lo que dice de ella
// (vueltas y tiempo, pole, mejor vuelta, «Q1, Q2 y Q3»…) y a la derecha los
// tres primeros con la rayita de su equipo, la hora o «EN VIVO».
//
// Las sesiones por correrse llevan su campana a la derecha («Avisarme de …»).
import React from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { BkLiveBadge } from '../../bk/home/BkCard';
import type { F1GpDoc, F1GpRow, F1SeasonDoc } from '../../../services/f1/types';
import { bestOf, nextSession, rowsOf, stt, type F1Ses } from './f1Model';
import { dow, hm, sesName, tzCity } from './f1Labels';
import { TimePill, Tk } from './F1Bits';
import { F1Bell } from './F1BellSheet';
import { useF1Bells } from './useF1Bells';

const km = (x: number | null | undefined) => (x == null ? '—' : String(Math.round(x * 10) / 10));

export function F1Sessions({ sd, row, doc, now, isCur, onOpen, onToast }: {
  sd: F1SeasonDoc;
  row: F1GpRow;
  doc: F1GpDoc | null | undefined;
  now: number;
  isCur: boolean;
  onOpen: (k: string) => void;
  onToast: (msg: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const bells = useF1Bells();
  const set = bells.gset(row);
  const list = (doc?.s ?? row.s) as F1Ses[];
  const nx = nextSession({ s: list }, now);
  const C = doc?.C;
  let prevDay = 0;

  return (
    <View style={[s.sec, { backgroundColor: v.card }]}>
      <View style={[s.secH, { backgroundColor: v.surface, borderBottomColor: v.border }]}>
        <RNText style={s.secFl}>🗓️</RNText>
        <Text style={[s.secT, { color: v.t2 }]}>{t('f1h.sessions')}</Text>
        <View style={s.sp1} />
        <Text numberOfLines={1} style={[s.secS, { color: v.t3 }]}>{t('f1h.yourTime', { city: tzCity(t) })}</Text>
      </View>
      {list.map((x, i) => {
        const st = stt(x, now);
        const day = new Date(x.d).getDate();
        const rep = prevDay === day;
        prevDay = day;
        const main = x.k === 'race';
        const isNext = x === nx && isCur;
        const rows = rowsOf(x);
        let sub = '';
        let right: React.ReactNode = null;
        if (st === 'done' && rows.length) {
          const b = bestOf(x);
          sub = x.k === 'race' || x.k === 'spr' ? t('f1h.sub.lapsTime', { n: rows[0].l ?? '', t: b })
            : x.k === 'q' || x.k === 'sq' ? t('f1h.sub.pole', { t: b }) : t('f1h.sub.best', { t: b });
          right = (
            <View style={s.t3}>
              {rows.slice(0, 3).map((r, n) => (
                <View key={r.d} style={s.t3i}>
                  <Tk sd={sd} team={r.t} h={12} />
                  <Text style={[s.t3T, { color: n ? v.t2 : v.t1 }, !n && s.t3First]}>{sd.drivers[r.d]?.a ?? '?'}</Text>
                </View>
              ))}
            </View>
          );
        } else if (st === 'done') {
          sub = t('f1h.sub.ended');
          right = <TimePill text={t('f1h.sub.noData')} />;
        } else if (st === 'live') {
          sub = t('f1h.sub.onTrack');
          right = <BkLiveBadge />;
        } else if (st === 'canc') {
          sub = t('f1h.sub.cancelled');
          right = <TimePill text="—" />;
        } else {
          sub = main ? t('f1h.sub.raceSched', { laps: C?.laps || x.laps || '', km: km(C?.dist) })
            : x.k === 'q' ? t('f1h.sub.q') : x.k === 'sq' ? t('f1h.sub.sq') : x.k === 'spr' ? t('f1h.sub.spr') : t('f1h.sub.fp');
          right = <TimePill text={hm(x.d, timeFormat)} next={isNext} />;
        }
        return (
          <View key={x.id + x.k} style={[s.ss, i < list.length - 1 && { borderBottomWidth: 1, borderBottomColor: v.border }]}>
            <Pressable
              onPress={() => onOpen(x.k)}
              accessibilityRole="button"
              style={({ pressed }) => [s.ssm, pressed && { opacity: 0.7 }]}
            >
              <View style={[s.dd, rep && s.rep]}>
                <Text style={[s.ddS, { color: v.t3 }]}>{dow(x.d, t)}</Text>
                <Text style={[s.ddB, { color: v.t2 }]}>{day}</Text>
              </View>
              <View style={s.mm}>
                <View style={s.mmB}>
                  <Text numberOfLines={1} style={[s.mmT, { color: v.t1 }, main && s.mmMain]}>{sesName(x.k, t)}</Text>
                  {isNext && (
                    <View style={[s.sig, { backgroundColor: v.emeraldDim }]}>
                      <Text style={[s.sigT, { color: v.emerald }]}>{t('f1h.next')}</Text>
                    </View>
                  )}
                </View>
                <Text numberOfLines={1} style={[s.mmS, { color: v.t3 }]}>{sub}</Text>
              </View>
              {right}
            </Pressable>
            {st === 'sched' && (
              <F1Bell
                on={set.has(x.k)}
                onPress={() => onToast(bells.toggleSession(row, x.k))}
                label={t('av5.sesBell', { s: sesName(x.k, t) })}
                style={s.bl}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  sec: { marginHorizontal: 16, marginBottom: 8, borderRadius: 12, overflow: 'hidden' },
  secH: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  secFl: { fontSize: 15, lineHeight: lh(15) },
  secT: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  sp1: { flex: 1 },
  secS: { flexShrink: 1, fontSize: 11, fontWeight: '600', lineHeight: lh(11), marginRight: 6 },
  ss: { flexDirection: 'row', alignItems: 'center' },
  ssm: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 14 },
  bl: { marginRight: 12, marginLeft: -4 },
  dd: { width: 34, alignItems: 'center', flexShrink: 0 },
  rep: { opacity: 0.35 },
  ddS: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5), letterSpacing: 0.38 },
  ddB: { fontSize: 16, fontWeight: '800', lineHeight: 18.4 },
  mm: { flex: 1, minWidth: 0 },
  mmB: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mmT: { flexShrink: 1, fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  mmMain: { fontWeight: '800' },
  mmS: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), marginTop: 1 },
  sig: { paddingVertical: 1, paddingHorizontal: 5, borderRadius: 5 },
  sigT: { fontSize: 8.5, fontWeight: '800', lineHeight: lh(8.5), letterSpacing: 0.595 },
  t3: { flexDirection: 'row', gap: 7, flexShrink: 0 },
  t3i: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  t3T: { fontSize: 11.5, fontWeight: '700', lineHeight: lh(11.5), fontVariant: ['tabular-nums'] },
  t3First: { fontWeight: '800' },
});
