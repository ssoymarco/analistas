/**
 * services/nfl/read.ts
 *
 * Lecturas de la NFL de la app v2. Todo sale de Firestore (colecciones nfl_*,
 * que escribe el servidor): la app nunca le pide nada al proveedor.
 *
 * · Calendario de la temporada: un solo documento de nfl_season_index (las
 *   semanas y todos los partidos, compactos). De ahí salen la tira de semanas
 *   con su cuenta, la semana en curso, «Descansan» y la cuenta de Favoritos.
 *   Se guarda 10 minutos.
 * · Partidos de una semana o de un día: consulta de nfl_games por `timestamp`
 *   (un rango, sin índice compuesto). Se escuchan en vivo y se guardan
 *   (services/docCache) para pintar al instante al volver o al abrir la app.
 *
 * Ver docs/NFL_SERVIDOR.md.
 */

import { collection, onSnapshot, query, where, type Unsubscribe } from 'firebase/firestore';
import { fetchDoc, isLiveFresh, peekCache, putCache, readDoc, seedCache } from '../docCache';
import { db } from '../firebase';
import { localDayRange } from '../football/base';
import {
  NFL_COL, readIndexGame, readRound,
  type NflGameDoc, type NflIndexGameRow, type NflIndexTeam, type NflRoundRow, type NflSeasonIndexDoc,
} from './types';

const pad = (n: number) => String(n).padStart(2, '0');

/** Día local de un partido, «AAAA-MM-DD». */
export function nflLocalDay(timestampSec: number): string {
  const d = new Date(timestampSec * 1000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Hora local de la patada inicial, «HH:MM» (formatMatchTime la pasa a 12 h si toca). */
export function nflLocalTime(timestampSec: number): string {
  const d = new Date(timestampSec * 1000);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Temporada en curso: la NFL arranca en agosto (Salón de la Fama) y termina en
 * febrero con el Super Bowl, que sigue siendo de la temporada anterior. De
 * marzo a julio se ve la última temporada jugada.
 */
export function nflCurrentSeason(now = new Date()): string {
  const y = now.getFullYear();
  return String(now.getMonth() >= 6 ? y : y - 1);
}

/** Estados del proveedor con el partido en juego (cuartos, descanso y tiempo extra). */
const LIVE_SHORT = new Set(['Q1', 'Q2', 'Q3', 'Q4', 'OT', 'HT']);

/** En juego según el código del proveedor (lo usa el calendario, que no trae `status`). */
export function nflShortIsLive(statusShort: string): boolean {
  return LIVE_SHORT.has(statusShort);
}

// ── Calendario de la temporada ───────────────────────────────────────────────

export interface NflWeek extends NflRoundRow {
  /** Posición en `rounds` (la `r` de cada partido del calendario). */
  index: number;
  /** Partidos de la semana, por hora. */
  games: NflIndexGameRow[];
}

export interface NflSeasonIndex {
  season: string;
  /** Solo las semanas con partidos, en orden. */
  weeks: NflWeek[];
  games: NflIndexGameRow[];
  teams: Record<string, NflIndexTeam>;
}

const INDEX_TTL_MS = 10 * 60 * 1000;
/** El calendario ya armado de cada temporada, con la hora del documento del que salió. */
const built = new Map<string, { at: number; value: NflSeasonIndex | null }>();

function buildIndex(season: string, raw: NflSeasonIndexDoc): NflSeasonIndex {
  const games = (raw.games ?? []).map(readIndexGame).sort((a, b) => a.timestamp - b.timestamp || Number(a.id) - Number(b.id));
  const weeks: NflWeek[] = (raw.rounds ?? []).map((r, index) => ({ ...readRound(r), index, games: [] }));
  for (const g of games) weeks[g.round]?.games.push(g);
  return { season, weeks: weeks.filter(w => w.games.length), games, teams: raw.teams ?? {} };
}

/** Lo que ya está guardado, sin leer nada. */
export function cachedNflSeasonIndex(season: string): NflSeasonIndex | null | undefined {
  const hit = peekCache<NflSeasonIndexDoc | null>(`${NFL_COL.seasonIndex}/${season}`);
  if (!hit) return undefined;
  const have = built.get(season);
  if (have && have.at === hit.at) return have.value;
  const value = hit.data ? buildIndex(season, hit.data) : null;
  built.set(season, { at: hit.at, value });
  return value;
}

/** El calendario de una temporada (null si el servidor no lo tiene). */
export function getNflSeasonIndex(season: string): Promise<NflSeasonIndex | null> {
  return readDoc<NflSeasonIndexDoc>(`${NFL_COL.seasonIndex}/${season}`, INDEX_TTL_MS)
    .then(() => cachedNflSeasonIndex(season) ?? null);
}

/**
 * El calendario de la temporada en curso; si el servidor aún no la tiene
 * (antes del Salón de la Fama), el de la anterior.
 */
export async function getNflCurrentIndex(now = new Date()): Promise<NflSeasonIndex | null> {
  const season = nflCurrentSeason(now);
  const ix = await getNflSeasonIndex(season);
  return ix ?? getNflSeasonIndex(String(Number(season) - 1));
}

/** Lo que ya está guardado de la temporada en curso, sin leer nada. */
export function cachedNflCurrentIndex(now = new Date()): NflSeasonIndex | null | undefined {
  const season = nflCurrentSeason(now);
  const ix = cachedNflSeasonIndex(season);
  return ix === null ? cachedNflSeasonIndex(String(Number(season) - 1)) : ix;
}

/**
 * La semana en curso (`curWeek` del prototipo): la primera cuyo último partido
 * empezó hace menos de 30 horas; pasada la temporada, la última.
 */
export function nflCurrentWeek(ix: NflSeasonIndex, nowSec = Date.now() / 1000): NflWeek | null {
  if (!ix.weeks.length) return null;
  return ix.weeks.find(w => w.games[w.games.length - 1].timestamp + 30 * 3600 > nowSec) ?? ix.weeks[ix.weeks.length - 1];
}

// ── Partidos en vivo: una semana o un día ────────────────────────────────────

const gamePath = (id: string | number) => `${NFL_COL.games}/${id}`;

/** Regla del vivo: un partido en vivo guardado hace rato se muestra como antes de empezar (equipos y hora). */
function calm(g: NflGameDoc): NflGameDoc {
  if (g.status !== 'live' && g.status !== 'interrupted') return g;
  return {
    ...g, status: 'scheduled', statusShort: 'NS', homeScore: null, awayScore: null,
    homeQuarters: [], awayQuarters: [], quarter: null, clock: null,
  };
}

/** Lo último que se vio de un rango, con cada partido a mano para que su pantalla abra al instante. */
function cachedRange(key: string): NflGameDoc[] | undefined {
  const hit = peekCache<NflGameDoc[]>(key);
  if (!hit) return undefined;
  for (const g of hit.data) seedCache(gamePath(g.id), g, hit.at);
  return isLiveFresh(hit.at) ? hit.data : hit.data.map(calm);
}

/** Lo último que se vio de un partido (de su pantalla o de una lista), sin leer nada. */
export function cachedNflGame(gameId: string | number): { game: NflGameDoc | null; stale: boolean } | undefined {
  const hit = peekCache<NflGameDoc | null>(gamePath(gameId));
  if (!hit) return undefined;
  const stale = !!hit.data && !isLiveFresh(hit.at) && calm(hit.data) !== hit.data;
  return { game: hit.data && stale ? calm(hit.data) : hit.data, stale };
}

function subscribeRange(
  key: string,
  start: number,
  end: number,
  keep: (g: NflGameDoc) => boolean,
  onChange: (games: NflGameDoc[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, NFL_COL.games), where('timestamp', '>=', start), where('timestamp', '<', end));
  return onSnapshot(
    q,
    snap => {
      // Sin red y sin nada guardado, Firestore entrega un rango vacío desde su
      // caché: no se toma por «no hay partidos» si ya se había visto algo.
      // Se entrega lo ya visto: si no, quien espera la primera lectura se quedaría cargando.
      if (snap.empty && snap.metadata.fromCache) {
        const seen = cachedRange(key);
        if (seen) { onChange(seen); return; }
      }
      const games = snap.docs.map(d => d.data() as NflGameDoc).filter(keep)
        .sort((a, b) => a.timestamp - b.timestamp || Number(a.id) - Number(b.id));
      putCache(key, games);
      const now = Date.now();
      for (const g of games) seedCache(gamePath(g.id), g, now);
      onChange(games);
    },
    err => onError?.(err),
  );
}

const weekKey = (season: string, round: string) => `nfl:w:${season}:${round}`;

/** Lo último que se vio de una semana (para pintar mientras llega lo vivo). */
export function cachedNflWeek(season: string, round: string): NflGameDoc[] | undefined {
  return cachedRange(weekKey(season, round));
}

/**
 * Los partidos de una semana, en vivo. El rango va de la primera a la última
 * patada inicial que da el calendario (con un día de margen por si el
 * servidor movió un partido) y se queda solo con los de esa semana.
 */
export function subscribeNflWeek(
  season: string,
  week: NflWeek,
  onChange: (games: NflGameDoc[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const first = week.games[0]?.timestamp ?? 0;
  const last = week.games[week.games.length - 1]?.timestamp ?? 0;
  return subscribeRange(
    weekKey(season, week.key), first - 86400, last + 86400,
    g => String(g.season) === season && g.round === week.key,
    onChange, onError,
  );
}

const dayKey = (localDate: string) => `nfl:d:${localDate}`;

/** Los partidos de un día local, en vivo (para Favoritos). */
export function subscribeNflGamesByDay(
  localDate: string,
  onChange: (games: NflGameDoc[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const { start, end } = localDayRange(localDate);
  return subscribeRange(dayKey(localDate), start, end, () => true, onChange, onError);
}

/** Un partido. */
export function getNflGame(gameId: string | number): Promise<NflGameDoc | null> {
  return fetchDoc<NflGameDoc>(gamePath(gameId));
}
