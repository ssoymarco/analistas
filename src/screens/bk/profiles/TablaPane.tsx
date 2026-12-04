// Pestaña de la tabla (`paneTabla()` del módulo NBA), la misma en el perfil del equipo
// (angosta, con el equipo resaltado) y en el de la liga (ancha, que se desliza, y con
// la carrera a playoffs debajo): selector Oeste / Este / Divisiones, zonas de
// playoffs directo (1–6) y Play-In (7–10), leyenda y nota de las columnas.
// En la LNBP hay una sola tabla: sin selector ni zonas.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useV2 } from '../../../theme/v2';
import { TSeg } from '../../team/parts';
import { SubH } from '../../match/tabla/Parts';
import type { BkStandingRow } from '../../../services/basketball/types';
import { Cap, Legend, Pc, Pch } from './parts';
import { StandTable, WideTable, RaceRow, type StRow } from './table';
import { divKey, gamesLeft, isNba, raceLine, confOf, type Conf, type TableModel } from './model';
import { shortSeason } from './data';

export const stRow = (r: BkStandingRow): StRow => ({
  teamId: r.teamId, logo: r.team.logo, name: r.team.shortName || r.team.name,
  w: r.won, l: r.lost, pct: r.pct, gb: r.gamesBehind, n: r.played,
  home: r.home, away: r.away, pf: r.pointsFor, pa: r.pointsAgainst, l10: r.last10, streak: r.streak,
});

/** Etiquetas de las columnas de la tabla. */
export function useColumns() {
  const { t } = useTranslation();
  const k = ['pos', 'team', 'w', 'l', 'pct', 'gb', 'home', 'away', 'pf', 'pa', 'dif', 'l10', 'streak'] as const;
  return Object.fromEntries(k.map(x => [x, t(`bkp.col.${x}`)])) as Record<(typeof k)[number], string>;
}

/** «empatado», «medio juego», «1 juego», «3.5 juegos». */
export function useGamesText() {
  const { t } = useTranslation();
  return (x: number) => (x === 0 ? t('bkp.race.tied') : x === 0.5 ? t('bkp.race.half') : x === 1 ? t('bkp.race.one') : t('bkp.race.many', { n: x }));
}

type Seg = Conf | 'div';

export function TablaPane({ model, leagueId, season, highlight = [], wide, initial, onPressTeam }: {
  model: TableModel;
  leagueId: string;
  season: string;
  highlight?: string[];
  wide?: boolean;
  initial?: Conf | null;
  onPressTeam: (teamId: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const h = useColumns();
  const gtxt = useGamesText();
  const nba = isNba(leagueId);
  const [seg, setSeg] = useState<Seg>(initial ?? 'W');
  const Table = wide ? WideTable : StandTable;
  const zone = (n: number) => (n < 6 ? 'z1' : n < 10 ? 'z2' : null);
  const cut = (n: number) => n === 5 || n === 9;
  const cap = `${t('bkp.table.cap', { season: shortSeason(season) })}${wide ? t('bkp.table.capWide') : ''}${t('bkp.table.capCalc')}`;

  if (!nba || model.groups.length < 2) {
    return (
      <>
        {model.groups.map(g => (
          <Table key={g.name} rows={g.rows.map(stRow)} highlight={highlight} onPressTeam={onPressTeam} h={h} />
        ))}
        <Cap style={{ marginTop: -2 }}>{cap}</Cap>
      </>
    );
  }

  const group = model.groups.find(g => confOf(g) === seg);
  const race = wide && group ? raceRows(group.rows) : [];
  return (
    <>
      <TSeg<Seg>
        options={[{ key: 'W', label: t('bkp.conf.W') }, { key: 'E', label: t('bkp.conf.E') }, { key: 'div', label: t('bkp.table.divisions') }]}
        value={seg}
        onChange={setSeg}
      />
      {seg === 'div' ? (
        model.divisions.map(d => (
          <React.Fragment key={d.name}>
            <SubH>{t(`bkp.div.${divKey(d.name)}`, { defaultValue: divKey(d.name) })}</SubH>
            <Table rows={d.rows.map(stRow)} highlight={highlight} onPressTeam={onPressTeam} h={h} />
          </React.Fragment>
        ))
      ) : group ? (
        <>
          <Table rows={group.rows.map(stRow)} highlight={highlight} zone={zone} cut={cut} onPressTeam={onPressTeam} h={h} />
          <Legend items={[{ color: v.emerald, label: t('bkp.table.legendDirect') }, { color: v.accent, label: t('bkp.table.legendPI') }]} />
        </>
      ) : null}
      <Cap style={{ marginTop: -2 }}>{cap}</Cap>
      {seg !== 'div' && !!group && race.length > 0 && (
        <Pc>
          <Pch title={t('bkp.race.title')} right={t('bkp.race.left', { n: gamesLeft(group.rows) })} />
          {race.map(({ r, line }) => (
            <RaceRow
              key={r.teamId}
              pos={r.pos}
              logo={r.row.team.logo}
              name={r.row.team.shortName || r.row.team.name}
              text={t(`bkp.race.${line.key}`, { x: gtxt(line.x) })}
              kind={line.kind}
              tag={t(`bkp.race.${line.kind}`)}
              onPress={() => onPressTeam(r.row.teamId)}
            />
          ))}
        </Pc>
      )}
    </>
  );

  function raceRows(rows: BkStandingRow[]) {
    return rows.slice(3, 13).map((row, n) => {
      const line = raceLine(rows, row.teamId);
      return line ? { r: { row, teamId: row.teamId, pos: n + 4 }, line } : null;
    }).filter((x): x is NonNullable<typeof x> => !!x);
  }
}
