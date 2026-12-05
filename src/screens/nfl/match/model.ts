// Cuentas de la pantalla del partido de la NFL, sin pantalla ni textos: la misma
// lógica del prototipo (módulo `NF` de docs/prototipos/f1/proto/index.html:
// `timeline()`, `mvp()`, `pressure()`, `drives()`, `depth()`, `lineup()`,
// `injAll()`, `meetings()`…) pero con los documentos del servidor (nfl_*, ver
// docs/NFL_SERVIDOR.md).
//
// En la NFL el visitante va primero (decisión del dueño): `L` es el visitante y
// `R` el local, como `g.a` / `g.h` del prototipo.
import {
  clockSeconds,
  parseH2HGame,
  parseNamedValue,
  passerRating,
  readIndexGame,
  readRound,
  type NflGameDetailDoc,
  type NflGameDoc,
  type NflIndexGameRow,
  type NflIndexTeam,
  type NflInjuriesDoc,
  type NflInjury,
  type NflPlayerLine,
  type NflRosterPlayer,
  type NflSeasonIndexDoc,
  type NflStandingRow,
  type NflStandingsDoc,
  type NflStatGroup,
  type NflTeamDoc,
  type NflTeamGameStats,
  type NflTeamRef,
  type NflTeamSeasonTotals,
} from '../../../services/nfl/types';

export type NflMoment = 'sched' | 'live' | 'final';

export interface NflView {
  id: string;
  game: NflGameDoc;
  /** Visitante (izquierda) y local. */
  L: NflTeamRef;
  R: NflTeamRef;
  status: NflMoment;
  /** Aplazado o cancelado antes de empezar. */
  dead: 'postponed' | 'cancelled' | null;
  ls: number;
  rs: number;
  lq: number[];
  rq: number[];
  /** Cuartos jugados (5 con tiempo extra). */
  periods: number;
  /** Se fue a tiempo extra. */
  ot: boolean;
}

const sum = (a: number[]) => a.reduce((s, v) => s + (v || 0), 0);

export function toView(game: NflGameDoc): NflView {
  const st = String(game.statusShort);
  const dead = st === 'PST' ? 'postponed' : st === 'CANC' ? 'cancelled' : null;
  const status: NflMoment = dead || game.status === 'scheduled' ? 'sched' : game.status === 'finished' ? 'final' : 'live';
  const lq = game.awayQuarters ?? [];
  const rq = game.homeQuarters ?? [];
  const periods = Math.max(lq.length, rq.length);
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
    periods,
    ot: periods > 4 || st === 'AOT' || (game.quarter ?? 0) > 4,
  };
}

// ── Utilidades ───────────────────────────────────────────────────────────────

/** Iniciales de un nombre («Matthew Stafford» → «MS»). */
export function initials(n: string): string {
  const p = n.replace(/\./g, '').split(' ').filter(Boolean);
  return ((p[0] || '')[0] || '') + ((p[p.length - 1] || '')[0] || '');
}
/** Apellido sin sufijo («Kenneth Walker III» → «Walker»). */
export function lastName(n: string): string {
  const p = n.replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, '').split(' ');
  return p.length > 1 ? p.slice(1).join(' ') : p[0];
}
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
/** Un decimal, como el proveedor («5.0»). */
export const dec1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);

// ── Temporada (índice) ───────────────────────────────────────────────────────

export interface NflRows {
  rows: NflIndexGameRow[];
  /** Etapa de cada semana del índice (posición → 'pre' | 'reg' | 'post'). */
  stageOf: (round: number) => string;
  labelOf: (round: number) => string;
  /** Clave de cada semana del índice ('reg_13', 'post_wc', 'post_sb'…). */
  keyOf: (round: number) => string;
  /** Los equipos de la temporada (nombre, escudo, conferencia). */
  teams: Record<string, NflIndexTeam>;
  /** Promedio de puntos por partido de la liga (el `AVG` del prototipo). */
  avgPoints: number | null;
}

export function indexRows(index: NflSeasonIndexDoc | null | undefined): NflRows {
  const rounds = (index?.rounds ?? []).map(readRound);
  return {
    rows: (index?.games ?? []).map(readIndexGame).sort((a, b) => a.timestamp - b.timestamp),
    stageOf: r => rounds[r]?.stage ?? '',
    labelOf: r => rounds[r]?.label ?? '',
    keyOf: r => rounds[r]?.key ?? '',
    teams: index?.teams ?? {},
    avgPoints: index?.avgPoints ?? null,
  };
}

export const isFinalRow = (r: NflIndexGameRow) => r.homeScore != null && r.awayScore != null && /^(FT|AOT)$/.test(r.statusShort);
/** Resultado de un equipo en un partido terminado: g, p o e. */
export function resOf(r: NflIndexGameRow, teamId: string): 'g' | 'p' | 'e' {
  const me = r.homeId === teamId ? r.homeScore! : r.awayScore!;
  const op = r.homeId === teamId ? r.awayScore! : r.homeScore!;
  return me > op ? 'g' : me < op ? 'p' : 'e';
}
/** Partidos de temporada regular de un equipo (`teamGames()` del prototipo). */
export function teamGames(R: NflRows, teamId: string): NflIndexGameRow[] {
  return R.rows.filter(r => R.stageOf(r.round) === 'reg' && (r.homeId === teamId || r.awayId === teamId));
}
/** Los últimos cinco resultados antes del partido. */
export function formOf(R: NflRows, teamId: string, beforeTs: number): ('g' | 'p' | 'e')[] {
  return teamGames(R, teamId).filter(r => isFinalRow(r) && r.timestamp < beforeTs).slice(-5).map(r => resOf(r, teamId));
}
/** Días desde su partido anterior (`restTxt()`); null si no hay. */
export function restDays(R: NflRows, teamId: string, game: NflGameDoc): number | null {
  const pv = teamGames(R, teamId).filter(r => r.timestamp < game.timestamp).slice(-1)[0];
  return pv ? Math.round((game.timestamp - pv.timestamp) / 86400) : null;
}

export interface NflMeeting {
  date: string;
  awayId: string;
  homeId: string;
  awayScore: number;
  homeScore: number;
}

/** Enfrentamientos anteriores: el historial guardado más los de esta temporada, del más reciente al más antiguo. */
export function meetings(h2h: string[] | null | undefined, R: NflRows, game: NflGameDoc): NflMeeting[] {
  const day = (ts: number) => new Date(ts * 1000).toISOString().slice(0, 10);
  const gday = day(game.timestamp);
  const a = game.awayTeam.id;
  const h = game.homeTeam.id;
  const all: NflMeeting[] = (h2h ?? []).map(parseH2HGame).filter(x => x.date < gday);
  const season = R.rows.filter(r => isFinalRow(r) && r.id !== game.id && R.stageOf(r.round) !== 'pre' && r.timestamp < game.timestamp
    && ((r.homeId === h && r.awayId === a) || (r.homeId === a && r.awayId === h)));
  for (const r of season) {
    const d = day(r.timestamp);
    if (!all.some(y => Math.abs(Date.parse(y.date) - Date.parse(d)) < 2 * 864e5)) {
      all.push({ date: d, awayId: r.awayId, homeId: r.homeId, awayScore: r.awayScore!, homeScore: r.homeScore! });
    }
  }
  return all.sort((x, y) => (x.date < y.date ? 1 : -1));
}

// ── Tabla ────────────────────────────────────────────────────────────────────

export function standingRow(st: NflStandingsDoc | null | undefined, teamId: string): NflStandingRow | null {
  return st?.rows.find(r => r.teamId === teamId) ?? null;
}
export const pctOf = (s: { won: number; lost: number; ties: number }) =>
  s.won + s.lost + s.ties ? (s.won + s.ties / 2) / (s.won + s.lost + s.ties) : 0;

/** Siembra de una conferencia: campeones de división (por porcentaje) y luego los demás. */
export function seedsOf(st: NflStandingsDoc, conf: 'AFC' | 'NFC'): NflStandingRow[] {
  const byPct = (a: NflStandingRow, b: NflStandingRow) => pctOf(b) - pctOf(a) || (b.pointsFor - b.pointsAgainst) - (a.pointsFor - a.pointsAgainst);
  const ids = st.seeds?.[conf];
  const rows = st.rows.filter(r => r.conference === conf);
  if (ids?.length) return ids.map(id => rows.find(r => r.teamId === id)).filter((r): r is NflStandingRow => !!r);
  return [...rows.filter(r => r.divisionRank === 1).sort(byPct), ...rows.filter(r => r.divisionRank !== 1).sort(byPct)];
}

// ── Anotaciones y marcador minuto a minuto (`timeline()`) ────────────────────

export interface NflEv {
  /** Cuarto desde 0 (4 = tiempo extra). */
  q: number;
  clock: string;
  /** Minuto del partido. */
  t: number;
  team: string;
  pid: string | null;
  name: string | null;
  type: string;
  text: string;
  hs: number;
  as: number;
  /** Ventaja del visitante (positiva: arriba en la gráfica). */
  lead: number;
}

export interface NflTimeline {
  ev: NflEv[];
  /** Largo del eje (60, o hasta 70 con tiempo extra). */
  len: number;
  /** Hasta dónde va el partido (en vivo, el minuto actual). */
  end: number;
  up: number;
  dn: number;
  tie: number;
  mx: number;
  mn: number;
  chg: number;
}

const minuteOf = (q: number, rem: number) => q * 15 + ((q > 3 ? 10 : 15) - rem);

/** Minuto del partido en vivo, con el cuarto y el reloj del servidor. */
export function liveMinute(game: NflGameDoc): number {
  const st = String(game.statusShort);
  if (st === 'HT') return 30;
  const q = Math.max(1, game.quarter ?? 1) - 1;
  const left = clockSeconds(game.clock);
  return minuteOf(q, left == null ? (q > 3 ? 10 : 15) : left / 60);
}

export function timeline(view: NflView, plays: NflGameDetailDoc['plays'] | null | undefined): NflTimeline {
  const live = view.status === 'live';
  const ot = view.ot;
  const ev: NflEv[] = (plays ?? []).map(p => {
    const q = Math.max(0, (p.quarter || 1) - 1);
    const left = clockSeconds(p.clock) ?? 0;
    return {
      q, clock: p.clock, t: Math.min(ot ? 70 : 60, minuteOf(q, left / 60)), team: p.teamId, pid: p.playerId, name: p.playerName,
      type: p.type, text: p.text || '', hs: p.home, as: p.away, lead: p.away - p.home,
    };
  }).sort((a, b) => a.t - b.t);
  const lastOT = ev.filter(e => e.q > 3).slice(-1)[0];
  const len = !ot ? 60 : lastOT && lastOT.hs !== lastOT.as && !live ? Math.max(62, lastOT.t) : 70;
  const end = live ? Math.min(len, Math.max(liveMinute(view.game), ev.length ? ev[ev.length - 1].t : 0)) : len;
  let pv = 0, pt = 0, up = 0, dn = 0, tie = 0, mx = 0, mn = 0, leader = 0, chg = 0;
  const add = (t: number) => {
    const d = t - pt;
    if (pv > 0) up += d; else if (pv < 0) dn += d; else tie += d;
    pt = t;
  };
  for (const e of ev) {
    add(e.t);
    pv = e.lead;
    mx = Math.max(mx, pv);
    mn = Math.min(mn, pv);
    const l = Math.sign(pv);
    if (l && l !== leader) { if (leader) chg++; leader = l; }
  }
  add(end);
  return { ev, len, end, up, dn, tie, mx, mn, chg };
}

export const isReturn = (e: NflEv) => /Return|Recovery|blocked/i.test(e.text);

/** Lo que dice el proveedor de la jugada, en partes para traducir (`playTxt()`). */
export type PlayMain =
  | { k: 'fg' | 'pass' | 'int' | 'fum' | 'kick' | 'punt' | 'blocked' | 'rush'; yd: number; from?: string }
  | { k: 'fumEz' | 'safety' }
  | { k: 'raw'; text: string };
export type PlayExtra = { k: 'twoFail' | 'twoGood' | 'xpMiss' } | { k: 'xp'; kicker: string } | { k: 'raw'; text: string } | null;

export function readPlay(text: string): { main: PlayMain; extra: PlayExtra } {
  const pm = /\(([^)]*)\)\s*$/.exec(text);
  const body = text.replace(/\s*\([^)]*\)\s*$/, '');
  let m: RegExpExecArray | null;
  let main: PlayMain;
  if ((m = /(\d+) Yds? Field Goal/i.exec(body))) main = { k: 'fg', yd: +m[1] };
  else if ((m = /(\d+) Yds? pass from (.+)$/i.exec(body))) main = { k: 'pass', yd: +m[1], from: m[2] };
  else if ((m = /(\d+) Yds? Interception Return/i.exec(body))) main = { k: 'int', yd: +m[1] };
  else if ((m = /(\d+) Yds? Fumble (Return|Recovery)/i.exec(body))) main = { k: 'fum', yd: +m[1] };
  else if ((m = /(\d+) Yds? Kickoff Return/i.exec(body))) main = { k: 'kick', yd: +m[1] };
  else if ((m = /(\d+) Yds? Punt Return/i.exec(body))) main = { k: 'punt', yd: +m[1] };
  else if ((m = /(\d+) Yds? return of blocked punt/i.exec(body))) main = { k: 'blocked', yd: +m[1] };
  else if (/Fumble Recovery in End Zone/i.test(body)) main = { k: 'fumEz' };
  else if ((m = /(\d+) Yds? (Rush|Run)/i.exec(body))) main = { k: 'rush', yd: +m[1] };
  else if (/Safety/i.test(body)) main = { k: 'safety' };
  else main = { k: 'raw', text: body };
  let extra: PlayExtra = null;
  if (pm) {
    const p = pm[1];
    extra = /Two-Point.*Fail/i.test(p) ? { k: 'twoFail' }
      : /Two-Point/i.test(p) ? { k: 'twoGood' }
        : /(Fail|No Good|Miss|Block)/i.test(p) ? { k: 'xpMiss' }
          : (m = /^(.+) Kick$/i.exec(p)) ? { k: 'xp', kicker: m[1] }
            : { k: 'raw', text: p };
  }
  return { main, extra };
}

// ── Estadísticas por jugador ─────────────────────────────────────────────────

export type Box = Map<string, Map<NflStatGroup, Map<string, Record<string, number>>>>;

/** Cifras de cada jugador por equipo y grupo, en el orden del proveedor. */
export function boxOf(players: NflPlayerLine[] | null | undefined): Box {
  const box: Box = new Map();
  for (const p of players ?? []) {
    let t = box.get(p.teamId);
    if (!t) box.set(p.teamId, (t = new Map()));
    let g = t.get(p.group);
    if (!g) t.set(p.group, (g = new Map()));
    g.set(p.id, p.s);
  }
  return box;
}
export const rowsOf = (box: Box, tid: string, grp: NflStatGroup) => [...(box.get(tid)?.get(grp)?.entries() ?? [])];
export const statOf = (box: Box, tid: string, grp: NflStatGroup, pid: string) => box.get(tid)?.get(grp)?.get(pid) ?? null;
export const everyone = (box: Box, tid: string) => [...new Set([...(box.get(tid)?.values() ?? [])].flatMap(m => [...m.keys()]))];
export const dsum = (box: Box, tid: string, f: string) => rowsOf(box, tid, 'defensive').reduce((s, r) => s + (r[1][f] || 0), 0);

/** Rating de pasador con la fórmula pública. */
export function ratingOf(p: Record<string, number>): number | null {
  return p.prt ?? passerRating(p.cmp || 0, p.att || 0, p.yds || 0, p.td || 0, p.int || 0);
}

export function retTD(ev: NflEv[], pid: string): number {
  return ev.filter(e => e.pid === pid && e.type === 'TD' && isReturn(e)).length;
}

/** Peso de un jugador para elegir a la figura (`impact()`). */
export function impact(box: Box, ev: NflEv[], tid: string, pid: string): number {
  const s = (grp: NflStatGroup) => statOf(box, tid, grp, pid) ?? {};
  const a = s('passing'), b = s('rushing'), c = s('receiving'), d = s('defensive'), i = s('interceptions');
  return (a.yds || 0) / 25 + (a.td || 0) * 4 - (a.int || 0) * 2 + (b.yds || 0) / 10 + (b.td || 0) * 6 + (c.yds || 0) / 10 + (c.td || 0) * 6 + (c.rec || 0) * 0.5
    + (d.tk || 0) * 0.6 + (d.sk || 0) * 3 + (d.tfl || 0) + (d.pd || 0) + (d.ff || 0) * 3 + (i.int || 0) * 5 + retTD(ev, pid) * 8;
}

export type MvpTile = { n: number; k: string };
/** La figura del partido y sus tres cifras (`mvp()`). Las claves `k` son textos de `nflm.mvp`. */
export function mvpOf(view: NflView, box: Box, ev: NflEv[]): { tid: string; pid: string; tiles: MvpTile[] } | null {
  const win = view.rs > view.ls ? view.R.id : view.ls > view.rs ? view.L.id : '';
  const best = [view.L.id, view.R.id]
    .flatMap(tid => everyone(box, tid).map(pid => ({ tid, pid, v: impact(box, ev, tid, pid) * (tid === win ? 1.3 : 1) })))
    .sort((a, b) => b.v - a.v)[0];
  if (!best) return null;
  const { tid, pid } = best;
  const s = (grp: NflStatGroup) => statOf(box, tid, grp, pid) ?? {};
  const a = s('passing'), b = s('rushing'), c = s('receiving'), d = s('defensive');
  const it = s('interceptions').int || 0;
  const rt = retTD(ev, pid);
  const facets: [number, MvpTile[]][] = [
    [(a.yds || 0) / 25 + (a.td || 0) * 4, [{ n: a.yds, k: 'passYds' }, { n: a.td, k: 'passTd' }, { n: a.yds ? ratingOf(a) ?? 0 : 0, k: 'rating' }]],
    [(b.yds || 0) / 10 + (b.td || 0) * 6, [{ n: b.yds, k: 'rushYds' }, { n: b.td, k: 'rushTd' }, { n: b.yds >= 30 ? b.avg : 0, k: 'perCarry' }]],
    [(c.yds || 0) / 10 + (c.td || 0) * 6, [{ n: c.yds, k: 'recYds' }, { n: c.td, k: 'recTd' }, { n: c.rec, k: 'rec' }]],
    [(d.tk || 0) * 0.6 + (d.sk || 0) * 3 + it * 5 + rt * 8, [{ n: rt, k: 'defTd' }, { n: it, k: 'int' }, { n: d.sk, k: 'sack' }, { n: d.tk, k: 'tackles' }, { n: d.tfl, k: 'tfl' }, { n: d.pd, k: 'pd' }]],
  ];
  const tiles = facets.sort((x, y) => y[0] - x[0]).flatMap(f => f[1]).filter(t => (t.n || 0) > 0);
  return { tid, pid, tiles: tiles.slice(0, 3) };
}

// ── Dominio del partido (`pressure()`) ───────────────────────────────────────

export type FrontKey = 'adv' | 'fd' | 'conv' | 'rz' | 'ball' | 'qb' | 'pos';
export interface Front {
  k: FrontKey;
  w: number;
  /** Parte del visitante (0–1). */
  share: number;
}

export function pressureOf(view: NflView, a: NflTeamGameStats, b: NflTeamGameStats, box: Box) {
  const sh = (va: number, vb: number) => (va + vb > 0 ? va / (va + vb) : 0.5);
  const conv = (s: NflTeamGameStats) => [s.thirdDownMade + s.fourthDownMade, s.thirdDownAtt + s.fourthDownAtt];
  const ca = conv(a), cb = conv(b);
  const qa = a.sacks * 2 + dsum(box, view.L.id, 'qbh') + dsum(box, view.L.id, 'tfl');
  const qb = b.sacks * 2 + dsum(box, view.R.id, 'qbh') + dsum(box, view.R.id, 'tfl');
  const F: Front[] = [
    { k: 'adv', w: 25, share: sh(a.yardsPerPlay, b.yardsPerPlay) },
    { k: 'fd', w: 15, share: sh(a.firstDowns, b.firstDowns) },
    { k: 'conv', w: 15, share: sh(ca[1] ? ca[0] / ca[1] : 0, cb[1] ? cb[0] / cb[1] : 0) },
    { k: 'rz', w: 15, share: sh(a.redZoneAtt, b.redZoneAtt) },
    { k: 'ball', w: 10, share: sh(b.turnovers + 0.5, a.turnovers + 0.5) },
    { k: 'qb', w: 10, share: sh(qa, qb) },
    { k: 'pos', w: 10, share: sh(a.possessionSec, b.possessionSec) },
  ];
  const idx = Math.round(F.reduce((s, f) => s + f.w * f.share, 0));
  return { F, a: idx, b: 100 - idx, wonA: F.filter(f => f.share > 0.5).length, wonB: F.filter(f => f.share < 0.5).length, ca, cb };
}

// ── Cómo terminaron sus series (`drives()`) ──────────────────────────────────

export type DriveKey = 'td' | 'fg' | 'ms' | 'pu' | 'to' | 'dn' | 'ot';
export const DRIVE_ORDER: DriveKey[] = ['td', 'fg', 'ms', 'pu', 'to', 'dn', 'ot'];

export function drivesOf(s: NflTeamGameStats, tid: string, ev: NflEv[], box: Box): { n: number; parts: [DriveKey, number][] } {
  const n = s.drives || 0;
  const mine = ev.filter(e => e.team === tid && !isReturn(e));
  const td = mine.filter(e => e.type === 'TD').length;
  const fg = mine.filter(e => e.type === 'FG').length;
  const miss = rowsOf(box, tid, 'kicking').reduce((x, r) => x + (r[1].fga || 0) - (r[1].fgm || 0), 0);
  const punt = rowsOf(box, tid, 'punting').reduce((x, r) => x + (r[1].punts || 0), 0);
  const parts: [DriveKey, number][] = [['td', td], ['fg', fg], ['ms', miss], ['pu', punt], ['to', s.turnovers], ['dn', s.fourthDownAtt - s.fourthDownMade]];
  const rest = n - parts.reduce((x, p) => x + p[1], 0);
  if (rest > 0) parts.push(['ot', rest]);
  return { n, parts: parts.filter(p => p[1] > 0) };
}

// ── Plantel, organigrama y reporte de lesiones ───────────────────────────────

export interface NflPlayerInfo {
  id: string;
  name: string;
  position: string | null;
  number: number | null;
  photo: string | null;
}

/** Ficha corta de cada jugador: del plantel; si no está, del partido o del reporte. */
export function playerBook(teams: (NflTeamDoc | null | undefined)[], players: NflPlayerLine[] | null | undefined, injuries: (NflInjuriesDoc | null | undefined)[]) {
  const m = new Map<string, NflPlayerInfo>();
  const put = (p: NflRosterPlayer) => m.set(p.id, { id: p.id, name: p.name, position: p.position, number: p.number, photo: p.photo });
  for (const t of teams) for (const p of t?.roster ?? []) put(p);
  for (const p of players ?? []) if (!m.has(p.id)) m.set(p.id, { id: p.id, name: p.name, position: null, number: null, photo: null });
  for (const d of injuries) for (const r of [...(d?.report ?? []), ...Object.values(d?.byRound ?? {}).flat()]) {
    if (!m.has(r.playerId)) m.set(r.playerId, { id: r.playerId, name: r.name, position: null, number: null, photo: null });
  }
  return (id: string): NflPlayerInfo => m.get(id) ?? { id, name: '?', position: null, number: null, photo: null };
}

export const GRPS = ['QB', 'RB', 'WR', 'TE', 'DL', 'LB', 'CB', 'S', 'K', 'P'] as const;
export type Grp = (typeof GRPS)[number];
export const GOF: Record<string, Grp> = {
  QB: 'QB', RB: 'RB', FB: 'RB', WR: 'WR', TE: 'TE', DT: 'DL', DE: 'DL', NT: 'DL', DL: 'DL', LB: 'LB', OLB: 'LB', ILB: 'LB', MLB: 'LB',
  CB: 'CB', DB: 'CB', S: 'S', FS: 'S', SS: 'S', PK: 'K', K: 'K', P: 'P',
};
export const OFFG: Grp[] = ['QB', 'RB', 'WR', 'TE'];

export type InjKind = 'inact' | 'il' | 'out' | 'q';
/**
 * Una entrada del reporte ya leída (`injAll()`). `label` y `why` son claves o
 * partes para traducir: `label` = 'inactive' | 'il' | 'PUP' | 'NFI' | 'suspended'
 * | 'out' | 'doubtful' | 'questionable' | 'inDoubt' | (texto del proveedor).
 */
export interface InjRow {
  pid: string;
  date: string;
  wk: number | null;
  kind: InjKind;
  label: string;
  /** Partes del motivo: zonas del cuerpo en inglés (se traducen) o una clave. */
  body: string[];
  /** Semana de regreso esperada. */
  ret: number | null;
  /** Solo inactivos: por lesión (false = decisión del entrenador). */
  inj?: boolean;
  /** «no jugó la semana N» (en duda por haber sido inactivo). */
  missed?: number;
  /** Suspendido hasta la semana N. */
  until?: number;
  /** Designación del proveedor (para inactivos sin zona). */
  status: string;
}

export function readInjuries(list: NflInjury[]): InjRow[] {
  return list.map(({ playerId, date, status, description: desc }) => {
    const wk = /(?:for|until) Week (\d+)/i.exec(desc);
    const ret = /Expected Return - Week (\d+)/i.exec(desc);
    const body = desc.replace(/^I\.L\.\s*-\s*/, '')
      .split(/\s*-?\s*(?:Questionable|Doubtful|Out for|Inactive for|Physically Unable|NFI-R|Expected Return|Suspended|Coach's)/i)[0]
      .split(' - ').map(x => x.trim()).filter(Boolean);
    const o = { pid: playerId, date, wk: wk ? +wk[1] : null, body, ret: ret ? +ret[1] : null, status };
    if (/Inactive for Week/i.test(desc)) {
      const coach = /Coach's Decision/i.test(desc);
      return { ...o, kind: 'inact' as const, label: 'inactive', inj: !coach, body: coach ? ['@coach'] : [status], ret: null };
    }
    if (status === 'I.L.') return { ...o, kind: 'il' as const, label: 'il' };
    if (status === 'PUP' || status === 'NFI') return { ...o, kind: 'il' as const, label: status };
    if (status === 'Suspension' || status === 'Suspended') return { ...o, kind: 'out' as const, label: 'suspended', body: [], until: wk ? +wk[1] : undefined };
    if (/Out for Week/i.test(desc)) return { ...o, kind: 'out' as const, label: 'out' };
    if (/Doubtful/i.test(desc + status)) return { ...o, kind: 'q' as const, label: 'doubtful' };
    return { ...o, kind: 'q' as const, label: status === 'Questionable' ? 'questionable' : status };
  });
}

export const weekNo = (label: string) => {
  const m = /Semana (\d+)/.exec(label);
  return m ? +m[1] : null;
};

export interface InjOf { inact: InjRow[]; out: InjRow[]; q: InjRow[]; il: InjRow[]; wk: number | null }

/** Lo que aplica a este partido (`injOf()`): jugado → inactivos de su semana; por jugar → reporte de la semana. */
export function injOf(doc: NflInjuriesDoc | null | undefined, game: NflGameDoc, played: boolean): InjOf {
  const wk = weekNo(game.roundLabel);
  const day = new Date(game.timestamp * 1000).toISOString().slice(0, 10);
  const o: InjOf = { inact: [], out: [], q: [], il: [], wk };
  const list = played ? doc?.byRound?.[game.round] ?? doc?.report ?? [] : doc?.report ?? [];
  for (const x of readInjuries(list)) {
    if (x.kind === 'il') { if (!played || x.date <= day) o.il.push(x); }
    else if (x.kind === 'inact') {
      if (played ? x.wk === wk : wk != null && x.wk === wk - 1 && x.inj) (played ? o.inact : o.q).push(played ? x : { ...x, label: 'inDoubt', missed: x.wk ?? undefined });
    } else if (!played && x.wk === wk) o[x.kind].push(x);
  }
  return o;
}

export type Depth = Record<Grp, string[]>;

/** Organigrama para el partido (`depth()`): sin los que están fuera; jugado, primero quien sí jugó. */
export function depthOf(team: NflTeamDoc | null | undefined, inj: InjOf, box: Box | null, tid: string, pos: (id: string) => string | null): Depth {
  const out = new Set([...inj.il, ...inj.inact, ...inj.out].map(x => x.pid));
  const played = box ? new Set(everyone(box, tid)) : null;
  const dc = team?.depth ?? {};
  const use = (pid: string) => {
    if (!box) return 0;
    const g = GOF[pos(pid) ?? ''];
    return OFFG.includes(g)
      ? (['passing', 'rushing', 'receiving'] as NflStatGroup[]).reduce((a, grp) => a + (statOf(box, tid, grp, pid)?.yds || 0), 0)
      : statOf(box, tid, 'defensive', pid)?.tk || 0;
  };
  const o = {} as Depth;
  for (const k of GRPS) {
    let l = (dc[k] ?? []).filter(id => !out.has(id));
    if (played) {
      if (OFFG.includes(k) || k === 'K' || k === 'P') l = [...l.filter(id => played.has(id)), ...l.filter(id => !played.has(id))];
      l = [...l, ...[...played].filter(id => GOF[pos(id) ?? ''] === k && !l.includes(id) && !out.has(id)).sort((a, b) => use(b) - use(a))];
    }
    o[k] = l;
  }
  return o;
}

export interface Lineup {
  d: Depth;
  qb?: string; rb?: string; wr: string[]; te?: string;
  dl: string[]; lb: string[]; cb: string[]; s: string[];
  /** Titulares por grupo (para la etiqueta Titular / 2.º). */
  n: Record<Grp, number>;
  doubt: Map<string, InjRow>;
}

export function lineupOf(d: Depth, inj: InjOf, pos: (id: string) => string | null): Lineup {
  const dl = d.DL.slice(0, 4), lb = d.LB.slice(0, 7 - dl.length), cb = d.CB.slice(0, 2), s = d.S.slice(0, 2);
  const rest = [...d.CB.slice(2), ...d.S.slice(2), ...d.LB.slice(lb.length)];
  while (dl.length + lb.length + cb.length + s.length < 11 && rest.length) {
    const id = rest.shift()!;
    const g = GOF[pos(id) ?? ''];
    (g === 'CB' ? cb : g === 'S' ? s : lb).push(id);
  }
  const wr = d.WR.slice(0, 3);
  return {
    d, qb: d.QB[0], rb: d.RB[0], wr, te: d.TE[0], dl, lb, cb, s,
    n: { QB: 1, RB: 1, WR: Math.max(1, wr.length), TE: 1, DL: Math.max(1, dl.length), LB: Math.max(1, lb.length), CB: Math.max(1, cb.length), S: Math.max(1, s.length), K: 1, P: 1 },
    doubt: new Map(inj.q.map(x => [x.pid, x])),
  };
}

// ── Previa ───────────────────────────────────────────────────────────────────

/** Por partido, con la temporada de un equipo (`pg()`). */
export const perGame = (t: NflTeamSeasonTotals | undefined, f: keyof NflTeamSeasonTotals) =>
  t && t.gp ? ((t[f] as number) || 0) / t.gp : 0;

/** Jugador del organigrama por su nombre (para los momios, que vienen con nombre). */
export function findByName(team: NflTeamDoc | null | undefined, info: (id: string) => NflPlayerInfo, name: string): string | undefined {
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');
  const n = norm(name);
  return Object.values(team?.depth ?? {}).flat().find(id => norm(info(id).name) === n);
}

export const named = (list: string[] | null | undefined) => (list ?? []).map(parseNamedValue);

/** Récord de un equipo con la tabla actual («10-1», «8-8-1»), o vacío. */
export function recordOf(st: NflStandingsDoc | null | undefined, teamId: string): string {
  const r = standingRow(st, teamId);
  return r ? (r.ties ? `${r.won}-${r.lost}-${r.ties}` : `${r.won}-${r.lost}`) : '';
}

/** Ficha de un equipo cualquiera: uno de los dos del partido o el de la tabla; si no está, solo su número. */
export function refOf(view: NflView, st: NflStandingsDoc | null | undefined, teamId: string): NflTeamRef {
  if (teamId === view.L.id) return view.L;
  if (teamId === view.R.id) return view.R;
  return standingRow(st, teamId)?.team
    ?? { id: teamId, name: teamId, shortName: teamId, code: teamId, conference: null, division: null, logo: '' };
}

/** Mediodía en UTC de una fecha «2025-11-26», para mostrarla con el formato de la app sin cambiar de día. */
export const dayTs = (date: string) => Date.parse(`${date}T12:00:00Z`) / 1000;
