/**
 * baseball/detect.ts — the baseball notifications (docs/NOTIFICACIONES_REGLAS.md, E1–E8), pure.
 *
 *   E1 reminder     30 / 15 / 5 min before          (bb_team_{id}_reminder || bb_game_{id}) && bb_lead_{n}
 *   E2 start        not started → in play           bb_team_{id}_start, bb_game_{id}
 *   E3 every run    one per reading and side        bb_team_{id}_runs (not the game bell: off by default)
 *   E4 lead change  the team behind ties or goes ahead (the first run of the game is not a change)
 *                                                    bb_team_{id}_flip, bb_game_{id}
 *   E5 tight finish once: 8th inning on, tied or one run   bb_team_{id}_close, bb_game_{id}
 *   E6 extra innings once                            bb_team_{id}_extra, bb_game_{id}
 *   E7 final        with how the series stands       bb_team_{id}_final, bb_game_{id}
 *   E8 rival        one push, the strongest: eliminated in the postseason › shut out › lost   bb_rival_{loserId}
 *
 * A run that also changes the lead sends only the lead-change push to whoever has both on: the run push carries
 * `exclude` (the flip topics of both teams) and notify.ts adds `!(flip in topics)` to its condition.
 * The visitor goes first in every score (owner decision); E1 keeps the order of the approved text.
 */

import { BbTopics, BB_KIND_LABEL, bbHalfText, bbIsPost, type BbGameDoc } from '../shared/baseball/model';
import type { ReminderLead } from '../shared/reminders';
import { leagueName } from './mapping';
import type { LiveRuleMem } from './live';

export { remindersDue, markSent } from '../shared/reminders';

export type BbEventKind = 'reminder' | 'start' | 'runs' | 'flip' | 'close' | 'extra' | 'final' | 'rival';

export interface BbEvent {
  kind: BbEventKind;
  gameId: string;
  title: string;
  body: string;
  /** OR-ed topics; notify.ts adds the game's mute topic. */
  topics: string[];
  /** A topic the device must also hold (the reminder's lead). */
  require?: string;
  /** Topics whose holders must not get this one (a run that changed the lead). */
  exclude?: string[];
  dedupId: string;
  data: Record<string, string>;
}

/** What the poller keeps per game between readings (bb_meta/liveSnapshot). */
export interface LiveMem extends LiveRuleMem {
  ts: number;
  lg: string;
  /** Status decided by the server (after the rules). */
  st: string;
  as: number | null;
  hs: number | null;
  /** Last reading appended to bb_game_details. */
  last?: string;
  /** Last side ahead (0 visitor, 1 home), ties don't change it. */
  lead?: 0 | 1;
  rem?: number;
  start?: 1;
  close?: 1;
  extra?: 1;
  fin?: 1;
}

export const scoreLine = (g: BbGameDoc) => `${g.away.shortName} ${g.awayScore ?? 0}-${g.homeScore ?? 0} ${g.home.shortName}`;

const lower = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);

function ev(kind: BbEventKind, g: BbGameDoc, title: string, body: string, topics: string[], extra = ''): BbEvent {
  return {
    kind, gameId: g.id, title, body, topics,
    dedupId: `bb_${kind}_${g.id}${extra ? `_${extra}` : ''}`.slice(0, 64),
    data: { sport: 'baseball', type: `bb_${kind}`, gameId: g.id, leagueId: g.leagueId },
  };
}

/** Topics go to the club: following Charros once covers its LMB (303) and LMP (100303) profiles. */
const club = (t: BbGameDoc['home']) => t.club ?? t.id;
const teams = (g: BbGameDoc, f: (id: string) => string, game = true) =>
  [f(club(g.away)), f(club(g.home)), ...(game ? [BbTopics.game(g.id)] : [])];

export function reminderEvent(g: BbGameDoc, lead: ReminderLead = 15): BbEvent {
  const e = ev('reminder', g, '⏰ Está por empezar', [`${g.away.shortName} vs ${g.home.shortName}`, leagueName(g.leagueId), `en ${lead} min`].filter(Boolean).join(' · '),
    teams(g, BbTopics.teamReminder), String(lead));
  e.require = BbTopics.lead(lead);
  return e;
}

/** How the series stands after this game: wins of the visitor and of the home team (from the series' rows). */
export interface SeriesCount { away: number; home: number }

export function seriesText(g: BbGameDoc, c: SeriesCount | null): string {
  const s = g.series;
  if (!s || !c || (s.of < 2 && !s.best)) return '';
  const [a, h] = [c.away, c.home];
  const lead = a > h ? g.away.shortName : g.home.shortName;
  const hi = Math.max(a, h);
  const lo = Math.min(a, h);
  const toWin = s.best ? Math.ceil(s.best / 2) : 0;
  const done = s.best ? hi >= toWin : a + h >= s.of;
  if (a === h) return done ? `Serie dividida ${a}-${h}` : `Serie empatada ${a}-${h}`;
  return `${lead} ${done ? 'gana' : 'lidera'} la serie ${hi}-${lo}`;
}

/** The series is over and this game decided it (postseason): the loser is out. */
export function eliminated(g: BbGameDoc, c: SeriesCount | null): boolean {
  if (!g.series?.best || !c || !bbIsPost(g.kind)) return false;
  const toWin = Math.ceil(g.series.best / 2);
  return g.winner === 'home' ? c.home === toWin : g.winner === 'away' ? c.away === toWin : false;
}

/**
 * Events between the previous memory (undefined the first time the poller sees the game) and the new row.
 * Mutates `mem` flags so each event goes out once. A game first seen already in play sends no start, run or flip
 * (cold start of the poller), like the other sports.
 */
export function detectGameEvents(prev: LiveMem | undefined, g: BbGameDoc, mem: LiveMem, series: SeriesCount | null = null): BbEvent[] {
  const out: BbEvent[] = [];
  const lg = leagueName(g.leagueId);
  const as = g.awayScore ?? 0;
  const hs = g.homeScore ?? 0;
  const live = g.status === 'live';
  const halfText = (side: 0 | 1) => lower(bbHalfText(g.inning, g.inning != null && g.inning > 9 ? 2 : side));

  if (live && prev && prev.st === 'NS' && !mem.start) {
    mem.start = 1;
    // Owner (6-dic-2026): the title alone, and below the game and its league, as the NFL kick-off.
    out.push(ev('start', g, '⚾ ¡Play ball!', [`${g.away.shortName} en ${g.home.shortName}`, lg].filter(Boolean).join(' · '), teams(g, BbTopics.teamStart)));
  }

  const nowLead: 0 | 1 | null = as > hs ? 0 : hs > as ? 1 : null;
  if (prev && prev.st !== 'NS' && prev.as != null && prev.hs != null && (live || g.status === 'finished')) {
    const da = as - prev.as;
    const dh = hs - prev.hs;
    // E4: who was ahead is no longer ahead.
    let flipSide: 0 | 1 | null = null;
    if (prev.lead != null && nowLead !== prev.lead && (da > 0 || dh > 0)) {
      flipSide = nowLead ?? (prev.lead === 0 ? 1 : 0);
      const team = flipSide === 0 ? g.away.shortName : g.home.shortName;
      const title = nowLead == null ? `🔄 ${team} empata` : `🔄 ${team} le da la vuelta`;
      out.push(ev('flip', g, title, `${scoreLine(g)} · ${halfText(flipSide)}`, teams(g, BbTopics.teamFlip), `${as}-${hs}`));
    }
    // E3: each side that scored in this reading.
    for (const [side, d] of [[0, da], [1, dh]] as const) {
      if (d <= 0) continue;
      const team = side === 0 ? g.away.shortName : g.home.shortName;
      const title = d === 1 ? `⚾ Carrera de ${team}` : `⚾ ${d} carreras de ${team}`;
      const e = ev('runs', g, title, `${scoreLine(g)} · ${halfText(side)}`, teams(g, BbTopics.teamRuns, false), `${as}-${hs}`);
      if (flipSide === side) e.exclude = [BbTopics.teamFlip(club(g.away)), BbTopics.teamFlip(club(g.home))];
      out.push(e);
    }
  }
  if (nowLead != null) mem.lead = nowLead;

  if (live && g.inning != null && g.inning >= 8 && Math.abs(as - hs) <= 1 && !mem.close) {
    mem.close = 1;
    out.push(ev('close', g, `🔥 Cierre apretado · ${scoreLine(g)} · ${lower(bbHalfText(g.inning, g.half))}`, lg,
      teams(g, BbTopics.teamClose)));
  }
  if (live && g.inning === 10 && !mem.extra) {
    mem.extra = 1;
    out.push(ev('extra', g, `➕ ¡Entradas extra! · ${scoreLine(g)}`, lg, teams(g, BbTopics.teamExtra)));
  }

  if (g.status === 'finished' && prev && prev.st !== 'FT' && !mem.fin) {
    mem.fin = 1;
    const st = seriesText(g, series);
    const ext = g.homeExtra != null || g.awayExtra != null;
    const label = bbIsPost(g.kind) ? BB_KIND_LABEL[g.kind] : lg;
    out.push(ev('final', g, `🏁 Final · ${scoreLine(g)}${st ? ` · ${st}` : ''}`, ext ? `${label} · Entradas extra` : label,
      teams(g, BbTopics.teamFinal)));
    if (g.winner) {
      const loser = g.winner === 'home' ? g.away : g.home;
      const lost = g.winner === 'home' ? as : hs;
      const title = eliminated(g, series) ? `😈 ${loser.shortName} queda eliminado`
        : lost === 0 ? `😈 A ${loser.shortName} lo blanquearon` : `😈 ${loser.shortName} perdió`;
      const body = eliminated(g, series) && st ? `${scoreLine(g)} · ${st}` : scoreLine(g);
      out.push(ev('rival', g, title, body, [BbTopics.rival(club(loser))]));
    }
  }
  return out;
}
