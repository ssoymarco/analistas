// La campana de Motor (`bell()` y la hoja `bell:` del prototipo):
// · `F1Bell`: el botón redondo `.bl` (30 px, campana rellena y verde si está
//   encendida); en la barra de arriba del Gran Premio, el de `.top .bl` (36 px,
//   sin fondo).
// · `F1BellSheet`: «Avisos · Gran Premio de …»: «Seguir este Gran Premio», «Elige
//   de qué sesiones» (las ya corridas, atenuadas con «Ya se corrió») y «Seguir
//   toda la Fórmula 1». La parte de Modo Estadio de la hoja no aparece: el
//   servidor de Motor todavía no retrasa avisos.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { haptics } from '../../../utils/haptics';
import { Switch } from '../../avisos/parts';
import type { F1GpRow } from '../../../services/f1/types';
import { F1Sheet } from './F1Sheet';
import { stt } from './f1Model';
import { dm, dwl, hm, sesName } from './f1Labels';
import { useF1Bells } from './useF1Bells';

export function F1Bell({ on, onPress, label, top, style }: { on: boolean; onPress: () => void; label: string; top?: boolean; style?: object }) {
  const v = useV2();
  const size = top ? 36 : 30;
  const icon = top ? 20 : 15;
  const color = on ? v.emerald : v.t3;
  return (
    <Pressable
      onPress={() => { haptics.light(); onPress(); }}
      hitSlop={top ? 0 : 6}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      style={[s.bl, { width: size, height: size, borderRadius: size / 2 }, !top && { backgroundColor: on ? v.emeraldDim : v.surface }, style]}
    >
      <Svg width={icon} height={icon} viewBox="0 0 24 24" fill={on ? color : 'none'} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
        <Path d="M10.3 21a2 2 0 0 0 3.4 0" />
      </Svg>
    </Pressable>
  );
}

export function F1BellSheet({ gp, now, onClose, onToast }: { gp: F1GpRow | null; now: number; onClose: () => void; onToast: (m: string) => void }) {
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const b = useF1Bells();
  const set = gp ? b.gset(gp) : new Set<string>();
  const on = set.size > 0;

  return (
    <F1Sheet visible={!!gp} title={gp ? t('av5.bellTitle', { gp: gp.full }) : ''} onClose={onClose}>
      {gp && (
        <>
          <View style={s.swr}>
            <View style={s.tx}>
              <Text style={[s.bBig, { color: v.t1 }]}>{t('av5.followGp')}</Text>
              <Text style={[s.sm, { color: v.t3 }]}>{t('av5.followGpDesc')}</Text>
            </View>
            <Switch on={on} onPress={() => onToast(b.toggleGp(gp, now))} label={t('av5.followGp')} />
          </View>
          <Text style={[s.k2, { color: v.t3 }]}>{t('av5.pickSes')}</Text>
          {gp.s.map(x => {
            const sched = stt(x, now) === 'sched';
            return (
              <View key={x.id + x.k} style={[s.swr, s.line, { borderTopColor: v.border2 }, !sched && s.off]}>
                <View style={s.tx}>
                  <Text style={[s.b, { color: v.t1 }]}>{sesName(x.k, t)}</Text>
                  <Text style={[s.sm, { color: v.t3 }]}>{sched ? `${dwl(x.d, t)} ${dm(x.d, t)} · ${hm(x.d, timeFormat)}` : t('av5.ran')}</Text>
                </View>
                {sched && <Switch on={set.has(x.k)} onPress={() => onToast(b.toggleSession(gp, x.k))} label={sesName(x.k, t)} />}
              </View>
            );
          })}
          <View style={[s.swr, s.sep, { borderTopColor: v.border }]}>
            <View style={s.tx}>
              <Text style={[s.bBig, { color: v.t1 }]}>{t('av5.followAll')}</Text>
              <Text style={[s.sm, { color: v.t3 }]}>{t('av5.followAllDesc')}</Text>
            </View>
            <Switch on={b.all} onPress={() => onToast(b.toggleAll())} label={t('av5.followAll')} />
          </View>
        </>
      )}
    </F1Sheet>
  );
}

const s = StyleSheet.create({
  bl: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  // `.swr` / `.swr.big` / `.swr.sep` / `.swr.off` / `.k2`
  swr: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  line: { borderTopWidth: 1 },
  sep: { borderTopWidth: 1, marginTop: 10, paddingTop: 14 },
  off: { opacity: 0.45 },
  tx: { flex: 1, minWidth: 0 },
  b: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  bBig: { fontSize: 15, fontWeight: '800', lineHeight: lh(15) },
  sm: { fontSize: 11.5, lineHeight: 15.525 },
  k2: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 8, marginBottom: 2, lineHeight: lh(10) },
});
