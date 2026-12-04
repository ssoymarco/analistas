// Piezas chicas de las pestañas del partido de básquetbol, con las medidas del
// prototipo: el renglón de comparación de «Cómo llegan» (`.vs`), el bloque
// Información (`infoBlk`) y las notas de «en vivo» y «sin estadísticas».
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Kv, Note } from '../../../../ui/v2/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import type { BkPaneProps } from '../ctx';

/** Dato de los dos equipos con su rótulo al centro (`.vs`). */
export function VsRow({ label, left, right }: { label: string; left: React.ReactNode; right: React.ReactNode }) {
  const v = useV2();
  const cell = (x: React.ReactNode, end?: boolean) =>
    typeof x === 'string' || typeof x === 'number' ? (
      <Text style={[s.b, { color: v.t1 }, end && { textAlign: 'right' }]}>{x}</Text>
    ) : (
      x
    );
  return (
    <View style={[s.vs, { borderTopColor: v.border2 }]}>
      <View style={s.l}>{cell(left)}</View>
      <Text style={[s.label, { color: v.t3 }]}>{label}</Text>
      <View style={s.r}>{cell(right, true)}</View>
    </View>
  );
}

/** Bloque Información: arena, inicio y competencia. */
export function InfoBlk({ view, comp, dateLong, timeOf }: Pick<BkPaneProps, 'view' | 'comp' | 'dateLong' | 'timeOf'>) {
  const { t } = useTranslation();
  const g = view.game;
  return (
    <Blk title={t('bkm.info')}>
      <Kv first label={t('bkm.arena')} value={g.venue || '—'} />
      <Kv label={t('bkm.start')} value={`${dateLong(g.timestamp)} · ${timeOf(g.timestamp)}`} />
      <Kv last label={t('bkm.competition')} value={comp} />
    </Blk>
  );
}

/** En vivo: las cifras de los jugadores y equipos se ven al terminar. */
export function LiveNote() {
  const { t } = useTranslation();
  return <Note strong={t('bkm.liveNoteStrong')}>{t('bkm.liveNoteBody')}</Note>;
}

/** Final sin estadísticas. */
export function NoBox() {
  const { t } = useTranslation();
  return <Note strong={t('bkm.noBoxStrong')}>{t('bkm.noBoxBody')}</Note>;
}

const s = StyleSheet.create({
  vs: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1 },
  l: { flex: 1, alignItems: 'flex-start' },
  r: { flex: 1, alignItems: 'flex-end' },
  b: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5), fontVariant: ['tabular-nums'] },
  label: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), textAlign: 'center' },
});
