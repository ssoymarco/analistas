// ── roundLabel — nombre de la ronda de un partido, traducido ────────────────
//
// API-Sports etiqueta las rondas en inglés: "Regular Season - 17",
// "Apertura - Quarter-finals", "Group Stage - 2", "Round of 16". El encabezado
// del partido decía "Jornada" fijo — también en la Liguilla (reporte del dueño,
// 1-dic-2026: Chivas–Pachuca, cuartos de final, salía "Liga MX · Jornada").
//
//   liga / grupos con número → "Jornada 17"
//   eliminatoria / previa    → "Cuartos de Final" (league.stages.* en los 7 idiomas;
//                              si no hay clave, el nombre en español de rounds.ts)
//   sin ronda                → ''  (el encabezado no muestra nada)

import { parseRound, translateRoundName } from '../services/football/rounds';

// Stage names come in English ("Regular Season", "Apertura - Quarter-finals").
// Each " - " separated part is mapped to a translation key (defined under
// `league.stages.*` in the locale files); unknown parts — tournament halves
// such as "Apertura" — pass through unchanged.
export const STAGE_KEY: Record<string, string> = {
  'regular season':   'regularSeason',
  'group stage':      'groupStage',
  'play-offs':        'playoffs',
  'playoffs':         'playoffs',
  'play offs':        'playoffs',
  'relegation':       'relegation',
  'championship round': 'championshipRound',
  'round of 32':      'roundOf32',
  'round of 16':      'roundOf16',
  'quarter-finals':   'quarterFinals',
  'quarter finals':   'quarterFinals',
  'semi-finals':      'semiFinals',
  'semi finals':      'semiFinals',
  'final':            'final',
  '3rd place final':  'thirdPlace',
  'third place':      'thirdPlace',
  'league stage':     'regularSeason',
  'league phase':     'regularSeason',
  'knockout round play-offs': 'playoffs',
};

/**
 * Competencias cuyo organizador llama a sus rondas de otra forma que el proveedor (decisión del dueño,
 * 9-dic-2026: se muestra el nombre oficial). Por id de liga: nombre del proveedor → clave de `league.stages`.
 */
const LEAGUE_STAGE_KEY: Record<string, Record<string, string>> = {
  // Copa Intercontinental de la FIFA: primera ronda, segunda ronda (Palmeiras–Toluca llegaba como
  // «Cuartos de Final»), Copa Challenger y final.
  '1168': { 'round of 16': 'firstRound', 'quarter-finals': 'secondRound', 'semi-finals': 'challengerCup' },
};

type T = (key: string, opts?: Record<string, unknown>) => string;

/** Translated name of one stage part ("Quarter-finals" → "Cuartos de Final"). */
export function stagePartName(part: string, t: T, leagueId?: string | number | null): string {
  const name = part.toLowerCase().trim();
  const key = LEAGUE_STAGE_KEY[String(leagueId ?? '')]?.[name] ?? STAGE_KEY[name];
  return key ? t(`league.stages.${key}`) : translateRoundName(part);
}

/**
 * Round of a match for headers: "Jornada 17", "Cuartos de Final", or '' when unknown.
 * `leagueId` lets a competition use its organizer's own round names (LEAGUE_STAGE_KEY).
 */
export function roundDisplayName(label: string | null | undefined, t: T, leagueId?: string | number | null): string {
  const r = parseRound(label);
  if (r.kind === 'knockout' || r.kind === 'qualifying') return r.base ? stagePartName(r.base, t, leagueId) : '';
  return r.number !== null ? `${t('matches.matchday')} ${r.number}` : '';
}
