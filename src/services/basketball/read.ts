/**
 * services/basketball/read.ts
 *
 * Lecturas de básquetbol de la app v2. Todo sale de Firestore (colecciones
 * bk_*, que escribe el servidor): la app nunca le pide nada al proveedor.
 *
 * · Partidos de un día: consulta de bk_games por `timestamp` (un rango, sin
 *   índice compuesto). Se escucha en vivo y se guarda (services/docCache) para
 *   pintar al instante al volver a ese día o al abrir la app.
 * · Calendario de la temporada: un solo documento de bk_season_index por liga
 *   (la NBA completa pesa unos 68 KB). De ahí salen la cuenta de la tira de
 *   días, el último y el próximo día con partidos. Se guarda 10 minutos.
 *
 * Ver docs/NBA_SERVIDOR.md.
 */

import {
  collection, getCountFromServer, onSnapshot, query, where, type Unsubscribe,
} from 'firebase/firestore';
import { fetchDoc, isLiveFresh, peekCache, putCache, readDoc, seedCache } from '../docCache';
import { db } from '../firebase';
import { localDayRange } from '../football/base';
import {
  BK_COL, BK_LEAGUES, bkSeasonKey, readIndexGame,
  type BkGameDoc, type BkIndexGameRow, type BkSeasonIndexDoc, type BkTeamRef,
} from './types';

/** Las ligas que la app muestra, en el orden de las secciones del inicio. */
export const BK_LEAGUE_ORDER: string[] = [BK_LEAGUES.nba.id, BK_LEAGUES.nbaCup.id, BK_LEAGUES.lnbp.id];
const KNOWN = new Set(BK_LEAGUE_ORDER);

const pad = (n: number) => String(n).padStart(2, '0');

/** Día local de un partido, «AAAA-MM-DD». */
export function bkLocalDay(timestampSec: number): string {
  const d = new Date(timestampSec * 1000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Hora local de inicio, «HH:MM» (formatMatchTime la pasa a 12 h si toca). */
export function bkLocalTime(timestampSec: number): string {
  const d = new Date(timestampSec * 1000);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Temporadas en curso (o la última) de cada liga, con la etiqueta del
 * proveedor: NBA «2026-2027» desde agosto, NBA Cup «2026» (noviembre y
 * diciembre de esa misma temporada) y LNBP con el año en que se juega
 * («2026-2027» es la de julio a noviembre de 2026).
 */
export function bkCurrentSeasons(now = new Date()): Array<{ leagueId: string; season: string }> {
  const y = now.getFullYear();
  const start = now.getMonth() >= 7 ? y : y - 1; // la NBA arranca en octubre
  return [
    { leagueId: BK_LEAGUES.nba.id, season: `${start}-${start + 1}` },
    { leagueId: BK_LEAGUES.nbaCup.id, season: String(start) },
    { leagueId: BK_LEAGUES.lnbp.id, season: `${y}-${y + 1}` },
  ];
}

// ── Partidos de un día ───────────────────────────────────────────────────────

const dayKey = (localDate: string) => `bk:day:${localDate}`;
const gamePath = (id: string | number) => `${BK_COL.games}/${id}`;

/** Regla del vivo: un partido en vivo guardado hace rato se muestra como antes de empezar (equipos y hora). */
export function calmBkGame(g: BkGameDoc): BkGameDoc {
  if (g.status !== 'live' && g.status !== 'interrupted') return g;
  return {
    ...g, status: 'scheduled', statusShort: 'NS', homeScore: null, awayScore: null,
    homeQuarters: [], awayQuarters: [], period: null, clockMinute: null,
  };
}

/** Lo último que se vio de ese día (para pintar mientras llega lo vivo). */
export function cachedBkDay(localDate: string): BkGameDoc[] | undefined {
  const hit = peekCache<BkGameDoc[]>(dayKey(localDate));
  if (!hit) return undefined;
  // Cada partido queda a mano para que su pantalla abra al instante.
  for (const g of hit.data) seedCache(gamePath(g.id), g, hit.at);
  return isLiveFresh(hit.at) ? hit.data : hit.data.map(calmBkGame);
}

/** Lo último que se vio de un partido (de su pantalla o de la lista del día), sin leer nada. */
export function cachedBkGame(gameId: string | number): { game: BkGameDoc | null; stale: boolean } | undefined {
  const hit = peekCache<BkGameDoc | null>(gamePath(gameId));
  if (!hit) return undefined;
  const stale = !!hit.data && !isLiveFresh(hit.at) && calmBkGame(hit.data) !== hit.data;
  return { game: hit.data && stale ? calmBkGame(hit.data) : hit.data, stale };
}

function dayQuery(localDate: string) {
  const { start, end } = localDayRange(localDate);
  return query(collection(db, BK_COL.games), where('timestamp', '>=', start), where('timestamp', '<', end));
}

function onlyKnown(list: BkGameDoc[]): BkGameDoc[] {
  return list.filter(g => KNOWN.has(String(g.leagueId))).sort((a, b) => a.timestamp - b.timestamp);
}

/** Los partidos de un día local, en vivo (marcador y estado al momento). */
export function subscribeBkGamesByDay(
  localDate: string,
  onChange: (games: BkGameDoc[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    dayQuery(localDate),
    snap => {
      // Sin red y sin nada guardado, Firestore entrega un día vacío desde su
      // caché: no se toma por «no hay partidos» si ya se había visto algo.
      // Se entrega lo ya visto: si no, quien espera la primera lectura se quedaría cargando.
      if (snap.empty && snap.metadata.fromCache) {
        const seen = cachedBkDay(localDate);
        if (seen) { onChange(seen); return; }
      }
      const games = onlyKnown(snap.docs.map(d => d.data() as BkGameDoc));
      putCache(dayKey(localDate), games);
      const now = Date.now();
      for (const g of games) seedCache(gamePath(g.id), g, now);
      onChange(games);
    },
    err => onError?.(err),
  );
}

/** Cuántos partidos hay hoy (una lectura agregada, sin bajar los partidos). */
export async function countBkGamesByDay(localDate: string): Promise<number> {
  const snap = await getCountFromServer(dayQuery(localDate));
  return snap.data().count;
}

/** Un partido. */
export function getBkGame(gameId: string | number): Promise<BkGameDoc | null> {
  return fetchDoc<BkGameDoc>(gamePath(gameId));
}

// ── Calendario de la temporada ───────────────────────────────────────────────

export interface BkSeasonIndex {
  leagueId: string;
  season: string;
  games: BkIndexGameRow[];
  teams: Record<string, BkTeamRef>;
}

const INDEX_TTL_MS = 10 * 60 * 1000;
/** El calendario ya armado de cada temporada, con la hora del documento del que salió. */
const built = new Map<string, { at: number; value: BkSeasonIndex | null }>();

/** Lo que ya está guardado de una temporada, sin leer nada (`undefined`: nunca se leyó). */
function cachedBkSeasonIndex(leagueId: string, season: string): BkSeasonIndex | null | undefined {
  const key = bkSeasonKey(leagueId, season);
  const hit = peekCache<BkSeasonIndexDoc | null>(`${BK_COL.seasonIndex}/${key}`);
  if (!hit) return undefined;
  const have = built.get(key);
  if (have && have.at === hit.at) return have.value;
  const raw = hit.data;
  const value: BkSeasonIndex | null = raw
    ? { leagueId, season, games: (raw.games ?? []).map(readIndexGame), teams: raw.teams ?? {} }
    : null;
  built.set(key, { at: hit.at, value });
  return value;
}

/** El calendario de una temporada (null si el servidor no lo tiene). */
export function getBkSeasonIndex(leagueId: string, season: string): Promise<BkSeasonIndex | null> {
  return readDoc<BkSeasonIndexDoc>(`${BK_COL.seasonIndex}/${bkSeasonKey(leagueId, season)}`, INDEX_TTL_MS)
    .then(() => cachedBkSeasonIndex(leagueId, season) ?? null);
}

/** Los calendarios en curso que ya están guardados, sin leer nada (`null`: falta alguno por leer). */
export function cachedBkCurrentIndexes(now = new Date()): BkSeasonIndex[] | null {
  const list = bkCurrentSeasons(now).map(s => cachedBkSeasonIndex(s.leagueId, s.season));
  return list.some(x => x === undefined) ? null : list.filter((x): x is BkSeasonIndex => !!x);
}

/** Los calendarios de las temporadas en curso de todas las ligas. */
export async function getBkCurrentIndexes(now = new Date()): Promise<BkSeasonIndex[]> {
  const list = await Promise.all(bkCurrentSeasons(now).map(s => getBkSeasonIndex(s.leagueId, s.season)));
  return list.filter((x): x is BkSeasonIndex => !!x);
}

/** Partidos por día local, de uno o más calendarios. */
export function bkDayCounts(indexes: BkSeasonIndex[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const ix of indexes) {
    for (const g of ix.games) {
      if (g.statusShort === 'CANC') continue;
      const k = bkLocalDay(g.timestamp);
      out[k] = (out[k] ?? 0) + 1;
    }
  }
  return out;
}

/** El último día con partidos antes del elegido y el próximo después. */
export function bkJumpDays(counts: Record<string, number>, localDate: string): { prev: string | null; next: string | null } {
  let prev: string | null = null;
  let next: string | null = null;
  for (const k of Object.keys(counts)) {
    if (!counts[k]) continue;
    if (k < localDate && (!prev || k > prev)) prev = k;
    if (k > localDate && (!next || k < next)) next = k;
  }
  return { prev, next };
}
