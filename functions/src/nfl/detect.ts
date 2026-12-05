/**
 * nfl/detect.ts
 *
 * Pure detection of the NFL notifications (docs/NOTIFICACIONES_REGLAS.md,
 * rules N1–N9) from what the live poller saw before and now. No Firestore, no
 * FCM: notify.ts sends what this returns (when sending is switched on), and the
 * local script prints it.
 *
 *   N1 reminder      30, 15 or 5 min before kick-off (the device's «¿Cuánto antes?»)
 *                                              (nfl_team_{id}_reminder || nfl_game_{id}) && nfl_lead_{n}
 *   N2 inactives     the team's inactives appear in the report (~90 min before)
 *                                                           nfl_team_{id}_inactives
 *   N3 kick-off      scheduled → live                       nfl_team_{id}_start,     nfl_game_{id}
 *   N4 scoring play  each TD / FG / safety (extra point inside the same push)
 *                                                           nfl_team_{id}_scoring,   nfl_game_{id}
 *   N5 close finish  once: the first time in the 4th quarter the margin is 8
 *                    or less, or the game goes to over time nfl_team_{id}_close,     nfl_game_{id}
 *   N6 final         → finished                             nfl_team_{id}_final,     nfl_game_{id}
 *   N7 player scores TD or field goal of a followed player  nfl_player_{id}
 *   N8 big game      at the final, a followed player's line (thresholds below,
 *                    proposed: the rules give only the example)  nfl_player_{id}
 *   N9 rival         at the final, ONE push, the strongest: eliminated in the
 *                    post-season > blowout (17+) > loses    nfl_rival_{loserId}
 *
 * The visitor goes first in every text ("Chiefs en Rams", "Chiefs 14-7 Rams").
 * Devices that muted the game (nfl_mute_{id}) get nothing of it, the player
 * pushes included (owner decision for football, applied here).
 */

import { NflTopics, type NflGameDoc, type NflInjury, type NflPlayerLine, type NflScoringPlay } from '../shared/nfl/model';
import type { ReminderLead } from '../shared/reminders';

export { remindersDue, markSent } from '../shared/reminders';

export type NflEventKind =
  | 'reminder' | 'inactives' | 'start' | 'score' | 'close' | 'final' | 'playerScore' | 'bigGame'
  | 'rivalLoss' | 'rivalBlowout' | 'rivalOut';

export interface NflEvent {
  kind: NflEventKind;
  gameId: string;
  title: string;
  body: string;
  /** FCM topics (OR-ed); notify.ts adds the game's mute topic. */
  topics: string[];
  /** A topic the device must also hold (the reminder's lead, `nfl_lead_{n}`). */
  require?: string;
  /** Stable id: the same event never goes out twice. */
  dedupId: string;
  data: Record<string, string>;
}

/** What the poller remembers per game between readings (nfl_meta/liveSnapshot). */
export interface LiveState {
  ts: number;
  st: string;
  h: number | null;
  a: number | null;
  q: number | null;
  c: string | null;
  /** Last score reading appended to the timeline. */
  last?: string;
  /** Scoring plays already known (count); undefined until the first read (cold start: baseline, no pushes). */
  np?: number;
  /** Polls left to wait for plays that lag behind the score. */
  ep?: number;
  /** Reminders already sent, a mask of leads (shared/reminders.ts: 15 → 1, 30 → 2, 5 → 4). */
  rem?: number;
  /** Flags: notification already produced / work done. */
  start?: 1;
  close?: 1;
  fin?: 1;
  /** Inactives pushed: 1 home, 2 away, 3 both. */
  ina?: number;
  /** Final detail stored. */
  det?: 1;
}

export function matchup(g: NflGameDoc): string {
  return `${g.awayTeam.shortName} en ${g.homeTeam.shortName}`;
}

export function scoreLine(g: { awayTeam: { shortName: string }; homeTeam: { shortName: string } }, away: number, home: number): string {
  return `${g.awayTeam.shortName} ${away}-${home} ${g.homeTeam.shortName}`;
}

export function quarterLabel(q: number | null): string {
  if (q == null || q <= 0) return '';
  return q >= 5 ? 'Tiempo extra' : `${q}.º cuarto`;
}

/** "NFL · Semana 13" (as Favoritos shows it). */
const tag = (g: NflGameDoc) => `NFL · ${g.roundLabel}`;

/** Both teams' topic of the kind, plus the followed single game (its bell gets every team push except inactives). */
function teamTopics(g: NflGameDoc, f: (id: string) => string): string[] {
  return [f(g.homeTeam.id), f(g.awayTeam.id), NflTopics.game(g.id)];
}

function ev(kind: NflEventKind, g: NflGameDoc, title: string, body: string, topics: string[], extra = ''): NflEvent {
  return {
    kind, gameId: g.id, title, body, topics,
    dedupId: `nfl_${kind}_${g.id}${extra ? `_${extra}` : ''}`.slice(0, 64),
    data: { sport: 'nfl', type: `nfl_${kind}`, gameId: g.id, leagueId: g.leagueId },
  };
}

/** "Travis Kelce" → "T. Kelce". */
export function shortName(n: string | null | undefined): string {
  const p = (n ?? '').trim().split(/\s+/).filter(Boolean);
  if (p.length < 2) return p[0] ?? '';
  return `${p[0][0]}. ${p.slice(1).join(' ')}`;
}

const yd = (n: number) => `${n} ${n === 1 ? 'yarda' : 'yardas'}`;

/** The prototype's translation of the provider's play text (playTxt), shortened for a push. */
export function playText(p: NflScoringPlay): { main: string; extra: string } {
  const c = p.text ?? '';
  const pm = /\(([^)]*)\)\s*$/.exec(c);
  const body = c.replace(/\s*\([^)]*\)\s*$/, '');
  let m: RegExpExecArray | null;
  let main: string;
  if ((m = /(\d+) Yds? Field Goal/i.exec(body))) main = `gol de campo de ${yd(+m[1])}`;
  else if ((m = /(\d+) Yds? pass from (.+)$/i.exec(body))) main = `pase de ${yd(+m[1])} de ${shortName(m[2])}`;
  else if ((m = /(\d+) Yds? Interception Return/i.exec(body))) main = `intercepción regresada ${yd(+m[1])}`;
  else if ((m = /(\d+) Yds? Fumble (Return|Recovery)/i.exec(body))) main = `balón suelto regresado ${yd(+m[1])}`;
  else if ((m = /(\d+) Yds? Kickoff Return/i.exec(body))) main = `patada de salida regresada ${yd(+m[1])}`;
  else if ((m = /(\d+) Yds? Punt Return/i.exec(body))) main = `despeje regresado ${yd(+m[1])}`;
  else if ((m = /(\d+) Yds? return of blocked punt/i.exec(body))) main = `despeje bloqueado y regresado ${yd(+m[1])}`;
  else if (/Fumble Recovery in End Zone/i.test(body)) main = 'balón suelto recuperado en la zona de anotación';
  else if ((m = /(\d+) Yds? (Rush|Run)/i.exec(body))) main = `acarreo de ${yd(+m[1])}`;
  else if (/Safety/i.test(body)) main = 'safety';
  else main = body;
  let extra = '';
  if (pm) {
    const x = pm[1];
    extra = /Two-Point.*Fail/i.test(x) ? 'conversión de 2 fallada'
      : /Two-Point/i.test(x) ? 'conversión de 2 buena'
        : /(Fail|No Good|Miss|Block)/i.test(x) ? 'punto extra fallado'
          : /Kick$/i.test(x) ? '' : x;
  }
  return { main, extra };
}

function playTitle(type: string, team: string): string {
  if (type === 'TD') return `🏈 ¡Touchdown de ${team}!`;
  if (type === 'FG') return `🏈 ¡Gol de campo de ${team}!`;
  if (/safety/i.test(type)) return `🏈 ¡Safety de ${team}!`;
  return `🏈 ¡Anotación de ${team}!`;
}

/** N1: one per lead (30 / 15 / 5 min); only the devices that chose that lead hold `nfl_lead_{n}`. */
export function reminderEvent(g: NflGameDoc, lead: ReminderLead = 15): NflEvent {
  const e = ev('reminder', g, `⏰ ${matchup(g)} empieza en ${lead} min`, tag(g), teamTopics(g, NflTopics.teamReminder), String(lead));
  e.require = NflTopics.lead(lead);
  return e;
}

/** N2 for one team, with the names of up to three inactives. */
export function inactivesEvent(g: NflGameDoc, teamId: string, inactive: NflInjury[]): NflEvent {
  const team = teamId === g.homeTeam.id ? g.homeTeam : g.awayTeam;
  const names = inactive.slice(0, 3).map(i => shortName(i.name)).join(', ');
  const more = inactive.length > 3 ? ` y ${inactive.length - 3} más` : '';
  return ev('inactives', g, `📋 Inactivos de ${team.shortName} · ${matchup(g)}`, `${names}${more}`,
    [NflTopics.teamInactives(teamId)], teamId);
}

/** Margin of 8 or less in the 4th quarter, or over time. */
export function isCloseFinish(g: NflGameDoc): boolean {
  if (g.status !== 'live' || g.quarter == null) return false;
  if (g.quarter >= 5 || g.statusShort === 'OT') return true;
  return g.quarter === 4 && Math.abs((g.homeScore ?? 0) - (g.awayScore ?? 0)) <= 8;
}

/**
 * Events between the previous reading and the new row (status changes; the
 * scoring plays come from playEvents). Mutates `state` flags so each event goes
 * out once. The first sighting of a game already in play produces no kick-off
 * (cold start of the poller), as in football and basketball.
 */
export function detectGameEvents(prev: LiveState | undefined, g: NflGameDoc, state: LiveState): NflEvent[] {
  const out: NflEvent[] = [];
  if (g.status === 'live' && prev && prev.st === 'NS' && !state.start) {
    state.start = 1;
    out.push(ev('start', g, `🏈 ¡Patada inicial! · ${matchup(g)}`, tag(g), teamTopics(g, NflTopics.teamStart)));
  }
  if (isCloseFinish(g) && !state.close) {
    state.close = 1;
    out.push(ev('close', g, `🔥 Cierre apretado · ${scoreLine(g, g.awayScore ?? 0, g.homeScore ?? 0)} · ${quarterLabel(g.quarter)}`,
      tag(g), teamTopics(g, NflTopics.teamClose)));
  }
  if (g.status === 'finished' && prev && prev.st !== g.statusShort && !state.fin) {
    state.fin = 1;
    out.push(ev('final', g, `🏁 Final · ${scoreLine(g, g.awayScore ?? 0, g.homeScore ?? 0)}`,
      g.statusShort === 'AOT' ? `${tag(g)} · Tiempo extra` : tag(g), teamTopics(g, NflTopics.teamFinal)));
    out.push(...rivalEvents(g));
  }
  return out;
}

/** N4 (+ N7) for the plays after the first `known`. */
export function playEvents(g: NflGameDoc, plays: NflScoringPlay[], known: number): NflEvent[] {
  const out: NflEvent[] = [];
  plays.slice(known).forEach((p, i) => {
    const n = known + i + 1;
    const team = p.teamId === g.homeTeam.id ? g.homeTeam : g.awayTeam;
    const t = playText(p);
    const who = p.playerName ? `${shortName(p.playerName)}, ` : '';
    const detail = `${who}${t.main}${t.extra ? ` · ${t.extra}` : ''}`;
    const sl = scoreLine(g, p.away, p.home);
    out.push(ev('score', g, playTitle(p.type, team.shortName), `${detail} · ${sl} · ${quarterLabel(p.quarter)}`,
      teamTopics(g, NflTopics.teamScoring), String(n)));
    if (p.playerId && (p.type === 'TD' || p.type === 'FG')) {
      const what = p.type === 'TD' ? 'Touchdown' : 'Gol de campo';
      const e = ev('playerScore', g, `⭐ ¡${what} de ${shortName(p.playerName)}!`, sl, [NflTopics.player(p.playerId)], `${n}_${p.playerId}`);
      e.data.playerId = p.playerId;
      out.push(e);
    }
  });
  return out;
}

/** N9: one push to the loser's rivals, the strongest. Ties send nothing. */
export function rivalEvents(g: NflGameDoc): NflEvent[] {
  if (g.winner !== 'home' && g.winner !== 'away') return [];
  if (g.homeScore == null || g.awayScore == null) return [];
  const loser = g.winner === 'home' ? g.awayTeam : g.homeTeam;
  const margin = Math.abs(g.homeScore - g.awayScore);
  const sl = scoreLine(g, g.awayScore, g.homeScore);
  const topic = [NflTopics.rival(loser.id)];
  if (g.stage === 'post' && g.round !== 'post_pb') {
    return [ev('rivalOut', g, `😈 ${loser.shortName}, eliminado · ${sl}`, tag(g), topic, loser.id)];
  }
  return margin >= 17
    ? [ev('rivalBlowout', g, `😈 ¡Paliza a ${loser.shortName}! · ${sl}`, tag(g), topic, loser.id)]
    : [ev('rivalLoss', g, `😈 ${loser.shortName} perdió · ${sl}`, tag(g), topic, loser.id)];
}

/**
 * N8 thresholds (proposed, to confirm with the owner): 300+ passing yards or
 * 3+ passing TD; 100+ rushing or receiving yards; 2+ rushing / receiving TD;
 * 2+ sacks; 2+ interceptions; 4+ field goals.
 */
export function bigGameText(lines: NflPlayerLine[]): string | null {
  const s = (g: string) => lines.find(l => l.group === g)?.s ?? {};
  const pass = s('passing');
  const rush = s('rushing');
  const rec = s('receiving');
  const def = s('defensive');
  const int = s('interceptions');
  const kick = s('kicking');
  const parts: string[] = [];
  const td = (n: number | undefined) => `${n ?? 0} ${(n ?? 0) === 1 ? 'touchdown' : 'touchdowns'}`;
  if ((pass.yds ?? 0) >= 300 || (pass.td ?? 0) >= 3) parts.push(`${pass.yds ?? 0} yardas por pase, ${td(pass.td)}`);
  if ((rush.yds ?? 0) >= 100 || (rush.td ?? 0) >= 2) parts.push(`${rush.yds ?? 0} yardas por tierra, ${td(rush.td)}`);
  if ((rec.yds ?? 0) >= 100 || (rec.td ?? 0) >= 2) parts.push(`${rec.rec ?? 0} recepciones, ${rec.yds ?? 0} yardas, ${td(rec.td)}`);
  if ((def.sk ?? 0) >= 2) parts.push(`${def.sk} capturas`);
  if ((int.int ?? 0) >= 2) parts.push(`${int.int} intercepciones`);
  if ((kick.fgm ?? 0) >= 4) parts.push(`${kick.fgm} goles de campo`);
  return parts.length ? parts.join(' · ') : null;
}

/** N8, from the final player statistics. */
export function bigGameEvents(g: NflGameDoc, players: NflPlayerLine[]): NflEvent[] {
  const byPlayer = new Map<string, NflPlayerLine[]>();
  for (const p of players) byPlayer.set(p.id, [...(byPlayer.get(p.id) ?? []), p]);
  const out: NflEvent[] = [];
  for (const [id, lines] of byPlayer) {
    const text = bigGameText(lines);
    if (!text) continue;
    const e = ev('bigGame', g, `⭐ ${shortName(lines[0].name)}: ${text}`, scoreLine(g, g.awayScore ?? 0, g.homeScore ?? 0),
      [NflTopics.player(id)], id);
    e.data.playerId = id;
    out.push(e);
  }
  return out;
}
