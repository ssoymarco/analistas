// Cuadros de eliminatorias del básquetbol con la pieza común <Cuadro>
// (`paneCuadro` y `poCuadro` de docs/prototipos/multideporte/app.js):
//  - NBA Cup, a partido único desde cuartos de final: el número es el marcador.
//  - Playoffs de la NBA: una columna por ronda, el número son los juegos ganados
//    de la serie y debajo cada juego, a dos columnas.
// Los usa la pestaña Tabla del partido (con su llave resaltada) y la pestaña
// Playoffs del perfil de liga.
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { Note } from '../../../ui/v2/Blk';
import { Cuadro, type CuadroCol } from '../../../ui/v2/Cuadro';
import type { BkIndexGameRow, BkSeasonIndexDoc, BkTeamRef } from '../../../services/basketball/types';
import { readIndexGame } from '../../../services/basketball/types';
import type { BkSeasonIndex } from '../../../services/basketball/read';
import { getPastSeason } from '../profiles/data';
import { gameState, playoffSeries } from '../profiles/model';
import { isFinalRow } from './model';

const CUP_RD = ['qf', 'sf', 'f'] as const;
const PO_RD = ['po1', 'po2', 'po3', 'po4'] as const;

type Teams = Record<string, BkTeamRef>;

function sideOf(teams: Teams, openTeam: (id: string) => void) {
  return (id: string) => ({
    logo: <TeamLogo logo={teams[id]?.logo ?? ''} size={20} />,
    name: teams[id]?.shortName || teams[id]?.name || '',
    onPress: () => openTeam(id),
  });
}

/** NBA Cup: los partidos de eliminación (índice de la liga 422), por fecha: 4 de cuartos, 2 de semifinales y la final. */
export function BkCupCuadro({ rows, teams, curId, hi, openTeam, openGame, dateShort, timeOf }: {
  rows: BkIndexGameRow[];
  teams: Teams;
  curId?: string;
  hi: string[];
  openTeam: (id: string) => void;
  openGame: (id: string) => void;
  dateShort: (ts: number) => string;
  timeOf: (ts: number) => string;
}) {
  const { t } = useTranslation();
  const all = rows.filter(r => gameState(r) !== 'off').slice().sort((a, b) => a.timestamp - b.timestamp);
  const byRd = [all.slice(0, 4), all.slice(4, 6), all.slice(6, 7)];
  const rds = CUP_RD.map((k, i) => ({ k, list: byRd[i] })).filter(r => r.list.length);
  if (!rds.length) return null;
  const cols: CuadroCol[] = rds.map(r => ({
    title: t(`cq.bk.${r.k}`),
    ties: r.list.map(x => {
      const pl = x.homeScore != null && x.awayScore != null;
      const fin = isFinalRow(x);
      const cur = x.id === curId;
      return {
        key: x.id,
        a: x.awayId,
        b: x.homeId,
        v: pl ? [x.awayScore!, x.homeScore!] as [number, number] : null,
        w: fin ? (x.awayScore! > x.homeScore! ? 0 : 1) as 0 | 1 : null,
        done: fin,
        cur,
        legs: [{
          text: `${t('cq.legSingle')} · ${dateShort(x.timestamp)}${pl ? '' : ` · ${timeOf(x.timestamp)}`}`,
          cur,
          onPress: cur ? undefined : () => openGame(x.id),
        }],
      };
    }),
  }));
  const lastK = rds[rds.length - 1].k;
  const f = lastK === 'f' ? cols[cols.length - 1].ties[0] : null;
  const ch = f && f.w != null ? (f.w ? f.b : f.a) : null;
  return (
    <Cuadro
      cols={cols}
      hi={hi}
      miss={CUP_RD.slice(CUP_RD.indexOf(lastK) + 1).map(k => t(`cq.bk.${k}`))}
      side={sideOf(teams, openTeam)}
      champ={ch ? { name: teams[ch]?.name ?? '', logo: <TeamLogo logo={teams[ch]?.logo ?? ''} size={40} /> } : null}
      cap={t('cq.capBkCup')}
    />
  );
}

/** Playoffs de una temporada. `curId`: el partido abierto (sin él es el del perfil, que pone su propia tarjeta de campeón). */
export function BkPoCuadro({ index, curId, hi = [], champ, openTeam, openGame, dateShort }: {
  index: BkSeasonIndex;
  curId?: string;
  hi?: string[];
  /** Dibujar la tarjeta del campeón arriba (en el partido). */
  champ: boolean;
  openTeam: (id: string) => void;
  openGame: (id: string) => void;
  dateShort: (ts: number) => string;
}) {
  const { t } = useTranslation();
  const teams = index.teams;
  const series = playoffSeries(index, () => null);
  const rds = ([1, 2, 3, 4] as const).filter(r => series.some(p => p.round === r));
  if (!rds.length) return null;
  const code = (k: string) => teams[k]?.code || teams[k]?.shortName || '';
  const cols: CuadroCol[] = rds.map(r => ({
    title: t(`cq.bk.${PO_RD[r - 1]}`),
    ties: series.filter(p => p.round === r).map(p => ({
      key: `${p.a}_${p.b}`,
      a: p.a,
      b: p.b,
      v: [p.wa, p.wb] as [number, number],
      w: p.win ? (p.win === p.a ? 0 : 1) as 0 | 1 : null,
      done: !!p.win,
      g2: true,
      cur: !!curId && p.games.some(g => g.id === curId),
      legs: p.games.map((g, n) => {
        const cur = g.id === curId;
        const pl = g.ls != null && g.rs != null && g.state !== 'sched';
        const lead = (g.rs ?? 0) > (g.ls ?? 0) ? g.R : g.L;
        const text = pl
          ? `${t('cq.gameShort', { n: n + 1 })} · ${code(lead)} ${Math.max(g.ls!, g.rs!)}–${Math.min(g.ls!, g.rs!)}`
          : `${t('cq.gameShort', { n: n + 1 })} · ${dateShort(g.timestamp)}`;
        return { text, cur, onPress: cur ? undefined : () => openGame(g.id) };
      }),
    })),
  }));
  const f = series.find(p => p.round === 4);
  return (
    <Cuadro
      cols={cols}
      hi={hi}
      miss={PO_RD.slice(rds[rds.length - 1]).map(k => t(`cq.bk.${k}`))}
      side={sideOf(teams, openTeam)}
      champ={champ && f?.win ? { name: teams[f.win]?.name ?? '', logo: <TeamLogo logo={teams[f.win]?.logo ?? ''} size={40} /> } : null}
      cap={t('cq.capBkPo')}
    />
  );
}

/**
 * El calendario de la temporada del partido para el cuadro de playoffs: el índice
 * que ya leyó la pantalla o, si es de una temporada que no está guardada, el de
 * temporadas anteriores (el mismo que usa el perfil de liga).
 * `undefined` mientras carga, `null` si no se pudo.
 */
export function usePoIndex(leagueId: string, season: string, doc: BkSeasonIndexDoc | null | undefined, enabled: boolean) {
  const [past, setPast] = useState<{ key: string; value: BkSeasonIndex | null } | null>(null);
  const key = `${leagueId}_${season}`;
  const needPast = enabled && doc === null;
  useEffect(() => {
    if (!needPast) return;
    let alive = true;
    getPastSeason(leagueId, season)
      .then(d => { if (alive) setPast({ key, value: d?.index ?? null }); })
      .catch(() => { if (alive) setPast({ key, value: null }); });
    return () => { alive = false; };
  }, [needPast, leagueId, season, key]);
  if (!enabled) return undefined;
  if (doc) return { leagueId, season, games: (doc.games ?? []).map(readIndexGame), teams: doc.teams ?? {} } as BkSeasonIndex;
  if (doc === undefined) return undefined;
  return past && past.key === key ? past.value : undefined;
}

/** El cuadro de playoffs del partido, con su nota mientras carga o si falla. */
export function BkPoMatchCuadro({ index, ...rest }: Omit<React.ComponentProps<typeof BkPoCuadro>, 'index' | 'champ'> & { index: BkSeasonIndex | null | undefined }) {
  const { t } = useTranslation();
  if (index === undefined) return <Note>{t('cq.loading')}</Note>;
  if (index === null) return <Note strong={t('cq.failStrong')}>{t('cq.failText')}</Note>;
  return <BkPoCuadro index={index} champ {...rest} />;
}
