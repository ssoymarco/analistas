/**
 * football/on-demand-mapping.ts
 *
 * API-Sports → on-demand Firestore document mappers (shapes in
 * shared/football/model.ts). Pure functions — no I/O — so they can be tested
 * against recorded API responses.
 */
import type { FbAbsence, FbAbsenceType, FbCareerRow, FbCoachDoc, FbCoachRef, FbFixtureLite, FbFormRow, FbH2HRow, FbLeagueDoc, FbPlayerDoc, FbPlayerSeasonStat, FbPrediction, FbSearchPlayer, FbSearchTeam, FbSidelined, FbSquadPlayer, FbTeamDoc, FbTeamLeagueRef, FbTeamStatsDoc, FbTransfer, FbTrophy, FbVenue } from '../shared/football/model';
import type { AfCoachEntry, AfFixtureCore, AfInjuryEntry, AfLeagueEntry, AfLeagueFull, AfPlayerProfile, AfPlayerProfileEntry, AfPlayerSeasonBlock, AfPlayerSeasonEntry, AfPlayerTeamsEntry, AfPredictionEntry, AfSidelinedEntry, AfSquadEntry, AfTeamEntry, AfTeamSeasonStats, AfTransferEntry, AfTrophyEntry, AfVenue } from './apisports-types';
type Cacheless<T> = Omit<T, 'fetchedAt' | 'expiresAt'>;
export declare function mapVenue(v: AfVenue | null | undefined): FbVenue | null;
export declare function toFixtureLite(f: AfFixtureCore, withLeague: boolean): FbFixtureLite;
/**
 * Sort chronologically and, when a season is too large for one document
 * (catch-all friendlies competitions), keep the `max` fixtures nearest to now.
 */
export declare function capFixtures(rows: FbFixtureLite[], max: number, nowSec: number): {
    rows: FbFixtureLite[];
    truncated: boolean;
};
export declare function mapH2H(list: AfFixtureCore[] | undefined, excludeFixtureId: number): FbH2HRow[];
export declare function absenceType(type: string | null, reason: string | null): FbAbsenceType;
export declare function mapAbsences(list: AfInjuryEntry[], homeId: number): {
    home: FbAbsence[];
    away: FbAbsence[];
};
export declare function mapPrediction(p: AfPredictionEntry | undefined): FbPrediction | null;
/** Last finished matches of `teamId`, newest first. */
export declare function mapForm(list: AfFixtureCore[], teamId: number, max?: number): FbFormRow[];
export declare function mapSquad(entry: AfSquadEntry | undefined): FbSquadPlayer[];
/**
 * The coach currently in charge of `teamId`. `/coachs?team=` returns everyone
 * who ever had a stint there; old stints sometimes keep `end: null`, so the
 * open stint with the latest start wins.
 */
export declare function pickCurrentCoach(list: AfCoachEntry[], teamId: number): FbCoachRef | null;
/** Competitions whose current season is still running (or ended < 60 days ago). */
export declare function mapTeamLeagues(list: AfLeagueEntry[] | AfLeagueFull[], nowMs: number): FbTeamLeagueRef[];
/** The competition that defines a team's table and calendar. */
export declare function pickPrimaryLeague(leagues: FbTeamLeagueRef[], teamCountry: string | null, national: boolean): FbTeamLeagueRef | null;
export declare function mapTeam(entry: AfTeamEntry, squad: AfSquadEntry | undefined, coaches: AfCoachEntry[], leagues: AfLeagueEntry[] | AfLeagueFull[], nowMs: number): Cacheless<FbTeamDoc>;
export declare function mapTeamStats(s: AfTeamSeasonStats): Cacheless<FbTeamStatsDoc>;
export declare function mapPlayerStat(b: AfPlayerSeasonBlock): FbPlayerSeasonStat | null;
/** A team that represents a country (senior or youth side). */
export declare function looksNationalTeam(teamName: string, nationality: string | null): boolean;
export declare function mapPlayer(seasons: AfPlayerSeasonEntry[], profile: AfPlayerProfile | undefined, teams: AfPlayerTeamsEntry[], seasonsLoaded: number[]): Cacheless<FbPlayerDoc> | null;
/**
 * One key per competition whatever the spelling: "UEFA European Championship"
 * and "Euro" (2004), "FIFA Intercontinental Cup" and "FIFA Club World Cup"
 * (the Club World Cup until 2023). Pure — exported for tests.
 */
export declare function canonicalCompetition(name: string, season: number): string;
/**
 * A closed season's rows. Old seasons mostly come without a competition id and
 * often twice under two names (one copy with minutes, the other with assists);
 * some ids-less rows are plainly wrong (a "King's Cup" with 16 PJ/14 G repeated
 * every year next to the real one). Per team and competition:
 *  - with a row that has an id, that row wins; a row without id only fills its
 *    empty fields, and only when both count the same matches;
 *  - with none, the rows are merged field by field (largest value).
 * A super cup with more than a handful of matches is another competition's
 * numbers under the wrong name (Cristiano's "Super Cup 2022": 31 PJ/35 G, a
 * copy of his Pro League 2023/24) and is dropped.
 * Pure — exported for tests.
 */
export declare function mapCareerSeason(blocks: AfPlayerSeasonBlock[], season: number): FbCareerRow[];
/**
 * Titles and runner-up places, cleaned: the provider repeats competitions in
 * rows without a season (Cristiano: 94 rows = 61 with a season + 33 repeats),
 * and may list the same row twice. Other places (3rd…) are left out.
 */
export declare function mapTrophies(rows: AfTrophyEntry[]): FbTrophy[];
export declare function mapTransfers(entries: AfTransferEntry[]): FbTransfer[];
export declare function mapSidelined(rows: AfSidelinedEntry[]): FbSidelined[];
export declare function mapCoach(c: AfCoachEntry): Cacheless<FbCoachDoc>;
export declare function mapLeague(x: AfLeagueFull): Cacheless<FbLeagueDoc>;
export declare function mapSearchTeams(list: AfTeamEntry[], max?: number): FbSearchTeam[];
export declare function mapSearchPlayers(list: AfPlayerProfileEntry[], max?: number): FbSearchPlayer[];
/** "Luis Malagón" from firstname "Luis Ángel" + lastname "Malagón Velázquez" (API `name` is "L. Malagón"). */
export declare function fullPlayerName(p: AfPlayerProfile): string;
export {};
