// Día sin partidos, igual al del prototipo (`.empty.es` y `.jmp` de `fb.js`):
// el balón, «Hoy no hay partidos» / «Este día no hay partidos» y dos botones
// para saltar al último y al próximo día con partidos.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import i18n from '../../../i18n';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';

/** «mié 2 dic», como `dShort` del prototipo (día de la semana en minúscula donde el idioma lo escribe así). */
export function shortDay(iso: string): string {
  const d = new Date(iso + 'T12:00:00');
  const days = i18n.t('dates.daysShort', { returnObjects: true }) as string[];
  const months = i18n.t('dates.monthsShort', { returnObjects: true }) as string[];
  const lower = ['es', 'pt', 'it', 'fr'].includes((i18n.language || 'es').slice(0, 2));
  const w = days[d.getDay()] ?? '';
  return `${lower ? w.toLowerCase() : w} ${d.getDate()} ${months[d.getMonth()] ?? ''}`.trim();
}

export function EmptyDay({ today, prev, next, onJump }: {
  /** Hoy («Hoy no hay partidos») u otro día («Este día no hay partidos»). */
  today: boolean;
  /** Último día con partidos antes del elegido, ya escrito («dom 6 dic»). */
  prev?: { iso: string; label: string } | null;
  /** Próximo día con partidos después del elegido. */
  next?: { iso: string; label: string } | null;
  onJump: (iso: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const btn = [s.btn, { backgroundColor: v.card, borderColor: v.border }];
  return (
    <View style={s.wrap}>
      <Text style={s.big}>⚽</Text>
      <Text style={[s.title, { color: v.t1 }]}>{t(today ? 'hx.noMatchesToday' : 'hx.noMatchesDay')}</Text>
      {(prev || next) && (
        <View style={s.jmp}>
          {prev ? (
            <Pressable
              onPress={() => onJump(prev.iso)}
              accessibilityRole="button"
              accessibilityLabel={`${t('hx.prevDay')}: ${prev.label}`}
              style={({ pressed }) => [btn, pressed && { opacity: 0.7 }]}
            >
              <Text style={[s.ar, { color: v.t3 }]}>‹</Text>
              <View style={s.tx}>
                <Text numberOfLines={1} style={[s.small, { color: v.t3 }]}>{t('hx.prevDay')}</Text>
                <Text numberOfLines={1} style={[s.b, { color: v.t1 }]}>{prev.label}</Text>
              </View>
            </Pressable>
          ) : <View style={s.slot} />}
          {next ? (
            <Pressable
              onPress={() => onJump(next.iso)}
              accessibilityRole="button"
              accessibilityLabel={`${t('hx.nextDay')}: ${next.label}`}
              style={({ pressed }) => [btn, s.r, pressed && { opacity: 0.7 }]}
            >
              <View style={s.tx}>
                <Text numberOfLines={1} style={[s.small, s.right, { color: v.t3 }]}>{t('hx.nextDay')}</Text>
                <Text numberOfLines={1} style={[s.b, s.right, { color: v.t1 }]}>{next.label}</Text>
              </View>
              <Text style={[s.ar, { color: v.t3 }]}>›</Text>
            </Pressable>
          ) : <View style={s.slot} />}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { paddingTop: 48, paddingHorizontal: 20, paddingBottom: 20, alignItems: 'center' },
  big: { fontSize: 44, lineHeight: lh(44), textAlign: 'center' },
  title: { fontSize: 17, fontWeight: '700', lineHeight: lh(17), marginTop: 8, marginBottom: 4, textAlign: 'center' },
  jmp: { flexDirection: 'row', gap: 10, marginTop: 22, alignSelf: 'stretch' },
  slot: { flex: 1 },
  btn: {
    flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10,
    borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12,
  },
  r: { justifyContent: 'flex-end' },
  tx: { flexShrink: 1, minWidth: 0 },
  right: { textAlign: 'right' },
  ar: { fontSize: 22, lineHeight: 22 },
  small: { fontSize: 10.5, fontWeight: '600', lineHeight: 13.125 },
  b: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5), marginTop: 2 },
});
