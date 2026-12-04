/**
 * services/f1/types.ts
 *
 * Tipos de Fórmula 1 (Motor) que lee la app v2 desde Firestore (colecciones f1_*).
 * La fuente única es functions/src/shared/f1/model.ts (el servidor los escribe
 * con esa misma forma); aquí solo se re-exportan.
 *
 * Ver docs/F1_SERVIDOR.md.
 */

export {
  F1_GROUP,
  F1_SESSION_NAME,
  F1_SESSION_SHORT,
  F1_SESSION_MINUTES,
  F1_POINTS,
  F1Topics,
  F1_COL,
  encodeRaceLine,
  parseRaceLine,
  encodeQualiLine,
  parseQualiLine,
  parseHistoryLine,
  pointsOf,
} from '../../../functions/src/shared/f1/model';

export type {
  F1Sport,
  F1SessionKind,
  F1SessionState,
  F1SessionGroup,
  F1SessionRef,
  F1Circuit,
  F1GpRow,
  F1Driver,
  F1DriverCareer,
  F1Team,
  F1GpResults,
  F1StandingDriver,
  F1StandingTeam,
  F1Table,
  F1DriverStats,
  F1TeamStats,
  F1SeasonDoc,
  F1CurrentDoc,
  F1ResultRow,
  F1QualiRow,
  F1GridRow,
  F1FastRow,
  F1PitRow,
  F1SessionDoc,
  F1GpDoc,
  F1FlowDoc,
  F1HistoryIndexRow,
  F1HistoryIndexDoc,
  F1HistoryRaceRow,
  F1HistoryRace,
  F1HistorySeasonDoc,
  F1RaceLine,
  F1QualiLine,
} from '../../../functions/src/shared/f1/model';
