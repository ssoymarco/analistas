// Pestaña Partidos del perfil de liga (`.fqrd` del prototipo): una ronda a la
// vez, con flechas para ir a la anterior o a la siguiente; se abre en la que
// está en curso. Los partidos van agrupados por día, con la misma tarjeta del
// inicio.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Note } from '../../../../ui/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import { BackIcon } from '../../../../ui/icons';
import { MatchCard } from '../../../../components/MatchCard';
import { parseRound } from '../../../../services/football/rounds';
import { roundDisplayName } from '../../../../utils/roundLabel';
import type { Match } from '../../../../data/types';
import { seasonPhases, seasonRounds } from '../logic';

/** Copa del Rey: se sortea ronda por ronda y no tiene cuadro fijo. */
const COPA_DEL_REY = 143;

export function PartidosPane({ leagueId, matches, past, onPressMatch }: {
  leagueId: number;
  matches: Match[];
  past: boolean;
  onPressMatch: (match: Match) => void;
}) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const { rounds, current } = useMemo(() => seasonRounds(matches), [matches]);
  const phases = useMemo(() => seasonPhases(matches), [matches]);
  const [picked, setPicked] = useState<number | null>(null);

  if (!rounds.length) return <Note>{t('lx.noMatches')}</Note>;

  const ri = picked != null && rounds[picked] ? picked : current;
  const round = rounds[ri];

  // Fechas completas en el idioma de la app (decisión del dueño, 6-dic-2026: aquí no hace falta ahorrar espacio).
  const lang = i18n.language || 'es';
  const daysFull = t('dates.daysFull', { returnObjects: true }) as unknown as string[];
  const monthsFull = t('dates.monthsFull', { returnObjects: true }) as unknown as string[];
  const dateOf = (date: string) => { const [y, m, d] = date.split('-').map(Number); return new Date(y, m - 1, d); };
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const fmt = (date: string, o: Intl.DateTimeFormatOptions, fallback: () => string) => {
    try { return dateOf(date).toLocaleDateString(lang, o) || fallback(); } catch { return fallback(); }
  };
  /** «Viernes, 4 de diciembre» (en una temporada anterior, con el año). */
  const dLong = (date: string) => cap(fmt(
    date, { weekday: 'long', day: 'numeric', month: 'long', ...(past ? { year: 'numeric' as const } : {}) },
    () => `${daysFull[dateOf(date).getDay()]}, ${dateOf(date).getDate()} ${monthsFull[dateOf(date).getMonth()]}${past ? ` ${date.slice(0, 4)}` : ''}`,
  ));
  /** «28 de noviembre». */
  const dDay = (date: string) => fmt(date, { day: 'numeric', month: 'long' }, () => `${dateOf(date).getDate()} ${monthsFull[dateOf(date).getMonth()]}`);
  const monthOf = (date: string) => fmt(date, { month: 'long' }, () => monthsFull[dateOf(date).getMonth()]);
  /** «Del 4 al 7 de diciembre», «Del 28 de noviembre al 1 de diciembre» o, si es un solo día, la fecha completa. */
  const range = (a: string, b: string) => {
    if (a === b) return dLong(a);
    const text = a.slice(0, 7) === b.slice(0, 7)
      ? t('lx.rangeSameMonth', { d1: dateOf(a).getDate(), d2: dateOf(b).getDate(), month: monthOf(a) })
      : t('lx.rangeFull', { from: dDay(a), to: dDay(b) });
    return past ? `${text} · ${b.slice(0, 4)}` : text;
  };

  // Nombre de la ronda; si la temporada tiene dos torneos, con el suyo delante.
  const info = parseRound(round.label);
  const base = roundDisplayName(round.label, t, round.matches[0]?.leagueId) || info.base || t('lx.tabMatches');
  const title = phases.length > 1 && info.phase ? `${info.phase} · ${base}` : base;

  const byDay = new Map<string, Match[]>();
  for (const m of round.matches) {
    if (!byDay.has(m.date)) byDay.set(m.date, []);
    byDay.get(m.date)!.push(m);
  }
  const dates = [...byDay.keys()].sort();
  const first = dates[0];
  const last = dates[dates.length - 1];
  const sub = `${range(first, last)}${ri === current && !past ? ` · ${t('lx.inCourse')}` : ''}`;

  const arrow = (dir: -1 | 1) => {
    const to = ri + dir;
    const off = to < 0 || to >= rounds.length;
    return (
      <Pressable
        disabled={off}
        onPress={() => setPicked(to)}
        accessibilityRole="button"
        accessibilityLabel={dir < 0 ? t('lx.prevRound') : t('lx.nextRound')}
        hitSlop={6}
        style={({ pressed }) => [s.arrow, { backgroundColor: v.surface, borderColor: v.border }, off && { opacity: 0.3 }, pressed && { opacity: 0.6 }]}
      >
        <View style={dir > 0 && s.flip}><BackIcon size={18} color={v.t1} /></View>
      </Pressable>
    );
  };

  return (
    <>
      <View style={[s.fqrd, { backgroundColor: v.card }]}>
        {arrow(-1)}
        <View style={s.mid}>
          <Text numberOfLines={1} style={[s.name, { color: v.t1 }]}>{title}</Text>
          <Text numberOfLines={1} style={[s.sub, { color: v.t3 }]}>{sub}</Text>
        </View>
        {arrow(1)}
      </View>
      {dates.map(d => {
        const list = byDay.get(d)!;
        return (
          <React.Fragment key={d}>
            <Text style={[s.day, { color: v.t2 }]}>{dLong(d)}</Text>
            <View style={[s.sec, { backgroundColor: v.card }]}>
              {list.map((m, i) => (
                <MatchCard key={m.id} match={m} onPress={onPressMatch} last={i === list.length - 1} />
              ))}
            </View>
          </React.Fragment>
        );
      })}
      {leagueId === COPA_DEL_REY && <Text style={[s.cap, { color: v.t3 }]}>{t('lx.copaDelReyCap')}</Text>}
    </>
  );
}

const s = StyleSheet.create({
  fqrd: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 14 },
  // Flechas (decisión del dueño, 6-dic-2026): botón redondo con el mismo trazo que «volver», centrado.
  arrow: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  flip: { transform: [{ scaleX: -1 }] },
  mid: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2 },
  name: { fontSize: 15, fontWeight: '800', lineHeight: lh(15) },
  sub: { fontSize: 12, lineHeight: lh(12) },
  day: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), marginTop: 8, marginHorizontal: 2, marginBottom: -2 },
  sec: { borderRadius: 12, overflow: 'hidden' },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8, paddingHorizontal: 4 },
});
