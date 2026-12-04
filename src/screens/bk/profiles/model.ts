// Cálculos de los perfiles de básquetbol, copiados del modelo del prototipo
// (`build()`, `leaders()`, `raceLine()` y compañía del módulo NBA): récord, forma,
// promedios por partido, lugares en la liga, carrera a playoffs y series.
// Todo es puro: recibe los documentos de Firestore y devuelve lo que se pinta.
import {
  BK_LEAGUES, readPlayerGame,
  type BkGameDoc, type BkIndexGameRow, type BkPhase, type BkPlayerSeasonDoc, type BkStandingRow,
  type BkStandingsDoc, type BkStandingsGroup, type BkTeamRef, type BkTeamSeasonDoc,
} from '../../../services/basketball/types';
import type { BkSeasonIndex } from './data';

// ── Formatos (los mismos del prototipo) ─────────────────────────────────────

/** Un decimal: 35.8. */
export const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
/** Porcentaje entero: «46%», «—» sin intentos. */
export const pc = (m: number, a: number) => (a ? `${Math.round((m / a) * 100)}%` : '—');
/** «.783». */
export const pct3 = (x: number) => x.toFixed(3).replace(/^0/, '');
/** Iniciales de un nombre: «Luka Doncic» → «LD». */
export const ini = (n: string) => {
  const p = n.replace(/\./g, '').split(' ').filter(Boolean);
  return ((p[0] || '')[0] || '') + ((p[p.length - 1] || '')[0] || '');
};
const sum = (a: number[]) => a.reduce((s, v) => s + (v || 0), 0);

// ── Partidos del calendario ─────────────────────────────────────────────────

const FINAL = new Set(['FT', 'AOT', 'AWD']);
const LIVE = new Set(['Q1', 'Q2', 'Q3', 'Q4', 'OT', 'BT', 'HT']);
const OFF = new Set(['POST', 'CANC', 'SUSP', 'ABD']);

export type GameState = 'final' | 'live' | 'sched' | 'off';
export function gameState(g: Pick<BkIndexGameRow, 'statusShort'>): GameState {
  if (FINAL.has(g.statusShort)) return 'final';
  if (LIVE.has(g.statusShort)) return 'live';
  if (OFF.has(g.statusShort)) return 'off';
  return 'sched';
}

/** Fases que cuentan para la temporada (la pretemporada queda fuera). */
const SEASON_PHASES = new Set<BkPhase>(['regular', 'cup', 'playin', 'playoffs']);
/** Fases que cuentan para el récord y los promedios: la fase regular (con los de la NBA Cup que cuentan). */
const RECORD_PHASES = new Set<BkPhase>(['regular', 'cup']);

/** Partido del calendario visto como en el prototipo: visitante a la izquierda. */
export interface Item {
  id: string;
  timestamp: number;
  phase: BkPhase;
  state: GameState;
  /** Visitante (izquierda) y local (derecha). */
  L: string;
  R: string;
  ls: number | null;
  rs: number | null;
  ot: boolean;
}

export function toItem(g: BkIndexGameRow): Item {
  return {
    id: g.id, timestamp: g.timestamp, phase: g.phase, state: gameState(g),
    L: g.awayId, R: g.homeId, ls: g.awayScore, rs: g.homeScore, ot: g.statusShort === 'AOT',
  };
}

/** Ganó el equipo `k` (en un partido terminado). */
export const won = (i: Item, k: string) => (i.L === k ? (i.ls ?? 0) > (i.rs ?? 0) : (i.rs ?? 0) > (i.ls ?? 0));

/** Calendario de la temporada de un equipo (sin pretemporada ni suspendidos), en orden. */
export function teamCalendar(index: BkSeasonIndex | null, k: string): Item[] {
  if (!index) return [];
  return index.games
    .filter(g => (g.homeId === k || g.awayId === k) && SEASON_PHASES.has(g.phase))
    .map(toItem)
    .filter(i => i.state !== 'off')
    .sort((a, b) => a.timestamp - b.timestamp);
}

/** Resultados en orden (true = ganó) de los partidos terminados. */
export const formSeq = (cal: Item[], k: string) => cal.filter(i => i.state === 'final').map(i => won(i, k));
export const lastFinal = (cal: Item[]) => cal.filter(i => i.state === 'final').slice(-1)[0];
export const nextGame = (cal: Item[]) => cal.find(i => i.state !== 'final');

/** Fase de cada partido del calendario (la del registro del jugador puede faltar). */
export function phaseMap(index: BkSeasonIndex | null): Map<string, BkPhase> {
  return new Map((index?.games ?? []).map(g => [g.id, g.phase]));
}

// ── Tabla ───────────────────────────────────────────────────────────────────

export type Conf = 'W' | 'E';
export const confOf = (g: Pick<BkStandingsGroup, 'name'>): Conf | null =>
  /west/i.test(g.name) ? 'W' : /east/i.test(g.name) ? 'E' : null;
/** «Pacific Division» → «Pacific». */
export const divKey = (name: string) => name.replace(/\s*Division$/i, '');

export interface TableModel {
  /** Las dos conferencias (NBA) o la tabla única (LNBP), ya ordenadas. */
  groups: BkStandingsGroup[];
  divisions: BkStandingsGroup[];
  /** Fila, conferencia, división y lugar de cada equipo. */
  byTeam: Map<string, { row: BkStandingRow; group: BkStandingsGroup; conf: Conf | null; div: string | null; pos: number }>;
}

export function tableModel(doc: BkStandingsDoc | null): TableModel {
  const groups = (doc?.groups ?? []).filter(g => g.kind !== 'division');
  // Primero el Oeste, como el prototipo.
  groups.sort((a, b) => (confOf(a) === 'W' ? 0 : 1) - (confOf(b) === 'W' ? 0 : 1));
  for (const g of groups) g.rows.sort((a, b) => a.position - b.position);
  const divisions = (doc?.groups ?? []).filter(g => g.kind === 'division');
  for (const g of divisions) g.rows.sort((a, b) => a.position - b.position);
  const byTeam: TableModel['byTeam'] = new Map();
  for (const g of groups) {
    g.rows.forEach((row, n) => {
      const div = divisions.find(d => d.rows.some(r => r.teamId === row.teamId));
      byTeam.set(row.teamId, { row, group: g, conf: confOf(g), div: div ? divKey(div.name) : null, pos: n + 1 });
    });
  }
  return { groups, divisions, byTeam };
}

/** Juegos de diferencia entre dos filas (el prototipo: `behind`). */
const behind = (a: { won: number; lost: number }, b: { won: number; lost: number }) => ((b.won - a.won) + (a.lost - b.lost)) / 2;

export type RaceKind = 'in' | 'pi' | 'out';
export interface RaceLine { kind: RaceKind; key: string; x: number }

/**
 * Dónde está un equipo en la carrera a playoffs (`raceLine()`): playoffs directo
 * (1–6), Play-In (7–10) o fuera, y a cuántos juegos del corte.
 */
export function raceLine(rows: BkStandingRow[], k: string): RaceLine | null {
  const at = rows.findIndex(r => r.teamId === k);
  if (at < 0 || rows.length < 11) return null;
  const r = rows[at], p = at + 1;
  if (p <= 6) { const x = behind(rows[6], r); return { kind: 'in', key: x ? 'inAbove' : 'inTied', x }; }
  if (p <= 10) { const x = behind(r, rows[5]); return { kind: 'pi', key: x ? 'piBehind' : 'piTied', x }; }
  const x = behind(r, rows[9]); return { kind: 'out', key: x ? 'outBehind' : 'outTied', x };
}

/** Partidos que faltan por equipo en la fase regular (82 en la NBA). */
export function gamesLeft(rows: BkStandingRow[], perTeam = 82): number {
  if (!rows.length) return 0;
  return perTeam - Math.round(sum(rows.map(r => r.played)) / rows.length);
}

// ── Estadísticas de equipos ─────────────────────────────────────────────────

export interface TeamTotals { n: number; tpm: number; reb: number; ast: number; stl: number; blk: number; tov: number }

/** Totales de la fase regular de cada equipo, con el box de cada partido. */
export function teamTotals(docs: BkTeamSeasonDoc[], phases: Map<string, BkPhase>): Map<string, TeamTotals> {
  const out = new Map<string, TeamTotals>();
  for (const d of docs) {
    const t: TeamTotals = { n: 0, tpm: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0 };
    for (const [id, g] of Object.entries(d.games ?? {})) {
      const ph = phases.get(id);
      if (!g.box || (ph && !RECORD_PHASES.has(ph)) || (!ph && phases.size)) continue;
      t.n++; t.tpm += g.box.tpm; t.reb += g.box.reb; t.ast += g.box.ast; t.stl += g.box.stl; t.blk += g.box.blk; t.tov += g.box.tov;
    }
    if (t.n) out.set(d.teamId, t);
  }
  return out;
}

/** Lugar de `k` entre todos con el valor de `fn` (`rankTeam()`); `desc` = más es mejor. */
export function rankOf<K>(keys: K[], k: K, fn: (x: K) => number, desc = true): number {
  const v = keys.map(x => [x, fn(x)] as const).sort((a, b) => (desc ? b[1] - a[1] : a[1] - b[1]));
  return v.findIndex(x => x[0] === k) + 1;
}

/** Puntos por cuarto a favor y en contra (promedio de la fase regular). */
export function quarters(games: BkGameDoc[], k: string): { qf: number[]; qa: number[]; n: number } | null {
  const qf = [0, 0, 0, 0], qa = [0, 0, 0, 0];
  let n = 0;
  for (const g of games) {
    if (g.status !== 'finished' || !RECORD_PHASES.has(g.phase) || g.homeQuarters.length < 4 || g.awayQuarters.length < 4) continue;
    const home = g.homeTeam.id === k, mine = home ? g.homeQuarters : g.awayQuarters, opp = home ? g.awayQuarters : g.homeQuarters;
    for (let q = 0; q < 4; q++) { qf[q] += mine[q] ?? 0; qa[q] += opp[q] ?? 0; }
    n++;
  }
  return n ? { qf, qa, n } : null;
}

/** La arena donde más ha jugado en casa. */
export function homeArena(games: BkGameDoc[], k: string): string | null {
  const m = new Map<string, number>();
  for (const g of games) if (g.homeTeam.id === k && g.venue) m.set(g.venue, (m.get(g.venue) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

// ── Jugadores ───────────────────────────────────────────────────────────────

export interface LogEntry {
  id: string;
  timestamp: number;
  opp: string;
  home: boolean;
  starter: boolean;
  win: boolean;
  sec: number; pts: number; reb: number; ast: number;
  tpm: number; tpa: number; fgm: number; fga: number; ftm: number; fta: number;
}

/** Totales de la temporada de un jugador (`ps` del prototipo). */
export interface PlayerStats {
  id: string;
  name: string;
  full: string;
  team: string;
  gp: number; gs: number; sec: number;
  pts: number; reb: number; ast: number;
  fgm: number; fga: number; tpm: number; tpa: number; ftm: number; fta: number;
  dd: number; g20: number; g30: number;
  hi: { pts: number; reb: number; ast: number; tpm: number };
  /** Partidos de la fase regular, del más viejo al más nuevo. */
  log: LogEntry[];
}

export type StatKey = 'pts' | 'reb' | 'ast' | 'tpm';
export const avg = (p: Pick<PlayerStats, 'gp'> & Record<StatKey, number>, f: StatKey) => (p.gp ? p[f] / p.gp : 0);

/** Nombre completo para mostrar: el servidor a veces solo tiene la inicial («D. Miles»). */
export const fullName = (d: Pick<BkPlayerSeasonDoc, 'fullName' | 'name'>) => d.fullName || d.name;

export function playerStats(d: BkPlayerSeasonDoc, phases: Map<string, BkPhase>): PlayerStats {
  const p: PlayerStats = {
    id: d.playerId, name: d.name, full: fullName(d), team: d.teamId,
    gp: 0, gs: 0, sec: 0, pts: 0, reb: 0, ast: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0,
    dd: 0, g20: 0, g30: 0, hi: { pts: 0, reb: 0, ast: 0, tpm: 0 }, log: [],
  };
  for (const [id, raw] of Object.entries(d.games ?? {})) {
    const g = readPlayerGame(raw);
    const phase = phases.get(id) ?? g.phase;
    if (!RECORD_PHASES.has(phase)) continue;
    const fgm = g.fg2m + g.tpm, fga = g.fg2a + g.tpa;
    p.log.push({
      id, timestamp: g.timestamp, opp: g.opponentId, home: g.isHome, starter: g.starter, win: g.win,
      sec: g.sec, pts: g.pts, reb: g.reb, ast: g.ast, tpm: g.tpm, tpa: g.tpa, fgm, fga, ftm: g.ftm, fta: g.fta,
    });
  }
  p.log.sort((a, b) => a.timestamp - b.timestamp);
  for (const e of p.log) {
    p.gp++; if (e.starter) p.gs++;
    p.sec += e.sec; p.pts += e.pts; p.reb += e.reb; p.ast += e.ast;
    p.fgm += e.fgm; p.fga += e.fga; p.tpm += e.tpm; p.tpa += e.tpa; p.ftm += e.ftm; p.fta += e.fta;
    if ([e.pts, e.reb, e.ast].filter(v => v >= 10).length >= 2) p.dd++;
    if (e.pts >= 20) p.g20++;
    if (e.pts >= 30) p.g30++;
    p.hi.pts = Math.max(p.hi.pts, e.pts); p.hi.reb = Math.max(p.hi.reb, e.reb);
    p.hi.ast = Math.max(p.hi.ast, e.ast); p.hi.tpm = Math.max(p.hi.tpm, e.tpm);
  }
  return p;
}

/** Promedios de un grupo de partidos del registro («Dónde rinde más»). */
export function split(log: LogEntry[]): { n: number; pts: number; reb: number; ast: number } {
  const n = log.length || 1;
  return { n: log.length, pts: sum(log.map(e => e.pts)) / n, reb: sum(log.map(e => e.reb)) / n, ast: sum(log.map(e => e.ast)) / n };
}

// ── Récords de la temporada (los de equipo; ver BkLeagueScreen) ─────────────

export function seasonGameRecords(index: BkSeasonIndex | null): { hi: Item; mg: Item; tt: Item } | null {
  const fin = (index?.games ?? []).filter(g => RECORD_PHASES.has(g.phase)).map(toItem).filter(i => i.state === 'final');
  if (!fin.length) return null;
  const by = (f: (i: Item) => number) => fin.slice().sort((x, y) => f(y) - f(x))[0];
  const s = (i: Item) => [i.ls ?? 0, i.rs ?? 0] as const;
  return {
    hi: by(i => Math.max(...s(i))),
    mg: by(i => Math.abs(s(i)[0] - s(i)[1])),
    tt: by(i => s(i)[0] + s(i)[1]),
  };
}

// ── Playoffs (cuadro de la temporada) ───────────────────────────────────────

export interface Series {
  round: 1 | 2 | 3 | 4;
  conf: Conf | null;
  /** El que abrió en casa (`a`) y el otro. */
  a: string;
  b: string;
  wa: number;
  wb: number;
  win: string | null;
  games: Item[];
}

/**
 * Series de playoffs a partir del calendario: un par de equipos por serie, y las
 * rondas por el orden en que empezaron (8 series de primera ronda, 4, 2 y la final).
 */
export function playoffSeries(index: BkSeasonIndex | null, confOfTeam: (k: string) => Conf | null): Series[] {
  const games = (index?.games ?? []).filter(g => g.phase === 'playoffs').map(toItem).filter(i => i.state !== 'off');
  const byPair = new Map<string, Item[]>();
  for (const g of games.sort((x, y) => x.timestamp - y.timestamp)) {
    const key = [g.L, g.R].sort().join('_');
    byPair.set(key, [...(byPair.get(key) ?? []), g]);
  }
  const list = [...byPair.values()].sort((x, y) => x[0].timestamp - y[0].timestamp);
  const sizes = [8, 4, 2, 1];
  const out: Series[] = [];
  let at = 0;
  sizes.forEach((n, r) => {
    for (const gs of list.slice(at, at + n)) {
      const a = gs[0].R, b = gs[0].L;
      const fin = gs.filter(i => i.state === 'final');
      const wa = fin.filter(i => won(i, a)).length, wb = fin.filter(i => won(i, b)).length;
      const ca = confOfTeam(a), cb = confOfTeam(b);
      out.push({ round: (r + 1) as Series['round'], conf: ca && ca === cb ? ca : null, a, b, wa, wb, win: wa >= 4 ? a : wb >= 4 ? b : null, games: gs });
    }
    at += n;
  });
  return out;
}

export const isNba = (leagueId: string) => leagueId === BK_LEAGUES.nba.id;
export const teamName = (teams: Record<string, BkTeamRef>, k: string) => teams[k]?.shortName || teams[k]?.name || '';
