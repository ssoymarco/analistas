// La tira de Grandes Premios del inicio de Motor (`.gps` del prototipo): una
// celda de 72 por ronda con arriba «ESTA SEMANA» / «ÚLTIMO» (en verde, el de
// la semana) o sus fechas, la bandera y el nombre. La elegida lleva la raya
// verde de la marca y se centra. Con la temporada terminada, al final va
// «FINAL 🏆 2026». A la derecha, el botón del calendario de la temporada.
import React, { useCallback, useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text as RNText, TouchableOpacity, View, type LayoutChangeEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { CalendarIcon } from '../../../ui/v2/icons';
import { haptics } from '../../../utils/haptics';
import type { F1SeasonDoc } from '../../../services/f1/types';
import { currentGP, gpState, rounds, seasonOver } from './f1Model';
import { gpRange } from './f1Labels';

const CELL = 72;

export function F1Strip({ sd, now, selected, onSelect, onCalendar }: {
  sd: F1SeasonDoc;
  now: number;
  /** id del Gran Premio elegido, o 'final'. */
  selected: string;
  onSelect: (id: string) => void;
  onCalendar: () => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const ref = useRef<ScrollView>(null);
  const width = useRef(0);
  const cells = useRef<Record<string, number>>({});
  const first = useRef(true);
  const over = seasonOver(sd, now);
  const cur = currentGP(sd, now);

  const center = useCallback((animated: boolean) => {
    const x = cells.current[selected];
    if (x == null || !width.current) return false;
    ref.current?.scrollTo({ x: Math.max(0, x + CELL / 2 - width.current / 2), animated });
    return true;
  }, [selected]);

  useEffect(() => {
    if (center(!first.current)) first.current = false;
  }, [center]);

  const onCell = (id: string) => (e: LayoutChangeEvent) => {
    cells.current[id] = e.nativeEvent.layout.x;
    if (id === selected && first.current && center(false)) first.current = false;
  };

  const cell = (id: string, w: string, flag: string, name: string, isCur: boolean, past: boolean) => {
    const on = id === selected;
    return (
      <TouchableOpacity
        key={id}
        onLayout={onCell(id)}
        style={[s.gpt, on && { borderBottomColor: v.brand }]}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        onPress={() => { haptics.selection(); onSelect(id); }}
        activeOpacity={0.7}
      >
        {/* `white-space:nowrap` sin recorte: «ESTA SEMANA» se sale un poco de la celda, centrado, como en el prototipo. */}
        <Text style={[s.w, { color: isCur ? v.emerald : on ? v.t1 : v.t3 }, isCur && s.wCur]}>{w}</Text>
        <RNText style={[s.f, past && s.past]}>{flag}</RNText>
        <Text numberOfLines={1} style={[s.c, { color: on ? v.t1 : v.t3 }]}>{name}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[s.gps, { backgroundColor: v.bg, borderBottomColor: v.border }]}>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.scroll}
        onLayout={e => {
          width.current = e.nativeEvent.layout.width;
          if (first.current && center(false)) first.current = false;
        }}
      >
        {rounds(sd).map(o => {
          const st = gpState(sd, o, now);
          const isCur = o.id === cur.id && !over;
          const w = isCur ? t(st === 'done' ? 'f1h.strip.last' : 'f1h.strip.thisWeek') : gpRange(o, t);
          return cell(o.id, w, o.fl, o.n, isCur, st === 'done');
        })}
        {over && cell('final', t('f1h.strip.final'), '🏆', sd.season, true, false)}
      </ScrollView>
      <TouchableOpacity
        style={[s.cal, { borderLeftColor: v.border }]}
        activeOpacity={0.7}
        onPress={onCalendar}
        accessibilityRole="button"
        accessibilityLabel={t('f1h.strip.calendar')}
      >
        <CalendarIcon size={18} color={v.t3} />
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  gps: { flexDirection: 'row', borderBottomWidth: 1 },
  scroll: { flex: 1 },
  gpt: {
    width: CELL, alignItems: 'center', paddingTop: 7, paddingHorizontal: 2, paddingBottom: 6,
    borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  w: { width: CELL + 28, textAlign: 'center', fontSize: 9.5, fontWeight: '600', lineHeight: lh(9.5) },
  wCur: { fontWeight: '800' },
  f: { fontSize: 17, lineHeight: 21.25, marginTop: 1 },
  past: { opacity: 0.7 },
  c: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), marginTop: 1, maxWidth: '100%' },
  cal: { width: 44, alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1 },
});
