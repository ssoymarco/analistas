// Tarjeta de un juego de béisbol, igual a `card()` de bb.js: la visita a la
// izquierda y el local a la derecha (decisión del dueño), la hora al centro antes
// del juego; en vivo el marcador con «Alta 5.ª» / «Baja 5.ª» / «Extra» en rojo y
// la carrera nueva que destella (`.bbfl`); al terminar «Final», «Final · EE» o
// «Final · 7 ent.» con el perdedor atenuado. Debajo, centrado, cómo va la serie
// (`.vn.bbsx`) o, en vivo, «2 carreras de Yankees en esta entrada». Los que no se
// jugaron dicen «Pospuesto», «Cancelado» o «Suspendido» (`.tp.off`). En Favoritos
// lleva arriba su liga (`.mc-meta`).
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { SportIcon } from '../../../ui/v2/icons';
import { AnimatedPressable } from '../../../components/AnimatedPressable';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { formatMatchTime } from '../../../utils/formatMatchTime';
import { bbLocalTime, type BbSeasonIndex } from '../../../services/baseball/read';
import type { BbGameDoc, BbTeamRef } from '../../../services/baseball/types';
import { BkLiveBadge } from '../../bk/home/BkCard';
import { BbCrest } from '../Crest';
import { bbExtra, bbHalfRuns, bbSegShort, bbSerieTxt } from '../labels';

/** Lo último que se vio de cada juego en vivo: una carrera nueva destella al llegar. */
const seen = new Map<string, [number, number]>();

/** Un número del marcador que destella cuando cambia (`.bbfl`: rojo y 1.3× y vuelve en 2.8 s). */
function FlashNum({ value, flash, dim }: { value: number; flash: number; dim?: boolean }) {
  const v = useV2();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!flash) return;
    a.setValue(1);
    Animated.sequence([
      Animated.delay(1120),
      Animated.timing(a, { toValue: 0, duration: 1680, easing: Easing.out(Easing.quad), useNativeDriver: false }),
    ]).start();
  }, [flash, a]);
  const base = dim ? v.t3 : v.t1;
  return (
    <Animated.Text
      allowFontScaling={false}
      style={[s.num, { color: a.interpolate({ inputRange: [0, 1], outputRange: [base, v.live] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.3] }) }] }]}
    >
      {value}
    </Animated.Text>
  );
}

function Team({ team, right, win }: { team: BbTeamRef; right?: boolean; win: boolean }) {
  const v = useV2();
  const logo = <BbCrest team={team} size={24} />;
  return (
    <View style={[s.tm, right && s.tmR]}>
      {!right && logo}
      <Text numberOfLines={1} style={[s.name, { color: v.t1 }, right && s.nameR, win && s.win]}>{team.shortName || team.name}</Text>
      {right && logo}
    </View>
  );
}

/** Lo que dice un juego que no se jugó al tocarlo (el prototipo no lo abre). */
export function bbUnplayedToast(g: BbGameDoc, t: (k: string) => string): string | null {
  if (g.status === 'postponed') return t('bb.toast.postponed');
  if (g.status === 'canceled' || g.status === 'suspended') return t('bb.toast.notPlayed');
  if (g.status === 'finished' && (g.homeScore == null || g.awayScore == null)) return t('bb.toast.noData');
  return null;
}

export function BbCard({ game: g, ix, last, meta, why, onPress }: {
  game: BbGameDoc;
  /** Calendario de su temporada (para cómo va la serie). */
  ix?: BbSeasonIndex | null;
  last?: boolean;
  /** Línea de liga de Favoritos («LMP · Segunda vuelta»). */
  meta?: string;
  /** «Sigues este juego» (`.why`). */
  why?: string;
  onPress: (g: BbGameDoc) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const hs = g.homeScore, as = g.awayScore;
  const scored = hs != null && as != null;
  const fin = g.status === 'finished' && scored;
  const live = g.status === 'live';
  const lw = fin && as! > hs!;
  const rw = fin && hs! > as!;

  // La carrera nueva: el lado cuyo marcador subió desde la última vez que se vio.
  const prev = seen.get(g.id);
  const flashA = live && scored && prev && as! > prev[0] ? as! : 0;
  const flashH = live && scored && prev && hs! > prev[1] ? hs! : 0;
  useEffect(() => {
    if (live && scored) seen.set(g.id, [as!, hs!]); else seen.delete(g.id);
  }, [g.id, live, scored, as, hs]);

  let center: React.ReactNode;
  let wide = fin;
  if (live && scored) {
    wide = true;
    center = (
      <>
        <View style={s.sc}>
          <FlashNum value={as!} flash={flashA} />
          <Text style={[s.dash, { color: v.t3 }]}>—</Text>
          <FlashNum value={hs!} flash={flashH} />
        </View>
        <Text numberOfLines={1} style={[s.stt, s.sttLv, { color: v.live }]}>{bbSegShort(g, t)}</Text>
      </>
    );
  } else if (fin) {
    const n = Math.max(g.awayInnings.length, g.homeInnings.length);
    const tail = bbExtra(g) ? t('bb.card.finalEE') : n > 0 && n < 9 ? t('bb.card.finalInn', { n }) : t('bb.card.final');
    center = (
      <>
        <View style={s.sc}>
          <Text style={[s.num, { color: lw ? v.t1 : v.t3 }]}>{as}</Text>
          <Text style={[s.dash, { color: v.t3 }]}>—</Text>
          <Text style={[s.num, { color: rw ? v.t1 : v.t3 }]}>{hs}</Text>
        </View>
        <Text numberOfLines={1} style={[s.stt, { color: v.t3 }]}>{tail}</Text>
      </>
    );
  } else if (live) {
    center = <BkLiveBadge />;
  } else if (g.status === 'scheduled') {
    wide = timeFormat === '12h';
    center = (
      <View style={[s.tp, { backgroundColor: v.surface }]}>
        <Text numberOfLines={1} style={[s.tpText, { color: v.t2 }]}>{formatMatchTime(bbLocalTime(g.timestamp), timeFormat)}</Text>
      </View>
    );
  } else {
    const k = g.status === 'postponed' ? 'bb.card.postponed' : g.status === 'canceled' ? 'bb.card.canceled' : g.status === 'suspended' ? 'bb.card.suspended' : 'bb.card.noData';
    center = (
      <View style={[s.tp, s.tpOff, { backgroundColor: v.surface }]}>
        <Text numberOfLines={1} style={[s.tpOffText, { color: v.t3 }]}>{t(k)}</Text>
      </View>
    );
  }

  const hr = bbHalfRuns(g);
  const sx = hr
    ? t('bb.card.runsInHalf', { count: hr.runs, team: hr.side === 'home' ? g.home.shortName : g.away.shortName })
    : bbSerieTxt(g, ix, t);

  return (
    <AnimatedPressable
      style={[s.mc, { backgroundColor: v.card, borderBottomColor: v.border }, last && s.last]}
      onPress={() => onPress(g)}
      scaleValue={0.98}
      haptic="none"
    >
      {!!meta && (
        <View style={s.meta}>
          <SportIcon sport="bb" size={12} color={v.t3} />
          <Text numberOfLines={1} style={[s.metaText, { color: v.t3 }]}>{meta}</Text>
          {!!why && (
            <View style={[s.why, { backgroundColor: v.emeraldDim }]}>
              <Text numberOfLines={1} style={[s.whyT, { color: v.emerald }]}>{why}</Text>
            </View>
          )}
        </View>
      )}
      <View style={s.row}>
        <Team team={g.away} win={lw} />
        <View style={[s.ctr, wide && s.wide]}>{center}</View>
        <Team team={g.home} right win={rw} />
      </View>
      {!!sx && (
        <View style={s.vn}>
          <Text numberOfLines={1} style={[s.vnText, { color: v.t3 }]}>{sx}</Text>
        </View>
      )}
    </AnimatedPressable>
  );
}

const s = StyleSheet.create({
  mc: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  last: { borderBottomWidth: 0 },
  meta: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: -2, marginBottom: 8 },
  metaText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5), flexShrink: 1 },
  why: { marginLeft: 'auto', maxWidth: '54%', paddingVertical: 2, paddingHorizontal: 7, borderRadius: 7 },
  whyT: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },
  row: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 6 },
  tm: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  tmR: { justifyContent: 'flex-end' },
  name: { fontSize: 13, fontWeight: '500', lineHeight: lh(13), letterSpacing: -0.15, flexShrink: 1 },
  nameR: { textAlign: 'right' },
  win: { fontWeight: '700' },
  ctr: { width: 76, alignItems: 'center', flexShrink: 0 },
  wide: { width: 98 },
  sc: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  num: { ...scoreFont(19, '800'), lineHeight: lh(19) },
  dash: { fontSize: 13, fontWeight: '400', lineHeight: lh(13) },
  stt: { fontSize: 10, lineHeight: lh(10), marginTop: 2 },
  sttLv: { fontWeight: '700' },
  tp: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  tpText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  tpOff: { paddingHorizontal: 7, paddingVertical: 5 },
  tpOffText: { fontSize: 10.5, fontWeight: '700', lineHeight: lh(10.5) },
  vn: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'center', marginTop: 6 },
  vnText: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), letterSpacing: 0.15, flexShrink: 1 },
});
