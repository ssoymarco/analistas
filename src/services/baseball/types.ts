/**
 * services/baseball/types.ts
 *
 * Tipos de béisbol que lee la app v2 desde Firestore (colecciones bb_*).
 * La fuente única es functions/src/shared/baseball/model.ts y teams.ts (el
 * servidor escribe con esa misma forma); aquí solo se re-exportan.
 *
 * Ver docs/BEISBOL_SERVIDOR.md. Ojo: el `id` de un equipo es su perfil (Charros
 * en la LMP es 100303); para seguirlo, temas y escudo se usa `club ?? id`.
 */

export {
  BB_CLUB, BB_COL, BB_KIND_LABEL, BB_LEAGUES, BB_LG_OF, BB_WINTER, BbTopics,
  bbClubOf, bbIsPost, bbOrd, bbProviderId, bbSeasonKey, bbHalfText, bbSeasonLabel, bbSeriesBest,
  decodeInnings, parseIndexGame, parseReading, parseSeg,
} from '../../../functions/src/shared/baseball/model';

export {
  BB_ALIAS, LMB_TEAMS, LMP_ALIAS, LMP_TEAMS, MLB_DIVISIONS, MLB_TEAMS, bbProfileId, bbTeamInfo, bbTeamTable,
} from '../../../functions/src/shared/baseball/teams';

export type {
  BbBracketRound, BbBracketSeries, BbGameDetailDoc, BbGameDoc, BbH2HDoc, BbIndexGame, BbIndexGameTuple,
  BbKind, BbLg, BbOddsDoc, BbOddsReading, BbPlayoffs, BbReading, BbSeasonIndexDoc, BbSeg, BbSeriesRef,
  BbStandingRow, BbStandingsDoc, BbStandingsGroup, BbStatus, BbTeamRef, BbWinProbDoc,
} from '../../../functions/src/shared/baseball/model';

export type { BbTeamInfo } from '../../../functions/src/shared/baseball/teams';
