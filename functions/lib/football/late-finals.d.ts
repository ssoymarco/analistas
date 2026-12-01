/**
 * football/late-finals.ts
 *
 * Matches the live poller never saw being played. When the provider leaves a
 * fixture at "NS" during the whole match (feed-stall.ts) and corrects it hours
 * later straight to FT, only fbSyncFixtures notices — and the date endpoint it
 * reads carries no events, lineups or statistics. Before this module the
 * corrected match got its final score but its detail stayed frozen at the last
 * pre-kickoff fetch: 0 goals, 0 cards, no lineups (Liga MX quarter-finals,
 * 26 and 29-nov-2026), until some user happened to open it.
 *
 * fbSyncFixtures hands over every priority fixture whose status jumped to a
 * final one since its previous run. Those whose detail doc is already final
 * (the poller handled the match normally — the common case) are skipped with
 * one Firestore read each; the rest are re-fetched via /fixtures?ids= (20 per
 * call, events + lineups + statistics + players) and stored: detail doc, the
 * row's event lines/cards, and the league is marked for a standings refresh.
 *
 * No push is sent: a "final" hours after the whistle would be noise.
 */
import type { FbMatchDetailDoc } from '../shared/football/model';
/** Same bar as the poller's detail enrichment (it only enriches these). */
export declare const LATE_FINAL_MIN_POPULARITY = 20;
export interface LateFinalCandidate {
    id: string;
    leagueId: string;
}
/**
 * Did this fixture just become final without the poller? Pure — exported for
 * tests. `prevShort` is the status the sync stored on its previous run
 * (undefined on the first sighting: nothing to compare, so no).
 */
export declare function isLateFinalTransition(prevShort: string | undefined, short: string, popularity: number): boolean;
/** Detail doc already holds the final picture → nothing to do. Pure — exported for tests. */
export declare function detailIsFinal(d: Pick<FbMatchDetailDoc, 'statusShort'> | undefined | null): boolean;
/** Fetch + store the final detail of `ids` (no check). Returns how many were stored. */
export declare function storeFinalDetails(ids: string[], nowSec?: number): Promise<number>;
/**
 * Same, returning the ids stored: only fixtures the provider reports as final
 * are written (a fixture it still has as live or postponed is left alone).
 */
export declare function storeFinalDetailIds(ids: string[], nowSec?: number): Promise<string[]>;
/** Called by fbSyncFixtures with this run's late-final candidates. Never throws. */
export declare function healLateFinals(candidates: LateFinalCandidate[], nowSec: number): Promise<void>;
