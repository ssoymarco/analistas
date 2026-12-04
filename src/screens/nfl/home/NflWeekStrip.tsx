// La tira de semanas de la NFL, igual a la del prototipo (`.dnav.nfs` de
// nfl.js): el mismo `DateNavigator` de la app con una celda por semana. Cada
// celda crece con su texto (mínimo 108, «Salón de la Fama» no se encima) y
// dice arriba «Esta semana» o sus fechas, en medio el nombre de la semana y
// abajo cuántos partidos tiene. La elegida lleva la raya verde y se centra;
// la semana en curso, si no es la elegida, va en verde. A la derecha, el
// botón del calendario.
import React, { useCallback, useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View, type LayoutChangeEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { CalendarIcon } from '../../../ui/v2/icons';
import { haptics } from '../../../utils/haptics';
import type { NflWeek } from '../../../services/nfl/read';
import { nflRangeText, nflWeekLabel } from './nflLabels';

const CAL_BTN_WIDTH = 44;

export function NflWeekStrip({ weeks, selected, current, onSelect, onCalendarPress }: {
  weeks: NflWeek[];
  selected: string;
  current: string;
  onSelect: (key: string) => void;
  onCalendarPress?: () => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const ref = useRef<ScrollView>(null);
  const width = useRef(0);
  const cells = useRef<Record<string, { x: number; w: number }>>({});
  const first = useRef(true);

  const center = useCallback((animated: boolean) => {
    const c = cells.current[selected];
    if (!c || !width.current) return false;
    ref.current?.scrollTo({ x: Math.max(0, c.x + c.w / 2 - width.current / 2), animated });
    return true;
  }, [selected]);

  useEffect(() => {
    if (center(!first.current)) first.current = false;
  }, [center]);

  const onCell = (key: string) => (e: LayoutChangeEvent) => {
    const { x, width: w } = e.nativeEvent.layout;
    cells.current[key] = { x, w };
    if (key === selected && first.current && center(false)) first.current = false;
  };

  return (
    <View style={[s.wrapper, { backgroundColor: v.bg, borderBottomColor: v.border }]}>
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
        {weeks.map(w => {
          const on = w.key === selected;
          const now = w.key === current;
          const n = w.games.length;
          return (
            <TouchableOpacity
              key={w.key}
              onLayout={onCell(w.key)}
              style={[s.cell, on && { borderBottomColor: v.emerald }]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => { haptics.selection(); onSelect(w.key); }}
              activeOpacity={0.7}
            >
              <Text style={[s.w, { color: on ? v.t2 : v.t3 }]}>
                {now ? t('nflh.thisWeek') : nflRangeText(w.games[0].timestamp, w.games[n - 1].timestamp, t)}
              </Text>
              <Text numberOfLines={1} style={[s.n, { color: on ? v.t1 : now ? v.emerald : v.t3 }]}>
                {nflWeekLabel(w.key, w.label, t)}
              </Text>
              <Text style={[s.c, { color: on ? v.emerald : v.t3 }]}>
                {t(n === 1 ? 'dates.matchCountOne' : 'dates.matchCount', { count: n })}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      <TouchableOpacity
        style={[s.calBtn, { borderLeftColor: v.border }]}
        activeOpacity={0.7}
        onPress={onCalendarPress}
        accessibilityRole="button"
        accessibilityLabel={t('dates.calendar', { defaultValue: 'Calendario' })}
      >
        <CalendarIcon size={18} color={v.t3} />
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  wrapper: { flexDirection: 'row', borderBottomWidth: 1 },
  scroll: { flex: 1 },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 108,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 54,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  w: { fontSize: 10, fontWeight: '500', lineHeight: lh(10) },
  n: { fontSize: 14, fontWeight: '700', lineHeight: lh(14), marginTop: 1 },
  c: { fontSize: 9, fontWeight: '600', lineHeight: lh(9), marginTop: 2 },
  calBtn: { width: CAL_BTN_WIDTH, alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1 },
});
