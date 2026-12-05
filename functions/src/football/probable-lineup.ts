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

import * as logger from 'firebase-functions/logger';
import { db } from '../admin-init';
import type {
  FbAbsence, FbFormRow, FbLineup, FbMatchDetailDoc, FbMatchDoc, FbProbableLineup, FbProbablePlayer,
} from '../shared/football/model';
import { storeFinalDetails } from './late-finals';
import { displaySurname, isFinishedShort } from './mapping';
import { COL } from './store';

export const PROBABLE_MAX_AGE_DAYS = 21;
const DAY_SEC = 86_400;

/** The previous match the probable XI is taken from, or null. Pure. */
export function pickSourceMatch(form: FbFormRow[] | undefined, kickoffSec: number): FbFormRow | null {
  const earlier = (form ?? [])
    .filter(r => r.timestamp < kickoffSec)
    .sort((a, b) => b.timestamp - a.timestamp);
  const last = earlier[0];
  if (!last) return null;
  return kickoffSec - last.timestamp <= PROBABLE_MAX_AGE_DAYS * DAY_SEC ? last : null;
}

function lineupOf(detail: FbMatchDetailDoc | null | undefined, teamId: string): FbLineup | null {
  if (!detail?.lineups) return null;
  for (const l of [detail.lineups.home, detail.lineups.away]) {
    if (l && String(l.teamId) === String(teamId)) return l;
  }
  return null;
}

/** Does this stored detail already answer the question (lineup there, or final without one)? Pure. */
export function detailUsable(detail: FbMatchDetailDoc | null | undefined, teamId: string): boolean {
  if (!detail) return false;
  const l = lineupOf(detail, teamId);
  if (l && (l.starters?.length ?? 0) >= 11) return true;
  // A final doc without a lineup: the provider has none — asking again won't help.
  return isFinishedShort(detail.statusShort ?? '');
}

/**
 * The probable XI for `teamId` from its previous match's detail doc. Pure.
 * Match facts (rating, cards, goals, subs) are dropped: only who started where.
 */
export function buildProbableLineup(
  teamId: string,
  source: FbFormRow,
  detail: FbMatchDetailDoc | null | undefined,
  absences: FbAbsence[] = [],
): FbProbableLineup | null {
  const l = lineupOf(detail, teamId);
  if (!l || (l.starters?.length ?? 0) < 11) return null;

  // Docs stored before the accent fix carry "Sepulveda"; the ratings rows of the
  // same doc have "Á. Sepúlveda" under the same id.
  const ratingName = new Map<string, string>();
  for (const r of [...(detail?.playerRatings?.home ?? []), ...(detail?.playerRatings?.away ?? [])]) {
    ratingName.set(String(r.playerId), r.name);
  }
  const absent = new Map(absences.map(a => [String(a.playerId), a]));

  const starters = l.starters.map((p): FbProbablePlayer => {
    const rn = ratingName.get(p.id);
    const shortName = rn && rn !== p.name ? displaySurname(rn, p.name) : p.shortName;
    const out: FbProbablePlayer = {
      id: p.id,
      name: p.name,
      shortName,
      number: p.number,
      position: p.position,
      positionShort: p.positionShort,
      x: p.x,
      y: p.y,
    };
    if (p.formationRow != null) out.formationRow = p.formationRow;
    if (p.formationCol != null) out.formationCol = p.formationCol;
    if (p.formationRowSize != null) out.formationRowSize = p.formationRowSize;
    if (p.isCaptain) out.isCaptain = true;
    if (p.imageUrl) out.imageUrl = p.imageUrl;
    const a = absent.get(p.id);
    if (a) out.unavailable = { type: a.type, reason: a.reason, source: 'provider' };
    else if (p.redCard) out.unavailable = { type: 'suspension', reason: 'Red Card', source: 'redCard' };
    return out;
  });

  const lineup: FbProbableLineup = {
    teamId: String(teamId),
    formation: l.formation,
    starters,
    coach: l.coach ?? '',
    source: {
      matchId: source.matchId,
      timestamp: source.timestamp,
      opponent: source.opponent,
      isHome: source.isHome,
      goalsFor: source.goalsFor,
      goalsAgainst: source.goalsAgainst,
      league: source.league,
    },
  };
  if (l.coachId) lineup.coachId = l.coachId;
  if (l.coachImageUrl) lineup.coachImageUrl = l.coachImageUrl;
  return lineup;
}

/**
 * Both probable XIs for `match`. Reads the previous matches' detail docs and,
 * only if one is missing or incomplete AND `mayFetch` allows it, fetches them
 * in a single provider call. Never throws (a preview must not fail over this).
 */
export async function loadProbableLineups(
  match: Pick<FbMatchDoc, 'id' | 'timestamp' | 'homeTeam' | 'awayTeam'>,
  form: { home: FbFormRow[]; away: FbFormRow[] },
  absences: { home: FbAbsence[]; away: FbAbsence[] },
  mayFetch: () => Promise<boolean>,
): Promise<{ home: FbProbableLineup | null; away: FbProbableLineup | null }> {
  const sides = [
    { key: 'home' as const, teamId: String(match.homeTeam.id), src: pickSourceMatch(form.home, match.timestamp) },
    { key: 'away' as const, teamId: String(match.awayTeam.id), src: pickSourceMatch(form.away, match.timestamp) },
  ];
  const result: { home: FbProbableLineup | null; away: FbProbableLineup | null } = { home: null, away: null };
  try {
    const wanted = sides.filter(s => s.src);
    if (!wanted.length) return result;
    const read = async () => {
      const snaps = await db.getAll(...wanted.map(s => db.doc(`${COL.details}/${s.src!.matchId}`)));
      return new Map(wanted.map((s, i) => [s.key, snaps[i].exists ? snaps[i].data() as FbMatchDetailDoc : null]));
    };
    let docs = await read();
    const missing = [...new Set(wanted.filter(s => !detailUsable(docs.get(s.key), s.teamId)).map(s => s.src!.matchId))];
    if (missing.length && await mayFetch()) {
      await storeFinalDetails(missing); // one call for both (≤20 ids per call)
      docs = await read();
    }
    for (const s of wanted) {
      result[s.key] = buildProbableLineup(s.teamId, s.src!, docs.get(s.key), absences[s.key]);
    }
  } catch (err) {
    logger.warn('probable lineup failed', { matchId: match.id, err: String(err) });
  }
  return result;
}
