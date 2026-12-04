// Hojas del inicio de Motor (`sheet()` del prototipo):
// · «Seguir pilotos y escuderías» (`pick`): Pilotos | Escuderías, un renglón por
//   cada uno con su lugar y puntos, y «Seguir» / «Siguiendo».
// · El trazado ampliado (`trk`): los tres sectores, la meta con su sentido y las
//   curvas numeradas; se acerca con ＋ y －, y ⟲ lo deja completo.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import type { F1GpRow, F1SeasonDoc } from '../../../services/f1/types';
import type { Tbl } from './f1Model';
import { ord, tl } from './f1Labels';
import { Dv, TeamLogo, Tk } from './F1Bits';
import { F1Seg } from './F1Blocks';
import { F1Sheet } from './F1Sheet';
import { F1Track, sectorColors, trackSize, turnsOf } from './F1Track';

export function F1PickSheet({ visible, onClose, sd, tb, isOn, onToggle }: {
  visible: boolean;
  onClose: () => void;
  sd: F1SeasonDoc;
  tb: Tbl;
  isOn: (kind: 'd' | 't', id: string) => boolean;
  onToggle: (kind: 'd' | 't', id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const [isD, setD] = useState(true);
  // Los que ya sigues van arriba (como el prototipo, que ordena cada vez que se dibuja).
  const drivers = tb.d.filter(e => e.t).sort((a, b) => Number(isOn('d', b.id)) - Number(isOn('d', a.id)));

  const btn = (kind: 'd' | 't', id: string) => {
    const on = isOn(kind, id);
    return (
      <Pressable
        onPress={() => onToggle(kind, id)}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        style={[s.fbtn, on ? { backgroundColor: v.emeraldDim, borderColor: 'transparent' } : { borderColor: v.isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.2)' }]}
      >
        <Text style={[s.fbtnT, { color: on ? v.emerald : v.t1 }]}>{t(on ? 'f1h.pick.following' : 'f1h.pick.follow')}</Text>
      </Pressable>
    );
  };

  return (
    <F1Sheet visible={visible} title={t('f1h.pick.title')} onClose={onClose}>
      <View style={s.seg}>
        <F1Seg isD={isD} onChange={setD} labels={[t('f1h.drivers'), t('f1h.pick.teams')]} />
      </View>
      {isD
        ? drivers.map(e => (
          <View key={e.id} style={[s.swr, { borderTopColor: v.border2 }]}>
            <Dv sd={sd} id={e.id} team={e.t} />
            <View style={s.tx}>
              <Text numberOfLines={1} style={[s.b, { color: v.t1 }]}>{sd.drivers[e.id]?.n ?? '?'}</Text>
              <View style={s.smRow}>
                <Tk sd={sd} team={e.t} />
                <Text numberOfLines={1} style={[s.sm, { color: v.t3 }]}>
                  {t('f1h.pick.drvLine', { team: sd.teams[e.t ?? '']?.n ?? '—', pos: ord(e.pos, t), pts: e.pts })}
                </Text>
              </View>
            </View>
            {btn('d', e.id)}
          </View>
        ))
        : tb.t.map(e => (
          <View key={e.id} style={[s.swr, { borderTopColor: v.border2 }]}>
            <TeamLogo sd={sd} id={e.id} box={34} size={30} />
            <View style={s.tx}>
              <Text numberOfLines={1} style={[s.b, { color: v.t1 }]}>{sd.teams[e.id]?.n ?? '?'}</Text>
              <Text numberOfLines={1} style={[s.sm, { color: v.t3 }]}>{t('f1h.mine.teamLine', { pos: ord(e.pos, t), pts: e.pts })}</Text>
            </View>
            {btn('t', e.id)}
          </View>
        ))}
      <View style={[s.note, { backgroundColor: v.surface, borderColor: v.border }]}>
        <Text style={[s.noteT, { color: v.t3 }]}>
          {t('f1h.pick.note1')}
          <Text style={[s.noteB, { color: v.t2 }]}>{t('f1h.pick.noteAll')}</Text>
          {t('f1h.pick.note2')}
        </Text>
      </View>
    </F1Sheet>
  );
}

export function F1TrackSheet({ visible, onClose, row }: { visible: boolean; onClose: () => void; row: F1GpRow }) {
  const v = useV2();
  const { t } = useTranslation();
  const size = trackSize(row.cid);
  const [box, setBox] = useState({ w: 0, h: 300 });
  const [z, setZ] = useState({ k: 1, x: 0, y: 0 });
  const sc = sectorColors(v.isDark);
  const turns = turnsOf(row.cid);

  // Acerca o aleja con el centro fijo (`zoomBy` con px = py = .5); ⟲ lo deja completo.
  const zoomBy = (f: number) => {
    if (!size) return;
    setZ(o => {
      const k = Math.max(1, Math.min(6, o.k * f));
      const ax = o.x + size.w / o.k / 2;
      const ay = o.y + size.h / o.k / 2;
      const w = size.w / k;
      const h = size.h / k;
      return { k, x: Math.max(0, Math.min(size.w - w, ax - w / 2)), y: Math.max(0, Math.min(size.h - h, ay - h / 2)) };
    });
  };
  const vb: [number, number, number, number] | undefined = size ? [z.x, z.y, size.w / z.k, size.h / z.k] : undefined;

  return (
    <F1Sheet visible={visible} title={tl(row.circ)} onClose={() => { setZ({ k: 1, x: 0, y: 0 }); onClose(); }}>
      <View style={s.tzw}>
        <View
          style={[s.tz, { backgroundColor: v.card, borderColor: v.border }]}
          onLayout={e => setBox({ w: e.nativeEvent.layout.width - 2, h: e.nativeEvent.layout.height - 2 })}
        >
          {box.w > 0 && <F1Track cid={row.cid} mode="full" width={box.w} height={box.h} viewBox={vb} />}
        </View>
        {!!size && (
          <View style={s.tzb}>
            {([['＋', 1.6, 'f1h.track.in'], ['－', 0.625, 'f1h.track.out'], ['⟲', 0, 'f1h.track.reset']] as const).map(([l, f, a]) => (
              <Pressable
                key={l}
                onPress={() => (f ? zoomBy(f) : setZ({ k: 1, x: 0, y: 0 }))}
                accessibilityRole="button"
                accessibilityLabel={t(a)}
                style={[s.tzbB, { backgroundColor: v.elev, borderColor: v.border }]}
              >
                <Text style={[s.tzbT, { color: v.t1 }]}>{l}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
      {!!size && (
        <View style={s.leg}>
          <View style={s.legRow}>
            {[0, 1, 2].map(i => (
              <View key={i} style={s.legI}>
                <View style={[s.sq, { backgroundColor: sc[i] }]} />
                <Text style={[s.legT, { color: v.t2 }]}>{t('f1h.track.sector', { n: i + 1 })}</Text>
              </View>
            ))}
          </View>
          <View style={s.legI}>
            <View style={[s.fn, { backgroundColor: v.t1 }]} />
            <Text style={[s.legT, { color: v.t2 }]}>{t('f1h.track.finish')}</Text>
          </View>
          {!!turns && (
            <View style={s.legI}>
              <View style={[s.nb, { backgroundColor: v.surface, borderColor: v.t3 }]}>
                <Text style={[s.nbT, { color: v.t1 }]}>7</Text>
              </View>
              <Text style={[s.legT, { color: v.t2 }]}>{t('f1h.track.turn')}</Text>
            </View>
          )}
        </View>
      )}
    </F1Sheet>
  );
}

const s = StyleSheet.create({
  seg: { marginBottom: 6 },
  swr: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: 1 },
  tx: { flex: 1, minWidth: 0 },
  b: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  // El renglón con la marca del equipo mide 17.5 en el prototipo (la marca en línea crece la caja).
  smRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 17.5 },
  sm: { flexShrink: 1, fontSize: 11.5, lineHeight: 15.525 },
  fbtn: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1.5, flexShrink: 0 },
  fbtnT: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  note: { marginTop: 10, paddingVertical: 9, paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed' },
  noteT: { fontSize: 11.5, lineHeight: lh(11.5) },
  noteB: { fontWeight: '700' },
  tzw: { marginTop: 4 },
  tz: { height: 300, borderWidth: 1, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  tzb: { position: 'absolute', right: 8, bottom: 8, flexDirection: 'row', gap: 6 },
  tzbB: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tzbT: { fontSize: 18, fontWeight: '700', lineHeight: lh(18) },
  leg: { gap: 6, marginTop: 12, marginHorizontal: 2, marginBottom: 2 },
  legRow: { flexDirection: 'row', gap: 8 },
  legI: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  legT: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  sq: { width: 10, height: 10, borderRadius: 3, marginRight: 8 },
  fn: { width: 5, height: 14, borderRadius: 2, marginLeft: 2, marginRight: 11 },
  nb: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, marginLeft: -4, marginRight: 6, alignItems: 'center', justifyContent: 'center' },
  nbT: { fontSize: 10, fontWeight: '800', lineHeight: 12 },
});
