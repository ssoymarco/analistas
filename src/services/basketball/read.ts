/**
 * services/basketball/read.ts
 *
 * Lecturas de básquetbol de la app v2. Todo sale de Firestore (colecciones
 * bk_*, que escribe el servidor): la app nunca le pide nada al proveedor.
 *
 * · Partidos de un día: consulta de bk_games por `timestamp` (un rango, sin
 *   índice compuesto). Se escucha en vivo y se guarda en memoria para pintar
 *   al instante al volver a ese día.
 * · Calendario de la temporada: un solo documento de bk_season_index por liga
 *   (la NBA completa pesa unos 68 KB). De ahí salen la cuenta de la tira de
 *   días, el último y el próximo día con partidos. Se guarda 10 minutos.
 *
 * Ver docs/NBA_SERVIDOR.md.
 */

import {
  collection, doc, getCountFromServer, getDoc, onSnapshot, query, where, type Unsubscribe,
} from 'firebase/firestore';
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

const dayCache = new Map<string, BkGameDoc[]>();

/** Lo último que se vio de ese día (para pintar mientras llega lo vivo). */
export function cachedBkDay(localDate: string): BkGameDoc[] | undefined {
  return dayCache.get(localDate);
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
      if (snap.empty && snap.metadata.fromCache && dayCache.has(localDate)) { onChange(dayCache.get(localDate)!); return; }
      const games = onlyKnown(snap.docs.map(d => d.data() as BkGameDoc));
      dayCache.set(localDate, games);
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
export async function getBkGame(gameId: string | number): Promise<BkGameDoc | null> {
  const snap = await getDoc(doc(db, BK_COL.games, String(gameId)));
  return snap.exists() ? (snap.data() as BkGameDoc) : null;
}

/** Un partido, en vivo. */
export function subscribeBkGame(gameId: string | number, onChange: (g: BkGameDoc | null) => void): Unsubscribe {
  return onSnapshot(
    doc(db, BK_COL.games, String(gameId)),
    s => onChange(s.exists() ? (s.data() as BkGameDoc) : null),
    () => {},
  );
}

// ── Calendario de la temporada ───────────────────────────────────────────────

export interface BkSeasonIndex {
  leagueId: string;
  season: string;
  games: BkIndexGameRow[];
  teams: Record<string, BkTeamRef>;
}

const INDEX_TTL_MS = 10 * 60 * 1000;
const indexCache = new Map<string, { at: number; value: BkSeasonIndex | null }>();
const indexInFlight = new Map<string, Promise<BkSeasonIndex | null>>();

/** El calendario de una temporada (null si el servidor no lo tiene). */
export function getBkSeasonIndex(leagueId: string, season: string): Promise<BkSeasonIndex | null> {
  const key = bkSeasonKey(leagueId, season);
  const hit = indexCache.get(key);
  if (hit && Date.now() - hit.at < INDEX_TTL_MS) return Promise.resolve(hit.value);
  const pending = indexInFlight.get(key);
  if (pending) return pending;
  const p = getDoc(doc(db, BK_COL.seasonIndex, key))
    .then(snap => {
      const raw = snap.exists() ? (snap.data() as BkSeasonIndexDoc) : null;
      const value: BkSeasonIndex | null = raw
        ? { leagueId, season, games: (raw.games ?? []).map(readIndexGame), teams: raw.teams ?? {} }
        : null;
      indexCache.set(key, { at: Date.now(), value });
      return value;
    })
    .catch(() => hit?.value ?? null)
    .finally(() => indexInFlight.delete(key));
  indexInFlight.set(key, p);
  return p;
}

/** Lo que ya está guardado, sin leer nada. */
export function cachedBkSeasonIndex(leagueId: string, season: string): BkSeasonIndex | null | undefined {
  return indexCache.get(bkSeasonKey(leagueId, season))?.value;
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
