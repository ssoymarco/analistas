/**
 * football/notify.ts
 *
 * Push delivery for football changes detected by live-detect.ts. Ports the
 * Sportmonks-era dispatch rules (feature/live-activities branch) 1:1 onto the
 * `fb_` topic namespace (see FbTopics in shared/football/model.ts):
 *
 *  - Modo Estadio: retrasable events go to <base>_d0 now and to _d2/_d5/_d10
 *    through the `deliverDelayedPush` task queue (VAR guard for goals AND reds).
 *    Every task is awaited and retried: the snapshot latch is already saved
 *    when we dispatch, so a lost enqueue would be a push lost for good.
 *    A correction (disallowed goal, revoked red) follows a delayed bucket only
 *    when that bucket had already received the event it corrects.
 *  - Modo Rival: immediate, single team topic.
 *  - "Silenciar este partido": every condition carries
 *    `&& !('fb_mute_{matchId}' in topics)` so muted devices are excluded in FCM
 *    (real silence with the app closed). Followed-player pushes too: silencing
 *    a match silences everything in it (owner, 3-dic-2026: H5).
 *  - Followed players: goals (never own goals) and red cards, immediate, to
 *    devices that follow the player but neither team of the match with that
 *    toggle on (those already get the team push, which names the scorer: H19).
 *  - Sessions per match (estadio.ts): Modo Estadio, and the match's own
 *    notification settings or its bell (delay 0, H2/H3). A device with one
 *    holds the match's mute topic, so none of the sends here reach it; the
 *    session delivers them by token.
 *  - Reminders: one per lead (5, 15 or 30 min, H1). The 15-minute one goes to
 *    every device without `fb_lead_5` / `fb_lead_30`, so older builds keep it.
 *  - A send FCM refuses for a passing reason is retried for a little while
 *    (H4); a goal from minutes ago is no longer news.
 *  - iOS category MATCH_EVENT → long-press action "Silenciar este partido".
 *  - dedupId includes the minute so two different same-type events at the same
 *    score don't replace each other in the notification center.
 *
 * LEGACY DUAL-SEND (transition window): users still on a Sportmonks-era build
 * are subscribed to `team_{sportmonksId}_*` topics. Immediate pushes are also
 * sent to the legacy topic of every team we can map back (legacy.ts), and the
 * delayed copies to its `_d2/_d5/_d10` twins — an old build with Modo Estadio
 * on is subscribed only to those, and would otherwise hear nothing live. The
 * payload omits `matchId` so tapping opens the app (and its update prompt)
 * instead of a match screen the old build can no longer load. Disable with
 * FB_LEGACY_DUAL_SEND=false once adoption of the new build is high.
 */

import { getFunctions } from 'firebase-admin/functions';
import * as logger from 'firebase-functions/logger';
import { admin } from '../admin-init';
import type { DelayedPushPayload } from '../deliver-delayed-push';
import { deliverDirect } from '../push-direct';
import { FbTopics, type FbDelayBucket } from '../shared/football/model';
import { legacyTeamIdFor } from '../shared/football/legacy';
import type { FbChange } from './live-detect';
import { loc, teamLabel } from './names';
import { dispatchEstadioSessions, type EstadioSessionSource } from './estadio';

export { loc };

const ESTADIO_DELAY_ENABLED = process.env.ESTADIO_DELAY_ENABLED !== 'false';
const LEGACY_DUAL_SEND = process.env.FB_LEGACY_DUAL_SEND !== 'false';

/** Friendlies are one match in a push → singular "Amistoso". */
export function displayLeague(name: string | null | undefined): string {
  if (!name) return '';
  return /friendl|amistoso/i.test(name) ? 'Amistoso' : name;
}

// ── Copy ─────────────────────────────────────────────────────────────────────

export interface Copy { title: string; body: string }

const H = (c: FbChange) => teamLabel(c.homeTeam);
const A = (c: FbChange) => teamLabel(c.awayTeam);
const L = (c: FbChange) => displayLeague(c.league);
const scoreLine = (c: FbChange) => `${H(c)} ${c.homeScore}-${c.awayScore} ${A(c)}`;
const sideName = (c: FbChange) => (c.side === 'home' ? H(c) : A(c));
const min = (c: FbChange) => (c.minute != null ? `${c.minute}' ` : '');

export function buildCopy(c: FbChange): Copy {
  switch (c.type) {
    case 'goal': {
      const h = c.side === 'home' ? `[${c.homeScore}]` : `${c.homeScore}`;
      const a = c.side === 'away' ? `[${c.awayScore}]` : `${c.awayScore}`;
      const scorer = c.scorerName ? `${c.scorerName} · ` : '';
      const title =
        c.goalKind === 'penalty' ? `⚽ ¡Gol de penal de ${sideName(c)}!` :
        c.goalKind === 'own' ? `⚽ Autogol de ${c.side === 'home' ? A(c) : H(c)}` :
        `⚽ ¡GOL de ${sideName(c)}!`;
      return { title, body: `${min(c)}${scorer}${H(c)} ${h}-${a} ${A(c)}`.trim() };
    }
    case 'goalCancelled':
      // "El VAR anula" only when a VAR review backs it; otherwise neutral copy
      // (clear offside on the pitch, data correction). Never claim more than we know.
      return {
        title: c.varConfirmed ? `🚫 El VAR anula gol de ${sideName(c)}` : `🚫 Gol anulado de ${sideName(c)}`,
        body: `${min(c)}${scoreLine(c)}`.trim(),
      };
    case 'matchStart':
      return { title: '⚽ ¡Empieza el partido!', body: `${H(c)} vs ${A(c)} · ${L(c)}` };
    case 'kickoffDelayed':
      return c.delay === 'postponed'
        ? { title: '⏰ Partido aplazado', body: `${H(c)} vs ${A(c)} · ${L(c)} · se jugará en otra fecha` }
        : { title: '⏰ Partido retrasado', body: `${H(c)} vs ${A(c)} · ${L(c)} · ${c.delay ? `+${c.delay}` : 'el inicio se retrasó'}` };
    case 'halftime':
      return { title: '⏱️ Medio tiempo', body: scoreLine(c) };
    case 'secondHalfStart':
      return { title: '¡Arranca el segundo tiempo!', body: `${scoreLine(c)} · ${L(c)}` };
    case 'matchEnd': {
      // «1-1 (pen. 4-3)», «2-1 (prórroga)», and in a return leg the aggregate first: «1-0 (global 2-2, pen. 4-3)».
      const notes = [
        c.aggregate ? `global ${c.aggregate[0]}-${c.aggregate[1]}` : '',
        c.homePenScore != null && c.awayPenScore != null
          ? `pen. ${c.homePenScore}-${c.awayPenScore}`
          : c.afterExtraTime ? 'prórroga' : '',
      ].filter(Boolean);
      const note = notes.length ? ` (${notes.join(', ')})` : '';
      return { title: '🏁 Final del partido', body: `${H(c)} ${c.homeScore}-${c.awayScore}${note} ${A(c)} · ${L(c)}` };
    }
    case 'redCard':
      return { title: '🟥 TARJETA ROJA', body: `${min(c)}${c.playerName ? c.playerName + ' ' : ''}(${sideName(c)}) · ${scoreLine(c)}`.trim() };
    case 'redCardCancelled':
      return { title: `🟥↩️ Se anula la expulsión de ${sideName(c)}`, body: `${min(c)}${scoreLine(c)}`.trim() };
    case 'yellowCard':
      return { title: '🟨 Tarjeta amarilla', body: `${min(c)}${c.playerName ? c.playerName + ' ' : ''}(${sideName(c)}) · ${scoreLine(c)}`.trim() };
    case 'substitution': {
      // Off first, then on — the way a commentator reads it. A double or
      // triple change is one push with every change.
      const one = (off?: string, on?: string) => `${off ? `↓ ${off}` : ''}${on ? ` ↑ ${on}` : ''}`.trim();
      const all = (c.subs?.length ? c.subs.map(x => one(x.off, x.on)) : [one(c.playerName, c.relatedPlayerName)]).filter(Boolean);
      return { title: `🔄 ${all.length > 1 ? 'Cambios' : 'Cambio'} · ${sideName(c)}`, body: `${min(c)}${all.join(' · ')}`.trim() || scoreLine(c) };
    }
    case 'regulationEnd': {
      // A knockout match level after 90 minutes: its «Final» waits for extra time (H18), this one does not.
      const agg = c.aggregate ? ` (global ${c.aggregate[0]}-${c.aggregate[1]})` : '';
      return { title: '⏱️ Fin de los 90 minutos', body: `${H(c)} ${c.homeScore}-${c.awayScore}${agg} ${A(c)} · ${L(c)}` };
    }
    case 'extraTimeStart':
      return { title: '⏱️ ¡Prórroga!', body: `${scoreLine(c)} · ${L(c)}` };
    case 'penaltiesStart':
      return { title: '🥅 ¡Tanda de penales!', body: `${scoreLine(c)} · ${L(c)}` };
    case 'matchSuspended':
      return { title: '⚠️ Partido suspendido', body: scoreLine(c) };
    case 'matchReminder':
      return { title: '⏰ ¡El partido comienza pronto!', body: `${H(c)} vs ${A(c)} · ${L(c)} · en ${c.reminderMin ?? 15} min` };
    case 'lineups':
      return { title: '📋 Alineaciones confirmadas', body: `${H(c)} vs ${A(c)} · ${L(c)}` };
    case 'rivalLoss':
      return { title: `😈 ${sideName(c)} perdió`, body: `${scoreLine(c)} · a disfrutar 🍿` };
    case 'rivalBigLoss':
      return { title: `😈 ¡Goleada al ${sideName(c)}!`, body: `${scoreLine(c)} · ¡vaya paliza!` };
    case 'rivalRedCard':
      return { title: `🟥😈 Roja al ${sideName(c)}`, body: `${min(c)}${c.playerName ? c.playerName + ' ' : ''}expulsado · se quedan con 10`.trim() };
    case 'rivalPenMiss':
      return { title: `😈 ${sideName(c)} falló un penal`, body: `${min(c)}${c.playerName ? c.playerName + ' ' : ''}la mandó a volar 🚀`.trim() };
    default:
      return { title: 'Analistas', body: 'Nueva actualización del partido' };
  }
}

// ── Routing ──────────────────────────────────────────────────────────────────

type BucketedTopic = (teamId: string, b: FbDelayBucket) => string;
type PlainTopic = (teamId: string) => string;

interface Route {
  /**
   * Delay-bucketed topic family + the team ids it applies to. `delayed`: the
   * event also goes to the Modo Estadio buckets. `correction`: it takes back an
   * earlier event, so it only follows the buckets that already got that event
   * (see `delayedBucketsFor`).
   */
  bucketed?: { topic: BucketedTopic; teams: string[]; delayed: boolean; correction?: boolean };
  /** Immediate-only topic family + team ids. */
  immediate?: { topic: PlainTopic; teams: string[] };
}

export function route(c: FbChange): Route {
  const h = c.homeTeam.id;
  const a = c.awayTeam.id;
  const s = c.side === 'home' ? h : a;
  switch (c.type) {
    case 'goal':             return { bucketed: { topic: FbTopics.goals, teams: [h, a], delayed: true } };
    // Corrections always reach _d0. A delayed bucket gets one only if it had
    // already been told about the event; otherwise the VAR guard in
    // deliverDelayedPush drops its copy and there is nothing to take back.
    case 'goalCancelled':    return { bucketed: { topic: FbTopics.goals, teams: [h, a], delayed: false, correction: true } };
    case 'redCardCancelled': return { bucketed: { topic: FbTopics.cards, teams: [h, a], delayed: false, correction: true } };
    case 'halftime':
    case 'secondHalfStart':
    case 'matchEnd':
    case 'regulationEnd':
    case 'extraTimeStart':
    case 'penaltiesStart':
    case 'matchSuspended':   return { bucketed: { topic: FbTopics.live, teams: [h, a], delayed: true } };
    // Owner's rule (25-nov-2026): following a team means hearing about the
    // whole match — every event goes to the followers of BOTH sides, and each
    // kind has the topic of its own toggle ("Notificaciones de este partido").
    // Before, cards and substitutions only reached the player's team, and
    // yellow cards / substitutions rode on the red-card / match-phase topics.
    case 'redCard':          return { bucketed: { topic: FbTopics.cards, teams: [h, a], delayed: true } };
    case 'yellowCard':       return { bucketed: { topic: FbTopics.yellow, teams: [h, a], delayed: true } };
    case 'substitution':     return { bucketed: { topic: FbTopics.subs, teams: [h, a], delayed: true } };
    case 'matchStart':
    case 'kickoffDelayed':   return { immediate: { topic: FbTopics.kickoff, teams: [h, a] } };
    case 'matchReminder':    return { immediate: { topic: FbTopics.reminders, teams: [h, a] } };
    case 'lineups':          return { immediate: { topic: FbTopics.lineups, teams: [h, a] } };
    case 'rivalLoss':        return { immediate: { topic: FbTopics.rivalLoss, teams: [s] } };
    case 'rivalBigLoss':     return { immediate: { topic: FbTopics.rivalBigLoss, teams: [s] } };
    case 'rivalRedCard':     return { immediate: { topic: FbTopics.rivalRedCard, teams: [s] } };
    case 'rivalPenMiss':     return { immediate: { topic: FbTopics.rivalPenMiss, teams: [s] } };
    default:                 return {};
  }
}

// Following a senior national team no longer brings its youth sides (Mexico
// ≠ Mexico U17: they are different teams, owner 6-dic-2026, H12).

/** Legacy (Sportmonks-era) topic for a new-format team topic, or null when unmappable. */
export function legacyTopicFor(fbTopic: string): string | null {
  const m = /^fb_team_(\d+)_(.+)$/.exec(fbTopic);
  if (!m) return null;
  // Topics that didn't exist in the previous taxonomy have no legacy twin.
  if (/^(yellow|subs)_/.test(m[2])) return null;
  if (m[2] !== 'reminders' && m[2].startsWith('reminders')) return null;
  const smId = legacyTeamIdFor(m[1]);
  return smId ? `team_${smId}_${m[2]}` : null;
}

// ── Modo Estadio: delayed buckets ────────────────────────────────────────────

export const DELAY_MINUTES = [2, 5, 10] as const;
export type DelayMinutes = typeof DELAY_MINUTES[number];

/**
 * Slack when deciding whether a bucket had already been told about an event
 * that is now being corrected. The delayed copy fires N minutes after its
 * enqueue, a few seconds off our poll clock either way. Erring towards sending:
 * a "gol anulado" for a goal that bucket never got is odd, a goal that is never
 * taken back is wrong.
 */
const CORRECTION_MARGIN_SEC = 15;

/**
 * Delay buckets a change goes to, besides the immediate one.
 *
 *  - retrasable events: all of them;
 *  - corrections: the buckets whose copy of the corrected event had already
 *    gone out when the feed took it back (`revokedAt - eventAt` ≥ the bucket's
 *    delay). The others never showed it — the VAR guard dropped their copy.
 *    When we don't know when the event was announced, every bucket is corrected.
 */
export function delayedBucketsFor(c: FbChange, r: Route = route(c)): DelayMinutes[] {
  if (!r.bucketed) return [];
  if (r.bucketed.delayed) return [...DELAY_MINUTES];
  if (!r.bucketed.correction) return [];
  if (c.eventAt == null) return [...DELAY_MINUTES];
  const shownFor = (c.revokedAt ?? Math.floor(Date.now() / 1000)) - c.eventAt;
  return DELAY_MINUTES.filter(m => shownFor >= m * 60 - CORRECTION_MARGIN_SEC);
}

/** The slice of the task queue this module uses (lets tests record enqueues). */
export interface DelayQueue {
  enqueue(payload: DelayedPushPayload, opts: { scheduleDelaySeconds: number; id: string }): Promise<void>;
}

const ENQUEUE_RETRY_WAITS_MS = [300, 1200];

/**
 * Enqueue one delayed push, waiting for Cloud Tasks to accept it. Retries
 * transient failures; "already exists" means an earlier attempt got through.
 * Never throws — a task that still can't be queued is logged as an error.
 */
export async function enqueueDelayed(
  queue: DelayQueue,
  payload: DelayedPushPayload,
  opts: { scheduleDelaySeconds: number; id: string },
  waitsMs: readonly number[] = ENQUEUE_RETRY_WAITS_MS,
): Promise<boolean> {
  for (let attempt = 0; ; attempt++) {
    try {
      await queue.enqueue(payload, opts);
      return true;
    } catch (err) {
      const msg = `${(err as { code?: string }).code ?? ''} ${String(err)}`;
      if (/already[\s_-]?exists/i.test(msg)) return true;
      if (attempt >= waitsMs.length) {
        logger.error(`Modo Estadio: delayed push lost, Cloud Tasks refused it ${attempt + 1} times: ${opts.id}`, {
          err: msg, matchId: payload.matchId, changeType: payload.changeType,
        });
        return false;
      }
      await new Promise(r => setTimeout(r, waitsMs[attempt]));
    }
  }
}

export function taskIdFor(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 499);
}

// ── FCM helpers ──────────────────────────────────────────────────────────────

/** `(a || b) && !mute` — FCM allows at most 5 topics per condition. */
export function conditionFor(topics: string[], muteMatchId?: string): string {
  const any = topics.map(t => `'${t}' in topics`).join(' || ');
  const grouped = topics.length > 1 ? `(${any})` : any;
  return muteMatchId ? `${grouped} && !('${FbTopics.mute(muteMatchId)}' in topics)` : grouped;
}

/**
 * Label for Firebase's message reports: the kind of notification, with
 * "legacy-" for the copies sent to builds from before the provider change.
 * Firebase accepts [a-zA-Z0-9-_.~%], 50 characters, 100 distinct labels a day.
 */
export function analyticsLabel(data: Record<string, string>): string {
  const kind = (data.type || 'other').replace(/[^a-zA-Z0-9_.~%-]/g, '').slice(0, 40) || 'other';
  return data.legacy === '1' ? `legacy-${kind}` : kind;
}

/** Waits between attempts of a send FCM refused for a passing reason (H4). */
const SEND_RETRY_WAITS_MS = [1000, 3000, 8000];
/** No retry past this long after the first attempt: by then the news is old. */
export const SEND_RETRY_MAX_SEC = 90;

/** FCM errors worth another attempt (the service, the network, a rate limit) — never a bad message or token. */
export function retryableFcmError(err: unknown): boolean {
  const code = String((err as { code?: string })?.code ?? '');
  if (/invalid-argument|registration-token-not-registered|invalid-registration|mismatched-credential|third-party-auth|payload-size|invalid-recipient|sender-id-mismatch/.test(code)) return false;
  // `message-rate-exceeded` («Resource has been exhausted»): too many sends at once. On 5-dic-2026, 388 pushes
  // were refused that way in 43 minutes of a full Saturday and, not being in this list, were lost without a retry.
  if (/internal-error|server-unavailable|unknown-error|quota-exceeded|rate-exceeded|unavailable|network|timeout|deadline/.test(code)) return true;
  return /ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|socket hang up|503|502|500|429|Resource has been exhausted/i.test(String(err));
}

/**
 * Run `send` again while FCM refuses for a passing reason, up to
 * SEND_RETRY_MAX_SEC after the first attempt (H4: before, a failed send was a
 * push lost for good). Throws the last error.
 */
export async function withSendRetry<T>(send: () => Promise<T>, waitsMs: readonly number[] = SEND_RETRY_WAITS_MS): Promise<T> {
  const started = Date.now();
  for (let attempt = 0; ; attempt++) {
    try {
      return await send();
    } catch (err) {
      const wait = waitsMs[attempt];
      if (wait == null || !retryableFcmError(err) || Date.now() - started + wait > SEND_RETRY_MAX_SEC * 1000) throw err;
      // Spread out: sends refused together must not come back together.
      await new Promise(r => setTimeout(r, Math.round(wait * (1 + Math.random() * 0.5))));
    }
  }
}

export async function sendFcm(
  target: { topic: string } | { condition: string },
  copy: Copy,
  data: Record<string, string>,
  dedupId: string,
): Promise<void> {
  // The devices on the direct lane get it by token, at once (push-direct.ts); the topic copy
  // below is for everyone else. A failure there never costs the topic send.
  const direct = deliverDirect('condition' in target ? target.condition : `'${target.topic}' in topics`, copy, data, dedupId, analyticsLabel(data))
    .catch(err => { logger.error('Avisos directos: delivery failed', { target, err: String(err) }); });
  try {
    await withSendRetry(() => admin.messaging().send({
      ...target,
      notification: { title: copy.title, body: copy.body },
      data,
      // Firebase console → Messaging → Reports can then split sends and opens
      // by kind of notification ("goal", "halftime", "legacy-goal"…).
      fcmOptions: { analyticsLabel: analyticsLabel(data) },
      android: {
        priority: 'high',
        collapseKey: dedupId,
        notification: { channelId: 'analistas-live', sound: 'default', tag: dedupId },
      },
      apns: {
        headers: { 'apns-collapse-id': dedupId },
        // MATCH_EVENT → iOS long-press action "Silenciar este partido".
        payload: { aps: { sound: 'default', badge: 0, category: 'MATCH_EVENT' } },
      },
    }));
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code !== 'messaging/invalid-argument' && code !== 'messaging/registration-token-not-registered') {
      logger.warn('FCM send failed', { target, code, err: String(err) });
    }
  }
  await direct;
}

export function payloadFor(c: FbChange): Record<string, string> {
  const d: Record<string, string> = {
    sport: 'football',
    v: '2',
    type: c.type,
    matchId: c.matchId,
    homeTeam: c.homeTeam.name,
    awayTeam: c.awayTeam.name,
    homeTeamId: c.homeTeam.id,
    awayTeamId: c.awayTeam.id,
    homeScore: String(c.homeScore),
    awayScore: String(c.awayScore),
    leagueId: c.leagueId,
  };
  if (c.side) d.scoringTeamSide = c.side;
  if (c.goalKind) d.goalKind = c.goalKind;
  if (c.scorerName) d.scorerName = c.scorerName;
  if (c.playerName) d.playerName = c.playerName;
  if (c.minute != null) d.minute = String(c.minute);
  return d;
}

function legacyPayloadFor(c: FbChange): Record<string, string> {
  // No matchId: old builds would try to open a match they can't load.
  const { matchId: _m, sport: _s, v: _v, homeTeamId: _h, awayTeamId: _a, ...rest } = payloadFor(c);
  return { ...rest, legacy: '1' };
}

/**
 * Collapse id of a push (and seed of its task ids). It carries the side: two
 * events of one kind in the same minute, one per team (a red card each, both
 * teams making changes), are two notifications — with the same id the phone
 * kept only the second and Modo Estadio never queued it.
 */
export function dedupFor(c: FbChange): string {
  const side = c.side ? `_${c.side[0]}` : '';
  const lead = c.type === 'matchReminder' && c.reminderMin && c.reminderMin !== 15 ? `_r${c.reminderMin}` : '';
  return `fb${c.matchId}_${c.type}_${c.homeScore}-${c.awayScore}_m${c.minute ?? ''}${side}${lead}`.slice(0, 64);
}

// ── Followed players ─────────────────────────────────────────────────────────

/**
 * The push about a followed player (goal — never an own goal — or red card),
 * or null when the change isn't one. Shared by the topic send below and by
 * the per-match Modo Estadio sessions (estadio.ts).
 */
export function playerPushFor(c: FbChange): {
  playerId: string; kind: 'goal' | 'red'; copy: Copy; data: Record<string, string>; dedupId: string;
} | null {
  if (!c.playerId || !c.side) return null;
  const isGoal = (c.type === 'goal' || c.type === 'playerGoal') && c.goalKind !== 'own';
  const isRed = c.type === 'redCard';
  if (!isGoal && !isRed) return null;
  const pid = String(c.playerId);
  const name = isGoal ? c.scorerName : c.playerName;
  const title = isGoal
    ? (c.goalKind === 'penalty' ? `⚽ ¡Gol de penal de ${name ?? 'tu jugador'}!` : `⚽ ¡Gol de ${name ?? 'tu jugador'}!`)
    : `🟥 Expulsado: ${name ?? 'tu jugador'}`;
  const body = `${scoreLine(c)}${c.minute != null ? ` · ${c.minute}'` : ''}`;
  return {
    playerId: pid, kind: isGoal ? 'goal' : 'red', copy: { title, body },
    data: { ...payloadFor(c), type: isGoal ? 'playerGoal' : 'playerRedCard', playerId: pid },
    dedupId: `${dedupFor(c)}_p${pid}`.slice(0, 64),
  };
}

/**
 * FCM condition of a followed-player push (goal or red card). FCM allows five
 * topics per condition: the player; both teams of the match with that toggle
 * on (they get the team push, which names him: H19); the match's mute topic
 * (silencing a match silences its players too, H5 — devices with a session on
 * the match hold it as well, and the session delivers by token); and the
 * player's team in the 2-minute bucket of the old global Modo Estadio, the
 * most used one (1 and 2 min). Old builds in the 5- or 10-minute bucket may
 * see the player push before the late team one.
 */
export function playerCondition(c: FbChange, kind: 'goal' | 'red', playerId: string): string | null {
  if (!c.side) return null;
  const teamId = c.side === 'home' ? c.homeTeam.id : c.awayTeam.id;
  const otherId = c.side === 'home' ? c.awayTeam.id : c.homeTeam.id;
  const playerTopic = kind === 'goal' ? FbTopics.playerGoals(playerId) : FbTopics.playerCards(playerId);
  const teamTopic = kind === 'goal' ? FbTopics.goals : FbTopics.cards;
  return `'${playerTopic}' in topics` +
    ` && !('${teamTopic(teamId, 'd0')}' in topics)` +
    ` && !('${teamTopic(otherId, 'd0')}' in topics)` +
    ` && !('${FbTopics.mute(c.matchId)}' in topics)` +
    ` && !('${teamTopic(teamId, 'd2')}' in topics)`;
}

function playerPush(c: FbChange): Promise<void> | null {
  const p = playerPushFor(c);
  if (!p) return null;
  const condition = playerCondition(c, p.kind, p.playerId);
  return condition ? sendFcm({ condition }, p.copy, p.data, p.dedupId) : null;
}

/**
 * Starting XI confirmed → one push per starter to devices following that
 * player but neither team with «Alineaciones» on (they got that push: H19),
 * and not silencing the match (H5).
 */
export async function dispatchPlayerLineups(
  match: { matchId: string; homeTeam: { id: string; name: string }; awayTeam: { id: string; name: string }; league: string },
  starters: Array<{ playerId: number; name: string; teamId: string }>,
): Promise<void> {
  await Promise.allSettled(starters.map(s => {
    const own = s.teamId === match.homeTeam.id ? match.homeTeam : match.awayTeam;
    const rival = s.teamId === match.homeTeam.id ? match.awayTeam : match.homeTeam;
    const pid = String(s.playerId);
    return sendFcm(
      // Before kickoff nothing waits: a device with a session (Modo Estadio, or the match's own settings) holds
      // the mute topic AND the hold topic and still gets it; only a silenced match (mute without hold) skips it (H5).
      { condition: `'${FbTopics.playerLineups(pid)}' in topics && !('${FbTopics.lineups(own.id)}' in topics)` +
        ` && !('${FbTopics.lineups(rival.id)}' in topics)` +
        ` && (!('${FbTopics.mute(match.matchId)}' in topics) || '${FbTopics.hold(match.matchId)}' in topics)` },
      { title: `📋 ${s.name} es titular`, body: `${teamLabel(own)} vs ${teamLabel(rival)} · ${displayLeague(match.league)}` },
      { sport: 'football', v: '2', type: 'playerLineup', matchId: match.matchId, playerId: pid },
      `fb${match.matchId}_lineup_p${pid}`.slice(0, 64),
    );
  }));
}

/**
 * FCM condition of the immediate push of a change.
 *
 * Modo Rival's red card ("your rival is a man down") is skipped for devices
 * that follow the OTHER team of the match with cards on: they already get the
 * regular red-card push for this same sending-off. FCM allows five topics per
 * condition: the rival topic, the mute guard and three of the other team's
 * delay buckets (10-minute Modo Estadio users may still see both).
 */
export function immediateCondition(c: FbChange, topics: string[]): string {
  if (c.type === 'matchReminder') return reminderCondition(topics, c.matchId, c.reminderMin ?? 15);
  if (c.type !== 'rivalRedCard' || !c.side || topics.length !== 1) return conditionFor(topics, c.matchId);
  const other = c.side === 'home' ? c.awayTeam.id : c.homeTeam.id;
  const exclusions = (['d0', 'd2', 'd5'] as FbDelayBucket[])
    .map(b => ` && !('${FbTopics.cards(other, b)}' in topics)`).join('');
  return `'${topics[0]}' in topics${exclusions} && !('${FbTopics.mute(c.matchId)}' in topics)`;
}

/**
 * Reminder for one lead (H1): 5 and 30 go to the devices holding that lead's
 * topic; 15 to everyone else — older builds never subscribe a lead and keep
 * their 15 minutes. With two teams: 2 + 2 lead topics + mute = FCM's five.
 */
export function reminderCondition(teamTopics: string[], matchId: string, lead: 5 | 15 | 30): string {
  const any = teamTopics.map(t => `'${t}' in topics`).join(' || ');
  const teams = teamTopics.length > 1 ? `(${any})` : any;
  const leads = lead === 15
    ? ` && !('${FbTopics.lead(5)}' in topics) && !('${FbTopics.lead(30)}' in topics)`
    : ` && '${FbTopics.lead(lead)}' in topics`;
  return `${teams}${leads} && !('${FbTopics.mute(matchId)}' in topics)`;
}

// ── Dispatch ─────────────────────────────────────────────────────────────────

export async function dispatchFootballChanges(
  changes: FbChange[],
  deps: {
    queue?: DelayQueue | null;
    sessions?: EstadioSessionSource | null;
    /** Extra wait of the Modo Estadio copies when the poller found the change sooner than its old cadence. */
    estadioExtraSec?: number;
  } = {},
): Promise<void> {
  if (!changes.length) return;
  const extraSec = Math.max(0, Math.round(deps.estadioExtraSec ?? 0));
  const sends: Array<Promise<unknown>> = [];
  const queue: DelayQueue | null = deps.queue !== undefined
    ? deps.queue
    : (ESTADIO_DELAY_ENABLED ? getFunctions().taskQueue<DelayedPushPayload>('deliverDelayedPush') : null);

  // Biggest matches first: if FCM starts refusing sends in a burst, theirs are already out.
  // (Stable: the changes of one match keep their order.)
  for (const c of [...changes].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))) {
    const copy = buildCopy(c);
    const data = payloadFor(c);
    const dedupId = dedupFor(c);
    const r = route(c);

    // Immediate (d0 / plain) topics: the two teams of the match.
    const immediate = [...new Set(r.bucketed
      ? r.bucketed.teams.map(t => r.bucketed!.topic(t, 'd0'))
      : (r.immediate?.teams.map(t => r.immediate!.topic(t)) ?? []))];

    // Followed player (goals, reds). A `playerGoal` is only this push.
    const pp = playerPush(c);
    if (pp) sends.push(pp);
    if (!immediate.length) {
      if (pp) logger.info(`📣 ${c.type} — ${c.scorerName ?? ''}`, { matchId: c.matchId, playerId: c.playerId });
      continue;
    }

    // One condition → a user following both teams gets exactly one push.
    sends.push(sendFcm({ condition: immediateCondition(c, immediate) }, copy, data, dedupId));

    // Modo Estadio delayed buckets. Awaited with the rest of the sends: a task
    // still in flight when the function returns may never reach Cloud Tasks.
    if (queue && r.bucketed) {
      for (const delayMin of delayedBucketsFor(c, r)) {
        const bucket = `d${delayMin}` as FbDelayBucket;
        const topics = [...new Set(r.bucketed.teams.map(t => r.bucketed!.topic(t, bucket)))];
        const guard = {
          changeType: c.type, matchId: c.matchId,
          homeScore: c.homeScore, awayScore: c.awayScore,
          matchCollection: 'fb_matches' as const,
          ...(c.type === 'redCard' ? { homeRedCards: c.homeRedCards, awayRedCards: c.awayRedCards } : {}),
        };
        const opts = { scheduleDelaySeconds: delayMin * 60 + extraSec };
        const baseId = `fb_${dedupId}_${r.bucketed.teams.join('_')}`;
        sends.push(enqueueDelayed(queue,
          { condition: conditionFor(topics, c.matchId), title: copy.title, body: copy.body, data, dedupId, ...guard },
          { ...opts, id: taskIdFor(`${baseId}_d${delayMin}`) }));

        // Old builds with Modo Estadio on sit in `team_{oldId}_*_d{N}` only.
        // Their copy is a task of its own, so a retry never repeats the other.
        if (LEGACY_DUAL_SEND) {
          const legacy = [...new Set(topics.map(legacyTopicFor).filter((t): t is string => !!t))];
          if (legacy.length) {
            sends.push(enqueueDelayed(queue,
              { condition: conditionFor(legacy), title: copy.title, body: copy.body,
                data: legacyPayloadFor(c), dedupId: `l${dedupId}`.slice(0, 64), ...guard },
              { ...opts, id: taskIdFor(`fbl_${dedupId}_${r.bucketed.teams.join('_')}_d${delayMin}`) }));
          }
        }
      }
    }

    // Legacy dual-send (immediate only; old builds' per-match mute ids are
    // Sportmonks ids we can't map, so no mute guard there). Those builds only
    // knew the 15-minute reminder.
    if (LEGACY_DUAL_SEND && !(c.type === 'matchReminder' && (c.reminderMin ?? 15) !== 15)) {
      const legacy = [...new Set(immediate.map(legacyTopicFor).filter((t): t is string => !!t))];
      if (legacy.length) {
        sends.push(sendFcm({ condition: conditionFor(legacy) }, copy, legacyPayloadFor(c), `l${dedupId}`.slice(0, 64)));
      }
    }

    logger.info(`📣 ${c.type} — ${copy.title} · ${copy.body}`, { matchId: c.matchId, topics: immediate });
  }

  // Devices with Modo Estadio on for one of these matches left its topics
  // (they hold the match's mute topic): the server delivers to them by token,
  // late. A failure there must never cost the pushes above.
  if (deps.sessions !== null) {
    sends.push(dispatchEstadioSessions(changes, { queue, sessions: deps.sessions, extraDelaySec: extraSec })
      .catch(err => logger.error('Modo Estadio: session dispatch failed', { err: String(err) })));
  }

  await Promise.allSettled(sends);
}
