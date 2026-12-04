// Lecturas de Firestore de los perfiles de básquetbol (equipo, liga y jugador).
// Todo sale de las colecciones `bk_*` que escribe el servidor (docs/NBA_SERVIDOR.md):
// la app nunca le pide nada al proveedor. Lo que el servidor guarda a pedido
// (plantel con posiciones y temporadas pasadas) se pide a la función `bkOnDemand`
// y después se vuelve a leer el documento.
//
// Las lecturas se guardan unos minutos en memoria: volver al mismo perfil, o pasar
// de una pestaña a otra, no vuelve a leer. Las pantallas solo importan de aquí.
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import app, { db } from '../../../services/firebase';
import { bkCurrentSeasons, getBkSeasonIndex, type BkSeasonIndex } from '../../../services/basketball/read';
import {
  BK_COL, BK_LEAGUES, bkSeasonKey, readIndexGame,
  type BkGameDoc, type BkLeadersDoc, type BkPlayerSeasonDoc, type BkSeasonIndexDoc,
  type BkStandingsDoc, type BkTeamDoc, type BkTeamSeasonDoc,
} from '../../../services/basketball/types';

export type { BkSeasonIndex };

const REGION = 'us-central1';
const CALL_TIMEOUT_MS = 25_000;
/** Cuánto vale una lectura guardada en memoria. */
const MEM_MS = 5 * 60_000;
/** El plantel guardado vale 7 días (lo mismo que en el servidor). */
const TEAM_TTL_MS = 7 * 86_400_000;

const mem = new Map<string, { at: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

/** Una lectura (o consulta) guardada en memoria por `key`. */
function cached<T>(key: string, load: () => Promise<T>, maxAgeMs = MEM_MS): Promise<T> {
  const hit = mem.get(key);
  if (hit && Date.now() - hit.at < maxAgeMs) return Promise.resolve(hit.data as T);
  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;
  const p = load()
    .then(data => { mem.set(key, { at: Date.now(), data }); return data; })
    .catch(err => { if (hit) return hit.data as T; throw err; })
    .finally(() => { inflight.delete(key); });
  inflight.set(key, p);
  return p;
}

async function readDoc<T>(path: string): Promise<T | null> {
  const snap = await getDoc(doc(db, path));
  return snap.exists() ? (snap.data() as T) : null;
}

const readCached = <T>(path: string, maxAgeMs = MEM_MS) =>
  cached<T | null>(path, () => readDoc<T>(path).catch(() => null), maxAgeMs);

type OnDemand =
  | { kind: 'team'; teamId: string }
  | { kind: 'season'; leagueId: string; season: string };

async function callOnDemand(req: OnDemand): Promise<boolean> {
  try {
    const fn = httpsCallable<OnDemand, { ok: boolean }>(getFunctions(app, REGION), 'bkOnDemand', { timeout: CALL_TIMEOUT_MS });
    return !!(await fn(req)).data?.ok;
  } catch {
    return false;
  }
}

// ── Temporadas ───────────────────────────────────────────────────────────────

/** La temporada en curso (o la última) de una liga, con la etiqueta del proveedor. */
export function currentSeason(leagueId: string): string {
  return bkCurrentSeasons().find(x => x.leagueId === leagueId)?.season ?? '';
}

/** «2026-2027» → «2026-27». */
export function shortSeason(season: string): string {
  return season.replace(/^(\d{4})-\d{2}(\d{2})$/, '$1-$2');
}

/** «2026-2027» → «2026/27» (la pastilla del encabezado, como en fútbol). */
export function slashSeason(season: string): string {
  return season.replace(/^(\d{4})-\d{2}(\d{2})$/, '$1/$2');
}

/**
 * Temporadas anteriores que se pueden abrir desde el perfil de la NBA: las mismas
 * que tiene el prototipo (2008-09 a la anterior a la actual). El servidor las trae
 * a pedido la primera vez que alguien elige una (3 consultas, una sola vez).
 */
export function pastSeasons(leagueId: string): string[] {
  if (leagueId !== BK_LEAGUES.nba.id) return [];
  const cur = currentSeason(leagueId);
  const start = parseInt(cur, 10);
  if (!start) return [];
  const out: string[] = [];
  for (let y = start - 1; y >= 2008; y--) out.push(`${y}-${y + 1}`);
  return out;
}

// ── Documentos de una temporada ──────────────────────────────────────────────

export function getStandings(leagueId: string, season: string): Promise<BkStandingsDoc | null> {
  return readCached<BkStandingsDoc>(`${BK_COL.standings}/${bkSeasonKey(leagueId, season)}`);
}

export function getIndex(leagueId: string, season: string): Promise<BkSeasonIndex | null> {
  return getBkSeasonIndex(leagueId, season);
}

export function getLeaders(leagueId: string, season: string): Promise<BkLeadersDoc | null> {
  return readCached<BkLeadersDoc>(`${BK_COL.leaders}/${bkSeasonKey(leagueId, season)}`);
}

export function getPlayerSeason(playerId: string, leagueId: string, season: string): Promise<BkPlayerSeasonDoc | null> {
  return readCached<BkPlayerSeasonDoc>(`${BK_COL.playerSeasons}/${playerId}_${bkSeasonKey(leagueId, season)}`);
}

/** El registro de los jugadores que jugaron su último partido con este equipo. */
export function getTeamPlayers(teamId: string, leagueId: string, season: string): Promise<BkPlayerSeasonDoc[]> {
  const key = bkSeasonKey(leagueId, season);
  return cached(`q:players:${teamId}_${key}`, async () => {
    const snap = await getDocs(query(collection(db, BK_COL.playerSeasons), where('seasonKey', '==', key), where('teamId', '==', teamId)));
    return snap.docs.map(d => d.data() as BkPlayerSeasonDoc);
  });
}

/** Las estadísticas de partido de todos los equipos de la liga (para el lugar de cada promedio). */
export function getAllTeamSeasons(leagueId: string, season: string): Promise<BkTeamSeasonDoc[]> {
  const key = bkSeasonKey(leagueId, season);
  return cached(`q:teams:${key}`, async () => {
    const snap = await getDocs(query(collection(db, BK_COL.teamSeasons), where('seasonKey', '==', key)));
    return snap.docs.map(d => d.data() as BkTeamSeasonDoc);
  });
}

/** Los partidos de un equipo en la temporada (cuartos y arena). */
export function getTeamGames(teamId: string, leagueId: string, season: string): Promise<BkGameDoc[]> {
  return cached(`q:games:${teamId}_${bkSeasonKey(leagueId, season)}`, async () => {
    const col = collection(db, BK_COL.games);
    const side = (f: string) =>
      getDocs(query(col, where('leagueId', '==', leagueId), where('season', '==', season), where(f, '==', teamId)));
    const [h, a] = await Promise.all([side('homeTeam.id'), side('awayTeam.id')]);
    return [...h.docs, ...a.docs].map(d => d.data() as BkGameDoc).sort((x, y) => x.timestamp - y.timestamp);
  });
}

/** Plantel con posición y país (lo guarda el servidor a pedido, vale 7 días). */
export function getTeamRoster(teamId: string): Promise<BkTeamDoc | null> {
  const path = `${BK_COL.teams}/${teamId}`;
  return cached(path, async () => {
    const have = await readDoc<BkTeamDoc>(path).catch(() => null);
    if (have && Date.now() - (have.fetchedAt ?? 0) < TEAM_TTL_MS) return have;
    if (!(await callOnDemand({ kind: 'team', teamId }))) return have;
    return (await readDoc<BkTeamDoc>(path).catch(() => null)) ?? have;
  });
}

export interface BkPastSeason {
  index: BkSeasonIndex;
  standings: BkStandingsDoc | null;
}

/** Una temporada pasada (calendario y tabla). La primera vez el servidor la trae a pedido. */
export function getPastSeason(leagueId: string, season: string): Promise<BkPastSeason | null> {
  const key = bkSeasonKey(leagueId, season);
  return cached(`past:${key}`, async () => {
    const read = async (): Promise<BkPastSeason | null> => {
      const [ix, st] = await Promise.all([
        readDoc<BkSeasonIndexDoc>(`${BK_COL.seasonIndex}/${key}`).catch(() => null),
        readDoc<BkStandingsDoc>(`${BK_COL.standings}/${key}`).catch(() => null),
      ]);
      if (!ix || !(ix.games ?? []).length) return null;
      return { index: { leagueId, season, games: ix.games.map(readIndexGame), teams: ix.teams ?? {} }, standings: st };
    };
    const have = await read();
    if (have) return have;
    if (!(await callOnDemand({ kind: 'season', leagueId, season }))) throw new Error('season');
    const got = await read();
    if (!got) throw new Error('season');
    return got;
  }, 60 * 60_000);
}

/**
 * La liga de un equipo: la NBA si está en su tabla, si no la LNBP. Sin tabla (fuera
 * de temporada) se busca en el calendario.
 */
export function findTeamLeague(teamId: string): Promise<{ leagueId: string; season: string } | null> {
  return cached(`league:${teamId}`, async () => {
    for (const leagueId of [BK_LEAGUES.nba.id, BK_LEAGUES.lnbp.id]) {
      const season = currentSeason(leagueId);
      const st = await getStandings(leagueId, season);
      if (st?.groups.some(g => g.rows.some(r => r.teamId === teamId))) return { leagueId, season };
    }
    for (const leagueId of [BK_LEAGUES.nba.id, BK_LEAGUES.lnbp.id]) {
      const season = currentSeason(leagueId);
      const ix = await getIndex(leagueId, season);
      if (ix?.teams[teamId]) return { leagueId, season };
    }
    return null;
  });
}

/** La liga y el registro de un jugador en la temporada en curso (NBA primero, luego LNBP). */
export function findPlayerSeason(playerId: string, leagueId?: string): Promise<BkPlayerSeasonDoc | null> {
  return cached(`player:${playerId}:${leagueId ?? ''}`, async () => {
    const leagues = leagueId ? [leagueId] : [BK_LEAGUES.nba.id, BK_LEAGUES.lnbp.id];
    for (const id of leagues) {
      const doc = await getPlayerSeason(playerId, id, currentSeason(id));
      if (doc && Object.keys(doc.games ?? {}).length) return doc;
    }
    return null;
  });
}

/** Las tres temporadas anteriores del jugador que el servidor tenga guardadas. */
export async function getPlayerHistory(playerId: string, leagueId: string, season: string): Promise<BkPlayerSeasonDoc[]> {
  const start = parseInt(season, 10);
  if (!start) return [];
  const prev = [1, 2, 3].map(n => `${start - n}-${start - n + 1}`);
  const docs = await Promise.all(prev.map(s => getPlayerSeason(playerId, leagueId, s)));
  return docs.filter((d): d is BkPlayerSeasonDoc => !!d && Object.keys(d.games ?? {}).length > 0);
}
