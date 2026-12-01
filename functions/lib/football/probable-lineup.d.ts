/**
 * football/probable-lineup.ts
 *
 * Our own "probable lineup". API-Sports publishes no predicted XIs, only the
 * confirmed lineup about an hour before kick-off. Until then the app shows the
 * confirmed XI of each team's PREVIOUS match, labelled with where it comes
 * from ("según su último partido · vs Atlas, 28 nov").
 *
 * Built inside the match preview (fbOnDemand kind 'matchPreview'), which already
 * knows each team's last results (the form rows carry the fixture ids):
 *  - the previous match's fb_match_details doc is reused → 0 provider calls;
 *  - when it is missing (a match nobody opened, a league the poller doesn't
 *    enrich) both teams' previous fixtures are fetched with ONE
 *    /fixtures?ids=a-b call, stored like a late final, and reused by everyone.
 *
 * Rules (owner, 1-dic-2026):
 *  - only when that previous match is at most 21 days before this one
 *    (after a long break the old XI says little → nothing is shown);
 *  - a player on the provider's absence list for THIS match is flagged;
 *  - a player sent off in that previous match is flagged as probably
 *    suspended (our own rule — API-Sports reports no Liga MX absences).
 */
import type { FbAbsence, FbFormRow, FbMatchDetailDoc, FbMatchDoc, FbProbableLineup } from '../shared/football/model';
export declare const PROBABLE_MAX_AGE_DAYS = 21;
/** The previous match the probable XI is taken from, or null. Pure. */
export declare function pickSourceMatch(form: FbFormRow[] | undefined, kickoffSec: number): FbFormRow | null;
/** Does this stored detail already answer the question (lineup there, or final without one)? Pure. */
export declare function detailUsable(detail: FbMatchDetailDoc | null | undefined, teamId: string): boolean;
/**
 * The probable XI for `teamId` from its previous match's detail doc. Pure.
 * Match facts (rating, cards, goals, subs) are dropped: only who started where.
 */
export declare function buildProbableLineup(teamId: string, source: FbFormRow, detail: FbMatchDetailDoc | null | undefined, absences?: FbAbsence[]): FbProbableLineup | null;
/**
 * Both probable XIs for `match`. Reads the previous matches' detail docs and,
 * only if one is missing or incomplete AND `mayFetch` allows it, fetches them
 * in a single provider call. Never throws (a preview must not fail over this).
 */
export declare function loadProbableLineups(match: Pick<FbMatchDoc, 'id' | 'timestamp' | 'homeTeam' | 'awayTeam'>, form: {
    home: FbFormRow[];
    away: FbFormRow[];
}, absences: {
    home: FbAbsence[];
    away: FbAbsence[];
}, mayFetch: () => Promise<boolean>): Promise<{
    home: FbProbableLineup | null;
    away: FbProbableLineup | null;
}>;
