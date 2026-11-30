/**
 * football/feed-stall.ts
 *
 * Alert when the provider is not following an important match: kickoff was
 * 10+ minutes ago and API-Sports still says Not Started (rule in
 * shared/football/feedStall.ts). Without this the failure is silent — the
 * poller faithfully mirrors "NS", so no score and no push ever goes out, and
 * the owner finds out from a user (Liga MX quarter-finals, 26 and 29-nov-2026).
 *
 * Runs once per minute from fbPollLive (whose gate keeps it alive from 20 min
 * before to 150 min after any kickoff). Cost: one Firestore query, no API call.
 *
 *   new stall   → logger.error  "FEED STALL: …"            (once per match)
 *   recovered   → logger.warn   "FEED STALL recuperado: …"
 *
 * Open stalls live in `fb_meta/feedStalls` (server-only write) so each one is
 * reported once across invocations. To be told at once, create a log-based
 * alert on the text "FEED STALL:" (docs/MIGRACION_API_SPORTS.md).
 */

import * as logger from 'firebase-functions/logger';
import { db } from '../admin-init';
import type { FbMatchDoc } from '../shared/football/model';
import { FEED_STALL_AFTER_SEC, isFeedStalled } from '../shared/football/feedStall';
import { COL } from './store';

/** Leagues worth an alert: same bar as the poller's "priority" cadence (Liga MX = 100). */
export const FEED_STALL_MIN_POPULARITY = 20;
/** How far back to look: the poller's gate keeps running until kickoff + 150 min. */
const LOOKBACK_SEC = 150 * 60;
const DOC = `${COL.meta}/feedStalls`;

export interface OpenStall {
  /** Kickoff, unix seconds. */
  ts: number;
  /** When we first reported it, unix seconds. */
  at: number;
  /** "Liga MX · Guadalajara Chivas vs CF Pachuca". */
  label: string;
}

type StallRow = Pick<FbMatchDoc, 'id' | 'timestamp' | 'status' | 'statusShort' | 'popularity' | 'league' | 'homeTeam' | 'awayTeam'>;

function labelOf(d: StallRow): string {
  return `${d.league} · ${d.homeTeam?.name ?? '?'} vs ${d.awayTeam?.name ?? '?'}`;
}

/**
 * Pure diff (exported for tests). `rows` are the fb_matches rows with kickoff in
 * the lookback window; `open` the stalls already reported.
 */
export function diffFeedStalls(
  open: Record<string, OpenStall>,
  rows: StallRow[],
  nowSec: number,
): { opened: Array<[string, OpenStall]>; recovered: Array<[string, OpenStall, string]>; next: Record<string, OpenStall> } {
  const next: Record<string, OpenStall> = {};
  const opened: Array<[string, OpenStall]> = [];
  const recovered: Array<[string, OpenStall, string]> = [];
  const seen = new Set<string>();
  for (const d of rows) {
    const id = String(d.id);
    seen.add(id);
    const stalled = (d.popularity ?? 0) >= FEED_STALL_MIN_POPULARITY && isFeedStalled(d, nowSec);
    if (stalled) {
      const prev = open[id];
      if (prev) next[id] = prev;
      else {
        const s: OpenStall = { ts: d.timestamp, at: nowSec, label: labelOf(d) };
        next[id] = s;
        opened.push([id, s]);
      }
    } else if (open[id]) {
      recovered.push([id, open[id], String(d.statusShort ?? '')]);
    }
  }
  // Entries that left the window: keep them a day so a late recovery inside the
  // window isn't re-reported, then forget them.
  for (const [id, s] of Object.entries(open)) {
    if (!seen.has(id) && nowSec - s.ts < 24 * 3600) next[id] = s;
  }
  return { opened, recovered, next };
}

export async function checkFeedStalls(nowSec: number): Promise<void> {
  const snap = await db.collection(COL.matches)
    .where('timestamp', '>=', nowSec - LOOKBACK_SEC)
    .where('timestamp', '<=', nowSec - FEED_STALL_AFTER_SEC)
    .get();
  const rows = snap.docs.map(d => d.data() as StallRow);
  const ref = db.doc(DOC);
  const cur = await ref.get();
  const open = ((cur.exists ? cur.data()?.open : undefined) ?? {}) as Record<string, OpenStall>;
  const { opened, recovered, next } = diffFeedStalls(open, rows, nowSec);

  for (const [id, s] of opened) {
    const mins = Math.round((nowSec - s.ts) / 60);
    logger.error(
      `FEED STALL: ${s.label} (partido ${id}) — API-Sports sigue en "No iniciado" ${mins} min después del inicio. ` +
      'Sin marcador ni notificaciones hasta que el proveedor lo actualice.',
      { matchId: id, kickoff: new Date(s.ts * 1000).toISOString(), minutesLate: mins },
    );
  }
  for (const [id, s, short] of recovered) {
    logger.warn(`FEED STALL recuperado: ${s.label} (partido ${id}) — el proveedor ya lo reporta como ${short}.`, {
      matchId: id, stalledMinutes: Math.round((nowSec - s.at) / 60) + FEED_STALL_AFTER_SEC / 60,
    });
  }

  const changed = opened.length > 0 || recovered.length > 0
    || Object.keys(next).length !== Object.keys(open).length;
  if (changed) await ref.set({ open: next, updatedAt: nowSec });
}
