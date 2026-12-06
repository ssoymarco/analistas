/**
 * basketball/detect.ts
 *
 * Pure detection of the basketball notifications (docs/NOTIFICACIONES_REGLAS.md,
 * rules B1–B7) from what the live poller saw before and now. No Firestore, no
 * FCM: notify.ts sends what this returns (when sending is switched on), and the
 * local script prints it.
 *
 *   B1 reminder      30, 15 or 5 min before tip-off (the device's «¿Cuánto antes?»)
 *                                                           (bk_team_{id}_reminder || bk_game_{id}) && bk_lead_{n}
 *   B2 start         scheduled → live                       bk_team_{id}_start,    bk_game_{id}
 *   B3 close finish  once per game: last quarter, ≤5 min left and margin ≤5,
 *                    or the game goes to over time          bk_team_{id}_close,    bk_game_{id}
 *   B4 final         → finished                             bk_team_{id}_final,    bk_game_{id}
 *   B5 big night     at the final: 30+ points or triple-double
 *                    (points, rebounds, assists ≥10 — the provider has no
 *                    per-player steals / blocks)            bk_player_{id}_night
 *   B6 rival loses   at the final, margin < 20              bk_rival_{loserId}
 *   B7 rival blowout at the final, margin ≥ 20 (instead of B6)
 *
 *   B8 (rival eliminated in the playoffs) is pending: the provider has no
 *   series data; it needs the series count from bk_season_index.
 *
 * In the NBA the visitor goes first in every text (owner decision); in LNBP the
 * home team goes first, as in football.
 */

import { BkTopics, type BkGameDoc, type BkPlayerLine } from '../shared/basketball/model';
import type { ReminderLead } from '../shared/reminders';

export { remindersDue, markSent } from '../shared/reminders';

export type BkEventKind = 'reminder' | 'start' | 'close' | 'final' | 'night' | 'rivalLoss' | 'rivalBlowout';

export interface BkEvent {
  kind: BkEventKind;
  gameId: string;
  title: string;
  body: string;
  /** FCM topics (OR-ed); the mute topic of the game is added by notify.ts except for player nights. */
  topics: string[];
  /** A topic the device must also hold (the reminder's lead, `bk_lead_{n}`). */
  require?: string;
  /** Stable id: the same event never goes out twice. */
  dedupId: string;
  data: Record<string, string>;
}

/** What the poller remembers per game between readings (bk_meta/liveSnapshot). */
export interface LiveState {
  ts: number;
  lg: string;
  st: string;
  h: number | null;
  a: number | null;
  p: number | null;
  m: number | null;
  /** Last score reading appended to the timeline. */
  last?: string;
  /** Reminders already sent, a mask of leads (shared/reminders.ts: 15 → 1, 30 → 2, 5 → 4). */
  rem?: number;
  /** Flags: notification already produced. */
  start?: 1;
  close?: 1;
  fin?: 1;
  /** Box score stored after the final. */
  box?: 1;
}

const AWAY_FIRST = new Set(['12', '422']);

export function scoreLine(g: BkGameDoc): string {
  const hs = g.homeScore ?? 0;
  const as = g.awayScore ?? 0;
  return AWAY_FIRST.has(g.leagueId)
    ? `${g.awayTeam.shortName} ${as}-${hs} ${g.homeTeam.shortName}`
    : `${g.homeTeam.shortName} ${hs}-${as} ${g.awayTeam.shortName}`;
}

export function matchup(g: BkGameDoc): string {
  return AWAY_FIRST.has(g.leagueId)
    ? `${g.awayTeam.shortName} vs ${g.homeTeam.shortName}`
    : `${g.homeTeam.shortName} vs ${g.awayTeam.shortName}`;
}

export function periodLabel(period: number | null): string {
  if (period == null) return '';
  if (period >= 5) return 'Tiempo extra';
  return `${period}.º cuarto`;
}

function teamTopics(g: BkGameDoc, f: (id: string) => string): string[] {
  return [f(g.homeTeam.id), f(g.awayTeam.id), BkTopics.game(g.id)];
}

function ev(kind: BkEventKind, g: BkGameDoc, title: string, body: string, topics: string[], extra = ''): BkEvent {
  return {
    kind, gameId: g.id, title, body, topics,
    dedupId: `bk_${kind}_${g.id}${extra ? `_${extra}` : ''}`.slice(0, 64),
    // `bk_` prefix: Firebase's message reports keep basketball apart from football.
    data: { sport: 'basketball', type: `bk_${kind}`, gameId: g.id, leagueId: g.leagueId },
  };
}

/** B1: one per lead (30 / 15 / 5 min); only the devices that chose that lead hold `bk_lead_{n}`. */
export function reminderEvent(g: BkGameDoc, lead: ReminderLead = 15): BkEvent {
  const e = ev('reminder', g, '⏰ Está por empezar', [matchup(g), g.league, `en ${lead} min`].filter(Boolean).join(' · '), teamTopics(g, BkTopics.teamReminder), String(lead));
  e.require = BkTopics.lead(lead);
  return e;
}

/** Margin ≤5 with ≤5 minutes to play in the last quarter, or over time. */
export function isCloseFinish(g: BkGameDoc): boolean {
  if (g.status !== 'live' || g.period == null) return false;
  if (g.period >= 5) return true;
  if (g.period !== 4 || g.clockMinute == null) return false;
  const left = g.periodMinutes - g.clockMinute;
  return left <= 5 && Math.abs((g.homeScore ?? 0) - (g.awayScore ?? 0)) <= 5;
}

/**
 * Events between the previous reading (`prev`, undefined the first time the
 * poller sees the game) and the new row. Mutates `state` flags so each event
 * goes out once. The first sighting of a game already in play produces no
 * start (cold start of the poller), as in football.
 */
export function detectGameEvents(prev: LiveState | undefined, g: BkGameDoc, state: LiveState): BkEvent[] {
  const out: BkEvent[] = [];
  if (g.status === 'live' && prev && prev.st === 'NS' && !state.start) {
    state.start = 1;
    // Owner (6-dic-2026): the title alone, and below the game and its league, as the NFL kick-off.
    out.push(ev('start', g, '🏀 ¡Empieza!', [matchup(g), g.league].filter(Boolean).join(' · '), teamTopics(g, BkTopics.teamStart)));
  }
  if (isCloseFinish(g) && !state.close) {
    state.close = 1;
    out.push(ev('close', g, `🔥 Cierre apretado · ${scoreLine(g)} · ${periodLabel(g.period)}`, g.league,
      teamTopics(g, BkTopics.teamClose)));
  }
  if (g.status === 'finished' && prev && prev.st !== g.statusShort && !state.fin) {
    state.fin = 1;
    out.push(ev('final', g, `🏁 Final · ${scoreLine(g)}`, g.statusShort === 'AOT' ? `${g.league} · Tiempo extra` : g.league,
      teamTopics(g, BkTopics.teamFinal)));
    out.push(...rivalEvents(g));
  }
  return out;
}

/** B6 / B7 for the loser's rivals (Modo Rival). */
export function rivalEvents(g: BkGameDoc): BkEvent[] {
  if (g.winner == null || g.homeScore == null || g.awayScore == null) return [];
  const loser = g.winner === 'home' ? g.awayTeam : g.homeTeam;
  const margin = Math.abs(g.homeScore - g.awayScore);
  const topic = [BkTopics.rival(loser.id)];
  return margin >= 20
    ? [ev('rivalBlowout', g, `😈 ¡Paliza a ${loser.shortName}! · ${scoreLine(g)}`, g.league, topic, loser.id)]
    : [ev('rivalLoss', g, `😈 ${loser.shortName} perdió · ${scoreLine(g)}`, g.league, topic, loser.id)];
}

/** 30+ points, or a triple-double of points, rebounds and assists. */
export function isBigNight(p: BkPlayerLine): boolean {
  return p.pts >= 30 || (p.pts >= 10 && p.reb >= 10 && p.ast >= 10);
}

/** B5, from the final box score. */
export function bigNightEvents(g: BkGameDoc, players: BkPlayerLine[]): BkEvent[] {
  return players.filter(isBigNight).map(p => {
    const e = ev('night', g, `⭐ ${p.name}: ${p.pts} puntos, ${p.reb} rebotes, ${p.ast} asistencias`,
      scoreLine(g), [BkTopics.playerNight(p.id)], p.id);
    e.data.playerId = p.id;
    return e;
  });
}
