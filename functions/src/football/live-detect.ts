/**
 * football/live-detect.ts
 *
 * Change detection for API-Sports live fixtures. Pure: takes the previous
 * per-match snapshot + current fixtures, returns detected changes and the next
 * snapshot. Same event vocabulary and product rules as the Sportmonks-era
 * detector (detect-changes.ts on the feature/live-activities branch), so
 * notification copy, Modo Estadio, Modo Rival, player follows and the per-match
 * mute behave identically.
 *
 * API-Sports specifics handled here:
 *   - Finished matches DROP OUT of `/fixtures?live=all`. The poller re-fetches
 *     snapshot matches missing from the feed via `/fixtures?ids=` and passes
 *     them in, so the FT transition is still observed.
 *   - Events have no ids. Scorer/card/sub details come from counting events
 *     per side (count-based diffing is naturally idempotent) and reading the
 *     newest matching event.
 *   - Own goals: API-Sports credits the event to the team that BENEFITS, so
 *     "latest goal event of the scoring side" also finds own goals.
 *   - A revoked red card / disallowed goal is REMOVED from the feed: counts go
 *     down. Red-card cancellations are confirmed over consecutive polls before
 *     notifying (a feed hiccup must not invent a correction).
 */

import type { FbTeamRef } from '../shared/football/model';
import { LEAD_BIT, markSent, remindersDue, type ReminderLead } from '../shared/reminders';
import type { AfEvent, AfFixtureCore } from './apisports-types';
import {
  countBy, isFinishedShort, isLiveShort, isMissedPenaltyEvent, isPlayingShort,
  isRedCardEvent, isScoredGoalEvent, isYellowCardEvent, mapFixtureToMatch,
} from './mapping';

/** Consecutive polls a red-card count drop must hold before "roja anulada"
 *  is sent. Polls are ≥15 s apart, so 2 polls ≈ 30-120 s — negligible next
 *  to a VAR review, enough to ride out a feed reordering. */
export const RED_CANCEL_CONFIRM_POLLS = 2;

/** Rival lost by this many goals or more → «Goleada» instead of «perdió» (owner, 3-dic-2026: H7). */
export const BIG_LOSS_MARGIN = 3;

/**
 * H18: in a knockout match level at the end of the 90 minutes the provider
 * says FT and, minutes later, ET or P. The «Final» waits this long and is
 * dropped if the match goes on. Leverkusen–Leipzig (DFB Pokal, recorded):
 * FT for 6 minutes before ET appeared.
 */
export const KNOCKOUT_FINAL_HOLD_SEC = 8 * 60;

/** A round where a draw can't stand (knockout): cups, play-offs, finals. Pure. */
export function isKnockoutRound(round: string | null | undefined): boolean {
  const r = String(round ?? '');
  if (!r || /regular season|group|league (stage|phase)|apertura - \d|clausura - \d/i.test(r)) return false;
  return /round of \d|1\/\d|quarter|semi|final|knock.?out|play.?offs?|preliminary|qualifying|replay|\d+(st|nd|rd|th) round/i.test(r);
}

/**
 * Knockout rounds where a draw on aggregate does NOT go to extra time or penalties, so the
 * «Final» must not wait (H18). Liga MX and its sister leagues: in the quarter-finals and
 * semi-finals of the Liguilla the better-placed team of the table goes through; only the
 * final has extra time. Guadalajara 1-1 Monterrey (semi-final, aggregate 1-1, 6-dic-2026):
 * the «Final» went out 8 minutes late for nothing. Pure.
 */
const NO_EXTRA_TIME: Record<string, RegExp> = {
  262: /quarter|semi/i,   // Liga MX
  263: /quarter|semi/i,   // Liga de Expansión MX
  673: /quarter|semi/i,   // Liga MX Femenil
};
export function drawStands(leagueId: string | number | null | undefined, round: string | null | undefined): boolean {
  const re = NO_EXTRA_TIME[String(leagueId ?? '')];
  return !!re && re.test(String(round ?? ''));
}

export type FbChangeType =
  | 'goal' | 'goalCancelled' | 'matchStart' | 'halftime' | 'secondHalfStart'
  | 'matchEnd' | 'extraTimeStart' | 'penaltiesStart' | 'redCard' | 'redCardCancelled'
  /** The 90 minutes of a knockout match ended level: it may go on, so the «Final» is on hold (H18). */
  | 'regulationEnd'
  | 'yellowCard' | 'substitution' | 'matchSuspended' | 'kickoffDelayed'
  | 'matchReminder' | 'lineups'
  /** A goal's scorer, when it isn't the one named in the `goal` change: the
   *  feed gave it one poll after the score, or two goals fell in one poll.
   *  Only the followed-player push goes out. */
  | 'playerGoal'
  | 'rivalLoss' | 'rivalBigLoss' | 'rivalRedCard' | 'rivalPenMiss';

export interface FbChange {
  type: FbChangeType;
  matchId: string;
  homeTeam: FbTeamRef;
  awayTeam: FbTeamRef;
  homeScore: number;
  awayScore: number;
  league: string;
  leagueId: string;
  /** The league's country as the provider names it ("World" for national-team and international cups). */
  leagueCountry?: string;
  popularity: number;
  /** Side that caused the event (goal/card/sub) or that the news is about (rival, cancellations). */
  side?: 'home' | 'away';
  goalKind?: 'normal' | 'penalty' | 'own';
  scorerName?: string;
  /** Player behind a goal (scorer) or red card — drives followed-player pushes. */
  playerId?: number;
  /** Cards: player booked. Substitutions: player going OFF. */
  playerName?: string;
  /** Substitutions: player coming ON. */
  relatedPlayerName?: string;
  /** Substitutions: every change of this side in this poll (a double or
   *  triple change is one push). `playerName`/`relatedPlayerName` are the last. */
  subs?: Array<{ off?: string; on?: string }>;
  minute?: number | null;
  homePenScore?: number | null;
  awayPenScore?: number | null;
  /** matchEnd / regulationEnd of a return leg: the aggregate score [home, away]. */
  aggregate?: [number, number];
  /** matchEnd: the match was decided in extra time (no shootout). */
  afterExtraTime?: boolean;
  /** Red cards per side at the moment of a redCard (VAR guard for delayed buckets). */
  homeRedCards?: number;
  awayRedCards?: number;
  /** goalCancelled: a VAR review event backs it (copy says "El VAR anula"). */
  varConfirmed?: boolean;
  /** kickoffDelayed: human delay ("1 h 30 min") or 'postponed'. */
  delay?: string;
  /** matchReminder: minutes before kickoff this reminder is for (5, 15 or 30). */
  reminderMin?: ReminderLead;
  /** Corrections (goalCancelled / redCardCancelled): unix seconds when the
   *  event being corrected was announced. Unknown when it predates the snapshot. */
  eventAt?: number;
  /** Corrections: unix seconds when the feed stopped showing that event (from
   *  then on the VAR guard drops its delayed copies). */
  revokedAt?: number;
}

/** Compact per-match state persisted between polls (fb_meta/liveSnapshot). */
export interface SnapEntry {
  st: string;        // statusShort
  hs: number; as: number;
  rh: number; ra: number;
  yh: number; ya: number;
  sh: number; sa: number;
  ph: number; pa: number;
  /** Kickoff unix seconds (lets the poller drop stale entries). */
  ts: number;
  /** League popularity (drives poll cadence and enrichment priority). */
  pp?: number;
  /** Last live-clock anchor written for the row: [periodStartedAt, offset]. */
  lc?: [number, number];
  /** Red cards per side we actually notified (watermark for cancellations). */
  rp?: [number, number];
  /** Consecutive polls the red-card count has stayed below the watermark. */
  rd?: [number, number];
  /** Unix seconds when the last goal was announced (see FbChange.eventAt). */
  gt?: number;
  /** Scored-goal events per side already in the feed. The score can move one
   *  poll before its event: a goal is only given a scorer from a NEW event. */
  ge?: [number, number];
  /** Per side: unix seconds when the last red card was announced. */
  rt?: [number, number];
  /** Per side: unix seconds when the red-card count first fell below the watermark. */
  rx?: [number, number];
  /** Unix seconds when we saw the match finish (settle passes). */
  ft?: number;
  /** Post-final settle passes already done. */
  se?: number;
  /** Reminder leads already sent (bitmask of shared/reminders.ts; `f.rem` is the 15-minute one of older snapshots). */
  rm?: number;
  /** H18: unix seconds since a knockout match has been FT while level — its «Final» is on hold. */
  fh?: number;
  /** Unix seconds since the match went missing from the live feed while in play. */
  g?: number;
  /** Last re-check of a missing match (unix seconds). */
  gc?: number;
  /** Compact live stats from the last enrichment (see FbMatchDoc.liveStats). */
  ls?: number[];
  /** Return leg of a two-legged tie: the first leg's goals [this home, this away]; 0 = looked up, there is none. */
  fl?: [number, number] | 0;
  /** First leg of a two-legged tie (the teams meet again in the same round): a draw stands, no hold. */
  lg?: 1;
  /** One-time latches. */
  f: {
    start?: true; ht?: true; h2?: true; et?: true; pen?: true; susp?: true;
    end?: true; rival?: true; rem?: true; lin?: true;
    /** «Fin de los 90 minutos» already sent (and the row has carried `finalHold`). */
    r90?: true;
  };
}

export type Snapshot = Record<string, SnapEntry>;

type FixtureWithEvents = AfFixtureCore & { events?: AfEvent[] };

function latest(events: AfEvent[] | undefined, teamId: number, pred: (e: AfEvent) => boolean): AfEvent | undefined {
  if (!events) return undefined;
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.team?.id === teamId && pred(e)) return e;
  }
  return undefined;
}

/** The last `n` events of a team that match, oldest first. */
function lastN(events: AfEvent[] | undefined, teamId: number, pred: (e: AfEvent) => boolean, n: number): AfEvent[] {
  if (!events || n <= 0) return [];
  return events.filter(e => e.team?.id === teamId && pred(e)).slice(-n);
}

function goalKindOf(e: AfEvent | undefined): 'normal' | 'penalty' | 'own' {
  if (!e) return 'normal';
  if (/own goal/i.test(e.detail)) return 'own';
  if (/penalty/i.test(e.detail)) return 'penalty';
  return 'normal';
}

function minuteOf(e: AfEvent | undefined, fallback: number | null): number | null {
  if (!e?.time?.elapsed) return fallback;
  return e.time.elapsed + (e.time.extra ?? 0);
}

/**
 * Is there a VAR event near the current minute? Distinguishes a formal VAR
 * review from a goal the referee disallowed on the spot (clear offside) or a
 * data correction. Six-minute window back from now; without a current minute
 * any VAR event counts (better to attribute in a match that had a review than
 * deny one that just happened).
 */
export function hasRecentVarEvent(events: AfEvent[] | undefined, currentMinute: number | null): boolean {
  for (const e of events ?? []) {
    if (e.type !== 'Var') continue;
    const m = e.time?.elapsed;
    if (currentMinute == null || m == null) return true;
    if (currentMinute - m <= 6) return true;
  }
  return false;
}

/** Build a snapshot entry from a fixture, carrying state over from `prev`. */
export function snapEntryFor(f: FixtureWithEvents, prev?: SnapEntry): SnapEntry {
  const h = f.teams.home.id;
  const a = f.teams.away.id;
  const ev = f.events;
  // Live-feed fixtures always carry events; re-fetched ones may not. When
  // events are missing keep the previous counts so we don't fake decreases.
  const has = Array.isArray(ev);
  const e: SnapEntry = {
    st: f.fixture.status.short,
    hs: f.goals.home ?? 0,
    as: f.goals.away ?? 0,
    rh: has ? countBy(ev, h, isRedCardEvent) : (prev?.rh ?? 0),
    ra: has ? countBy(ev, a, isRedCardEvent) : (prev?.ra ?? 0),
    yh: has ? countBy(ev, h, isYellowCardEvent) : (prev?.yh ?? 0),
    ya: has ? countBy(ev, a, isYellowCardEvent) : (prev?.ya ?? 0),
    sh: has ? countBy(ev, h, x => x.type === 'subst') : (prev?.sh ?? 0),
    sa: has ? countBy(ev, a, x => x.type === 'subst') : (prev?.sa ?? 0),
    ph: has ? countBy(ev, h, isMissedPenaltyEvent) : (prev?.ph ?? 0),
    pa: has ? countBy(ev, a, isMissedPenaltyEvent) : (prev?.pa ?? 0),
    ts: f.fixture.timestamp,
    f: { ...(prev?.f ?? {}) },
  };
  if (has) e.ge = [countBy(ev, h, isScoredGoalEvent), countBy(ev, a, isScoredGoalEvent)];
  else if (prev?.ge) e.ge = [...prev.ge] as [number, number];
  // Carry the optional bookkeeping (only when set — keeps the snapshot small).
  if (prev?.pp !== undefined) e.pp = prev.pp;
  if (prev?.lc) e.lc = prev.lc;
  if (prev?.rp) e.rp = [...prev.rp] as [number, number];
  if (prev?.rd) e.rd = [...prev.rd] as [number, number];
  if (prev?.gt) e.gt = prev.gt;
  if (prev?.rt) e.rt = [...prev.rt] as [number, number];
  if (prev?.rx) e.rx = [...prev.rx] as [number, number];
  if (prev?.ft) e.ft = prev.ft;
  if (prev?.se) e.se = prev.se;
  if (prev?.rm) e.rm = prev.rm;
  if (prev?.fh) e.fh = prev.fh;
  // The live statistics of the last enrichment: without this the entry rebuilt at the next reading
  // dropped them, so the row never carried them while in play and the Live Activity had no strip
  // (possession, shots on target, corners) until the match was over (owner's capture, 6-dic-2026).
  if (prev?.ls) e.ls = prev.ls;
  if (prev?.fl !== undefined) e.fl = prev.fl;
  if (prev?.lg) e.lg = prev.lg;
  return e;
}

export interface DetectResult {
  changes: FbChange[];
  next: Snapshot;
}

/**
 * Diff current fixtures against the previous snapshot.
 *
 * @param fixtures  live-feed fixtures + re-fetched fixtures that left the feed
 * @param prev      previous snapshot
 * @param nowSec    clock (injected for tests)
 */
export function detectChanges(fixtures: FixtureWithEvents[], prev: Snapshot, nowSec: number): DetectResult {
  const changes: FbChange[] = [];
  const next: Snapshot = {};

  for (const f of fixtures) {
    const id = String(f.fixture.id);
    const p = prev[id];
    const cur = snapEntryFor(f, p);
    next[id] = cur;

    const row = mapFixtureToMatch(f, { nowSec });
    cur.pp = row.popularity;
    const base: Omit<FbChange, 'type'> = {
      matchId: id,
      homeTeam: row.homeTeam,
      awayTeam: row.awayTeam,
      homeScore: row.homeScore,
      awayScore: row.awayScore,
      league: row.league,
      leagueId: row.leagueId,
      leagueCountry: row.leagueCountry,
      popularity: row.popularity,
      minute: row.minute,
      homePenScore: row.homePenScore,
      awayPenScore: row.awayPenScore,
    };
    const push = (c: FbChange) => changes.push(c);
    const ev = f.events;
    const homeId = f.teams.home.id;
    const awayId = f.teams.away.id;

    // ── First sighting ──────────────────────────────────────────────────────
    if (!p) {
      // Only call it a kickoff if we caught the very start (poller restarts
      // mid-match must not fire "¡Empieza el partido!"). Red cards already on
      // the board are the watermark — never "cancel" a card we didn't send.
      cur.rp = [cur.rh, cur.ra];
      if (cur.st === '1H' && (f.fixture.status.elapsed ?? 0) <= 5) {
        push({ ...base, type: 'matchStart' });
        cur.f.start = true;
      }
      if (isFinishedShort(cur.st)) cur.ft = nowSec;
      continue;
    }

    // ── Kickoff ─────────────────────────────────────────────────────────────
    if (!cur.f.start && (p.st === 'NS' || p.st === 'TBD') && cur.st === '1H') {
      push({ ...base, type: 'matchStart' });
      cur.f.start = true;
    }

    // ── Extra time after a "final" ─────────────────────────────────────────
    // In knockout ties the provider reports FT at the end of the 90 minutes
    // and, minutes later, ET. The match is on again: the real final whistle
    // (and the rival's result) must go out when it comes.
    // Only for extra time or penalties: a flap back to 1H/2H must not re-fire.
    if (isFinishedShort(p.st) && (cur.st === 'ET' || cur.st === 'BT' || cur.st === 'P')) {
      delete cur.f.end;
      delete cur.f.rival;
      delete cur.ft;
      delete cur.se;
      delete cur.fh;                       // the held «Final» of the 90 minutes is dropped (H18)
    }

    // ── Goals / disallowed goals ────────────────────────────────────────────
    // One `goal` per side and poll (owner's rule), named only from a goal event
    // that is NEW in the feed: the score can arrive one poll before its event,
    // and the newest event the feed has would be the previous goal's. Scorers
    // the `goal` change doesn't carry (late data, or the first of two goals in
    // one poll) go out as `playerGoal` for whoever follows them.
    const prevTotal = p.hs + p.as;
    const curTotal = cur.hs + cur.as;
    for (const side of ['home', 'away'] as const) {
      const i = side === 'home' ? 0 : 1;
      const teamId = side === 'home' ? homeId : awayId;
      const was = side === 'home' ? p.hs : p.as;
      const now = side === 'home' ? cur.hs : cur.as;
      const rise = Math.max(0, now - was);
      const evNow = cur.ge?.[i] ?? 0;
      const evWas = p.ge ? p.ge[i] : Math.min(evNow, was);          // snapshots from before `ge`: assume the feed was complete
      const waiting = Math.max(0, was - evWas);                      // goals on the board still without their event
      const fresh = lastN(ev, teamId, isScoredGoalEvent, Math.min(Math.max(0, evNow - evWas), rise + waiting));
      const late = fresh.slice(0, Math.min(waiting, fresh.length));  // the oldest pending goals get their data first
      const mine = fresh.slice(late.length);                         // events of the goals of this poll
      const g = rise > 0 ? mine[mine.length - 1] : undefined;
      for (const e of [...late, ...(rise > 0 ? mine.slice(0, -1) : mine)]) {
        const kind = goalKindOf(e);
        if (kind === 'own' || !e.player?.id) continue;               // own goals never notify the scorer's followers
        push({ ...base, type: 'playerGoal', side, goalKind: kind, scorerName: e.player.name ?? undefined, playerId: e.player.id, minute: minuteOf(e, row.minute) });
      }
      if (!rise) continue;
      const kind = goalKindOf(g);
      push({
        ...base, type: 'goal', side,
        goalKind: kind,
        scorerName: g?.player?.name ?? undefined,
        // Own goals never notify the scorer's followers (owner's rule).
        playerId: kind !== 'own' ? (g?.player?.id ?? undefined) : undefined,
        minute: minuteOf(g, row.minute),
      });
      cur.gt = nowSec;
    }
    if (curTotal < prevTotal) {
      const side: 'home' | 'away' = cur.hs < p.hs ? 'home' : 'away';
      push({
        ...base, type: 'goalCancelled', side, varConfirmed: hasRecentVarEvent(ev, row.minute),
        eventAt: p.gt, revokedAt: nowSec,
      });
    }

    // ── Phase transitions (latched so status flaps can't re-fire) ───────────
    if (p.st === '1H' && cur.st === 'HT' && !cur.f.ht) {
      push({ ...base, type: 'halftime' }); cur.f.ht = true;
    }
    if (p.st === 'HT' && cur.st === '2H' && !cur.f.h2) {
      push({ ...base, type: 'secondHalfStart' }); cur.f.h2 = true;
    }
    if (cur.st === 'ET' && p.st !== 'ET' && !cur.f.et) {
      push({ ...base, type: 'extraTimeStart' }); cur.f.et = true;
    }
    if (cur.st === 'P' && p.st !== 'P' && !cur.f.pen) {
      push({ ...base, type: 'penaltiesStart' }); cur.f.pen = true;
    }
    if (isPlayingShort(p.st) && (cur.st === 'SUSP' || cur.st === 'INT' || cur.st === 'ABD') && !cur.f.susp) {
      push({ ...base, type: 'matchSuspended' }); cur.f.susp = true;
    }

    // ── Full time (+ Modo Rival result) ─────────────────────────────────────
    // Only a real final status counts (FT/AET/PEN/AWD/WO) and only for a match
    // we saw in play — never a "Final del partido" for one that didn't start.
    const fullTime = () => {
      push({
        ...base, type: 'matchEnd', minute: null,
        ...(cur.fl ? { aggregate: [cur.hs + cur.fl[0], cur.as + cur.fl[1]] as [number, number] } : {}),
        ...(cur.st === 'AET' ? { afterExtraTime: true } : {}),
      });
      cur.f.end = true;
      delete cur.fh;
      if (!cur.f.rival && cur.hs !== cur.as && cur.st !== 'AWD' && cur.st !== 'WO') {
        const homeLost = cur.hs < cur.as;
        const margin = Math.abs(cur.hs - cur.as);
        push({ ...base, type: margin >= BIG_LOSS_MARGIN ? 'rivalBigLoss' : 'rivalLoss', side: homeLost ? 'home' : 'away', minute: null });
        cur.f.rival = true;
      }
      // Draw on goals decided on penalties → the shootout loser gets the rival push.
      if (!cur.f.rival && cur.st === 'PEN' && row.homePenScore != null && row.awayPenScore != null &&
          row.homePenScore !== row.awayPenScore) {
        push({ ...base, type: 'rivalLoss', side: row.homePenScore < row.awayPenScore ? 'home' : 'away', minute: null });
        cur.f.rival = true;
      }
    };
    if ((isLiveShort(p.st) || p.st === 'SUSP' || p.st === 'INT') && isFinishedShort(cur.st) && !cur.f.end) {
      cur.ft = nowSec;
      // H18: a knockout match level after 90 minutes may still go to extra
      // time or penalties — hold its «Final» (sent below once the hold is over).
      // In a return leg what has to be level is the aggregate: 1-0 after a 0-1 goes on,
      // 1-1 after a 2-0 is over.
      const level = cur.fl ? cur.hs + cur.fl[0] === cur.as + cur.fl[1] : cur.hs === cur.as;
      // No wait where the match cannot go on: a first leg, or a round whose ties are not
      // settled on the pitch (drawStands).
      const mayGoOn = level && !cur.lg && isKnockoutRound(f.league?.round) && !drawStands(f.league?.id, f.league?.round);
      if (cur.st === 'FT' && mayGoOn) {
        cur.fh = nowSec;
        // Owner (7-dic-2026, «opción A»): say at once that the 90 minutes are over; the real
        // «Final» (or «¡Prórroga!») follows when it is known.
        if (!cur.f.r90) {
          push({
            ...base, type: 'regulationEnd', minute: null,
            ...(cur.fl ? { aggregate: [cur.hs + cur.fl[0], cur.as + cur.fl[1]] as [number, number] } : {}),
          });
          cur.f.r90 = true;
        }
      } else fullTime();
    } else if (cur.fh && !cur.f.end && isFinishedShort(cur.st)) {
      if (nowSec - cur.fh >= KNOCKOUT_FINAL_HOLD_SEC) fullTime();
    } else if (isFinishedShort(cur.st) && !cur.ft) {
      cur.ft = nowSec;
    }

    // ── Count-based events ──────────────────────────────────────────────────
    if (!Array.isArray(ev)) continue;
    const rp: [number, number] = cur.rp ?? [p.rh, p.ra];
    const rd: [number, number] = cur.rd ?? [0, 0];
    const rt: [number, number] = cur.rt ?? [0, 0];
    const rx: [number, number] = cur.rx ?? [0, 0];
    for (const side of ['home', 'away'] as const) {
      const i = side === 'home' ? 0 : 1;
      const teamId = side === 'home' ? homeId : awayId;

      // Red cards (+ Modo Rival + followed player)
      const red = side === 'home' ? [p.rh, cur.rh] : [p.ra, cur.ra];
      if (red[1] > red[0] && red[1] > rp[i]) {
        const e = latest(ev, teamId, isRedCardEvent);
        const c = {
          ...base, side,
          playerName: e?.player?.name ?? undefined,
          playerId: e?.player?.id ?? undefined,
          minute: minuteOf(e, row.minute),
          homeRedCards: cur.rh, awayRedCards: cur.ra,
        };
        push({ ...c, type: 'redCard' });
        push({ ...c, type: 'rivalRedCard', playerId: undefined });
        rp[i] = red[1];
        rd[i] = 0;
        rt[i] = nowSec;
        rx[i] = 0;
      }

      // Red card revoked: the count must stay below what we notified for
      // RED_CANCEL_CONFIRM_POLLS consecutive polls.
      const count = side === 'home' ? cur.rh : cur.ra;
      if (count >= rp[i]) {
        rd[i] = 0;
        rx[i] = 0;
      } else {
        rd[i] += 1;
        if (rd[i] === 1) rx[i] = nowSec;
        if (rd[i] >= RED_CANCEL_CONFIRM_POLLS) {
          push({
            ...base, type: 'redCardCancelled', side,
            eventAt: rt[i] || undefined, revokedAt: rx[i] || nowSec,
          });
          rp[i] = count;
          rd[i] = 0;
          rx[i] = 0;
        }
      }

      const yel = side === 'home' ? [p.yh, cur.yh] : [p.ya, cur.ya];
      if (yel[1] > yel[0]) {
        // Two bookings of one side in one poll: one push with both names.
        const es = lastN(ev, teamId, isYellowCardEvent, yel[1] - yel[0]);
        const e = es[es.length - 1];
        const names = es.map(x => x.player?.name).filter((n): n is string => !!n);
        push({ ...base, type: 'yellowCard', side, playerName: names.length ? names.join(' y ') : undefined, minute: minuteOf(e, row.minute) });
      }
      const sub = side === 'home' ? [p.sh, cur.sh] : [p.sa, cur.sa];
      if (sub[1] > sub[0]) {
        // A double or triple change is ONE push that names every change.
        // API-Sports: player = OFF, assist = ON.
        const es = lastN(ev, teamId, x => x.type === 'subst', sub[1] - sub[0]);
        const e = es[es.length - 1];
        push({
          ...base, type: 'substitution', side,
          playerName: e?.player?.name ?? undefined,
          relatedPlayerName: e?.assist?.name ?? undefined,
          subs: es.map(x => ({ off: x.player?.name ?? undefined, on: x.assist?.name ?? undefined })),
          minute: minuteOf(e, row.minute),
        });
      }
      const pm = side === 'home' ? [p.ph, cur.ph] : [p.pa, cur.pa];
      if (pm[1] > pm[0]) {
        const e = latest(ev, teamId, isMissedPenaltyEvent);
        push({ ...base, type: 'rivalPenMiss', side, playerName: e?.player?.name ?? undefined, minute: minuteOf(e, row.minute) });
      }
    }
    cur.rp = rp;
    if (rd[0] || rd[1]) cur.rd = rd; else delete cur.rd;
    if (rt[0] || rt[1]) cur.rt = rt; else delete cur.rt;
    if (rx[0] || rx[1]) cur.rx = rx; else delete cur.rx;
  }

  return { changes, next };
}

/** Upcoming-match row the poller passes for pre-match reminders. */
export interface UpcomingMatch {
  id: string;
  timestamp: number;
  homeTeam: FbTeamRef;
  awayTeam: FbTeamRef;
  league: string;
  leagueId: string;
  leagueCountry?: string;
  popularity: number;
}

export function emptyEntry(ts: number, pp: number): SnapEntry {
  return { st: 'NS', hs: 0, as: 0, rh: 0, ra: 0, yh: 0, ya: 0, sh: 0, sa: 0, ph: 0, pa: 0, ts, pp, f: {} };
}

/** How early a reminder may go out (H1: the time the user chose, 30 s either way with the every-minute poll). */
export const REMINDER_EARLY_SEC = 30;
/** The poller looks this far ahead for reminders (the 30-minute one plus its margin). */
export const REMINDER_WINDOW_SEC = 30 * 60 + REMINDER_EARLY_SEC;

/**
 * Pre-match reminders: one per lead the users can choose (5, 15 or 30 min
 * before kickoff, H1), each when its time comes. Creates/updates snapshot
 * entries for upcoming matches so the later NS → 1H transition is a proper
 * kickoff and the reminder latches survive across polls.
 */
export function detectReminders(upcoming: UpcomingMatch[], snap: Snapshot, nowSec: number): FbChange[] {
  const out: FbChange[] = [];
  for (const m of upcoming) {
    if (m.timestamp - nowSec <= 0 || m.timestamp - nowSec > REMINDER_WINDOW_SEC) continue;
    const prev = snap[m.id];
    const sent = (prev?.rm ?? 0) | (prev?.f.rem ? LEAD_BIT[15] : 0);
    const due = remindersDue(m.timestamp, nowSec, sent, REMINDER_EARLY_SEC);
    if (!due.length && prev) continue;
    const e = prev ?? emptyEntry(m.timestamp, m.popularity);
    snap[m.id] = e;
    if (!due.length) continue;
    e.rm = markSent(sent, due);
    if (due.includes(15)) e.f.rem = true;
    for (const lead of due) {
      out.push({
        type: 'matchReminder', matchId: m.id, homeTeam: m.homeTeam, awayTeam: m.awayTeam,
        homeScore: 0, awayScore: 0, league: m.league, leagueId: m.leagueId,
        leagueCountry: m.leagueCountry, popularity: m.popularity, reminderMin: lead,
      });
    }
  }
  return out;
}
