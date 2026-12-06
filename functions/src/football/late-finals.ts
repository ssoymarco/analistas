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

import { cleanDetail } from './photo-filler';
import * as logger from 'firebase-functions/logger';
import { db } from '../admin-init';
import type { FbMatchDetailDoc } from '../shared/football/model';
import { afGet } from './apisports';
import type { AfFixtureFull } from './apisports-types';
import { isFinishedShort, isLiveShort, mapFixtureToDetail, mapFixtureToMatch } from './mapping';
import { COL, commitSets, detailWrite, markStandingsDirty, matchWrite } from './store';

/** Same bar as the poller's detail enrichment (it only enriches these). */
export const LATE_FINAL_MIN_POPULARITY = 20;
/** Safety cap per run: 3 provider calls. */
const MAX_PER_RUN = 60;

export interface LateFinalCandidate { id: string; leagueId: string }

/**
 * Did this fixture just become final without the poller? Pure — exported for
 * tests. `prevShort` is the status the sync stored on its previous run
 * (undefined on the first sighting: nothing to compare, so no).
 */
export function isLateFinalTransition(prevShort: string | undefined, short: string, popularity: number): boolean {
  if (!prevShort || popularity < LATE_FINAL_MIN_POPULARITY) return false;
  return isFinishedShort(short) && !isFinishedShort(prevShort);
}

/** Detail doc already holds the final picture → nothing to do. Pure — exported for tests. */
export function detailIsFinal(d: Pick<FbMatchDetailDoc, 'statusShort'> | undefined | null): boolean {
  return !!d && isFinishedShort(d.statusShort ?? '');
}

/** Fetch + store the final detail of `ids` (no check). Returns how many were stored. */
export async function storeFinalDetails(ids: string[], nowSec = Math.floor(Date.now() / 1000)): Promise<number> {
  return (await storeFinalDetailIds(ids, nowSec)).length;
}

/**
 * Same, returning the ids stored: only fixtures the provider reports as final
 * are written (a fixture it still has as live or postponed is left alone).
 */
export async function storeFinalDetailIds(ids: string[], nowSec = Math.floor(Date.now() / 1000)): Promise<string[]> {
  const fixtures: AfFixtureFull[] = [];
  for (let i = 0; i < ids.length; i += 20) {
    fixtures.push(...await afGet<AfFixtureFull[]>('/fixtures', { ids: ids.slice(i, i + 20).join('-') }));
  }
  const writes: Array<{ path: string; data: Record<string, unknown> }> = [];
  const stored: string[] = [];
  for (const f of fixtures) {
    if (!isFinishedShort(f.fixture.status.short)) continue;
    writes.push(detailWrite(await cleanDetail(mapFixtureToDetail(f, null))));
    // Full row: scorers / red cards / last event lines that the date endpoint can't give.
    writes.push(matchWrite(mapFixtureToMatch(f, { nowSec })));
    stored.push(String(f.fixture.id));
  }
  if (writes.length) await commitSets(writes);
  return stored;
}

/** Called by fbSyncFixtures with this run's late-final candidates. Never throws. */
export async function healLateFinals(candidates: LateFinalCandidate[], nowSec: number): Promise<void> {
  if (!candidates.length) return;
  try {
    const unique = [...new Map(candidates.map(c => [c.id, c])).values()].slice(0, MAX_PER_RUN);
    const snaps = await db.getAll(...unique.map(c => db.doc(`${COL.details}/${c.id}`)));
    const todo = unique.filter((_, i) => !detailIsFinal(snaps[i].exists ? snaps[i].data() as FbMatchDetailDoc : null));
    if (!todo.length) return;
    const stored = await storeFinalDetails(todo.map(c => c.id), nowSec);
    await markStandingsDirty([...new Set(todo.map(c => c.leagueId))]);
    logger.warn(`Final tardío: detalle completo guardado para ${stored} partido(s) que el poller no vio en vivo`, {
      matchIds: todo.map(c => c.id),
    });
  } catch (err) {
    logger.error('healLateFinals failed', { err: String(err) });
  }
}

// ── Rows left «live» ─────────────────────────────────────────────────────────

/**
 * A row can stay at «live» for ever: the provider's live feed sometimes lists
 * an old fixture as in play for a few minutes (2-dic-2026: two walk-overs of
 * October and a match of 21-nov). The poller wrote the row, dropped the entry
 * at once (kick-off more than 24 h ago) and nobody looked at it again — the
 * fixtures sync only reads yesterday … +14 days.
 */
export const STUCK_LIVE_SEC = 12 * 3600;

/** No match is still in play this long after its kick-off. Pure — exported for tests. */
export function isStuckLive(row: { status?: string; timestamp?: number }, nowSec: number): boolean {
  return row.status === 'live' && typeof row.timestamp === 'number' && nowSec - row.timestamp > STUCK_LIVE_SEC;
}

/** Live-feed fixture whose kick-off is too old to be true (the poller ignores it). Pure. */
export function isGhostLive(kickoffSec: number, nowSec: number): boolean {
  return nowSec - kickoffSec > 24 * 3600;
}

/**
 * Called by fbSyncFixtures: rows at «live» long after their kick-off get what
 * the provider says now (1 call per 20, only when there are any). Never throws.
 */
export async function healStuckLive(nowSec: number): Promise<void> {
  try {
    const snap = await db.collection(COL.matches).where('status', '==', 'live').get();
    const ids = snap.docs.filter(d => isStuckLive(d.data(), nowSec)).map(d => d.id).slice(0, MAX_PER_RUN);
    if (!ids.length) return;
    const writes: Array<{ path: string; data: Record<string, unknown> }> = [];
    const closed: string[] = [];
    for (let i = 0; i < ids.length; i += 20) {
      const fixtures = await afGet<AfFixtureFull[]>('/fixtures', { ids: ids.slice(i, i + 20).join('-') });
      for (const f of fixtures) {
        const short = f.fixture.status.short;
        if (isLiveShort(short)) continue; // the provider still has it in play: leave it
        if (isFinishedShort(short)) writes.push(detailWrite(await cleanDetail(mapFixtureToDetail(f, null))));
        writes.push(matchWrite(mapFixtureToMatch(f, { nowSec })));
        closed.push(`${f.fixture.id}:${short}`);
      }
    }
    if (writes.length) await commitSets(writes);
    logger.warn(`Partidos que seguían «en vivo» horas después: ${closed.length} de ${ids.length} corregidos`, { ids, closed });
  } catch (err) {
    logger.error('healStuckLive failed', { err: String(err) });
  }
}
