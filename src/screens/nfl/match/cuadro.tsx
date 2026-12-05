// Cuadro de la postemporada de la NFL con la pieza común <Cuadro> (`poBracket`
// de docs/prototipos/f1/nfl.js): comodines, divisional, campeonatos de
// conferencia y Super Bowl, a partido único. El número es el marcador y el
// equipo de abajo juega en casa; el renglón dice la conferencia del local (o
// «Sede neutral» en el Super Bowl) y la fecha. Lo usan la pestaña Tabla de un
// partido de postemporada y la pestaña Playoffs del perfil de liga.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { Cuadro, type CuadroCol } from '../../../ui/v2/Cuadro';
import type { NflIndexGameRow, NflIndexTeam } from '../../../services/nfl/types';

/** Las rondas del cuadro por la clave de su semana (el Pro Bowl no entra). */
export const PO_KEYS = ['post_wc', 'post_div', 'post_conf', 'post_sb'] as const;
const PO_RD = ['wc', 'div', 'conf', 'sb'] as const;

const isFinal = (g: NflIndexGameRow) => g.homeScore != null && g.awayScore != null && /^(FT|AOT)$/.test(g.statusShort);

export function NflPoCuadro({ games, roundOf, teams, curId, hi = [], champ, openTeam, openGame, dateShort, timeOf }: {
  /** Los partidos de postemporada de la temporada. */
  games: NflIndexGameRow[];
  /** Ronda de cada partido: 0 comodines … 3 Super Bowl; -1 si no es del cuadro. */
  roundOf: (g: NflIndexGameRow) => number;
  teams: Record<string, NflIndexTeam>;
  /** El partido abierto: su llave va resaltada. */
  curId?: string;
  hi?: string[];
  /** Dibujar la tarjeta del campeón (en el perfil la pone el perfil). */
  champ: boolean;
  openTeam: (id: string) => void;
  /** Sin él, los partidos no se abren (temporadas anteriores). */
  openGame?: (id: string) => void;
  dateShort: (ts: number) => string;
  timeOf: (ts: number) => string;
}) {
  const { t } = useTranslation();
  const l = games.map(g => ({ g, rd: roundOf(g) })).filter(x => x.rd >= 0);
  const rds = [0, 1, 2, 3].filter(r => l.some(x => x.rd === r));
  if (!rds.length) return null;
  const conf = (id: string) => teams[id]?.conference ?? '';
  const cols: CuadroCol[] = rds.map(r => ({
    title: t(`cq.nfl.${PO_RD[r]}`),
    ties: l
      .filter(x => x.rd === r)
      .map(x => x.g)
      .sort((x, y) => Number(conf(x.homeId) === 'NFC') - Number(conf(y.homeId) === 'NFC') || x.timestamp - y.timestamp)
      .map(g => {
        const pl = g.homeScore != null && g.awayScore != null;
        const fin = isFinal(g);
        const cur = g.id === curId;
        return {
          key: g.id,
          a: g.awayId,
          b: g.homeId,
          v: pl ? [g.awayScore!, g.homeScore!] as [number, number] : null,
          w: fin ? (g.awayScore! > g.homeScore! ? 0 : 1) as 0 | 1 : null,
          done: fin,
          cur,
          legs: [{
            text: `${r === 3 ? t('cq.neutral') : conf(g.homeId)} · ${dateShort(g.timestamp)}${pl ? '' : ` · ${timeOf(g.timestamp)}`}`,
            cur,
            onPress: cur || !openGame ? undefined : () => openGame(g.id),
          }],
        };
      }),
  }));
  const last = rds[rds.length - 1];
  const sb = last === 3 ? cols[cols.length - 1].ties[0] : null;
  const ch = sb && sb.w != null ? (sb.w ? sb.b : sb.a) : null;
  return (
    <Cuadro
      cols={cols}
      hi={hi}
      miss={PO_RD.slice(last + 1).map(k => t(`cq.nfl.${k}`))}
      side={id => ({
        logo: <TeamLogo logo={teams[id]?.logo ?? ''} size={20} />,
        name: teams[id]?.shortName || teams[id]?.name || '',
        onPress: () => openTeam(id),
      })}
      champ={champ && ch ? { name: teams[ch]?.name ?? '', logo: <TeamLogo logo={teams[ch]?.logo ?? ''} size={40} /> } : null}
      cap={t('cq.capNfl')}
    />
  );
}
