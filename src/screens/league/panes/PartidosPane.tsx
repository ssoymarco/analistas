// Pestaña Partidos del perfil de liga (`.fqrd` del prototipo): una ronda a la
// vez, con flechas para ir a la anterior o a la siguiente; se abre en la que
// está en curso. Los partidos van agrupados por día, con la misma tarjeta del
// inicio.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { Note } from '../../../ui/v2/Blk';
import { lh, useV2 } from '../../../theme/v2';
import { MatchCard } from '../../../components/MatchCard';
import { parseRound } from '../../../services/football/rounds';
import { roundDisplayName } from '../../../utils/roundLabel';
import type { Match } from '../../../data/types';
import { SubH } from '../../match/tabla/Parts';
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
  const { t } = useTranslation();
  const { rounds, current } = useMemo(() => seasonRounds(matches), [matches]);
  const phases = useMemo(() => seasonPhases(matches), [matches]);
  const [picked, setPicked] = useState<number | null>(null);

  if (!rounds.length) return <Note>{t('lx.noMatches')}</Note>;

  const ri = picked != null && rounds[picked] ? picked : current;
  const round = rounds[ri];

  const days = t('dates.daysShort', { returnObjects: true }) as unknown as string[];
  const months = t('dates.monthsShort', { returnObjects: true }) as unknown as string[];
  /** «vie 4 dic» (en una temporada anterior, con el año al final del rango). */
  const dShort = (date: string) => {
    const [y, m, d] = date.split('-').map(Number);
    return `${days[new Date(y, m - 1, d).getDay()].toLowerCase()} ${d} ${months[m - 1]}`;
  };
  const year = (date: string) => (past ? ` ${date.slice(0, 4)}` : '');

  // Nombre de la ronda; si la temporada tiene dos torneos, con el suyo delante.
  const info = parseRound(round.label);
  const base = roundDisplayName(round.label, t) || info.base || t('lx.tabMatches');
  const title = phases.length > 1 && info.phase ? `${info.phase} · ${base}` : base;

  const byDay = new Map<string, Match[]>();
  for (const m of round.matches) {
    if (!byDay.has(m.date)) byDay.set(m.date, []);
    byDay.get(m.date)!.push(m);
  }
  const dates = [...byDay.keys()].sort();
  const first = dates[0];
  const last = dates[dates.length - 1];
  const sub = `${first === last ? dShort(first) : t('lx.rangeTo', { from: dShort(first), to: dShort(last) })}${year(last)}${ri === current && !past ? ` · ${t('lx.inCourse')}` : ''}`;

  const arrow = (dir: -1 | 1) => {
    const to = ri + dir;
    const off = to < 0 || to >= rounds.length;
    return (
      <Pressable
        disabled={off}
        onPress={() => setPicked(to)}
        accessibilityRole="button"
        accessibilityLabel={dir < 0 ? t('lx.prevRound') : t('lx.nextRound')}
        style={[s.arrow, { backgroundColor: v.surface }, off && { opacity: 0.3 }]}
      >
        <Text allowFontScaling={false} style={[s.arrowText, { color: v.t1 }]}>{dir < 0 ? '‹' : '›'}</Text>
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
            <SubH>{`${dShort(d)}${year(d)}`}</SubH>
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
  fqrd: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6, borderRadius: 14 },
  // En el prototipo el botón no centra el texto (text-align: start): la flecha queda pegada a la izquierda.
  arrow: { width: 40, height: 40, borderRadius: 12, alignItems: 'flex-start', justifyContent: 'center' },
  arrowText: { fontSize: 20, fontWeight: '700', lineHeight: 29 },
  mid: { flex: 1, minWidth: 0, alignItems: 'center' },
  name: { fontSize: 14.5, fontWeight: '800', lineHeight: 21.025 },
  sub: { fontSize: 11, lineHeight: lh(11) },
  sec: { borderRadius: 12, overflow: 'hidden' },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8, paddingHorizontal: 4 },
});
