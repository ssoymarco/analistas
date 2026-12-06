// Lo que el prototipo de béisbol calcula con los juegos (docs/prototipos/f1/bb.js),
// pasado tal cual a TypeScript: estado de cada juego, series y su línea, tabla
// (récord, carreras, hits y errores, una carrera, extras, blanqueadas, racha y
// carreras por entrada), las dos vueltas de la LMP con sus puntos, sembrados y
// línea de clasificación, lugares en la liga, el flujo del juego (probabilidad de
// ganar media entrada por media entrada), el vivo reconstruido lectura por
// lectura (`lvAt`) y lo que se deduce de las pizarras de un equipo (`teamX`).
//
// Todo sale de Firestore (docs/BEISBOL_SERVIDOR.md): el índice de la temporada
// (`bb_season_index`, todos los juegos con su pizarra), la fecha de la segunda
// vuelta de la LMP (`bb_standings.half2From`), la tabla de probabilidad de ganar
// (`bb_winprob`) y las lecturas del vivo (`bb_game_details`). La diferencia con el
// prototipo: allá todo va «a la hora del prototipo»; aquí, a la hora real, y el
// estado de cada juego es el que da el servidor.
import type { TFunction } from 'i18next';
import {
  BB_KIND_LABEL,
  bbProviderId,
  bbTeamInfo,
  decodeInnings,
  LMP_TEAMS,
  parseIndexGame,
  parseReading,
  type BbGameDoc,
  type BbKind,
  type BbLg,
  type BbSeasonIndexDoc,
  type BbWinProbDoc,
} from '../../../services/baseball/types';

export type St = 'sched' | 'live' | 'final' | 'post' | 'canc' | 'abd' | 'nodata';
export type Cells = Array<number | null>;

/** Un equipo de la temporada (`B.T` del prototipo). */
export interface BbT {
  id: string;
  /** El club (Charros en la LMP: '303'); seguir, temas y escudo usan `club ?? id`. */
  club: string;
  lg: BbLg;
  /** Siglas, apodo y nombre completo. */
  a: string;
  s: string;
  n: string;
  c: string;
  c2: string;
  ven: string;
  city: string;
  /** MLB «LA»/«LN»; LMB «Norte»/«Sur»; LMP «G». */
  conf: string;
  div: string;
  noLogo: boolean;
  logo: string;
  /** Juego de Estrellas: fuera de la tabla. */
  as: boolean;
  /** El otro perfil del club (Charros: 303 ↔ 100303). */
  alt: string | null;
}

/** Un juego con la forma del prototipo. */
export interface BG {
  id: string;
  ts: number;
  a: string;
  h: string;
  st: St;
  kind: BbKind;
  /** Serie dentro del índice (-1 sin serie). */
  k: number;
  lg: BbLg;
  ai: Cells;
  hi: Cells;
  ax: number | null;
  hx: number | null;
  aH: number | null;
  aE: number | null;
  hH: number | null;
  hE: number | null;
  as: number;
  hs: number;
  /** Probabilidad del flujo en vivo: la media entrada en curso no ha terminado. */
  live?: boolean;
}

export interface SeriesRow { kind: BbKind; best: number; ids: string[] }

export interface Season {
  leagueId: string;
  lg: BbLg;
  season: string;
  /** «2026» o «2026-27». */
  label: string;
  games: BG[];
  by: Record<string, BG>;
  series: SeriesRow[];
  teams: Record<string, BbT>;
  /** LMP: inicio de la segunda vuelta (s). */
  half2From: number | null;
  /**
   * Temporada anterior (`pastSeason`): la tabla oficial de cada equipo, ya comprobada. Con ella, `games` solo trae la
   * postemporada: el récord y los promedios salen de aquí y lo que se calcula con los juegos (tabla, marcadores) no se
   * muestra.
   */
  official?: Record<string, Stand>;
}

export const DURS = 3 * 3600;
const nowS = () => Date.now() / 1000;
export const sum = (a: Cells) => a.reduce<number>((s, v) => s + (v || 0), 0);
export const cnt = (a: Cells) => a.filter(q => q != null).length;
export const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
export const f2 = (x: number) => (Math.round(x * 100) / 100).toFixed(2);
export const pct3 = (w: number, l: number) => (w + l ? (w / (w + l)).toFixed(3).replace(/^0/, '') : '—');
export const fpt = (x: number | null | undefined) => (x == null ? '—' : Number.isInteger(x) ? String(x) : x.toFixed(1));
export const gb = (a: { w: number; l: number }, b: { w: number; l: number }) => ((b.w - a.w) + (a.l - b.l)) / 2;
export const gbTxt = (x: number) => (x === 0 ? '—' : Number.isInteger(x) ? String(Math.abs(x)) : `${Math.floor(Math.abs(x)) || ''}½`);
export const PTS = [10, 9, 8, 7, 6, 5.5, 5, 4.5, 4, 3.5];
export const BEST: Partial<Record<BbKind, number>> = { wc: 3, ds: 5, cs: 7, ws: 7, p1: 7, p2: 7, p3: 7, p4: 7, q1: 7, q2: 7, q3: 7 };
export const CONFS: Record<string, string[]> = { mlb: ['LA', 'LN'], lmb: ['Norte', 'Sur'], lmp: ['G'] };
export const DIVS = ['Este', 'Central', 'Oeste'];
export const LG_NAME: Record<string, string> = { mlb: 'MLB', lmb: 'LMB', lmp: 'LMP', mlbst: 'MLB' };
export const LG_ID: Record<string, string> = { mlb: '1', lmb: '21', lmp: '22' };
export const isPost = (k: BbKind) => k !== 'r' && k !== 'asg' && k !== 'pre';

/** Escudo de un equipo (el del proveedor, por el club). */
export const bbLogo = (id: string) => `https://media.api-sports.io/baseball/teams/${bbProviderId(id)}.png`;
export const bbLeagueLogo = (lg: string) => `https://media.api-sports.io/baseball/leagues/${LG_ID[lg] ?? '1'}.png`;

// ── Estado de un juego ───────────────────────────────────────────────────────

/** Del `statusShort` del índice. Un programado que ya debió terminar queda «sin marcador», como en el prototipo. */
export function stOfShort(short: string, ts: number, hasScore: boolean): St {
  const s = short.toUpperCase();
  if (s === 'FT' || s === 'AOT') return hasScore ? 'final' : 'nodata';
  if (s.startsWith('IN')) return 'live';
  if (s === 'POST') return 'post';
  if (s === 'CANC') return 'canc';
  if (s === 'INTR' || s === 'ABD') return 'abd';
  return nowS() < ts + DURS ? 'sched' : 'nodata';
}

/** Del estado del documento del juego (el que se escucha en vivo). */
export function stOfDoc(g: BbGameDoc): St {
  switch (g.status) {
    case 'scheduled': return 'sched';
    case 'live': return 'live';
    case 'finished': return g.awayScore == null || g.homeScore == null ? 'nodata' : 'final';
    case 'postponed': return 'post';
    case 'canceled': return 'canc';
    default: return 'abd';
  }
}

export const won = (g: BG) => (g.as > g.hs ? g.a : g.h);
export const lost = (g: BG) => (g.as > g.hs ? g.h : g.a);
export const has = (g: BG, t: string) => g.a === t || g.h === t;
export const extra = (g: BG) => g.ax != null || g.hx != null;
export const fin = (g: BG) => g.st === 'final';
export const open = (g: BG) => g.st === 'sched' || g.st === 'live';

const trimCells = (c: Cells) => { const v = [...c]; while (v.length && v[v.length - 1] == null) v.pop(); return v; };

/** El juego del documento con la forma del prototipo (el marcador de un juego terminado o en curso). */
export function fromDoc(g: BbGameDoc, k: number): BG {
  const ai = trimCells(g.awayInnings ?? []);
  const hi = trimCells(g.homeInnings ?? []);
  return {
    id: String(g.id), ts: g.timestamp, a: g.away.id, h: g.home.id, st: stOfDoc(g), kind: g.kind, k, lg: g.lg === 'mlbst' ? 'mlb' : g.lg,
    ai, hi, ax: g.awayExtra, hx: g.homeExtra,
    aH: g.awayHits, aE: g.awayErrors, hH: g.homeHits, hE: g.homeErrors,
    as: g.awayScore ?? 0, hs: g.homeScore ?? 0,
  };
}

// ── Temporada ────────────────────────────────────────────────────────────────

export function buildSeason(ix: BbSeasonIndexDoc, half2From: number | null): Season {
  const lg = (ix.leagueId === '21' ? 'lmb' : ix.leagueId === '22' ? 'lmp' : 'mlb') as BbLg;
  const teams: Record<string, BbT> = {};
  for (const row of ix.teams ?? []) {
    const [id, code, short, name, , club] = row.split(',');
    const info = bbTeamInfo(lg, id, name);
    teams[id] = {
      id, club: club || info.club || id, lg, a: code || info.code, s: short || info.short, n: name || info.name,
      c: info.color || '#64748b', c2: info.color2 || '#94a3b8', ven: info.venue, city: info.city,
      conf: lg === 'lmp' ? 'G' : info.conf, div: info.div, noLogo: !!info.noLogo, logo: bbLogo(id), as: !!info.allStar,
      alt: club ? club : lg === 'lmb' && LMP_TEAMS[String(Number(id) + 100000)] ? String(Number(id) + 100000) : null,
    };
  }
  const series: SeriesRow[] = (ix.series ?? []).map(s => {
    const [kind, best, ids] = s.split(':');
    return { kind: kind as BbKind, best: Number(best) || 0, ids: (ids ?? '').split(' ').filter(Boolean) };
  });
  const games: BG[] = (ix.games ?? []).map(raw => {
    const p = parseIndexGame(raw);
    const ai = trimCells(decodeInnings(p.ai));
    const hi = trimCells(decodeInnings(p.hi));
    const hasScore = p.as != null && p.hs != null;
    return {
      id: p.id, ts: p.ts, a: p.away, h: p.home, st: stOfShort(p.st, p.ts, hasScore), kind: p.kind, k: Number.isFinite(p.series) ? p.series : -1, lg,
      ai, hi, ax: p.ax, hx: p.hx, aH: p.aH, aE: p.aE, hH: p.hH, hE: p.hE,
      as: p.as ?? sum(ai) + (p.ax || 0), hs: p.hs ?? sum(hi) + (p.hx || 0),
    };
  }).sort((x, y) => x.ts - y.ts || Number(x.id) - Number(y.id));
  const by: Record<string, BG> = {};
  for (const g of games) by[g.id] = g;
  return { leagueId: ix.leagueId, lg, season: ix.season, label: ix.seasonLabel || ix.season, games, by, series, teams, half2From };
}

/** Lo que `pastSeason` lee de una temporada anterior (`BbhSeason` de services/baseball/history.ts). */
export interface PastData {
  T: Record<string, [string, string, string, number, string, string]>;
  st: Record<string, { w: number; l: number; rf: number; ra: number; hw: number; hl: number; aw: number; al: number; h: number; hn: number; e: number; sho: number; r1w: number; r1l: number }>;
  po: Array<{ k: string; gs: Array<{ id: number; ts: number; a: number; h: number; as: number; hs: number; x: number }> }>;
}

/**
 * Una temporada anterior para la pantalla del juego, armada con lo que la app ya trae comprobado contra las tablas
 * oficiales: los equipos como eran (nombre, siglas y escudo de entonces; sin estadio, que pudo ser otro), su récord
 * oficial y las series de postemporada con sus marcadores. Del servidor solo llega la pizarra del juego que se abre:
 * el proveedor mezcla la pretemporada con la temporada regular de esos años, así que no se calcula nada con ella.
 */
export function pastSeason(leagueId: string, lg: BbLg, season: string, label: string, d: PastData): Season {
  const teams: Record<string, BbT> = {};
  for (const id in d.T) {
    const H = d.T[id], info = bbTeamInfo(lg, id, H[0]);
    teams[id] = {
      id, club: info.club || id, lg, a: H[2], s: H[1], n: H[0], c: info.color || '#64748b', c2: info.color2 || '#94a3b8', ven: '', city: '',
      conf: lg === 'lmp' ? 'G' : H[4] ?? '', div: H[5] ?? '', noLogo: H[3] ? true : !!info.noLogo, logo: bbLogo(id), as: false, alt: null,
    };
  }
  const series: SeriesRow[] = [];
  const games: BG[] = [];
  d.po.forEach((p, k) => {
    const wins = (t: number) => p.gs.filter(x => (x.as > x.hs ? x.a : x.h) === t).length;
    const top = p.gs.length ? Math.max(wins(p.gs[0].a), wins(p.gs[0].h)) : 0;
    series.push({ kind: p.k as BbKind, best: top * 2 - 1, ids: p.gs.map(x => String(x.id)) });
    for (const x of p.gs) {
      games.push({
        id: String(x.id), ts: x.ts, a: String(x.a), h: String(x.h), st: 'final', kind: p.k as BbKind, k, lg,
        ai: [], hi: [], ax: x.x ? 0 : null, hx: x.x ? 0 : null, aH: null, aE: null, hH: null, hE: null, as: x.as, hs: x.hs,
      });
    }
  });
  games.sort((x, y) => x.ts - y.ts || Number(x.id) - Number(y.id));
  const by: Record<string, BG> = {};
  for (const g of games) by[g.id] = g;
  const official: Record<string, Stand> = {};
  for (const id in d.st) {
    const r = d.st[id], n = r.w + r.l;
    official[id] = {
      t: id, w: r.w, l: r.l, rf: r.rf, ra: r.ra, hw: r.hw, hl: r.hl, aw: r.aw, al: r.al, h: r.h, e: r.e, hn: r.hn,
      r1w: r.r1w, r1l: r.r1l, xw: 0, xl: 0, sho: r.sho, shd: 0, res: [], inF: Array(9).fill(0), inA: Array(9).fill(0),
      n, pct: n ? r.w / n : 0, stk: '',
    };
  }
  return { leagueId, lg, season, label, games, by, series, teams, half2From: null, official };
}

/** Pone el juego del documento (lo último del vivo) en la temporada, para que tabla, series y historial lo cuenten igual. */
export function withGame(S: Season, g: BG): Season {
  const prev = S.by[g.id];
  if (!prev) return S;
  // En una temporada anterior la fase y los equipos los dice la serie del paquete (el documento llega sin fase).
  const merged = { ...g, k: prev.k, ...(S.official ? { kind: prev.kind, a: prev.a, h: prev.h } : {}) };
  const games = S.games.map(x => (x.id === g.id ? merged : x));
  return { ...S, games, by: { ...S.by, [g.id]: merged } };
}

// ── Memoria por temporada ────────────────────────────────────────────────────
// Lo que se calcula con toda la temporada se guarda en el objeto de la temporada.

const MEMO = new WeakMap<Season, Map<string, unknown>>();
function memo<T>(S: Season, key: string, fn: () => T): T {
  let m = MEMO.get(S);
  if (!m) { m = new Map(); MEMO.set(S, m); }
  if (m.has(key)) return m.get(key) as T;
  const v = fn();
  m.set(key, v);
  return v;
}

export const T = (S: Season, id: string): BbT => S.teams[id] ?? {
  id, club: id, lg: S.lg, a: '—', s: '—', n: '—', c: '#64748b', c2: '#94a3b8', ven: '', city: '', conf: '', div: '', noLogo: true, logo: '', as: false, alt: null,
};

export const regular = (S: Season) => memo(S, 'reg', () => S.games.filter(g => fin(g) && g.kind === 'r'));
export const teamsOf = (S: Season) => memo(S, 'tm', () => Object.keys(S.teams).filter(t => !S.teams[t].as));

/** Postseason: un juego futuro solo se ve si es el siguiente por jugar de su serie. */
export function vis(S: Season, g: BG): boolean {
  if (!isPost(g.kind) || g.ts <= nowS() || g.k < 0) return true;
  return memo(S, `v${g.k}`, () => {
    const gs = (S.series[g.k]?.ids ?? []).map(id => S.by[id]).filter(Boolean);
    const nx = gs.find(x => x.ts > nowS());
    return nx ? nx.id : '';
  }) === g.id;
}

// ── Series ───────────────────────────────────────────────────────────────────

export interface Serie {
  kind: BbKind;
  gs: BG[];
  a: string;
  b: string;
  wa: number;
  wb: number;
  best: number;
  post: boolean;
  miss: number;
  open: boolean;
  show: BG[];
  lead: string;
  over: boolean;
  inc: boolean;
  win: string;
}

export function serie(S: Season, g: BG): Serie | null {
  if (g.k < 0 || !S.series[g.k]) return null;
  return memo(S, `s${g.k}`, () => {
    const row = S.series[g.k];
    const gs = row.ids.map(id => S.by[id]).filter(Boolean);
    if (!gs.length) return null;
    const kind = row.kind, a = gs[0].a, b = gs[0].h;
    const w = (t: string) => gs.filter(x => fin(x) && won(x) === t).length;
    const best = BEST[kind] || row.best || 0;
    const o: Serie = {
      kind, gs, a, b, wa: w(a), wb: w(b), best, post: isPost(kind), miss: gs.filter(x => x.st === 'nodata').length,
      open: gs.some(open), show: gs.filter(x => vis(S, x)), lead: '', over: false, inc: false, win: '',
    };
    const clinch = o.post && Math.max(o.wa, o.wb) > o.best / 2;
    o.lead = o.wa > o.wb ? a : o.wb > o.wa ? b : '';
    o.over = clinch || !o.open;
    o.inc = o.post && o.over && !clinch && o.miss > 0;
    const later = (t: string) => S.games.some(x => x.k > g.k && x.kind !== 'r' && has(x, t) && x.ts > gs[gs.length - 1].ts);
    o.win = !o.over ? '' : o.inc ? (later(a) ? a : later(b) ? b : '') : o.lead;
    return o;
  });
}

export const gameNo = (S: Season, g: BG) => { const s = serie(S, g); return s ? s.gs.findIndex(x => x.id === g.id) + 1 : 0; };

/** «Juego 2 de 3 · Serie 1–1», «Juego 5 · Brewers gana la serie 4–1»; en uno por jugar, cómo llega la serie. */
export function serieTxt(S: Season, g: BG, t: TFunction): string {
  const s = serie(S, g);
  if (!s || s.kind === 'asg') return '';
  const i = s.gs.findIndex(x => x.id === g.id), tot = s.gs.length, f = fin(g);
  if (i < 0 || (!s.post && tot < 2)) return '';
  const l = s.gs.slice(0, f ? i + 1 : i), w = (x: string) => l.filter(y => fin(y) && won(y) === x).length;
  const wa = w(s.a), wb = w(s.b), lead = wa > wb ? s.a : wb > wa ? s.b : '', hi = Math.max(wa, wb), lo = Math.min(wa, wb), last = i === tot - 1;
  const nm = (x: string) => T(S, x).s;
  const head = s.post ? t('bbm.gameN', { n: i + 1 }) : t('bbm.gameNofM', { n: i + 1, m: tot });
  if (g.st === 'nodata') return head;
  if (s.miss && s.gs.slice(0, i + 1).some(x => x.st === 'nodata')) return head + (f && last && s.win ? ` · ${t('bbm.ser.advanced', { team: nm(s.win) })}` : '');
  if (!f) return i === 0 ? head : `${head} · ${lead ? t('bbm.ser.up', { team: nm(lead), hi, lo }) : t('bbm.ser.score', { hi, lo })}`;
  if (s.post) return `${head} · ${hi > s.best / 2 ? t('bbm.ser.wins', { team: nm(lead), hi, lo }) : lead ? t('bbm.ser.up', { team: nm(lead), hi, lo }) : t('bbm.ser.tied', { hi, lo })}`;
  return `${head} · ${last
    ? (lead ? (lo === 0 && tot >= 3 ? t('bbm.ser.sweeps', { team: nm(lead) }) : t('bbm.ser.wins', { team: nm(lead), hi, lo })) : t('bbm.ser.split', { hi, lo }))
    : lead ? t('bbm.ser.up', { team: nm(lead), hi, lo }) : t('bbm.ser.score', { hi, lo })}`;
}

export const kindLabel = (kind: BbKind, t: TFunction) => t(`bbm.kind.${kind}`, { defaultValue: BB_KIND_LABEL[kind] });

/** Vuelta de un juego de la LMP (0 primera, 1 segunda). */
export const halfOf = (S: Season, g: BG) => (S.half2From != null && g.ts >= S.half2From ? 1 : 0);
export const VN = (v: number, t: TFunction) => t(v ? 'bbm.half2' : 'bbm.half1');

/** «Segunda vuelta» (LMP), «Serie Mundial», «Temporada regular». */
export function stageOf(S: Season, g: BG, t: TFunction): string {
  if (S.half2From != null && g.kind === 'r') return VN(halfOf(S, g), t);
  return kindLabel(g.kind, t);
}

// ── Tabla ────────────────────────────────────────────────────────────────────

export interface Stand {
  t: string;
  w: number; l: number; rf: number; ra: number;
  hw: number; hl: number; aw: number; al: number;
  h: number; e: number; hn: number;
  r1w: number; r1l: number; xw: number; xl: number; sho: number; shd: number;
  res: Array<'g' | 'p'>;
  inF: number[]; inA: number[];
  n: number; pct: number; stk: string;
  /** LMP: puntos de cada vuelta y su suma. */
  p1?: number | null; p2?: number | null; pts?: number;
}

export function standOf(S: Season, gs: BG[]): Record<string, Stand> {
  const o: Record<string, Stand> = {};
  for (const t of teamsOf(S)) {
    o[t] = { t, w: 0, l: 0, rf: 0, ra: 0, hw: 0, hl: 0, aw: 0, al: 0, h: 0, e: 0, hn: 0, r1w: 0, r1l: 0, xw: 0, xl: 0, sho: 0, shd: 0, res: [], inF: Array(9).fill(0), inA: Array(9).fill(0), n: 0, pct: 0, stk: '' };
  }
  for (const g of gs) for (const [me, home] of [[g.h, 1], [g.a, 0]] as const) {
    const s = o[me]; if (!s) continue;
    const my = home ? g.hs : g.as, th = home ? g.as : g.hs, w = my > th, mi = home ? g.hi : g.ai, oi = home ? g.ai : g.hi;
    if (w) s.w++; else s.l++;
    s.rf += my; s.ra += th;
    if (home) { if (w) s.hw++; else s.hl++; } else if (w) s.aw++; else s.al++;
    s.res.push(w ? 'g' : 'p');
    if (Math.abs(my - th) === 1) { if (w) s.r1w++; else s.r1l++; }
    if (extra(g)) { if (w) s.xw++; else s.xl++; }
    if (th === 0) s.sho++;
    if (my === 0) s.shd++;
    const hh = home ? g.hH : g.aH, ee = home ? g.hE : g.aE;
    if (hh != null) { s.h += hh; s.e += ee || 0; s.hn++; }
    mi.forEach((v, i) => { if (i < 9) s.inF[i] += v || 0; });
    oi.forEach((v, i) => { if (i < 9) s.inA[i] += v || 0; });
  }
  for (const s of Object.values(o)) {
    s.n = s.w + s.l; s.pct = s.n ? s.w / s.n : 0;
    let n = 0; const last = s.res[s.res.length - 1];
    for (let i = s.res.length - 1; i >= 0 && s.res[i] === last; i--) n++;
    s.stk = last ? (last === 'g' ? 'G' : 'P') + n : '';
  }
  return o;
}
export const stand = (S: Season) => S.official ?? memo(S, 'st', () => standOf(S, regular(S)));

const h2hD = (gs: BG[], a: string, b: string) => { let d = 0; for (const g of gs) if (has(g, a) && has(g, b)) d += won(g) === a ? 1 : -1; return d; };
const byV = (gs: BG[]) => (a: Stand, b: Stand) => b.pct - a.pct || h2hD(gs, b.t, a.t) || b.rf / (b.ra || 1) - a.rf / (a.ra || 1);
export const byPct = (a: Stand, b: Stand) => b.pct - a.pct || (b.rf - b.ra) - (a.rf - a.ra);

export interface Vuelta { v: number; st: Record<string, Stand>; rows: Stand[]; started: boolean; over: boolean; first: BG | undefined; last: BG | undefined; pts: Record<string, number | null> }

/** LMP: una vuelta, con los puntos que reparte cada lugar. */
export function vuelta(S: Season, v: number): Vuelta {
  return memo(S, `vt${v}`, () => {
    const mine = (g: BG) => g.kind === 'r' && halfOf(S, g) === v;
    const gs = regular(S).filter(mine), all = S.games.filter(mine), st = standOf(S, gs);
    const rows = teamsOf(S).map(t => st[t]).sort(byV(gs));
    const started = gs.length > 0, over = started && !all.some(open);
    const last = [...all].reverse().find(g => g.st !== 'canc' && g.st !== 'post'), first = all[0];
    return { v, st, rows, started, over, first, last, pts: Object.fromEntries(rows.map((s, i) => [s.t, started ? PTS[i] : null])) };
  });
}

/** LMP: la tabla de puntos (primera vuelta más segunda, al día de hoy mientras se juega). */
export function general(S: Season) {
  return memo(S, 'gn', () => {
    const v1 = vuelta(S, 0), v2 = vuelta(S, 1), st = stand(S), gs = regular(S);
    const l = teamsOf(S).map(t => { const s = st[t]; s.p1 = v1.pts[t]; s.p2 = v2.pts[t]; s.pts = (s.p1 || 0) + (s.p2 || 0); return s; })
      .sort((a, b) => (b.pts ?? 0) - (a.pts ?? 0) || byV(gs)(a, b));
    return { l, v1, v2 };
  });
}

export interface Seeds { order: Stand[]; champs: number; wild: number; cut: number }

/** MLB: tres campeones de división y tres comodines por liga. LMB: los seis primeros de cada zona. LMP: los ocho con más puntos. */
export function seeds(S: Season, conf: string): Seeds {
  return memo(S, `sd${conf}`, () => {
    const st = stand(S), l = teamsOf(S).filter(t => T(S, t).conf === conf).map(t => st[t]).sort(byPct);
    if (S.lg === 'lmb') return { order: l, champs: 6, wild: 0, cut: 6 };
    if (S.lg === 'lmp') return { order: general(S).l, champs: 8, wild: 0, cut: 8 };
    const ch = DIVS.map(d => l.filter(s => T(S, s.t).div === d)[0]).filter(Boolean).sort(byPct);
    const rest = l.filter(s => !ch.includes(s));
    return { order: [...ch, ...rest], champs: 3, wild: 3, cut: 6 };
  });
}

export const span = (S: Season) => memo(S, 'sp', () => {
  const l = S.games.filter(g => g.st !== 'canc'), r = l.filter(g => g.kind === 'r');
  return { t0: r[0]?.ts ?? l[0]?.ts ?? 0, t1: l[l.length - 1]?.ts ?? 0, r1: r[r.length - 1]?.ts ?? 0 };
});
export const inSeason = (S: Season, t = nowS()) => t >= span(S).t0 - 86400 && t <= span(S).t1 + 36 * 3600;
export const regOver = (S: Season) => span(S).r1 > 0 && nowS() > span(S).r1 + DURS && !S.games.some(g => g.kind === 'r' && open(g));
export const placeOf = (S: Season, t: string) => seeds(S, T(S, t).conf).order.findIndex(s => s.t === t) + 1;
export const rec = (S: Season, t: string) => { const s = stand(S)[t]; return s ? `${s.w}-${s.l}` : ''; };

export type RaceKind = 'in' | 'pi' | 'out';

/** Dónde está o estaría: campeón de división, comodín, clasificado o cuánto le falta. */
export function raceLine(S: Season, t: string, tr: TFunction, ord: (n: number) => string): [RaceKind, string, string] {
  const sd = seeds(S, T(S, t).conf), n = placeOf(S, t), s = sd.order[n - 1], over = regOver(S), cut = sd.order[sd.cut - 1];
  const d = s && cut ? gb(s, cut) : 0;
  const far = d === 0.5 ? tr('bbm.race.half') : tr('bbm.race.games', { count: d, n: gbTxt(d) });
  const place = tr('bbm.race.place', { n: ord(n) });
  if (S.lg === 'lmp') {
    const pd = n <= 8 ? 0 : (cut?.pts ?? 0) - (s?.pts ?? 0);
    const pt = pd === 0 ? tr('bbm.race.lmpTied') : tr(over ? 'bbm.race.lmpBehindOver' : 'bbm.race.lmpBehind', { count: pd, n: fpt(pd) });
    return n <= 8 ? ['in', place, tr(over ? 'bbm.race.lmpIn' : 'bbm.race.lmpInToday')] : ['out', place, pt];
  }
  if (S.lg === 'lmb') return n <= 6 ? ['in', place, tr(over ? 'bbm.race.lmbIn' : 'bbm.race.lmbInToday')] : ['out', place, tr(over ? 'bbm.race.lmbOutOver' : 'bbm.race.lmbOut', { far })];
  if (n <= 3) return ['in', tr('bbm.race.seed', { n: ord(n) }), tr(over ? 'bbm.race.divChamp' : 'bbm.race.divChampToday')];
  if (n <= 6) return ['pi', tr('bbm.race.seed', { n: ord(n) }), tr(over ? 'bbm.race.wild' : 'bbm.race.wildToday')];
  return ['out', place, tr(over ? 'bbm.race.wildOutOver' : 'bbm.race.wildOut', { far })];
}

export type RkKey = 'rf' | 'ra' | 'h' | 'e' | 'rph' | 'sho' | 'r1' | 'dif';
export const RK: Record<RkKey, [(s: Stand) => number, boolean?]> = {
  rf: [s => s.rf / (s.n || 1)], ra: [s => s.ra / (s.n || 1), true], h: [s => s.h / (s.hn || 1)], e: [s => s.e / (s.hn || 1), true],
  rph: [s => s.rf / (s.h || 1)], sho: [s => s.sho], r1: [s => s.r1w / ((s.r1w + s.r1l) || 1)], dif: [s => s.rf - s.ra],
};
/** Lugar de un equipo en la liga en ese rubro (1 = el mejor). */
export function rk(S: Season, t: string, key: RkKey): number {
  const m = memo(S, `rk${key}`, () => {
    const st = stand(S), [fn, low] = RK[key];
    const l = teamsOf(S).map(x => [x, fn(st[x])] as const).sort((a, b) => (low ? a[1] - b[1] : b[1] - a[1]));
    return Object.fromEntries(l.map((x, i) => [x[0], i + 1])) as Record<string, number>;
  });
  return m[t] ?? 0;
}
export const rkTier = (n: number, tot: number): 'hi' | 'lo' | '' => (n <= tot / 3 ? 'hi' : n > (tot * 2) / 3 ? 'lo' : '');
export const pg = (s: Stand | undefined, f: 'rf' | 'ra') => (s && s.n ? s[f] / s.n : 0);

export const champ = (S: Season) => memo(S, 'ch', () => {
  const f = S.games.filter(g => ['ws', 'p4', 'q3'].includes(g.kind)).pop();
  const s = f && vis(S, f) ? serie(S, f) : null;
  return s && s.win ? s : null;
});

export const walkoff = (g: BG) => g.hs > g.as && (g.hx != null || (g.hi.length === g.ai.length && g.hs - (g.hi[g.hi.length - 1] ?? 0) <= g.as));

export const leagueNums = (S: Season) => memo(S, 'ln', () => {
  const reg = regular(S), n = reg.length || 1, wh = reg.filter(g => g.aH != null);
  return {
    n: reg.length, rpg: reg.reduce((a, g) => a + g.as + g.hs, 0) / n, hpg: wh.reduce((a, g) => a + (g.aH ?? 0) + (g.hH ?? 0), 0) / (wh.length || 1),
    one: reg.filter(g => Math.abs(g.as - g.hs) === 1).length, ext: reg.filter(extra).length, sho: reg.filter(g => !g.as || !g.hs).length,
    wo: reg.filter(walkoff).length, hw: reg.filter(g => g.hs > g.as).length,
  };
});

// ── Flujo del juego: probabilidad de ganar media entrada por media entrada ──

export interface TlEv { i: number | 'x'; half: 0 | 1 | 2; r: number; as: number; hs: number; p: number; p0: number; sw: number; lead: number }
export interface Timeline { ev: TlEv[]; base: number; chg: number; up: number; dn: number; tie: number; mx: number; mn: number; key: TlEv | null; n: number }

/** `wp` = la tabla de la liga (o la de MLB si la liga no tiene). */
export function timeline(g: BG, wp: BbWinProbDoc | null): Timeline {
  const tab = wp?.t ?? {};
  const n = g.ai.length, shift = g.live ? 0 : Math.max(0, 9 - n), base = 0.53;
  const ev: TlEv[] = [];
  let as = 0, hs = 0;
  const P = (i: number, half: number) => {
    const row = tab[`${Math.min(9, i + shift)}${half}`];
    return row ? row[Math.max(-8, Math.min(8, hs - as)) + 8] : hs > as ? 0.75 : hs < as ? 0.25 : 0.5;
  };
  for (let i = 1; i <= n; i++) {
    const a = g.ai[i - 1];
    if (a != null) { as += a; ev.push({ i, half: 0, r: a, as, hs, p: P(i, 0), p0: 0, sw: 0, lead: 0 }); }
    const h = g.hi[i - 1];
    if (h != null) { hs += h; ev.push({ i, half: 1, r: h, as, hs, p: P(i, 1), p0: 0, sw: 0, lead: 0 }); }
  }
  if (extra(g)) { as += g.ax || 0; hs += g.hx || 0; ev.push({ i: 'x', half: 2, r: (g.ax || 0) + (g.hx || 0), as, hs, p: g.live ? P(9, 1) : hs > as ? 1 : 0, p0: 0, sw: 0, lead: 0 }); }
  // En vivo, la media entrada en curso no ha terminado: vale la fila de la anterior con el marcador de ahora.
  if (g.live) { const e = ev[ev.length - 1]; if (e && e.half < 2) e.p = e.half ? P(e.i as number, 0) : (e.i as number) > 1 ? P((e.i as number) - 1, 1) : P(1, 0); }
  else if (ev.length) ev[ev.length - 1].p = hs > as ? 1 : hs < as ? 0 : 0.5;
  let pv = base, lead = 0, chg = 0, up = 0, dn = 0, tie = 0, mx = 0, mn = 0, key: TlEv | null = null;
  for (const e of ev) {
    e.p0 = pv; e.sw = e.p - pv; pv = e.p; const d = e.as - e.hs; e.lead = d;
    if (e.half < 2 && e.r && (!key || Math.abs(e.sw) > Math.abs(key.sw))) key = e;
    const l = Math.sign(d); if (l && l !== lead) { if (lead) chg++; lead = l; }
    if (d > 0) up++; else if (d < 0) dn++; else tie++;
    mx = Math.max(mx, d); mn = Math.min(mn, d);
  }
  return { ev, base, chg, up, dn, tie, mx, mn, key, n };
}

const TL = new WeakMap<BG, Timeline>();
export function timelineOf(g: BG, wp: BbWinProbDoc | null): Timeline {
  if (g.live) return timeline(g, wp);
  const hit = TL.get(g);
  if (hit) return hit;
  const tl = timeline(g, wp);
  TL.set(g, tl);
  return tl;
}

// ── En vivo: el juego reconstruido lectura por lectura (`lvAt`) ─────────────

export interface Seg { i: number | 'x'; half: 0 | 1 | 2; t0: number | null; t1: number | null; H: [number, number]; C: [number, number]; E: [number, number]; old?: boolean }
export type FeedEv =
  | { t: number; k: 'start' }
  | { t: number; k: 'hit' | 'err'; side: 0 | 1; n: number; aft: boolean }
  | { t: number; k: 'run'; side: 0 | 1; n: number; as: number; hs: number }
  | { t: number; k: 'half'; seg: Seg }
  | { t: number; k: 'end'; as: number; hs: number };

export interface LiveV {
  st: 'sched' | 'live' | 'final';
  segs: Seg[];
  feed: FeedEv[];
  part?: boolean;
  inn?: number;
  cur: Seg | null;
  c: [Cells, Cells];
  X: [number, number];
  hasX: boolean;
  H: [number, number];
  E: [number, number];
  tot: [number, number];
  upd: number;
  runT?: number;
  runS?: 0 | 1;
}

interface Rd { t: number; inn: number; c: [Cells, Cells]; H: [number, number]; E: [number, number]; X: [number, number]; hasX: boolean; tot: [number, number] }

export function lvAt(readings: string[]): LiveV {
  const v: LiveV = { st: 'sched', segs: [], feed: [], cur: null, c: [[], []], X: [0, 0], hasX: false, H: [0, 0], E: [0, 0], tot: [0, 0], upd: 0 };
  const ix: Record<string, Seg> = {};
  let pv: Rd | null = null, cur: Seg | null = null;
  const get = (i: number | 'x', half: 0 | 1 | 2, tt: number | null) => {
    const k = `${i}|${half}`;
    if (!ix[k]) { ix[k] = { i, half, t0: tt, t1: null, H: [0, 0], C: [0, 0], E: [0, 0] }; v.segs.push(ix[k]); }
    return ix[k];
  };
  const lastBat = (k: number) => [...v.segs].reverse().find(s => s.half === k || s.half === 2);
  for (const raw of readings) {
    const r = parseReading(raw);
    let late: FeedEv | null = null;
    const x: Rd = {
      t: r[0], inn: r[1], c: [decodeInnings(r[2]), decodeInnings(r[3])], H: [r[4], r[6]], E: [r[5], r[7]],
      X: [Number(r[8] ?? 0) || 0, Number(r[9] ?? 0) || 0], hasX: r.length > 8, tot: [0, 0],
    };
    x.tot = [sum(x.c[0]) + x.X[0], sum(x.c[1]) + x.X[1]];
    if (x.inn === 0) { pv = x; continue; }
    if (!pv && (x.inn > 1 || x.tot[0] + x.tot[1] + x.H[0] + x.H[1] + x.E[0] + x.E[1] > 0)) {
      // La lectura empezó con el juego en curso.
      v.part = true;
      for (const k of [0, 1] as const) x.c[k].forEach((q, j) => { if (q != null) get(j + 1, k, null).C[k] = q; });
      for (const s of v.segs) s.old = true;
    } else if (!pv) {
      pv = { t: x.t, inn: 0, c: [[], []], H: [0, 0], E: [0, 0], X: [0, 0], hasX: false, tot: [0, 0] };
    }
    if (x.inn !== 99) {
      const i: number | 'x' = x.inn > 9 ? 'x' : x.inn;
      const half: 0 | 1 | 2 = x.inn > 9 ? 2 : cnt(x.c[1]) < cnt(x.c[0]) ? 0 : 1;
      if (!cur || cur.i !== i || cur.half !== half) {
        if (cur) { cur.t1 = x.t; late = { t: x.t, k: 'half', seg: cur }; } else if (pv) v.feed.push({ t: x.t, k: 'start' });
        cur = get(i, half, x.t); cur.old = false; if (cur.t0 == null) cur.t0 = x.t;
      }
    }
    if (pv) for (const k of [0, 1] as const) {
      const dH = x.H[k] - pv.H[k], dE = x.E[k] - pv.E[k];
      let dC = 0;
      for (let j = 0; j < 9; j++) { const d = (x.c[k][j] || 0) - (pv.c[k][j] || 0); if (d > 0) { get(j + 1, k, x.t).C[k] += d; dC += d; } }
      if (x.X[k] > pv.X[k]) { get('x', 2, x.t).C[k] += x.X[k] - pv.X[k]; dC += x.X[k] - pv.X[k]; }
      // Un hit del equipo que no batea llegó tarde: es de su turno anterior. Un error es del que está a la defensiva.
      const c0 = cur as Seg | null;
      if (dH > 0) { const s = c0 && (c0.half === k || c0.half === 2) ? c0 : lastBat(k) || c0; if (s) s.H[k] += dH; v.feed.push({ t: x.t, k: 'hit', side: k, n: dH, aft: pv.inn === 99 }); }
      if (dE > 0) { const s = c0 && (c0.half === 1 - k || c0.half === 2) ? c0 : lastBat(1 - k) || c0; if (s) s.E[k] += dE; v.feed.push({ t: x.t, k: 'err', side: k, n: dE, aft: pv.inn === 99 }); }
      if (dC > 0) { v.feed.push({ t: x.t, k: 'run', side: k, n: dC, as: x.tot[0], hs: x.tot[1] }); v.runT = x.t; v.runS = k; }
    }
    if (late) v.feed.push(late);
    if (x.inn === 99 && (!pv || pv.inn !== 99)) {
      if (cur) { cur.t1 = x.t; v.feed.push({ t: x.t, k: 'half', seg: cur }); }
      v.feed.push({ t: x.t, k: 'end', as: x.tot[0], hs: x.tot[1] });
      cur = null;
    }
    pv = x;
  }
  if (pv && pv.inn !== 0) Object.assign(v, { st: pv.inn === 99 ? 'final' : 'live', inn: pv.inn, cur, c: pv.c, X: pv.X, hasX: pv.hasX, H: pv.H, E: pv.E, tot: pv.tot, upd: pv.t });
  v.segs.sort((a, b) => (a.i === 'x' ? 99 : a.i) - (b.i === 'x' ? 99 : b.i) || a.half - b.half);
  return v;
}

const enc = (cells: Cells) => cells.map(q => (q == null ? '.' : q < 10 ? String(q) : String.fromCharCode(87 + q))).join('');

/** Sin lecturas guardadas todavía: una sola, la del documento del juego (el vivo empieza con él). */
export function readingOfDoc(g: BbGameDoc): string {
  const inn = g.status === 'finished' ? 99 : g.status === 'live' ? (g.inning ?? 1) : 0;
  const ex = g.awayExtra != null || g.homeExtra != null;
  return [g.liveAt ?? Math.floor(Date.now() / 1000), inn, enc(g.awayInnings ?? []), enc(g.homeInnings ?? []),
    g.awayHits ?? 0, g.awayErrors ?? 0, g.homeHits ?? 0, g.homeErrors ?? 0, ...(ex ? [g.awayExtra ?? 0, g.homeExtra ?? 0] : [])].join(',');
}

/** El juego en vivo con la forma de uno terminado, para la pizarra, el flujo y hits y errores. */
export function lvG(g: BG, v: LiveV): BG {
  return {
    ...g, live: v.st === 'live', ai: v.c[0].slice(0, cnt(v.c[0])), hi: v.c[1].slice(0, cnt(v.c[1])),
    ax: v.hasX ? v.X[0] : null, hx: v.hasX ? v.X[1] : null, as: v.tot[0], hs: v.tot[1], aH: v.H[0], aE: v.E[0], hH: v.H[1], hE: v.E[1],
  };
}

/** La onda: en cada media entrada, lo que hizo el equipo al bat. Cada hit suma 1, cada error del rival 1 y cada carrera 2. */
export const pval = (s: Seg, k: 0 | 1) => (s.old ? 2 * s.C[k] : s.H[k] + s.E[1 - k] + 2 * s.C[k]);

// ── Equipo: lo que se deduce de sus pizarras (`teamX`) ──────────────────────

export interface TeamX {
  gs: BG[];
  a7: { up: [number, number]; dn: [number, number]; tie: [number, number] };
  first: [number, number];
  nofirst: [number, number];
  come: number; blown: number; wo: number; wod: number;
  mon: Record<number, [number, number]>;
  vs: { div: [number, number]; lg: [number, number]; il: [number, number] };
  opp: Record<string, [number, number]>;
  hist: Array<[number, number]>;
  line: number[];
  bw: number; bl: number;
  ser: { w: number; l: number; s: number; sw: number; swd: number };
}

export function teamX(S: Season, t: string, wp: BbWinProbDoc | null): TeamX {
  return memo(S, `tx${t}${wp ? 1 : 0}`, () => {
    const gs = regular(S).filter(g => has(g, t)), z = (): [number, number] => [0, 0];
    const o: TeamX = {
      gs, a7: { up: z(), dn: z(), tie: z() }, first: z(), nofirst: z(), come: 0, blown: 0, wo: 0, wod: 0, mon: {},
      vs: { div: z(), lg: z(), il: z() }, opp: {}, hist: Array.from({ length: 11 }, z), line: [], bw: 0, bl: 0, ser: { w: 0, l: 0, s: 0, sw: 0, swd: 0 },
    };
    let d = 0, cw = 0, cl = 0;
    const me = T(S, t);
    for (const g of gs) {
      const home = g.h === t, mi = home ? g.hi : g.ai, oi = home ? g.ai : g.hi, my = home ? g.hs : g.as, th = home ? g.as : g.hs, w = my > th, ix = w ? 0 : 1, op = home ? g.a : g.h;
      const tl = timelineOf(g, wp), leads = tl.ev.map(e => (home ? -e.lead : e.lead));
      const cut = g.ai.length >= 9 ? 7 : Math.max(1, g.ai.length - 2), l7 = sum(mi.slice(0, cut)) - sum(oi.slice(0, cut));
      o.a7[l7 > 0 ? 'up' : l7 < 0 ? 'dn' : 'tie'][ix]++;
      const e1 = tl.ev.find(x => x.r && x.half < 2);
      if (e1) o[(e1.half === 1) === home ? 'first' : 'nofirst'][ix]++;
      if (w && Math.max(0, ...leads.map(x => -x)) >= 3) o.come++;
      if (!w && Math.max(0, ...leads) >= 3) o.blown++;
      if (walkoff(g)) { if (home) o.wo++; else o.wod++; }
      const m = new Date(g.ts * 1000).getMonth();
      (o.mon[m] = o.mon[m] || z())[ix]++;
      (o.opp[op] = o.opp[op] || z())[ix]++;
      o.hist[Math.min(my, 10)][ix]++;
      const ot = T(S, op);
      o.vs[ot.conf !== me.conf ? 'il' : S.lg === 'mlb' && ot.div === me.div ? 'div' : 'lg'][ix]++;
      d += w ? 1 : -1; o.line.push(d);
      if (w) { cw++; cl = 0; } else { cl++; cw = 0; }
      o.bw = Math.max(o.bw, cw); o.bl = Math.max(o.bl, cl);
    }
    for (const row of S.series) {
      if (row.kind !== 'r' || row.ids.length < 2) continue;
      const l = row.ids.map(id => S.by[id]).filter(Boolean);
      if (!l.length || !has(l[0], t) || l.some(open)) continue;
      const pd = l.filter(fin), mw = pd.filter(x => won(x) === t).length, ow = pd.length - mw;
      if (!pd.length) continue;
      o.ser[mw > ow ? 'w' : ow > mw ? 'l' : 's']++;
      if (pd.length >= 3 && ow === 0) o.ser.sw++;
      if (pd.length >= 3 && mw === 0) o.ser.swd++;
    }
    return o;
  });
}

/** Las series de postemporada de un equipo. */
export const postOf = (S: Season, t: string) => memo(S, `po${t}`, () => {
  const out: Serie[] = [];
  S.series.forEach((row, k) => {
    if (row.kind === 'r' || row.kind === 'asg' || row.kind === 'pre') return;
    const g = S.by[row.ids[0]];
    if (!g || !has(g, t) || !vis(S, g)) return;
    const s = serie(S, { ...g, k });
    if (s) out.push(s);
  });
  return out;
});

/** Los juegos de un equipo en la temporada (sin Juego de Estrellas). */
export const teamGames = (S: Season, t: string) => memo(S, `tg${t}`, () => S.games.filter(g => has(g, t) && g.kind !== 'asg' && vis(S, g)));

// ── Previa ───────────────────────────────────────────────────────────────────

/** Sin momios: lo que dicen el récord y las carreras de cada equipo (log5 con ventaja de local). */
export function lean(S: Season, g: BG): { ph: number; ra: number; rh: number; avg: number } | null {
  const st = stand(S), a = st[g.a], h = st[g.h];
  if (!a || !h || a.n < 20 || h.n < 20) return null;
  const N = leagueNums(S), hw = N.n ? N.hw / N.n : 0.53, pa = Math.min(0.8, Math.max(0.2, a.pct)), ph = Math.min(0.8, Math.max(0.2, h.pct));
  const odds = ((ph * (1 - pa)) / (pa * (1 - ph))) * (hw / (1 - hw)), p = odds / (1 + odds), half = N.rpg / 2;
  const ex = (off: Stand, def: Stand) => (pg(off, 'rf') * pg(def, 'ra')) / (half || 1);
  return { ph: Math.round(p * 100), ra: ex(a, h), rh: ex(h, a), avg: N.rpg };
}

// ── Colores: principal de cada equipo; si se parecen demasiado, el local usa su alterno ──

const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const near = (a: string, b: string) => { const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b); return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110; };
export function pairColors(A: BbT, H: BbT): [string, string] {
  const a = A.c;
  let b = H.c;
  if (near(a, b)) b = near(a, H.c2) ? '#94a3b8' : H.c2;
  return [a, b];
}
const lum = (h: string) => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
/** Los colores muy oscuros o muy claros se acercan más al color del texto (58 %); los demás, 86 %. */
export const mixPct = (c: string) => (lum(c) < 0.24 || lum(c) > 0.72 ? 58 : 86);

/** Un equipo aunque no juegue esta temporada (historial): nuestras tablas de la liga. */
export function teamAny(S: Season, id: string): BbT {
  if (S.teams[id]) return S.teams[id];
  const info = bbTeamInfo(S.lg, id);
  return {
    id, club: info.club || id, lg: S.lg, a: info.code, s: info.short || '—', n: info.name || '—', c: info.color || '#64748b', c2: info.color2 || '#94a3b8',
    ven: info.venue, city: info.city, conf: S.lg === 'lmp' ? 'G' : info.conf, div: info.div, noLogo: !!info.noLogo, logo: bbLogo(id), as: !!info.allStar, alt: null,
  };
}

/** Sin el índice de la temporada (no se pudo leer): una temporada con solo este juego y sus dos equipos. */
export function miniSeason(doc: BbGameDoc): Season {
  const lg = (doc.lg === 'mlbst' ? 'mlb' : doc.lg) as BbLg;
  const team = (r: BbGameDoc['home']): BbT => {
    const info = bbTeamInfo(lg, r.id, r.name);
    return {
      id: r.id, club: r.club ?? r.id, lg, a: r.code, s: r.shortName, n: r.name, c: r.colorHex || info.color, c2: info.color2 || '#94a3b8',
      ven: info.venue, city: info.city, conf: lg === 'lmp' ? 'G' : info.conf, div: info.div, noLogo: !!r.noLogo, logo: r.logo || bbLogo(r.id), as: !!info.allStar, alt: null,
    };
  };
  const g = fromDoc(doc, -1);
  return {
    leagueId: doc.leagueId, lg, season: doc.season, label: doc.seasonLabel || doc.season, games: [g], by: { [g.id]: g }, series: [],
    teams: { [doc.away.id]: team(doc.away), [doc.home.id]: team(doc.home) }, half2From: null,
  };
}
