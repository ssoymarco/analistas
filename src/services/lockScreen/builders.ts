// Lo que lleva la tarjeta de la pantalla de bloqueo de cada deporte (contrato v3,
// src/data/liveActivityContract.ts), armado con lo que la pantalla del partido ya
// tiene cargado. Es el mismo diseño de la maqueta del prototipo (`la.js`, datos
// `D`): liga y estado arriba, los dos equipos con su lugar o récord y el marcador,
// lo de cada lado, lo último que pasó y la franja con el dato del deporte.
//
//  · En NBA y NFL `home` es el de la IZQUIERDA, que es el visitante (como en la app).
//  · NBA y NFL no llevan reloj, solo el cuarto (decisión del dueño, 5-dic-2026).
//  · Fútbol sigue con su estado de siempre (buildActivityState) y suma deporte,
//    textos, escudo por equipo y su lugar en la tabla.
//
// El servidor manda lo mismo cuando la app está cerrada (functions/src/la); lo de
// aquí sirve para arrancarla desde la app y refrescarla mientras está abierta.
import type { TFunction } from 'i18next';
import type {
  LiveActivityLabels,
  LiveActivityPhase,
  LiveActivityPhaseV3,
  LiveActivityPodiumRow,
  LiveActivitySport,
  LiveActivityStat,
  LiveActivityTeam,
  MatchActivityAttributes,
  MatchActivityState,
} from '../../data/liveActivityContract';
import { liveActivityKey } from '../../data/liveActivityContract';
import type { Match } from '../../data/types';
import type { LiveScoreAttributes } from '../liveScoreNotification';
import {
  buildActivityAttributes,
  buildActivityState,
  buildLiveScoreAttributes,
} from '../../hooks/useLiveActivity';
import { readScoreSample, type BkGameDetailDoc, type BkPlayerLine } from '../basketball/types';
import type { NflGameDetailDoc, NflScoringPlay } from '../nfl/types';
import type { F1GpDoc, F1ResultRow, F1SessionDoc } from '../f1/types';
import type { BbGameDetailDoc, BbGameDoc, BbOddsReading } from '../baseball/types';
import type { BkView } from '../../screens/bk/match/model';
import type { NflView } from '../../screens/nfl/match/model';
import { readPlay } from '../../screens/nfl/match/model';
import { startOf, stt, type Book } from '../../screens/f1/gp/model';
import { lvAt } from '../../screens/bb/match/model';

/** Todo lo que necesita la app para encender, refrescar o apagar una tarjeta. */
export interface LockSpec {
  key: string;
  sport: LiveActivitySport;
  attrs: MatchActivityAttributes;
  state: MatchActivityState;
  /** Escudos del partido (se guardan en el grupo de apps antes de arrancar). */
  crests: { left: string | null; right: string | null };
  /** Lo que usa el aviso fijo de Android. */
  android: LiveScoreAttributes;
  /** Ya terminó: la tarjeta se cierra sola con el marcador final. */
  finished: boolean;
  /** Unix ms del inicio (para la ventana de arranque local). */
  startsAt: number | null;
}

/** El contrato aún tipa `phase` con las fases de fútbol; las de v3 viajan igual. */
type SportState = Omit<MatchActivityState, 'phase'> & { phase: LiveActivityPhase | LiveActivityPhaseV3 };
const asState = (s: SportState) => s as unknown as MatchActivityState;

const img = (u: string | null | undefined) => (u && /^https?:\/\//.test(u) ? u : null);

export function lockLabels(t: TFunction): LiveActivityLabels {
  return {
    startsIn: t('liveActivity.startsIn'),
    startsInShort: t('liveActivity.startsInShort'),
    today: t('liveActivity.today'),
    draw: t('liveActivity.draw'),
    lean: t('liveActivity.lean'),
    lap: t('liveActivity.lap'),
    laps: t('liveActivity.laps'),
    lightsIn: t('liveActivity.lightsIn'),
  };
}

const qName = (q: number, t: TFunction) => t(`nflm.qName${Math.min(Math.max(q, 1), 5)}`);
const quarterScores = (lq: number[], rq: number[], t: TFunction) =>
  Array.from({ length: Math.min(Math.max(lq.length, rq.length), 4) }, (_, i) =>
    t('liveActivity.qScore', { q: i + 1, a: lq[i] ?? 0, b: rq[i] ?? 0 })).join(' · ');
const stat = (k: string, a: number | string, b: number | string): LiveActivityStat => ({ k, a: String(a), b: String(b) });

// ── Fútbol ──────────────────────────────────────────────────────────────────

export function fbLockSpec(match: Match, t: TFunction, sub?: { home?: string; away?: string }): LockSpec {
  const base = buildActivityAttributes(match);
  const key = liveActivityKey('fb', String(match.id));
  const team = (x: LiveActivityTeam, id: string | number, s?: string): LiveActivityTeam => ({
    ...x, crest: `fb-${id}`, ...(s ? { sub: s } : {}),
  });
  const ko = match.startingAtUtc ? Date.parse(match.startingAtUtc.replace(' ', 'T') + 'Z') : NaN;
  return {
    key,
    sport: 'fb',
    attrs: {
      ...base,
      home: team(base.home, match.homeTeam.id, sub?.home),
      away: team(base.away, match.awayTeam.id, sub?.away),
      sport: 'fb',
      labels: lockLabels(t),
    },
    state: buildActivityState(match),
    crests: { left: img(match.homeTeam.logo), right: img(match.awayTeam.logo) },
    android: { ...buildLiveScoreAttributes(match), sport: 'fb' },
    finished: match.status === 'finished',
    startsAt: Number.isFinite(ko) ? ko : null,
  };
}

// ── NBA ─────────────────────────────────────────────────────────────────────

/** Racha o cambio de ventaja de los últimos minutos, con las lecturas del marcador
 *  (no hay jugada a jugada). En la maqueta: «🔥 Racha de 9–0 de Lakers»,
 *  «🔁 Rockets toma la ventaja · racha de 11–3». */
function bkMomentum(view: BkView, detail: BkGameDetailDoc | null | undefined, t: TFunction): string | undefined {
  const rows = (detail?.timeline ?? []).map(readScoreSample).sort((a, b) => a.at - b.at);
  if (rows.length < 2) return undefined;
  // Izquierda = visitante.
  const pts = rows.map(r => ({ at: r.at, l: r.away, r: r.home }));
  const last = pts[pts.length - 1];
  const now = { at: last.at, l: Math.max(last.l, view.ls), r: Math.max(last.r, view.rs) };
  const lead = (p: { l: number; r: number }) => Math.sign(p.l - p.r);
  const curLead = lead(now);
  // Mejor racha de los últimos 5 minutos: el que anotó al menos 7 más, con el otro en 3 o menos.
  let best: { side: number; a: number; b: number; from: number } | null = null;
  for (let i = pts.length - 1; i >= 0 && now.at - pts[i].at <= 300; i--) {
    const dl = now.l - pts[i].l;
    const dr = now.r - pts[i].r;
    const side = dl >= dr ? 0 : 1;
    const a = Math.max(dl, dr);
    const b = Math.min(dl, dr);
    if (b <= 3 && a - b >= 7 && (!best || a - b >= best.a - best.b)) best = { side, a, b, from: pts[i].at };
  }
  const name = (side: number) => (side === 0 ? view.L : view.R).shortName;
  // ¿Cambió quién va adelante en los últimos 3 minutos?
  if (curLead !== 0) {
    const prev = [...pts].reverse().find(p => lead(p) !== curLead && now.at - p.at <= 180);
    if (prev) {
      const side = curLead > 0 ? 0 : 1;
      return best && best.side === side
        ? t('liveActivity.leadRun', { team: name(side), a: best.a, b: best.b })
        : t('liveActivity.lead', { team: name(side) });
    }
  }
  return best ? t('liveActivity.run', { team: name(best.side), a: best.a, b: best.b }) : undefined;
}

const topScorer = (players: BkPlayerLine[], side: 'home' | 'away') =>
  players.filter(p => p.team === side).sort((a, b) => b.pts - a.pts || b.reb - a.reb)[0];

export function bkLockSpec(
  view: BkView,
  detail: BkGameDetailDoc | null | undefined,
  o: { comp: string; colors: [string, string]; recL: string; recR: string },
  t: TFunction,
): LockSpec {
  const g = view.game;
  const key = liveActivityKey('bk', String(g.id));
  const st = String(g.statusShort);
  const team = (x: BkView['L'], color: string, sub: string): LiveActivityTeam => ({
    name: x.shortName || x.name, shortName: x.code || x.shortName, colorHex: color, crest: `bk-${x.id}`, ...(sub ? { sub } : {}),
  });
  const pre = view.status === 'sched';
  const fin = view.status === 'final';
  const brk = !pre && !fin && (st === 'HT' || st === 'BT');
  const phase: LiveActivityPhaseV3 = pre ? 'pre' : fin ? 'FT' : g.status === 'interrupted' ? 'SUSP' : brk ? 'BRK' : 'LIVE';
  const q = g.period ?? view.periods;
  const status = pre ? undefined
    : fin ? (st === 'AOT' || view.periods > 4 ? t('bkm.finalOT') : t('bkm.final'))
      : g.status === 'interrupted' ? t('matchStatus.suspended')
        : st === 'HT' ? t('nflm.halfTime')
          : st === 'BT' ? (q > 4 ? t('bkm.endOT') : t('liveActivity.endQ', { q: qName(q, t) }))
            : qName(q > 4 ? 5 : q, t);
  const players = detail?.players ?? [];
  const line = (side: 'home' | 'away') => {
    const p = topScorer(players, side);
    return p && p.pts > 0 ? t('liveActivity.pts', { name: p.name, n: p.pts }) : undefined;
  };
  // Izquierda = visitante.
  const lb = detail?.awayBox ?? null;
  const rb = detail?.homeBox ?? null;
  const stats = lb && rb
    ? [stat(t('liveActivity.threes'), lb.tpm, rb.tpm), stat(t('liveActivity.reb'), lb.reb, rb.reb), stat(t('liveActivity.tov'), lb.tov, rb.tov)]
    : undefined;
  let ev: string | undefined;
  if (pre) ev = g.venue || undefined;
  else if (fin) {
    const win = view.ls >= view.rs ? 'away' : 'home';
    const p = topScorer(players, win);
    ev = p ? t('liveActivity.bkStar', { name: p.name, pts: p.pts, reb: p.reb, ast: p.ast }) : undefined;
  } else if (brk) ev = quarterScores(view.lq, view.rq, t);
  else ev = bkMomentum(view, detail, t);

  const state: SportState = {
    homeScore: pre ? 0 : view.ls,
    awayScore: pre ? 0 : view.rs,
    phase,
    kickoffAt: pre ? g.timestamp : undefined,
    status,
    homeEvents: pre ? undefined : line('away'),
    awayEvents: pre ? undefined : line('home'),
    lastEventText: ev,
    stats: pre ? undefined : stats,
  };
  return {
    key,
    sport: 'bk',
    attrs: {
      matchId: key,
      home: team(view.L, o.colors[0], o.recL),
      away: team(view.R, o.colors[1], o.recR),
      leagueName: o.comp,
      sport: 'bk',
      labels: lockLabels(t),
    },
    state: asState(state),
    crests: { left: img(view.L.logo), right: img(view.R.logo) },
    android: {
      matchId: key, sport: 'bk', leagueName: o.comp,
      home: { name: view.L.shortName || view.L.name, shortName: view.L.code, logo: view.L.logo },
      away: { name: view.R.shortName || view.R.name, shortName: view.R.code, logo: view.R.logo },
    },
    finished: fin,
    startsAt: g.timestamp * 1000,
  };
}

// ── NFL ─────────────────────────────────────────────────────────────────────

/** «Nacua, pase de 12 yd» (la misma redacción de la lista de anotaciones). */
function playLine(p: NflScoringPlay, t: TFunction): string {
  const m = readPlay(p.text || '').main;
  const yd = 'yd' in m ? t('nflm.yards', { count: m.yd }) : '';
  const main = m.k === 'raw' ? m.text
    : m.k === 'pass' ? t('nflm.play.pass', { yd, from: m.from })
      : m.k === 'fumEz' || m.k === 'safety' ? t(`nflm.play.${m.k}`)
        : t(`nflm.play.${m.k}`, { yd });
  return p.playerName ? `${p.playerName}, ${main}` : main;
}

export function nflLockSpec(
  view: NflView,
  detail: NflGameDetailDoc | null | undefined,
  o: { comp: string; colors: [string, string]; recL: string; recR: string },
  t: TFunction,
): LockSpec {
  const g = view.game;
  const key = liveActivityKey('nfl', String(g.id));
  const st = String(g.statusShort);
  const team = (x: NflView['L'], color: string, sub: string): LiveActivityTeam => ({
    name: x.shortName || x.name, shortName: x.code || x.shortName, colorHex: color, crest: `nfl-${x.id}`, ...(sub ? { sub } : {}),
  });
  const pre = view.status === 'sched';
  const fin = view.status === 'final';
  const brk = !pre && !fin && st === 'HT';
  const phase: LiveActivityPhaseV3 = pre ? 'pre' : fin ? 'FT' : g.status === 'interrupted' ? 'SUSP' : brk ? 'BRK' : 'LIVE';
  const q = g.quarter ?? 1;
  const status = pre ? undefined
    : fin ? (view.ot ? t('nflm.finalOT') : t('nflm.final'))
      : g.status === 'interrupted' ? t('matchStatus.suspended')
        : brk ? t('nflm.halfTime')
          : qName(q > 4 || st === 'OT' ? 5 : q, t);
  // Pase del mariscal de cada lado: el que más intentos tiene.
  const qb = (teamId: string) => (detail?.players ?? [])
    .filter(p => p.teamId === teamId && p.group === 'passing')
    .sort((a, b) => (b.s.att || 0) - (a.s.att || 0))[0];
  const qbLine = (teamId: string) => {
    const p = qb(teamId);
    if (!p) return undefined;
    const yd = p.s.yds || 0;
    const td = p.s.td || 0;
    return td ? t('liveActivity.qbTd', { name: p.name, yd, td }) : t('liveActivity.qb', { name: p.name, yd });
  };
  const ls = detail?.awayStats ?? null;
  const rs = detail?.homeStats ?? null;
  const stats = ls && rs
    ? [stat(t('liveActivity.yards'), ls.yards, rs.yards), stat(t('liveActivity.firstDowns'), ls.firstDowns, rs.firstDowns), stat(t('liveActivity.tov'), ls.turnovers, rs.turnovers)]
    : undefined;
  const plays = detail?.plays ?? [];
  const lastPlay = plays[plays.length - 1];
  let ev: string | undefined;
  if (pre) ev = [g.venue, g.city].filter(Boolean).join(' · ') || undefined;
  else if (fin) {
    const win = view.ls >= view.rs ? view.L : view.R;
    const p = qb(win.id);
    ev = p ? t('liveActivity.nflStar', { name: p.name, yd: p.s.yds || 0, count: p.s.td || 0 }) : undefined;
  } else if (brk) ev = quarterScores(view.lq, view.rq, t);
  else if (lastPlay) {
    const who = lastPlay.teamId === view.L.id ? view.L : view.R;
    const type = lastPlay.type === 'TD' ? t('nflm.touchdown') : lastPlay.type === 'FG' ? t('nflm.fieldGoal') : /safety/i.test(lastPlay.type) ? t('liveActivity.safety') : lastPlay.type;
    ev = t('liveActivity.nflScore', { type, team: who.shortName, play: playLine(lastPlay, t) });
  }

  const state: SportState = {
    homeScore: pre ? 0 : view.ls,
    awayScore: pre ? 0 : view.rs,
    phase,
    kickoffAt: pre ? g.timestamp : undefined,
    status,
    homeEvents: pre ? undefined : qbLine(view.L.id),
    awayEvents: pre ? undefined : qbLine(view.R.id),
    lastEventText: ev,
    stats: pre ? undefined : stats,
  };
  return {
    key,
    sport: 'nfl',
    attrs: {
      matchId: key,
      home: team(view.L, o.colors[0], o.recL),
      away: team(view.R, o.colors[1], o.recR),
      leagueName: o.comp,
      sport: 'nfl',
      labels: lockLabels(t),
    },
    state: asState(state),
    crests: { left: img(view.L.logo), right: img(view.R.logo) },
    android: {
      matchId: key, sport: 'nfl', leagueName: o.comp,
      home: { name: view.L.shortName || view.L.name, shortName: view.L.code, logo: view.L.logo },
      away: { name: view.R.shortName || view.R.name, shortName: view.R.code, logo: view.R.logo },
    },
    finished: fin,
    startsAt: g.timestamp * 1000,
  };
}

// ── Motor (carrera y sprint) ────────────────────────────────────────────────

/** La sesión de la tarjeta: la siguiente carrera o sprint que no ha terminado. */
export function f1LockSession(gp: F1GpDoc, now: number): F1SessionDoc | null {
  return gp.s.find(s => (s.k === 'race' || s.k === 'spr') && stt(s, now) !== 'done' && stt(s, now) !== 'canc') ?? null;
}

const f1Gap = (r: F1ResultRow, first: boolean, t: TFunction) =>
  first ? '' : r.gs != null ? `+${r.gs.toFixed(1)}` : r.gl ? `+${r.gl} ${t(r.gl === 1 ? 'f1g.lap1' : 'f1g.lapN')}` : r.tm ?? '';

export function f1LockSpec(
  gp: F1GpDoc,
  ses: F1SessionDoc,
  book: Book,
  follow: { drivers: string[]; teams: string[] },
  now: number,
  t: TFunction,
): LockSpec {
  const key = liveActivityKey('f1', ses.id);
  const sst = stt(ses, now);
  const pre = sst === 'sched';
  const fin = sst === 'done';
  const rows = [...(ses.R ?? [])].sort((a, b) => a.p - b.p);
  const grid = [...(ses.grid ?? [])].sort((a, b) => a.p - b.p);
  const laps = ses.laps ?? gp.C?.laps ?? undefined;
  const leagueName = `F1 · ${t('liveActivity.f1Gp', { n: gp.n })} · ${t(ses.k === 'race' ? 'liveActivity.f1Race' : 'liveActivity.f1Sprint')}`;
  const drv = (id: string) => book.driver(id);

  const podium: LiveActivityPodiumRow[] = pre
    ? grid.slice(0, 3).map((r, i) => ({
        code: drv(r.d).a, colorHex: book.color(r.t), gap: i === 0 ? t('liveActivity.f1Pole') : r.tm && r.tm.startsWith('+') ? r.tm : '',
      }))
    : rows.slice(0, 3).map((r, i) => ({
        code: drv(r.d).a, colorHex: book.color(r.t),
        gap: i === 0 ? t(fin ? 'liveActivity.f1Winner' : 'liveActivity.f1Leader') : f1Gap(r, false, t),
      }));

  // El piloto que sigues: el primero de tu lista que corre; si no, el mejor de tu escudería.
  const pool: Array<{ d: string; t: string | null; p: number; g?: number; row?: F1ResultRow }> = pre
    ? grid.map(r => ({ d: r.d, t: r.t, p: r.p }))
    : rows.map(r => ({ d: r.d, t: r.t, p: r.p, g: r.g, row: r }));
  const mineRow = follow.drivers.map(id => pool.find(r => r.d === id)).find(Boolean)
    ?? pool.find(r => !!r.t && follow.teams.includes(r.t));
  const mine = mineRow ? {
    code: drv(mineRow.d).a,
    name: drv(mineRow.d).s,
    colorHex: book.color(mineRow.t),
    pos: mineRow.p,
    gap: pre ? t('liveActivity.f1Starts', { n: mineRow.p }) : mineRow.row ? f1Gap(mineRow.row, mineRow.p === 1, t) || t('liveActivity.f1Leader') : '',
    ...(mineRow.g && mineRow.g > mineRow.p ? { gained: mineRow.g - mineRow.p } : {}),
  } : undefined;

  let ev: string | undefined;
  if (fin && ses.fl) ev = t('liveActivity.f1Fast', { name: drv(ses.fl.d).s, time: ses.fl.time ?? '' }).trim();
  else if (!pre && ses.pits?.length) {
    const p = [...ses.pits].sort((a, b) => a.lap - b.lap).slice(-1)[0];
    ev = t('liveActivity.f1Pit', { name: drv(p.d).s, lap: p.lap });
  }

  const lead = pre ? grid[0] : rows[0];
  const leadTeam: LiveActivityTeam = lead
    ? { name: drv(lead.d).s, shortName: drv(lead.d).a, colorHex: book.color(lead.t) }
    : { name: 'F1', shortName: 'F1', colorHex: '#e10600' };
  const lap = fin ? laps : ses.lap;
  const state: SportState = {
    homeScore: 0,
    awayScore: 0,
    phase: pre ? 'pre' : fin ? 'FT' : 'LIVE',
    kickoffAt: pre ? Math.floor(startOf(ses) / 1000) : undefined,
    status: pre ? undefined : fin ? t('bkm.final') : lap && laps ? t('liveActivity.f1Lap', { lap, laps }) : t('f1g.tabLive'),
    statusShort: pre || fin ? undefined : t('f1g.tabLive'),
    lap: lap ?? undefined,
    laps,
    podium: podium.length ? podium : undefined,
    mine,
    lastEventText: ev,
  };
  return {
    key,
    sport: 'f1',
    attrs: {
      matchId: key,
      home: leadTeam,
      away: mine ? { name: mine.name, shortName: mine.code, colorHex: mine.colorHex } : leadTeam,
      leagueName,
      sport: 'f1',
      labels: lockLabels(t),
    },
    state: asState(state),
    crests: { left: null, right: null },
    android: {
      matchId: key, sport: 'f1', leagueName,
      home: { name: leadTeam.name, shortName: leadTeam.shortName },
      away: { name: mine?.name ?? leadTeam.name, shortName: mine?.code ?? leadTeam.shortName },
    },
    finished: fin,
    startsAt: startOf(ses),
  };
}

// ── Béisbol ─────────────────────────────────────────────────────────────────

/**
 * Béisbol (MLB, LMB y LMP), lo mismo que manda el servidor (functions/src/la/bb.ts,
 * maqueta `D.bb` de `la.js`): el visitante a la IZQUIERDA (`home` del contrato), el
 * escudo por club (`bb-<club>`), «▲ 7.ª» / «▼ 7.ª» / «Entradas extra», la pizarra por
 * entradas con hits y errores, el lado que batea, y lo último que pasó: «Carrera de
 * Yankees en la 7.ª · 2 hits en la entrada», «Dodgers anota 2 en la 8.ª y le da la
 * vuelta». Antes: hacia dónde se inclina el mercado y el estadio. Al final, la serie.
 */
export function bbLockSpec(
  g: BbGameDoc,
  detail: BbGameDetailDoc | null | undefined,
  odds: BbOddsReading | null | undefined,
  o: { comp: string; colors: [string, string]; recL: string; recR: string; serie: string },
  t: TFunction,
): LockSpec {
  const key = liveActivityKey('bb', String(g.id));
  const nowSec = Math.floor(Date.now() / 1000);
  const ext = g.homeExtra != null || g.awayExtra != null;
  const L = g.away, R = g.home;
  const team = (x: BbGameDoc['home'], color: string, sub: string): LiveActivityTeam => ({
    name: x.shortName || x.name, shortName: x.code || x.shortName, colorHex: color, crest: `bb-${x.club ?? x.id}`, ...(sub ? { sub } : {}),
  });
  let phase: LiveActivityPhaseV3, status: string | undefined, fin = false;
  switch (g.status) {
    case 'scheduled': phase = 'pre'; break;
    case 'live':
      phase = 'LIVE';
      status = g.inning != null && g.inning > 9 ? t('bbm.extras') : t('bbm.laHalf', { a: g.half === 1 ? '▼' : '▲', n: g.inning ?? 1 });
      break;
    case 'finished': phase = 'FT'; status = t(ext ? 'bbm.finalEE' : 'bbm.final'); fin = true; break;
    case 'suspended': phase = 'SUSP'; status = t('bbm.suspended'); break;
    case 'postponed': phase = 'SUSP'; status = t('bbm.postponed'); fin = nowSec > g.timestamp + 90 * 60; break;
    default: phase = 'FT'; status = t('bbm.canceled'); fin = true;
  }
  const as = g.awayScore ?? 0, hs = g.homeScore ?? 0;
  const innRow = (cells: Array<number | null>, x: number | null, other: number | null) =>
    (x != null || other != null ? [...cells, ...Array(Math.max(0, 9 - cells.length)).fill(null), x ?? 0] : cells);
  const state: SportState & { inn?: [Array<number | null>, Array<number | null>]; hits?: [number, number]; errors?: [number, number]; batting?: number; hot?: number; lean?: [number, number, number] } = {
    homeScore: as, awayScore: hs, phase,
  };
  if (phase === 'pre') {
    state.kickoffAt = g.timestamp;
    const pct = odds?.ph;
    if (typeof pct === 'number' && pct > 0 && pct < 100) state.lean = [100 - Math.round(pct), 0, Math.round(pct)];
    if (g.venue) state.lastEventText = g.venue;
  } else {
    state.status = status;
    if (g.awayInnings.length || g.homeInnings.length) {
      state.inn = [innRow(g.awayInnings, g.awayExtra, g.homeExtra), innRow(g.homeInnings, g.homeExtra, g.awayExtra)];
      state.hits = [g.awayHits ?? 0, g.homeHits ?? 0];
      state.errors = [g.awayErrors ?? 0, g.homeErrors ?? 0];
    }
    if (phase === 'LIVE' && (g.half === 0 || g.half === 1)) state.batting = g.half;
    if (phase === 'LIVE' && detail?.readings?.length) {
      const lv = lvAt(detail.readings);
      const c = lv.cur;
      const k: 0 | 1 = c && c.half < 2 ? (c.half as 0 | 1) : g.half === 1 ? 1 : 0;
      const names = [L.shortName || L.name, R.shortName || R.name];
      if (c && c.C[k] > 0 && lv.runT != null && nowSec - lv.runT <= 180) {
        const where = c.i === 'x' ? t('bbm.laInExtras') : t('bbm.laInInning', { n: c.i });
        const diff = k === 0 ? as - hs : hs - as;
        const flip = diff > 0 && diff - c.C[k] < 0;
        let ev = c.C[k] === 1 && !flip ? t('bbm.laRun', { team: names[k], where }) : t(flip ? 'bbm.laScoresFlip' : 'bbm.laScores', { team: names[k], n: c.C[k], where });
        if (c.H[k] > 0 && !flip) ev += ` · ${t('bbm.laHits', { count: c.H[k] })}`;
        state.lastEventText = ev;
        if (nowSec - lv.runT <= 75) state.hot = k;
      }
    } else if (phase === 'FT' && g.status === 'finished' && o.serie) state.lastEventText = o.serie;
  }
  return {
    key,
    sport: 'bb',
    attrs: {
      matchId: key,
      home: team(L, o.colors[0], o.recL),
      away: team(R, o.colors[1], o.recR),
      leagueName: o.comp,
      sport: 'bb',
      labels: { ...lockLabels(t), runs: t('bbm.colR'), hitsShort: t('bbm.colH'), errorsShort: t('bbm.colE') },
    },
    state: asState(state),
    crests: { left: img(L.logo), right: img(R.logo) },
    android: {
      matchId: key, sport: 'bb', leagueName: o.comp,
      home: { name: L.shortName || L.name, shortName: L.code, logo: L.logo },
      away: { name: R.shortName || R.name, shortName: R.code, logo: R.logo },
    },
    finished: fin,
    startsAt: g.timestamp * 1000,
  };
}
