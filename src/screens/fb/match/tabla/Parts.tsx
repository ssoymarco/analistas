// Piezas sueltas de la pestaña Tabla, con las medidas del prototipo: la nota de
// «en vivo» (`.fblt`), el título de cada grupo (`.subh`), la leyenda de zonas
// (`.lg`) y la nota de las columnas (`.cap`).
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import type { LeagueStanding } from '../../../../data/types';
import { LiveTag } from '../stats/LiveTag';
import { zoneColor, zoneLegend } from './zones';

/** «En vivo · La tabla ya cuenta los partidos en juego…». */
export function LiveNote() {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <View style={[s.fblt, { backgroundColor: v.surface }]}>
      <Text style={[s.fbltText, { color: v.t2 }]}>
        <View style={s.tagWrap}><LiveTag /></View>
        {t('mx.tabla.liveNote')}
      </Text>
    </View>
  );
}

/** Título de un grupo o conferencia cuando la competencia tiene varias tablas. */
export function SubH({ children }: { children: string }) {
  const v = useV2();
  return <Text style={[s.subh, { color: v.t3 }]}>{children}</Text>;
}

/** Leyenda: un cuadrito de color por cada zona que aparece en la tabla. */
export function ZoneLegend({ rows }: { rows: LeagueStanding[][] }) {
  const v = useV2();
  const { t } = useTranslation();
  // Las zonas presentes, en el orden en que aparecen, una por nombre. Con el partido
  // en juego el color se queda con el lugar, así que basta mirar la tabla tal como llegó.
  const zones = zoneLegend(rows.flat());
  if (!zones.length) return null;
  return (
    <View style={s.lg}>
      {zones.map(({ zone, label }) => (
        <View key={`${zone}-${label.text ?? label.key}`} style={s.lgItem}>
          <View style={[s.lgSq, { backgroundColor: zoneColor(zone, v) ?? 'transparent' }]} />
          <Text style={[s.lgText, { color: v.t3 }]}>{label.text ?? t(`mx.tabla.zone.${label.key}`)}</Text>
        </View>
      ))}
    </View>
  );
}

/** «J: jugados · G-E-P: ganados, empatados y perdidos · DG: diferencia de goles.» */
export function ColumnsCap() {
  const v = useV2();
  const { t } = useTranslation();
  return <Text style={[s.cap, { color: v.t3 }]}>{t('mx.tabla.cap')}</Text>;
}

const s = StyleSheet.create({
  fblt: { borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 10 },
  fbltText: { fontSize: 12, lineHeight: lh(12) },
  // La etiqueta va dentro del renglón: en el teléfono una vista dentro de un texto se apoya en la
  // línea base y hay que bajarla; en web ya queda alineada con la letra.
  tagWrap: { paddingRight: 8, transform: [{ translateY: Platform.OS === 'web' ? -1 : 3 }] },
  subh: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.77, textTransform: 'uppercase', marginTop: 6, marginHorizontal: 2, marginBottom: -4 },
  lg: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  lgItem: { flexDirection: 'row', alignItems: 'center' },
  lgSq: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },
  lgText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
});
