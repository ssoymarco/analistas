// Lecturas de Firestore de los perfiles de la NFL (equipo, liga y jugador). Todo
// sale de las colecciones `nfl_*` que escribe el servidor (docs/NFL_SERVIDOR.md):
// la app nunca le pide nada al proveedor. Lo que el servidor guarda a pedido
// (plantel con organigrama y reporte de lesiones, la ficha de un jugador fuera
// de los planteles y una temporada anterior) se pide a la función `nflOnDemand`
// y después se vuelve a leer el documento.
//
// Las lecturas se guardan unos minutos en memoria: volver al mismo perfil, o
// pasar de una pestaña a otra, no vuelve a leer. Las pantallas solo leen de aquí.
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import app, { db } from '../../../services/firebase';
import { getNflCurrentIndex, type NflSeasonIndex, type NflWeek } from '../../../services/nfl/read';
import {
  NFL_COL, readIndexGame, readRound, type NflSeasonIndexDoc,
  type NflInjuriesDoc, type NflLeadersDoc, type NflPlayerDoc, type NflPlayerSeasonDoc,
  type NflStandingsDoc, type NflTeamDoc, type NflTeamStatsDoc,
} from '../../../services/nfl/types';

export type { NflSeasonIndex };

const REGION = 'us-central1';
const CALL_TIMEOUT_MS = 25_000;
/** Cuánto vale una lectura guardada en memoria. */
const MEM_MS = 5 * 60_000;
/** El plantel y el reporte de lesiones guardados valen un día (lo mismo que en el servidor). */
const TEAM_TTL_MS = 24 * 3600_000;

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
  | { kind: 'player'; playerId: string }
  | { kind: 'season'; season: string };

/** Pide algo al servidor; verdadero si lo guardó (o ya lo tenía). */
async function callOnDemand(req: OnDemand): Promise<boolean> {
  try {
    const fn = httpsCallable<OnDemand, { ok: boolean; source?: string }>(getFunctions(app, REGION), 'nflOnDemand', { timeout: CALL_TIMEOUT_MS });
    return !!(await fn(req)).data?.ok;
  } catch {
    return false;
  }
}

// ── Temporada en curso ───────────────────────────────────────────────────────

/** El calendario de la temporada en curso (semanas, partidos, equipos con su estadio). */
export function getIndex(): Promise<NflSeasonIndex | null> {
  return getNflCurrentIndex();
}

export function getStandings(season: string): Promise<NflStandingsDoc | null> {
  return readCached<NflStandingsDoc>(`${NFL_COL.standings}/${season}`);
}

/** Totales de temporada regular de los 32 y su lugar en cada cifra (la `TS` del prototipo). */
export function getTeamStats(season: string): Promise<NflTeamStatsDoc | null> {
  return readCached<NflTeamStatsDoc>(`${NFL_COL.teamStats}/${season}`);
}

export function getLeaders(season: string): Promise<NflLeadersDoc | null> {
  return readCached<NflLeadersDoc>(`${NFL_COL.leaders}/${season}`);
}

/** Temporadas anteriores que se pueden abrir desde el perfil de la liga (las del prototipo: desde 2010). */
export function pastSeasons(current: string): string[] {
  const out: string[] = [];
  for (let y = Number(current) - 1; y >= 2010; y--) out.push(String(y));
  return out;
}

// ── Jugadores ────────────────────────────────────────────────────────────────

export function getPlayerSeason(playerId: string, season: string): Promise<NflPlayerSeasonDoc | null> {
  return readCached<NflPlayerSeasonDoc>(`${NFL_COL.playerSeasons}/${playerId}_${season}`);
}

/** Los jugadores cuyo último equipo de la temporada es este (los `N.P` con `t` del prototipo). */
export function getTeamPlayers(teamId: string, season: string): Promise<NflPlayerSeasonDoc[]> {
  return cached(`tp:${teamId}:${season}`, async () => {
    const snap = await getDocs(query(collection(db, NFL_COL.playerSeasons), where('season', '==', season), where('teamId', '==', teamId)));
    return snap.docs.map(d => d.data() as NflPlayerSeasonDoc);
  });
}

/** Ficha de un jugador; si no está en los planteles, el servidor la guarda a pedido (una vez). */
export function getPlayer(playerId: string): Promise<NflPlayerDoc | null> {
  const path = `${NFL_COL.players}/${playerId}`;
  return cached(`pl:${playerId}`, async () => {
    const have = await readDoc<NflPlayerDoc>(path).catch(() => null);
    if (have) return have;
    if (!(await callOnDemand({ kind: 'player', playerId }))) return null;
    return readDoc<NflPlayerDoc>(path).catch(() => null);
  });
}

/** Fichas de varios jugadores (nombre y foto de los líderes). */
export async function getPlayers(ids: string[]): Promise<Record<string, NflPlayerDoc>> {
  const docs = await Promise.all(ids.map(id => readCached<NflPlayerDoc>(`${NFL_COL.players}/${id}`)));
  const out: Record<string, NflPlayerDoc> = {};
  docs.forEach((d, i) => { if (d) out[ids[i]] = d; });
  return out;
}

/** Las tres temporadas anteriores del jugador (solo totales del proveedor: la Trayectoria). */
export async function getPlayerHistory(playerId: string, season: string): Promise<NflPlayerSeasonDoc[]> {
  const ys = [1, 2, 3].map(n => String(Number(season) - n));
  const docs = await Promise.all(ys.map(y => getPlayerSeason(playerId, y)));
  return docs.filter((d): d is NflPlayerSeasonDoc => !!d);
}

// ── Equipos ──────────────────────────────────────────────────────────────────

/**
 * Plantel con organigrama y reporte de lesiones de un equipo. Si el plantel no
 * está o tiene más de un día, se pide a `nflOnDemand` (que guarda los dos) y se
 * vuelven a leer. Si la función no responde queda la copia vieja.
 */
export function getTeamDoc(teamId: string): Promise<{ team: NflTeamDoc | null; injuries: NflInjuriesDoc | null }> {
  const tPath = `${NFL_COL.teams}/${teamId}`;
  const iPath = `${NFL_COL.injuries}/${teamId}`;
  return cached(`td:${teamId}`, async () => {
    let team = await readDoc<NflTeamDoc>(tPath).catch(() => null);
    if (!team || Date.now() - (team.rosterFetchedAt ?? 0) > TEAM_TTL_MS) {
      if (await callOnDemand({ kind: 'team', teamId })) team = (await readDoc<NflTeamDoc>(tPath).catch(() => null)) ?? team;
    }
    const injuries = await readDoc<NflInjuriesDoc>(iPath).catch(() => null);
    return { team, injuries };
  });
}

/** Solo el reporte de lesiones (perfil del jugador). */
export function getInjuries(teamId: string): Promise<NflInjuriesDoc | null> {
  return readCached<NflInjuriesDoc>(`${NFL_COL.injuries}/${teamId}`);
}

/** Solo el organigrama guardado, sin pedir nada (perfil del jugador). */
export function getTeamDepth(teamId: string): Promise<NflTeamDoc | null> {
  return readCached<NflTeamDoc>(`${NFL_COL.teams}/${teamId}`);
}

// ── Temporada anterior ───────────────────────────────────────────────────────

export interface NflPastSeason {
  index: NflSeasonIndex;
  standings: NflStandingsDoc | null;
}

function buildIndex(season: string, raw: NflSeasonIndexDoc): NflSeasonIndex {
  const games = (raw.games ?? []).map(readIndexGame).sort((a, b) => a.timestamp - b.timestamp || Number(a.id) - Number(b.id));
  const weeks: NflWeek[] = (raw.rounds ?? []).map((r, index) => ({ ...readRound(r), index, games: [] }));
  for (const g of games) weeks[g.round]?.games.push(g);
  return { season, weeks: weeks.filter(w => w.games.length), games, teams: raw.teams ?? {} };
}

/** Calendario y tabla de una temporada anterior; la primera vez el servidor los arma (2 consultas, una sola vez). */
export function getPastSeason(season: string): Promise<NflPastSeason> {
  return cached(`past:${season}`, async () => {
    const read = async (): Promise<NflPastSeason | null> => {
      // Sin la memoria de services/nfl/read: recién armada por el servidor, se lee otra vez.
      const [raw, standings] = await Promise.all([
        readDoc<NflSeasonIndexDoc>(`${NFL_COL.seasonIndex}/${season}`).catch(() => null),
        readDoc<NflStandingsDoc>(`${NFL_COL.standings}/${season}`).catch(() => null),
      ]);
      return raw && (raw.games ?? []).length ? { index: buildIndex(season, raw), standings } : null;
    };
    const have = await read();
    if (have) return have;
    if (!(await callOnDemand({ kind: 'season', season }))) throw new Error('season');
    const got = await read();
    if (!got) throw new Error('season');
    return got;
  }, 3600_000);
}
