// El cuadro de eliminatorias de fútbol (`FBP.bracket(k, partido)` y `ties()` de
// docs/prototipos/f1/fbp.js), dibujado con la pieza común <Cuadro>: el mismo en
// el perfil de liga (pestaña Cuadro o Liguilla) y en la pestaña Tabla de un
// partido de eliminatoria, donde su llave va resaltada.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { TeamLogo } from '../../../ui/TeamLogo';
import { Cuadro, ChampionCard as CuadroChampion, type CuadroCol, type CuadroTie } from '../../../ui/Cuadro';
import { translateNationalTeam } from '../../../utils/nationalTeams';
import type { CupLeg, CupRound, CupTie } from '../../../services/football/rounds';
import type { Team } from '../../../data/types';

/** Las rondas del cuadro, en orden (los nombres que arma `buildBracket`). */
export const KO = ['Ronda de 128', 'Ronda de 64', 'Dieciseisavos', 'Octavos de Final', 'Cuartos de Final', 'Semifinales', 'Final'];
const KO_KEY: Record<string, string> = {
  'Ronda de 128': 'r128',
  'Ronda de 64': 'r64',
  'Dieciseisavos': 'r32',
  'Octavos de Final': 'r16',
  'Cuartos de Final': 'qf',
  'Semifinales': 'sf',
  'Final': 'f',
};
/** MLS: su primera ronda (octavos) es al mejor de tres y cuentan los partidos ganados. */
const MLS = 253;

export interface BracketColumn {
  /** Nombre de la ronda en español, como lo arma `buildBracket`. */
  name: string;
  ties: CupTie[];
}

/** Columnas del cuadro: las rondas de `KO` que tienen partidos, en su orden. */
export function bracketColumns(rounds: CupRound[]): BracketColumn[] {
  return rounds
    .filter(r => r.ties.length > 0 && KO.includes(r.name))
    .sort((a, b) => KO.indexOf(a.name) - KO.indexOf(b.name))
    .map(r => ({ name: r.name, ties: r.ties }));
}

/** Tarjeta dorada del campeón de una liga (la de la pestaña Tabla del perfil). */
export function ChampionCard({ team, style }: { team: Team; style?: object }) {
  return <CuadroChampion name={translateNationalTeam(team.name)} logo={<TeamLogo logo={team.logo} size={40} />} style={style} />;
}

const legWinner = (leg: CupLeg): string | null => {
  if (leg.homeScore === null || leg.awayScore === null) return null;
  if (leg.homeScore !== leg.awayScore) return leg.homeScore > leg.awayScore ? leg.homeTeam.id : leg.awayTeam.id;
  if (leg.homePenScore !== undefined && leg.awayPenScore !== undefined && leg.homePenScore !== leg.awayPenScore) {
    return leg.homePenScore > leg.awayPenScore ? leg.homeTeam.id : leg.awayTeam.id;
  }
  return null;
};

export function FbCuadro({
  columns,
  leagueId,
  currentId,
  hi = [],
  onPressTeam,
  onPressLeg,
}: {
  columns: BracketColumn[];
  leagueId?: number | string;
  /** El partido abierto (pestaña Tabla del partido): su llave va resaltada. */
  currentId?: string;
  /** Sus dos equipos: su camino va arriba. */
  hi?: string[];
  onPressTeam: (team: Team) => void;
  onPressLeg: (leg: CupLeg) => void;
}) {
  const { t } = useTranslation();
  if (!columns.length) return null;
  const months = t('dates.monthsShort', { returnObjects: true }) as unknown as string[];
  const mls = Number(leagueId) === MLS;

  const teams = new Map<string, Team>();
  for (const c of columns) for (const tie of c.ties) { teams.set(tie.homeTeam.id, tie.homeTeam); teams.set(tie.awayTeam.id, tie.awayTeam); }

  const cols: CuadroCol[] = columns.map(col => {
    const ser = mls && col.name === 'Octavos de Final';
    return {
      title: t(`cq.fb.${KO_KEY[col.name]}`),
      // Como el prototipo: las llaves en el orden de su primer partido (y, a la misma hora, por partido).
      ties: col.ties.slice().sort((x, y) => (x.legs[0]?.timestamp ?? 0) - (y.legs[0]?.timestamp ?? 0) || Number(x.legs[0]?.fixtureId) - Number(y.legs[0]?.fixtureId)).map((tie): CuadroTie => {
        const a = tie.homeTeam.id;
        const b = tie.awayTeam.id;
        const tot: [number, number] = [0, 0];
        let pen: 0 | 1 | null = null;
        for (const leg of tie.legs) {
          if (leg.homeScore === null || leg.awayScore === null) continue;
          if (ser) {
            const w = leg.status === 'finished' ? legWinner(leg) : null;
            if (w) tot[w === a ? 0 : 1]++;
          } else {
            const same = leg.homeTeam.id === a;
            tot[0] += same ? leg.homeScore : leg.awayScore;
            tot[1] += same ? leg.awayScore : leg.homeScore;
            if (leg.homePenScore !== undefined && leg.awayPenScore !== undefined && leg.homePenScore !== leg.awayPenScore) {
              const w = legWinner(leg);
              pen = w === a ? 0 : 1;
            }
          }
        }
        const played = tie.legs.some(l => l.homeScore !== null && l.awayScore !== null);
        const done = ser ? Math.max(...tot) >= 2 : tie.isFinished;
        const w: 0 | 1 | null = ser
          ? (done && tot[0] !== tot[1] ? (tot[0] > tot[1] ? 0 : 1) : null)
          : tie.winner ? (tie.winner.id === a ? 0 : 1) : done && tot[0] === tot[1] ? pen : null;
        return {
          key: tie.id,
          a,
          b,
          w,
          v: played ? tot : null,
          done,
          cur: !!currentId && tie.legs.some(l => l.fixtureId === currentId),
          legs: tie.legs.map((leg, j) => {
            const label = ser
              ? t('cq.gameN', { n: j + 1 })
              : tie.legs.length > 1 ? t(j ? 'cq.legSecond' : 'cq.legFirst') : t('cq.legSingle');
            let text: string;
            if (leg.homeScore !== null && leg.awayScore !== null) {
              const pens = leg.homePenScore !== undefined && leg.awayPenScore !== undefined
                ? ` ${t('cq.pens', { a: leg.homePenScore, b: leg.awayPenScore })}`
                : '';
              text = `${label} · ${leg.homeTeam.shortName} ${leg.homeScore}–${leg.awayScore} ${leg.awayTeam.shortName}${pens}`;
            } else {
              const [, m, d] = leg.date.split('-').map(Number);
              text = `${label} · ${d} ${months[(m || 1) - 1]}`;
            }
            const cur = !!currentId && leg.fixtureId === currentId;
            return { text, cur, onPress: leg.fixtureId && !cur ? () => onPressLeg(leg) : undefined };
          }),
        };
      }),
    };
  });

  const lastCol = columns[columns.length - 1];
  const last = cols[cols.length - 1].ties;
  const chId = lastCol.name === 'Final' && last.length === 1 && last[0].w != null ? (last[0].w ? last[0].b : last[0].a) : null;
  const ch = chId ? teams.get(chId) : null;

  return (
    <Cuadro
      cols={cols}
      hi={hi}
      miss={KO.slice(KO.indexOf(lastCol.name) + 1).map(r => t(`cq.fb.${KO_KEY[r]}`))}
      side={id => {
        const team = teams.get(id)!;
        return { logo: <TeamLogo logo={team.logo} size={20} />, name: translateNationalTeam(team.name), onPress: () => onPressTeam(team) };
      }}
      champ={ch ? { name: translateNationalTeam(ch.name), logo: <TeamLogo logo={ch.logo} size={40} /> } : null}
      cap={`${t('cq.capFb')}${mls ? t('cq.capMls') : ''}`}
    />
  );
}
