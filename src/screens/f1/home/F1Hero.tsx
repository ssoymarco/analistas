// La tarjeta del Gran Premio en el inicio de Motor (`hero` del prototipo):
// «RONDA 23 DE 23 · CIERRE DE TEMPORADA» con su estado, la bandera, el nombre
// completo, el circuito y las fechas, el trazado (que se amplía), y en medio
// lo que cambia con el momento (`gpMid`): la sesión que sigue con su cuenta
// regresiva y «Lo último», o el podio y la vuelta rápida cuando terminó.
// Abajo vueltas, kilómetros por vuelta y de carrera, y «Ver Gran Premio ›».
//
// Arriba a la derecha, junto al estado, la campana del Gran Premio (`gpBell`)
// mientras no termina; abre «Avisos · Gran Premio de …» (F1BellSheet). Su Modo
// Estadio no aparece: el servidor de Motor todavía no retrasa avisos.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import type { F1GpDoc, F1GpRow, F1SeasonDoc } from '../../../services/f1/types';
import { bestOf, gapRaw, gpState, lastDone, nextSession, raceOf, rounds, rowsOf, startMs, type F1Ses } from './f1Model';
import { cdText, dm, dwl, gapTxt, gpRange, hm, ord, sesName, tl } from './f1Labels';
import { Dv, mix } from './F1Bits';
import { F1Track, hasTrack } from './F1Track';
import { F1Bell } from './F1BellSheet';
import { useF1Bells } from './useF1Bells';

const km = (x: number | null | undefined) => (x == null ? '—' : String(Math.round(x * 10) / 10));

/** Cuenta regresiva que avanza cada segundo (`data-cd`). */
export function Countdown({ to, style }: { to: number; style: object }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return <Text style={style}>{cdText(to - now, t)}</Text>;
}

/**
 * Título en dos renglones parejos (`text-wrap: balance` del prototipo):
 * si el nombre no cabe en uno, se parte en la palabra que deja los dos
 * renglones más parecidos.
 */
function BalancedText({ style, children }: { style: React.ComponentProps<typeof Text>['style']; children: string }) {
  const [txt, setTxt] = useState(children);
  useEffect(() => setTxt(children), [children]);
  return (
    <Text
      style={style}
      onLayout={e => {
        // Dos renglones de 21.85: entre 1.5 y 2.5 alturas de renglón.
        const lines = e.nativeEvent.layout.height / 21.85;
        if (txt !== children || lines < 1.5 || lines > 2.5) return;
        const w = children.split(' ');
        let best = -1, diff = Infinity;
        for (let i = 1; i < w.length; i++) {
          const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length);
          if (d < diff) { diff = d; best = i; }
        }
        if (best > 0) setTxt(`${w.slice(0, best).join(' ')}\n${w.slice(best).join(' ')}`);
      }}
    >
      {txt}
    </Text>
  );
}

/** Estado del Gran Premio (`badge`). */
export function GpBadge({ state, isCur }: { state: ReturnType<typeof gpState>; isCur: boolean }) {
  const v = useV2();
  const { t } = useTranslation();
  const [key, bg, fg] =
    state === 'live' ? ['live', v.liveDim, v.live]
      : state === 'done' ? ['done', v.surface, v.t2]
        : state === 'on' ? ['on', v.emeraldDim, v.emerald]
          : isCur ? ['week', v.emeraldDim, v.emerald]
            : ['soon', v.surface, v.t2];
  return (
    <View style={[s.bdg, { backgroundColor: bg }]}>
      <Text style={[s.bdgT, { color: fg }]}>{t(`f1h.badge.${key}`)}</Text>
    </View>
  );
}

/** Podio de una carrera (`podium`): 2.º, 1.º y 3.º sobre sus escalones. */
export function Podium({ sd, ses, onDriver }: { sd: F1SeasonDoc; ses: F1Ses; onDriver: (id: string) => void }) {
  const v = useV2();
  const { t } = useTranslation();
  const rows = rowsOf(ses);
  const p = (n: number) => {
    const r = rows[n];
    if (!r) return <View key={n} style={{ flex: n ? 1 : 1.15 }} />;
    const small = n ? gapTxt(gapRaw(rows, r), t) : (r.tm || '').replace(/\.\d+$/, '');
    const step = n === 0
      ? { height: 40, backgroundColor: mix('#f59e0b', 0.22, v.surface) }
      : { height: n === 1 ? 28 : 20, backgroundColor: v.surface };
    return (
      <Pressable key={n} style={[s.p, { flex: n ? 1 : 1.15 }]} onPress={() => onDriver(r.d)} accessibilityRole="button">
        <Dv sd={sd} id={r.d} team={r.t} size={n ? 46 : 58} />
        <Text numberOfLines={1} style={[s.pb, { color: v.t1 }]}>{sd.drivers[r.d]?.s ?? '?'}</Text>
        <Text numberOfLines={1} style={[s.ps, { color: v.t3 }]}>{small}</Text>
        <View style={[s.stp, step]}>
          <Text style={[s.stpT, { color: n === 0 ? '#d97706' : v.t3 }]}>{n + 1}</Text>
        </View>
      </Pressable>
    );
  };
  return <View style={s.pod}>{[p(1), p(0), p(2)]}</View>;
}

export function F1Hero({ sd, row, doc, now, isCur, onOpen, onDriver, onTrack, onBell }: {
  sd: F1SeasonDoc;
  row: F1GpRow;
  doc: F1GpDoc | null | undefined;
  now: number;
  /** Es el Gran Premio de la semana. */
  isCur: boolean;
  onOpen: () => void;
  onDriver: (id: string) => void;
  onTrack: () => void;
  /** La campana del Gran Premio. */
  onBell: () => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const bells = useF1Bells();
  const n = rounds(sd).length;
  const g = { s: (doc?.s ?? row.s) as F1Ses[] };
  const race = raceOf(g);
  const st = gpState(sd, row, now);
  const done = st === 'done' && !!race && rowsOf(race).length > 0;
  const nx = nextSession(g, now);
  const ld = lastDone(g, now);
  const C = doc?.C;

  let mid: React.ReactNode = null;
  if (done && race) {
    const fl = race.fl;
    const fast = fl ? race.fast?.find(x => x.d === fl.d) : undefined;
    mid = (
      <>
        <Podium sd={sd} ses={race} onDriver={onDriver} />
        {!!fl && (
          <Text style={[s.flap, { color: v.t3 }]}>
            {t('f1h.fastLap')} <Text style={[s.flapB, { color: v.t2 }]}>{`${sd.drivers[fl.d]?.s ?? '?'} ${fl.time ?? ''}`}</Text>
            {fast?.lap ? t('f1h.fastLapAt', { n: fast.lap }) : ''}
          </Text>
        )}
      </>
    );
  } else if (nx) {
    mid = (
      <>
        <View style={[s.nxt, { backgroundColor: v.surface }]}>
          <View style={s.nxtL}>
            <Text style={[s.nxtS, { color: v.emerald }]}>{t('f1h.next')}</Text>
            <Text style={[s.nxtB, { color: v.t1 }]}>{sesName(nx.k, t)}</Text>
            <Text style={[s.nxtSp, { color: v.t3 }]}>{`${dwl(nx.d, t)} ${dm(nx.d, t)} · ${hm(nx.d, timeFormat)}`}</Text>
          </View>
          <Countdown to={startMs(nx)} style={[s.cd, { color: v.t1 }]} />
        </View>
        {!!ld && (
          <Text style={[s.flap, { color: v.t3 }]}>
            {t('f1h.latest')} <Text style={[s.flapB, { color: v.t2 }]}>{sesName(ld.k, t)}</Text>
            {` · ${ord(1, t)} ${sd.drivers[rowsOf(ld)[0].d]?.s ?? '?'} ${bestOf(ld)}`}
          </Text>
        )}
      </>
    );
  }

  return (
    <View style={[s.gpc, { backgroundColor: v.card, borderColor: v.border }]}>
      <View style={s.top}>
        <Text style={[s.topT, { color: v.t3 }]}>
          {t('f1h.round', { r: row.r, n }) + (row.r === n ? t('f1h.finale') : '')}
        </Text>
        <View style={s.gr}>
          <GpBadge state={st} isCur={isCur} />
          {st !== 'done' && <F1Bell on={bells.gOn(row)} onPress={onBell} label={t('av5.gpBell')} />}
        </View>
      </View>
      <View style={s.main}>
        <Pressable style={s.tx} onPress={onOpen} accessibilityRole="button">
          <RNText style={s.fl}>{row.fl}</RNText>
          <BalancedText key={row.full} style={[s.h2, { color: v.t1 }]}>{row.full}</BalancedText>
          <Text style={[s.pT, { color: v.t3 }]}>{`${tl(row.circ)} · ${gpRange(row, t)}`}</Text>
        </Pressable>
        {hasTrack(row.cid) && (
          <Pressable style={s.trkb} onPress={onTrack} accessibilityRole="button" accessibilityLabel={t('f1h.zoomTrack')}>
            <F1Track cid={row.cid} mode="mini" width={128} />
            <View style={[s.zm, { backgroundColor: v.surface, borderColor: v.border }]}>
              <Text style={[s.zmT, { color: v.t2 }]}>⤢</Text>
            </View>
          </Pressable>
        )}
      </View>
      {!!mid && (done ? <View>{mid}</View> : (
        <Pressable onPress={onOpen} accessibilityRole="button">{mid}</Pressable>
      ))}
      <View style={[s.facts, { borderTopColor: v.border2 }]}>
        {[
          [String(C?.laps || race?.laps || '—'), t('f1h.facts.laps')],
          [`${C?.len ? C.len.toFixed(3) : '—'} km`, t('f1h.facts.perLap')],
          [`${km(C?.dist)} km`, t('f1h.facts.race')],
        ].map(([b, l]) => (
          <View key={l} style={s.fact}>
            <Text style={[s.factB, { color: v.t1 }]}>{b}</Text>
            <Text style={[s.factS, { color: v.t3 }]}>{l}</Text>
          </View>
        ))}
      </View>
      <Pressable onPress={onOpen} accessibilityRole="button">
        <Text style={[s.go, { color: v.accent }]}>{t('f1h.seeGp')}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  gpc: { marginTop: 12, marginHorizontal: 16, marginBottom: 10, borderWidth: 1, borderRadius: 16, padding: 14 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  topT: { flexShrink: 1, fontSize: 10.5, fontWeight: '700', lineHeight: lh(10.5), letterSpacing: 0.735 },
  gr: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bdg: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8 },
  bdgT: { fontSize: 9.5, fontWeight: '800', lineHeight: lh(9.5), letterSpacing: 0.665 },
  main: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  tx: { flex: 1, minWidth: 0 },
  fl: { fontSize: 26, lineHeight: 26 },
  h2: { fontSize: 19, fontWeight: '800', lineHeight: 21.85, letterSpacing: -0.38, marginTop: 6, marginBottom: 3 },
  pT: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  trkb: { width: 132, padding: 2, borderRadius: 10, flexShrink: 0 },
  zm: {
    position: 'absolute', right: -2, bottom: -4, width: 22, height: 22, borderRadius: 11, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  zmT: { fontSize: 12, lineHeight: 14 },
  nxt: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    marginTop: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12,
  },
  nxtL: { flexShrink: 1 },
  nxtS: { fontSize: 9.5, fontWeight: '800', lineHeight: lh(9.5), letterSpacing: 0.76 },
  nxtB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14), marginTop: 1 },
  nxtSp: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  cd: { fontSize: 17, fontWeight: '800', lineHeight: lh(17), letterSpacing: 1.02, fontVariant: ['tabular-nums'] },
  flap: { marginTop: 10, fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), textAlign: 'center' },
  flapB: { fontWeight: '900' },
  pod: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 14 },
  p: { alignItems: 'center', gap: 4, minWidth: 0 },
  pb: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5), maxWidth: '100%' },
  ps: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5), fontVariant: ['tabular-nums'] },
  stp: {
    alignSelf: 'stretch', borderTopLeftRadius: 8, borderTopRightRadius: 8, marginTop: 4,
    alignItems: 'center', justifyContent: 'center',
  },
  stpT: { fontSize: 15, fontWeight: '900', lineHeight: lh(15) },
  facts: { flexDirection: 'row', gap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
  fact: { flex: 1, alignItems: 'center' },
  factB: { fontSize: 15, fontWeight: '800', lineHeight: lh(15), fontVariant: ['tabular-nums'] },
  factS: { fontSize: 9.5, fontWeight: '600', lineHeight: lh(9.5), letterSpacing: 0.475, textTransform: 'uppercase' },
  go: { marginTop: 12, fontSize: 12, fontWeight: '700', lineHeight: lh(12), textAlign: 'center' },
});
