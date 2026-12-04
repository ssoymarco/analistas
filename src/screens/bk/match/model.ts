// Cuentas de la pantalla del partido de básquetbol, sin pantalla ni textos: la
// misma lógica del prototipo (`game()` y sus pestañas en
// docs/prototipos/multideporte/app.js), pero con los documentos del servidor.
//
// En básquetbol el visitante va primero (decisión del dueño): `L` es el
// visitante y `R` el local, como `i.L` / `i.R` del prototipo.
import {
  readIndexGame,
  type BkGameDetailDoc,
  type BkGameDoc,
  type BkIndexGameRow,
  type BkPlayerLine,
  type BkSeasonIndexDoc,
  type BkStandingRow,
  type BkStandingsDoc,
  type BkTeamRef,
} from '../../../services/basketball/types';

export type BkMoment = 'sched' | 'live' | 'final';

export interface BkView {
  id: string;
  game: BkGameDoc;
  /** Visitante (va a la izquierda) y local. */
  L: BkTeamRef;
  R: BkTeamRef;
  status: BkMoment;
  /** Aplazado o cancelado antes de empezar: no hay marcador. */
  dead: 'postponed' | 'cancelled' | null;
  ls: number;
  rs: number;
  lq: number[];
  rq: number[];
  /** Cuartos (y tiempo extra) con puntos. */
  periods: number;
  /** De una temporada que ya terminó (el prototipo los abre desde el historial). */
  past: boolean;
}

const FINAL_SHORT = new Set(['FT', 'AOT']);
const sum = (a: number[], n = 999) => a.slice(0, n).reduce((s, v) => s + (v || 0), 0);

/**
 * La temporada en curso de cada liga, por la fecha: la NBA empieza en octubre
 * (con pretemporada desde septiembre), la LNBP en julio y la NBA Cup se juega
 * en diciembre con el año como nombre.
 */
export function currentSeason(leagueId: string, nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = d.getMonth();
  if (leagueId === '422') return String(m < 6 ? y - 1 : y);
  const start = leagueId === '63' ? 6 : 8;
  return m >= start ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

/** «2026-2027» → «2026-27». */
export function shortSeason(season: string): string {
  const m = season.match(/^(\d{4})-\d{2}(\d{2})$/);
  return m ? `${m[1]}-${m[2]}` : season;
}

export function toView(game: BkGameDoc, nowMs = Date.now()): BkView {
  const st = game.statusShort;
  const dead = st === 'POST' ? 'postponed' : st === 'CANC' ? 'cancelled' : null;
  const status: BkMoment = dead || game.status === 'scheduled'
    ? 'sched'
    : game.status === 'finished'
      ? 'final'
      : 'live';
  const lq = game.awayQuarters ?? [];
  const rq = game.homeQuarters ?? [];
  return {
    id: game.id,
    game,
    L: game.awayTeam,
    R: game.homeTeam,
    status,
    dead,
    ls: game.awayScore ?? sum(lq),
    rs: game.homeScore ?? sum(rq),
    lq,
    rq,
    periods: Math.max(lq.length, rq.length),
    past: status === 'final' && game.season !== currentSeason(game.leagueId, nowMs),
  };
}

// ── Temporada (índice) ───────────────────────────────────────────────────────

export function indexRows(index: BkSeasonIndexDoc | null | undefined): BkIndexGameRow[] {
  if (!index) return [];
  return index.games.map(readIndexGame).sort((a, b) => a.timestamp - b.timestamp);
}

export const isFinalRow = (r: BkIndexGameRow) => FINAL_SHORT.has(r.statusShort) && r.homeScore != null && r.awayScore != null;
const counts = (r: BkIndexGameRow) => r.phase !== 'preseason';
const plays = (r: BkIndexGameRow, teamId: string) => r.homeId === teamId || r.awayId === teamId;
export const wonRow = (r: BkIndexGameRow, teamId: string) =>
  (r.homeId === teamId ? r.homeScore! > r.awayScore! : r.awayScore! > r.homeScore!);

/** Resultados del equipo (true = ganó), del más antiguo al más reciente; en casa, de visita o todos. */
export function results(rows: BkIndexGameRow[], teamId: string, where?: 'home' | 'away'): boolean[] {
  return rows
    .filter(r => counts(r) && isFinalRow(r) && plays(r, teamId)
      && (!where || (where === 'home' ? r.homeId === teamId : r.awayId === teamId)))
    .map(r => wonRow(r, teamId));
}

/** Días de descanso antes del partido (`rest()` del prototipo): 0 = jugó ayer; null si no hay partido anterior. */
export function restDays(rows: BkIndexGameRow[], teamId: string, game: BkGameDoc): number | null {
  const prev = rows.filter(r => plays(r, teamId) && r.timestamp < game.timestamp && r.id !== game.id).pop();
  if (!prev) return null;
  const day = (ts: number) => {
    const d = new Date(ts * 1000);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  };
  return Math.round((day(game.timestamp) - day(prev.timestamp)) / 864e5) - 1;
}

/** El último partido terminado de un equipo antes de `beforeTs`. */
export function lastFinalOf(rows: BkIndexGameRow[], teamId: string, beforeTs: number): BkIndexGameRow | null {
  return rows.filter(r => plays(r, teamId) && isFinalRow(r) && counts(r) && r.timestamp < beforeTs).pop() ?? null;
}

/** Partidos de la temporada entre los dos (sin pretemporada). */
export function meetings(rows: BkIndexGameRow[], a: string, b: string): BkIndexGameRow[] {
  return rows.filter(r => counts(r) && ((r.homeId === a && r.awayId === b) || (r.homeId === b && r.awayId === a)));
}

// ── Serie de playoffs ────────────────────────────────────────────────────────

export interface BkSeries {
  /** Ronda contando desde la primera (0) para el equipo; null si no se puede saber. */
  round: number | null;
  /** Número de juego de la serie. */
  gameNo: number;
  /** Victorias del visitante (L) y del local (R) contando este partido si ya terminó. */
  lw: number;
  rw: number;
}

/**
 * Ronda, juego y cómo va la serie, con el índice de la temporada (el proveedor
 * no los da; docs/NBA_SERVIDOR.md, sección 5).
 */
export function playoffSeries(rows: BkIndexGameRow[], view: BkView): BkSeries | null {
  const g = view.game;
  if (g.phase !== 'playoffs') return null;
  const po = rows.filter(r => r.phase === 'playoffs');
  const pair = po.filter(r => (r.homeId === g.homeTeam.id && r.awayId === g.awayTeam.id) || (r.homeId === g.awayTeam.id && r.awayId === g.homeTeam.id));
  const n = pair.findIndex(r => r.id === g.id);
  if (n < 0) return null;
  const upTo = pair.slice(0, view.status === 'final' ? n + 1 : n).filter(isFinalRow);
  const lw = upTo.filter(r => wonRow(r, view.L.id)).length;
  const rw = upTo.filter(r => wonRow(r, view.R.id)).length;
  // Ronda: en qué serie de su postemporada va el equipo (se cuentan rivales distintos en orden).
  const roundOf = (teamId: string) => {
    const rivals: string[] = [];
    for (const r of po) {
      if (!plays(r, teamId)) continue;
      const opp = r.homeId === teamId ? r.awayId : r.homeId;
      if (!rivals.includes(opp)) rivals.push(opp);
    }
    const other = teamId === view.L.id ? view.R.id : view.L.id;
    return rivals.indexOf(other);
  };
  const round = Math.max(roundOf(view.L.id), roundOf(view.R.id));
  return { round: round < 0 ? null : round, gameNo: n + 1, lw, rw };
}

/** Ronda de un partido de la NBA Cup: los primeros 4 son cuartos, luego 2 semifinales y la final. */
export function cupRound(rows: BkIndexGameRow[], gameId: string): 'qf' | 'sf' | 'final' | null {
  const n = rows.findIndex(r => r.id === gameId);
  if (n < 0) return null;
  return n < 4 ? 'qf' : n < 6 ? 'sf' : 'final';
}

// ── Tabla ────────────────────────────────────────────────────────────────────

export function standingRow(st: BkStandingsDoc | null | undefined, teamId: string): BkStandingRow | null {
  for (const g of st?.groups ?? []) {
    if (g.kind === 'division') continue;
    const r = g.rows.find(x => x.teamId === teamId);
    if (r) return r;
  }
  return null;
}

/** El grupo de conferencia (o la tabla única) donde está el equipo. */
export function confOf(st: BkStandingsDoc | null | undefined, teamId: string) {
  return st?.groups.find(g => g.kind !== 'division' && g.rows.some(r => r.teamId === teamId)) ?? null;
}

/** Promedio de puntos de un partido en la liga (los dos equipos), con la tabla. */
export function leagueAvgTotal(st: BkStandingsDoc | null | undefined): number | null {
  const rows = (st?.groups ?? []).filter(g => g.kind !== 'division').flatMap(g => g.rows);
  const pf = rows.reduce((s, r) => s + r.pointsFor, 0);
  const n = rows.reduce((s, r) => s + r.played, 0);
  return n ? (2 * pf) / n : null;
}

// ── Jugadores ────────────────────────────────────────────────────────────────

export type Pos = 'G' | 'F' | 'C' | null;

/** Iniciales para el punto de la cancha («LeBron James» → «LJ»). */
export function initials(name: string): string {
  const p = name.replace(/\./g, '').split(' ').filter(Boolean);
  return ((p[0] || '')[0] || '') + ((p[p.length - 1] || '')[0] || '');
}

const RANK = (pos: Pos) => (pos === 'C' ? 0 : pos === 'G' ? 2 : 1);

/** Jugadores de un lado del partido (`boxOf` del prototipo). */
export function boxOf(detail: BkGameDetailDoc | null | undefined, side: 'home' | 'away'): BkPlayerLine[] {
  const list = (detail?.players ?? []).filter(p => p.team === side);
  // Sin tiros de campo del equipo, el servidor guarda ceros en los de cada jugador. Como el
  // prototipo, los anotados salen de los puntos y los intentados quedan sin dato (null).
  const box = side === 'home' ? detail?.homeBox : detail?.awayBox;
  if (!box || box.fg2m != null) return list;
  return list.map(p => ({
    ...p,
    fg2m: Math.max(0, Math.round((p.pts - p.ftm - 3 * p.tpm) / 2)),
    fg2a: null as unknown as number,
  }));
}

/** Hay titulares de verdad: el proveedor los marcó (si no, el servidor tomó los 5 con más minutos). */
export const startersOf = (detail: BkGameDetailDoc | null | undefined, side: 'home' | 'away') =>
  detail?.startersMarked ? boxOf(detail, side).filter(p => p.starter) : [];

/**
 * Los cinco que abrieron; si el proveedor no marcó titulares, los cinco con más
 * minutos (`five()` del prototipo). Ordenados centro, alas y bases.
 */
export function fiveOf(
  detail: BkGameDetailDoc | null | undefined,
  side: 'home' | 'away',
  pos: (id: string) => Pos,
): { flagged: boolean; list: BkPlayerLine[] } {
  const st = startersOf(detail, side);
  const flagged = st.length === 5;
  const list = (flagged ? st : [...boxOf(detail, side)].sort((a, b) => b.sec - a.sec).slice(0, 5))
    .map((p, i) => ({ p, i }))
    .sort((a, b) => RANK(pos(a.p.id)) - RANK(pos(b.p.id)) || a.i - b.i)
    .map(x => x.p);
  return { flagged, list };
}

/** Lado del partido de un equipo. */
export const sideOf = (game: BkGameDoc, teamId: string): 'home' | 'away' => (game.homeTeam.id === teamId ? 'home' : 'away');
