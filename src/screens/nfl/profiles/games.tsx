// Partidos en los perfiles de la NFL: la tarjeta de «Último / Próximo partido»
// (`matchCard()`) y el renglón del calendario de un equipo (`gameRow()`), con el
// nombre de la semana como lo da el servidor («Semana 13» / «Sem 13»).
import React from 'react';
import { useTranslation } from 'react-i18next';
import type { NflIndexGameRow } from '../../../services/nfl/types';
import type { NflSeasonIndex } from '../../../services/nfl/read';
import { nflWeekLabel } from '../home/nflLabels';
import { isFinal, resOf } from './model';
import { NflMatchCard, TeamGameRow } from './parts';
import { useDates, useNflNav } from './util';

/** Nombre de la semana de un partido: completo y corto («Sem 13»). */
export function useWeekText() {
  const { t } = useTranslation();
  return (ix: NflSeasonIndex | null | undefined, round: number) => {
    const w = ix?.weeks.find(x => x.index === round);
    if (!w) return { full: '', short: '' };
    const full = nflWeekLabel(w.key, w.label, t);
    const reg = /^reg_(\d+)$/.exec(w.key);
    return { full, short: reg ? t('nflp.weekShort', { n: Number(reg[1]) }) : full };
  };
}

export function teamRef(ix: NflSeasonIndex | null | undefined, id: string) {
  const x = ix?.teams[id];
  return { logo: x?.logo ?? '', name: x?.shortName || x?.name || '', code: x?.code ?? '' };
}

/** Tarjeta de un partido del equipo (`matchCard()`). */
export function TeamMatchCard({ g, ix }: { g: NflIndexGameRow; ix: NflSeasonIndex | null | undefined }) {
  const nav = useNflNav();
  const wk = useWeekText();
  const { dayLong, time } = useDates();
  const fin = isFinal(g);
  return (
    <NflMatchCard
      week={wk(ix, g.round).full}
      when={fin ? dayLong(g.timestamp) : `${dayLong(g.timestamp)} · ${time(g.timestamp)}`}
      away={teamRef(ix, g.awayId)}
      home={teamRef(ix, g.homeId)}
      score={fin ? [g.awayScore ?? 0, g.homeScore ?? 0] : null}
      onPress={() => nav.game(g.id)}
    />
  );
}

/** Renglón del calendario de un equipo (`gameRow()`). */
export function TeamCalRow({ g, k, ix, tappable = true }: { g: NflIndexGameRow; k: string; ix: NflSeasonIndex | null | undefined; tappable?: boolean }) {
  const { t } = useTranslation();
  const nav = useNflNav();
  const wk = useWeekText();
  const { date, time } = useDates();
  const fin = isFinal(g);
  const home = g.homeId === k;
  const opp = teamRef(ix, home ? g.awayId : g.homeId);
  const r = fin ? resOf(g, k) : null;
  return (
    <TeamGameRow
      top={wk(ix, g.round).short}
      sub={date(g.timestamp)}
      logo={opp.logo}
      text={t(home ? 'nflp.vs' : 'nflp.at2', { name: opp.name })}
      score={fin ? `${home ? g.homeScore : g.awayScore}–${home ? g.awayScore : g.homeScore}` : undefined}
      time={fin ? undefined : time(g.timestamp)}
      res={r}
      resLabel={r ? t(`nflp.res.${r}`) : undefined}
      onPress={tappable ? () => nav.game(g.id) : undefined}
    />
  );
}
