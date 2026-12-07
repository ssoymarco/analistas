/**
 * football/first-leg.ts
 *
 * The aggregate score of a two-legged tie (owner, 6-dic-2026: «en la ida no, pero en la
 * vuelta sí es importante mostrarlo»). The provider gives no aggregate, so the return leg
 * is told the result of its first leg: when a knockout match first shows up in the live
 * poller, one look in `fb_matches` for the same two teams in the same round of the same
 * competition. What it finds is written on the row (`firstLeg`) and kept in the snapshot
 * (`fl`) for the «Final» push and its hold (H18).
 */

import { db } from '../admin-init';
import type { FbMatchDoc } from '../shared/football/model';
import { COL } from './store';

/** Two legs of one tie are never further apart than this. */
const MAX_GAP_SEC = 21 * 86_400;

type TieMatch = Pick<FbMatchDoc, 'id' | 'leagueId' | 'round' | 'timestamp' | 'homeTeam' | 'awayTeam'>;
type Candidate = TieMatch & Pick<FbMatchDoc, 'statusShort' | 'homeScore' | 'awayScore'>;

/**
 * The first leg of `m` among `rows`, as goals of [m's home, m's away]; null when there is
 * none. Only a match that ended in its 90 minutes counts: one that went to extra time or
 * penalties was a single-leg tie. Pure — exported for tests.
 */
export function pickFirstLeg(m: TieMatch, rows: Candidate[]): [number, number] | null {
  const home = String(m.homeTeam.id);
  const away = String(m.awayTeam.id);
  const leg = rows
    .filter(r =>
      String(r.id) !== String(m.id) &&
      String(r.leagueId) === String(m.leagueId) && (r.round ?? '') === (m.round ?? '') &&
      r.statusShort === 'FT' &&
      r.timestamp < m.timestamp && m.timestamp - r.timestamp < MAX_GAP_SEC &&
      ((String(r.homeTeam.id) === away && String(r.awayTeam.id) === home) ||
       (String(r.homeTeam.id) === home && String(r.awayTeam.id) === away)))
    .sort((x, y) => y.timestamp - x.timestamp)[0];
  if (!leg) return null;
  return String(leg.homeTeam.id) === home ? [leg.homeScore, leg.awayScore] : [leg.awayScore, leg.homeScore];
}

/** Reads the candidates (two small queries, equality only: no composite index needed). */
export async function findFirstLeg(m: TieMatch): Promise<[number, number] | null> {
  if (!m.round) return null;
  const byHome = (teamId: string) => db.collection(COL.matches)
    .where('leagueId', '==', String(m.leagueId))
    .where('round', '==', m.round)
    .where('homeTeam.id', '==', String(teamId))
    .limit(6).get();
  const [a, b] = await Promise.all([byHome(m.awayTeam.id), byHome(m.homeTeam.id)]);
  return pickFirstLeg(m, [...a.docs, ...b.docs].map(d => d.data() as FbMatchDoc));
}
