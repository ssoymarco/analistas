// Pestaña «Circuito» del Gran Premio (`gpCirc` del prototipo): el trazado
// propio con sectores y curvas (se amplía en una hoja), tres cifras, los datos
// del circuito, quién más ha ganado aquí y los ganadores desde 2012.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { Blk, Kv, Note } from '../../../../ui/v2/Blk';
import { parseHistoryLine } from '../../../../services/f1/types';
import { F1_TRACKS } from '../../../../config/f1Tracks';
import type { GpCtx } from '../ctx';
import { km, turnsOf } from '../model';
import { TrackLegend, TrackSvg } from '../pieces/Track';

export function CircPane({ c }: { c: GpCtx }) {
  const v = useV2();
  const { gp, t, book } = c;
  const C = gp.C;
  const H = (gp.H ?? []).map(parseHistoryLine);
  const cnt: Record<string, number> = {};
  H.forEach(h => { cnt[h.w] = (cnt[h.w] || 0) + 1; });
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).filter(x => x[1] > 1).slice(0, 4);
  const track = F1_TRACKS[gp.cid];
  const turns = turnsOf(track);
  const [w, setW] = useState(0);
  const legend = { s: (n: number) => t('f1g.sector', { n }), fin: t('f1g.finLine'), turn: t('f1g.turnNo') };
  const facts: Array<[string, string]> = [
    [C.len ? C.len.toFixed(3) : '—', t('f1g.kmLap')],
    [C.laps ? String(C.laps) : '—', t('f1g.lapsWord')],
    turns ? [String(turns), t('f1g.turns')] : [km(C.dist), t('f1g.kmRace')],
  ];
  return (
    <>
      {track ? (
        <Blk title={gp.circ}>
          <Pressable
            onPress={c.openTrack}
            accessibilityRole="button"
            accessibilityLabel={t('f1g.zoomTrack')}
            style={[s.trkw, { backgroundColor: v.surface }]}
            onLayout={e => setW(e.nativeEvent.layout.width - 12)}
          >
            {w > 0 && <TrackSvg track={track} width={w} />}
            <View style={s.zm}>
              <Text style={s.zmText}>⤢ {t('f1g.zoom')}</Text>
            </View>
          </Pressable>
          <TrackLegend track={track} labels={legend} />
        </Blk>
      ) : null}
      <View style={s.tiles}>
        {facts.map(([b, l]) => (
          <View key={l} style={[s.tile, { backgroundColor: v.surface, borderColor: v.border }]}>
            <Text style={[s.tileB, { color: v.t1 }]}>{b}</Text>
            <Text style={[s.tileSpan, { color: v.t3 }]}>{l}</Text>
          </View>
        ))}
      </View>
      <Blk title={t('f1g.circData')}>
        <Kv first label={t('f1g.city')} value={gp.city} />
        <Kv label={t('f1g.raceDist')} value={`${km(C.dist)} km`} last={!C.rec && !C.first && !C.cap} />
        {!!C.rec && <Kv label={t('f1g.lapRecord')} value={`${C.rec.time} · ${C.rec.driver} (${C.rec.year})`} last={!C.first && !C.cap} />}
        {!!C.first && <Kv label={t('f1g.firstGp')} value={String(C.first)} last={!C.cap} />}
        {!!C.cap && <Kv label={t('f1g.capacity')} value={C.cap.toLocaleString('es-MX')} last />}
      </Blk>
      {!!top.length && (
        <Blk title={t('f1g.mostWins')}>
          {top.map(([id, n], i) => <Kv key={id} first={i === 0} last={i === top.length - 1} label={book.driver(id).n} value={String(n)} />)}
        </Blk>
      )}
      {H.length ? (
        <Blk title={t('f1g.winners')}>
          <View style={s.hh}>
            <Text style={[s.hhText, s.c1, { color: v.t3 }]}>{t('f1g.year')}</Text>
            <Text style={[s.hhText, s.c2, { color: v.t3 }]}>{t('f1g.winner')}</Text>
            <Text style={[s.hhText, s.c3, { color: v.t3 }]}>{t('f1g.pole')}</Text>
          </View>
          {H.map(h => (
            <View key={h.y} style={[s.hr, { borderTopColor: v.border2 }]}>
              <Text style={[s.hrSpan, s.c1, { color: v.t3 }]}>{h.y}</Text>
              <Text numberOfLines={1} style={[s.hrB, s.c2, { color: v.t1 }]}>{book.driver(h.w).n}</Text>
              <Text numberOfLines={1} style={[s.hrSpan, s.c3, { color: v.t3 }]}>{h.pole ? book.driver(h.pole).s : '—'}</Text>
            </View>
          ))}
        </Blk>
      ) : (
        <Note strong={t('f1g.noHistB')}>{t('f1g.noHist')}</Note>
      )}
    </>
  );
}

const s = StyleSheet.create({
  trkw: { borderRadius: 12, padding: 6 },
  zm: { position: 'absolute', right: 8, bottom: 8, borderRadius: 8, paddingVertical: 3, paddingHorizontal: 8, backgroundColor: 'rgba(24,24,24,0.78)' },
  zmText: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), color: '#fff' },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' },
  tileB: { fontSize: 20, fontWeight: '900', lineHeight: lh(20), fontVariant: ['tabular-nums'] },
  tileSpan: { fontSize: 11, fontWeight: '600', lineHeight: lh(14), textAlign: 'center' },
  hh: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingBottom: 4 },
  hhText: { fontSize: 10, fontWeight: '700', lineHeight: lh(10) },
  hr: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 7, borderTopWidth: 1 },
  hrSpan: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  hrB: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  c1: { width: 44 },
  c2: { flex: 1, minWidth: 0 },
  c3: { width: 92, textAlign: 'right' },
});
