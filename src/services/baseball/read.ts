/**
 * services/baseball/read.ts
 *
 * Lecturas de béisbol de la app v2 (MLB, LMB y LMP). Todo sale de Firestore
 * (colecciones bb_*, que escribe el servidor): la app nunca le pide nada al
 * proveedor. Ver docs/BEISBOL_SERVIDOR.md.
 *
 * · Juegos de un día: consulta de bb_games por `timestamp` (un rango, sin índice
 *   compuesto), en vivo y guardada (services/docCache) para pintar al instante.
 * · Calendario de la temporada: un documento de bb_season_index por liga y
 *   temporada (juegos en filas cortas, series y equipos). De ahí salen la cuenta
 *   de la tira de días, el último y el próximo día con juegos, si una liga está en
 *   temporada, su campeón y cuándo vuelve. Lo guardado se pinta al instante y se
 *   refresca detrás pasados 10 minutos.
 * · Tablas: bb_standings (calculadas en el servidor; la LMP trae puntos, vueltas y
 *   playoffs). Igual que el calendario.
 *
 * bb_meta (temporadas del proveedor y compuerta del vivo) es solo del servidor: la
 * app deduce la temporada por la fecha (la LMP cruza el año: «2026-27» es la 2026).
 *
 * El `id` de un equipo es su perfil (Charros en la LMP es 100303); para seguirlo,
 * sus temas y su escudo se usa el club (`bbClubOf`).
 */

import { collection, onSnapshot, query, where, type Unsubscribe } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { cachedLoad, fetchDoc, isLiveFresh, peekCache, putCache, seedCache } from '../docCache';
import app, { db } from '../firebase';
import { localDayRange } from '../football/base';
import {
  BB_COL, BB_LG_OF, bbClubOf, bbProviderId, bbSeasonKey, bbSeasonLabel, bbTeamInfo, parseIndexGame,
  type BbGameDoc, type BbIndexGameTuple, type BbKind, type BbLg, type BbSeasonIndexDoc, type BbStandingsDoc,
} from './types';

/** Las tres ligas, en el orden del inicio y de la búsqueda (`LKS` del prototipo). */
export type BbLeagueKey = 'mlb' | 'lmb' | 'lmp';
export const BB_LKS: BbLeagueKey[] = ['mlb', 'lmb', 'lmp'];
export const BB_LEAGUE_ID: Record<BbLeagueKey, string> = { mlb: '1', lmb: '21', lmp: '22' };
/** Pretemporada de MLB: sus juegos van con la MLB. */
const SPRING_ID = '71';

/** La liga de la app de un juego (la pretemporada cuenta como MLB). */
export function bbLeagueKey(lg: BbLg | string): BbLeagueKey {
  return lg === 'lmb' ? 'lmb' : lg === 'lmp' ? 'lmp' : 'mlb';
}
export function bbLeagueKeyOfId(leagueId: string): BbLeagueKey {
  return bbLeagueKey(BB_LG_OF[leagueId] ?? 'mlb');
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Día local de un juego, «AAAA-MM-DD». */
export function bbLocalDay(timestampSec: number): string {
  const d = new Date(timestampSec * 1000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Hora local de inicio, «HH:MM» (formatMatchTime la pasa a 12 h si toca). */
export function bbLocalTime(timestampSec: number): string {
  const d = new Date(timestampSec * 1000);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Escudos: los de la liga y el de cada club (el de un perfil de segunda liga es el del club). */
export const bbLeagueLogo = (k: BbLeagueKey) => `https://media.api-sports.io/baseball/leagues/${BB_LEAGUE_ID[k]}.png`;
export const bbTeamLogo = (teamId: string) => `https://media.api-sports.io/baseball/teams/${bbProviderId(teamId)}.png`;

/**
 * La temporada del proveedor que corresponde a hoy en cada liga. MLB y LMB se
 * juegan de marzo a octubre (antes de marzo sigue valiendo la del año pasado);
 * la LMP de octubre a enero: desde septiembre ya es la de este año («2026-27»).
 */
export function bbCurrentSeason(k: BbLeagueKey, now = new Date()): string {
  const y = now.getFullYear(), m = now.getMonth();
  if (k === 'lmp') return String(m >= 8 ? y : y - 1);
  return String(m >= 2 ? y : y - 1);
}

// ── Juegos de un día ─────────────────────────────────────────────────────────

const KNOWN = new Set([BB_LEAGUE_ID.mlb, BB_LEAGUE_ID.lmb, BB_LEAGUE_ID.lmp, SPRING_ID]);
const dayKey = (localDate: string) => `bb:day:${localDate}`;
const gamePath = (id: string | number) => `${BB_COL.games}/${id}`;

/** Regla del vivo: un juego en vivo guardado hace rato se muestra como antes de empezar (equipos y hora). */
function calm(g: BbGameDoc): BbGameDoc {
  if (g.status !== 'live') return g;
  return {
    ...g, status: 'scheduled', statusShort: 'NS', inning: null, half: null, homeScore: null, awayScore: null,
    homeInnings: [], awayInnings: [], homeExtra: null, awayExtra: null,
    homeHits: null, awayHits: null, homeErrors: null, awayErrors: null,
  };
}

/** Lo último que se vio de ese día (para pintar mientras llega lo vivo). */
export function cachedBbDay(localDate: string): BbGameDoc[] | undefined {
  const hit = peekCache<BbGameDoc[]>(dayKey(localDate));
  if (!hit) return undefined;
  // Cada juego queda a mano para que su pantalla abra al instante.
  for (const g of hit.data) seedCache(gamePath(g.id), g, hit.at);
  return isLiveFresh(hit.at) ? hit.data : hit.data.map(calm);
}

/** Lo último que se vio de un juego (de su pantalla o de la lista del día), sin leer nada. */
export function cachedBbGame(gameId: string | number): { game: BbGameDoc | null; stale: boolean } | undefined {
  const hit = peekCache<BbGameDoc | null>(gamePath(gameId));
  if (!hit) return undefined;
  const stale = !!hit.data && !isLiveFresh(hit.at) && calm(hit.data) !== hit.data;
  return { game: hit.data && stale ? calm(hit.data) : hit.data, stale };
}

function dayQuery(localDate: string) {
  const { start, end } = localDayRange(localDate);
  return query(collection(db, BB_COL.games), where('timestamp', '>=', start), where('timestamp', '<', end));
}

/** Los juegos de un día local, en vivo (marcador y estado al momento). */
export function subscribeBbGamesByDay(
  localDate: string,
  onChange: (games: BbGameDoc[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    dayQuery(localDate),
    snap => {
      // Sin red, Firestore entrega un día vacío desde su caché: no se toma por «no hay juegos» si ya se había visto algo.
      if (snap.empty && snap.metadata.fromCache) {
        const seen = cachedBbDay(localDate);
        if (seen) { onChange(seen); return; }
      }
      const games = snap.docs
        .map(d => d.data() as BbGameDoc)
        .filter(g => KNOWN.has(String(g.leagueId)))
        .sort((a, b) => a.timestamp - b.timestamp || Number(a.id) - Number(b.id));
      putCache(dayKey(localDate), games);
      const now = Date.now();
      for (const g of games) seedCache(gamePath(g.id), g, now);
      onChange(games);
    },
    err => onError?.(err),
  );
}

// ── Calendario de la temporada ───────────────────────────────────────────────

export interface BbTeamLite {
  /** Perfil (Charros en la LMP: 100303). */
  id: string;
  /** El club: lo que se sigue («303»). */
  club: string;
  code: string;
  short: string;
  name: string;
  /** División («LA Este»), zona («Norte») o vacío (LMP). */
  group: string;
  logo: string;
  noLogo: boolean;
  color: string;
  lg: BbLeagueKey;
}

export interface BbSeries {
  kind: BbKind;
  /** Al mejor de (0 en temporada regular). */
  best: number;
  games: string[];
}

export interface BbSeasonIndex {
  leagueId: string;
  lg: BbLeagueKey;
  season: string;
  seasonLabel: string;
  games: BbIndexGameTuple[];
  series: BbSeries[];
  teams: Record<string, BbTeamLite>;
  byId: Map<string, BbIndexGameTuple>;
}

/** Un equipo de la temporada con nuestros datos (tabla propia para el color y el escudo). */
export function bbTeamLite(lg: BbLeagueKey, id: string, code = '', short = '', name = '', group = ''): BbTeamLite {
  const info = bbTeamInfo(lg, id, name);
  return {
    id, club: bbClubOf(id), code: code || info.code, short: short || info.short, name: name || info.name, group: group || info.conf,
    logo: bbTeamLogo(id), noLogo: !!info.noLogo, color: info.color, lg,
  };
}

function readIndex(raw: BbSeasonIndexDoc, leagueId: string, season: string): BbSeasonIndex {
  const lg = bbLeagueKeyOfId(leagueId);
  const teams: Record<string, BbTeamLite> = {};
  for (const row of raw.teams ?? []) {
    const [id, code, short, name, group] = row.split(',');
    if (id) teams[id] = bbTeamLite(lg, id, code, short, name, group);
  }
  const games = (raw.games ?? []).map(parseIndexGame);
  const series = (raw.series ?? []).map(s => {
    const [kind, best, ids] = s.split(':');
    return { kind: (kind || 'r') as BbKind, best: Number(best) || 0, games: (ids ?? '').split(' ').filter(Boolean) };
  });
  return {
    leagueId, lg, season, seasonLabel: raw.seasonLabel || bbSeasonLabel(leagueId, season),
    games, series, teams, byId: new Map(games.map(g => [g.id, g])),
  };
}

const TTL_MS = 10 * 60 * 1000;
/** El calendario ya armado de cada temporada, con el documento del que salió. */
const built = new Map<string, { raw: BbSeasonIndexDoc; value: BbSeasonIndex }>();

const seasonAsked = new Map<string, Promise<boolean>>();

/**
 * La temporada que hoy se muestra de una liga, cuando el servidor no la tiene: una liga fuera de temporada (la MLB en
 * diciembre) no la lleva el calendario del servidor, así que se le pide una vez (`bbOnDemand`, `kind: 'season'`: baja
 * la temporada con sus juegos, 1 consulta, una sola vez para todos). Una vez por sesión; `true` si quedó guardada.
 */
export function askBbSeason(leagueId: string, season: string): Promise<boolean> {
  if (!BB_LKS.some(k => BB_LEAGUE_ID[k] === leagueId) || season !== bbCurrentSeason(bbLeagueKeyOfId(leagueId))) return Promise.resolve(false);
  const key = bbSeasonKey(leagueId, season);
  let p = seasonAsked.get(key);
  if (!p) {
    const fn = httpsCallable<{ kind: 'season'; leagueId: string; season: string }, { ok: boolean; source: string }>(
      getFunctions(app, 'us-central1'), 'bbOnDemand', { timeout: 90_000 });
    p = fn({ kind: 'season', leagueId, season }).then(res => !!res.data?.ok && res.data.source === 'fetched').catch(() => false);
    seasonAsked.set(key, p);
  }
  return p;
}

/** Un documento de la temporada; si el servidor no la tiene (liga fuera de temporada) se le pide una vez. */
function loadSeasonDoc<T>(col: string, leagueId: string, season: string): Promise<T | null> {
  const path = `${col}/${bbSeasonKey(leagueId, season)}`;
  return cachedLoad<T | null>(path, async () => {
    const first = await fetchDoc<T>(path);
    return !first && (await askBbSeason(leagueId, season)) ? fetchDoc<T>(path) : first;
  }, { freshMs: TTL_MS }).catch(() => null);
}

/** El calendario de una temporada (null si el servidor no lo tiene). */
export async function getBbSeasonIndex(leagueId: string, season: string): Promise<BbSeasonIndex | null> {
  const raw = await loadSeasonDoc<BbSeasonIndexDoc>(BB_COL.seasonIndex, leagueId, season);
  if (!raw) return null;
  const key = bbSeasonKey(leagueId, season);
  const have = built.get(key);
  if (have?.raw === raw) return have.value;
  const value = readIndex(raw, leagueId, season);
  built.set(key, { raw, value });
  return value;
}

/** Lo que sabe la app de una liga hoy: su temporada en curso (o la última) y, si ya terminó, la siguiente. */
export interface BbLeagueNow {
  k: BbLeagueKey;
  season: string;
  seasonLabel: string;
  cur: BbSeasonIndex | null;
  next: BbSeasonIndex | null;
}

const isCanc = (st: string) => st === 'CANC';

/** Primer y último juego de la temporada (sin cancelados) y el último de temporada regular. */
export function bbSpan(ix: BbSeasonIndex): { t0: number; t1: number; r1: number } | null {
  const l = ix.games.filter(g => !isCanc(g.st));
  const r = l.filter(g => g.kind === 'r');
  if (!r.length) return null;
  return { t0: r[0].ts, t1: l[l.length - 1].ts, r1: r[r.length - 1].ts };
}

/** `inSeason` del prototipo: un día antes del primer juego y hasta 36 h después del último. */
export function bbInSeason(ix: BbSeasonIndex | null, nowSec = Date.now() / 1000): boolean {
  const sp = ix && bbSpan(ix);
  return !!sp && nowSec >= sp.t0 - 86400 && nowSec <= sp.t1 + 36 * 3600;
}

const leagueInFlight = new Map<string, Promise<BbLeagueNow>>();

/** Una liga hoy: la temporada en curso y, si ya terminó, la que sigue (para «vuelve el …»). */
export function getBbLeagueNow(k: BbLeagueKey, now = new Date()): Promise<BbLeagueNow> {
  const id = BB_LEAGUE_ID[k];
  const season = bbCurrentSeason(k, now);
  const key = `${k}_${season}`;
  const pending = leagueInFlight.get(key);
  if (pending) return pending;
  const p = (async () => {
    const cur = await getBbSeasonIndex(id, season);
    const sp = cur && bbSpan(cur);
    const over = !sp || now.getTime() / 1000 > sp.t1 + 36 * 3600;
    const next = over ? await getBbSeasonIndex(id, String(Number(season) + 1)) : null;
    return { k, season, seasonLabel: cur?.seasonLabel ?? bbSeasonLabel(id, season), cur, next };
  })().finally(() => leagueInFlight.delete(key));
  leagueInFlight.set(key, p);
  return p;
}

/** Las tres ligas hoy. */
export function getBbLeaguesNow(now = new Date()): Promise<BbLeagueNow[]> {
  return Promise.all(BB_LKS.map(k => getBbLeagueNow(k, now)));
}

/** Los calendarios que sirven para la tira de días (temporada en curso y la siguiente). */
export function bbIndexesOf(list: BbLeagueNow[]): BbSeasonIndex[] {
  return list.flatMap(l => [l.cur, l.next]).filter((x): x is BbSeasonIndex => !!x);
}

/** Juegos por día local, de uno o más calendarios. */
export function bbDayCounts(indexes: BbSeasonIndex[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const ix of indexes) {
    for (const g of ix.games) {
      if (isCanc(g.st)) continue;
      const k = bbLocalDay(g.ts);
      out[k] = (out[k] ?? 0) + 1;
    }
  }
  return out;
}

/** El último día con juegos antes del elegido y el próximo después. */
export function bbJumpDays(counts: Record<string, number>, localDate: string): { prev: string | null; next: string | null } {
  let prev: string | null = null;
  let next: string | null = null;
  for (const k of Object.keys(counts)) {
    if (!counts[k]) continue;
    if (k < localDate && (!prev || k > prev)) prev = k;
    if (k > localDate && (!next || k < next)) next = k;
  }
  return { prev, next };
}

// ── Series y campeón ─────────────────────────────────────────────────────────

const FINAL_ST = new Set(['FT', 'AWD']);
/** Un juego del calendario terminado con marcador. */
export const bbIndexFinal = (g: BbIndexGameTuple) => FINAL_ST.has(g.st) && g.as != null && g.hs != null && g.as !== g.hs;
export const bbIndexWinner = (g: BbIndexGameTuple) => ((g.as ?? 0) > (g.hs ?? 0) ? g.away : g.home);

export interface BbSeriesState {
  kind: BbKind;
  best: number;
  post: boolean;
  /** Equipo A (el que abre en casa en postemporada) y B. */
  a: string;
  b: string;
  wa: number;
  wb: number;
  games: BbIndexGameTuple[];
  over: boolean;
  win: string | null;
}

/** Cómo va una serie del calendario (`serie()` del prototipo, con lo que ya se jugó). */
export function bbSeriesState(ix: BbSeasonIndex, s: BbSeries): BbSeriesState | null {
  const games = s.games.map(id => ix.byId.get(id)).filter((g): g is BbIndexGameTuple => !!g);
  if (!games.length) return null;
  const post = s.kind !== 'r' && s.kind !== 'pre' && s.kind !== 'asg';
  const a = games[0].home, b = games[0].away;
  let wa = 0, wb = 0;
  for (const g of games) if (bbIndexFinal(g)) { if (bbIndexWinner(g) === a) wa++; else wb++; }
  const need = post ? Math.floor(s.best / 2) + 1 : Infinity;
  const done = games.every(g => bbIndexFinal(g) || isCanc(g.st) || g.st === 'POST');
  const over = post ? Math.max(wa, wb) >= need : done;
  const win = over ? (wa > wb ? a : wb > wa ? b : null) : null;
  return { kind: s.kind, best: s.best, post, a, b, wa, wb, games, over, win };
}

/** Campeón de la temporada: el que ganó la última serie (Serie Mundial, Serie del Rey o Serie Final). */
export function bbChampion(ix: BbSeasonIndex | null): BbSeriesState | null {
  if (!ix) return null;
  const last = ix.series.filter(s => s.kind === 'ws' || s.kind === 'p4' || s.kind === 'q3').pop();
  const st = last ? bbSeriesState(ix, last) : null;
  return st?.win ? st : null;
}

/** El próximo juego (sin cancelados) de los calendarios de una liga. */
export function bbNextGame(l: BbLeagueNow, nowSec = Date.now() / 1000): BbIndexGameTuple | null {
  for (const ix of [l.cur, l.next]) {
    const g = ix?.games.find(x => x.ts > nowSec && !isCanc(x.st));
    if (g) return g;
  }
  return null;
}

// ── Tablas ───────────────────────────────────────────────────────────────────

/** La tabla de una temporada (null si el servidor no la tiene). */
export function getBbStandings(leagueId: string, season: string): Promise<BbStandingsDoc | null> {
  return loadSeasonDoc<BbStandingsDoc>(BB_COL.standings, leagueId, season);
}

/** Desde cuándo se juega la segunda vuelta de la LMP en curso (null si no hay fecha). */
export async function getLmpHalf2From(now = new Date()): Promise<number | null> {
  const st = await getBbStandings(BB_LEAGUE_ID.lmp, bbCurrentSeason('lmp', now));
  return st?.half2From ?? null;
}

