/**
 * services/baseball/game.ts
 *
 * Lecturas de Firestore de la pantalla del juego y del perfil de equipo de
 * béisbol (colecciones `bb_*`, ver docs/BEISBOL_SERVIDOR.md). La app solo lee
 * documentos: el juego y sus lecturas del vivo se escuchan mientras la pantalla
 * está abierta; la temporada (índice y fecha de la segunda vuelta de la LMP), los
 * momios y la tabla de probabilidad de ganar se leen una vez y se guardan
 * (services/docCache). El cara a cara lo guarda el servidor a pedido: si no está o
 * tiene más de 12 h se pide a `bbOnDemand` y se vuelve a leer.
 *
 * Nunca se llama al proveedor desde la app.
 */
import { useEffect, useMemo, useState } from 'react';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { peekDoc as peekBb, readDoc as readBb, watchDoc as watchBb } from '../docCache';
import app from '../firebase';
import {
  BB_COL,
  LMB_TEAMS,
  LMP_TEAMS,
  MLB_TEAMS,
  bbSeasonKey,
  type BbGameDetailDoc,
  type BbGameDoc,
  type BbH2HDoc,
  type BbLg,
  type BbOddsDoc,
  type BbSeasonIndexDoc,
  type BbStandingsDoc,
  type BbWinProbDoc,
} from './types';
import { buildSeason, pastSeason, type Season } from '../../screens/bb/match/model';
import { bbhEntry, bbhSeason } from './history';
import { askBbSeason, bbCurrentSeason, bbLeagueKeyOfId, cachedBbGame } from './read';

const REGION = 'us-central1';
const CALL_TIMEOUT_MS = 25_000;
const H2H_TTL_MS = 12 * 3600_000;

const inflight = new Map<string, Promise<unknown>>();

/** Lo que entiende `bbOnDemand` (functions/src/baseball/on-demand.ts). */
type BbOnDemandRequest = { kind: 'h2h'; teamA: string; teamB: string } | { kind: 'game'; gameId: string };

async function callOnDemand(req: BbOnDemandRequest): Promise<boolean> {
  const key = JSON.stringify(req);
  const pending = inflight.get(key);
  if (pending) return pending as Promise<boolean>;
  const fn = httpsCallable<BbOnDemandRequest, { ok: boolean; source: string }>(getFunctions(app, REGION), 'bbOnDemand', { timeout: CALL_TIMEOUT_MS });
  const p = fn(req)
    .then(res => !!res.data?.ok)
    .catch(() => false)
    .finally(() => { inflight.delete(key); });
  inflight.set(key, p);
  return p;
}

// ── Juego ────────────────────────────────────────────────────────────────────

/** Juegos que ya se le pidieron al servidor en esta sesión (uno que no existe no se vuelve a pedir). */
const askedGames = new Set<string>();

/**
 * El juego y sus lecturas del vivo, escuchados mientras la pantalla está abierta. Si el juego no está guardado (uno de
 * una temporada pasada: las fichas de «Temporadas anteriores»), se le pide al servidor una vez y llega por la escucha.
 */
export function useBbGame(gameId: string) {
  const gPath = `${BB_COL.games}/${gameId}`;
  const dPath = `${BB_COL.details}/${gameId}`;
  // Abre al instante con lo que ya traía la ficha de la lista; un vivo guardado hace rato no enseña su marcador
  // ni sus lecturas hasta que llega lo nuevo.
  const [seen] = useState(() => cachedBbGame(gameId));
  const [game, setGame] = useState<BbGameDoc | null | undefined>(seen?.game);
  const [detail, setDetail] = useState<BbGameDetailDoc | null | undefined>(() => (seen?.stale ? undefined : peekBb<BbGameDetailDoc>(dPath)));
  useEffect(() => {
    const a = watchBb<BbGameDoc>(gPath, setGame);
    const b = watchBb<BbGameDetailDoc>(dPath, setDetail);
    return () => { a(); b(); };
  }, [gPath, dPath]);
  const [asking, setAsking] = useState<string | null>(null);
  useEffect(() => {
    if (game !== null || askedGames.has(gameId)) return;
    askedGames.add(gameId);
    setAsking(gameId);
    const done = () => setAsking(cur => (cur === gameId ? null : cur));
    // Con respuesta buena, el documento llega enseguida por la escucha: se espera un momento antes de darlo por perdido.
    callOnDemand({ kind: 'game', gameId }).then(ok => { if (ok) setTimeout(done, 4000); else done(); });
  }, [game, gameId]);
  return { game, detail, loading: game === undefined || (game === null && asking === gameId) };
}

/** Lee un documento una vez (con la memoria); `undefined` mientras llega. */
export function useBbDoc<T>(path: string | null): T | null | undefined {
  const [state, setState] = useState<{ path: string | null; data: T | null | undefined }>(() => ({ path, data: path ? peekBb<T>(path) : null }));
  useEffect(() => {
    if (!path) return;
    let alive = true;
    readBb<T>(path).then(data => { if (alive) setState({ path, data }); });
    return () => { alive = false; };
  }, [path]);
  return state.path === path ? state.data : path ? undefined : null;
}

/** Momios del juego (`bb_odds`): la última lectura, o null. */
export function useBbOdds(gameId: string | null) {
  const d = useBbDoc<BbOddsDoc>(gameId ? `${BB_COL.odds}/${gameId}` : null);
  return d === undefined ? undefined : d?.latest ?? null;
}

/** Tabla de probabilidad de ganar de la liga y la de MLB (la de reserva, como el prototipo). */
export function useBbWinProb(lg: BbLg | null) {
  const own = useBbDoc<BbWinProbDoc>(lg ? `${BB_COL.winprob}/${lg === 'mlbst' ? 'mlb' : lg}` : null);
  const mlb = useBbDoc<BbWinProbDoc>(lg && lg !== 'mlb' && lg !== 'mlbst' ? `${BB_COL.winprob}/mlb` : null);
  return useMemo(() => {
    if (own) return { wp: own, key: (lg === 'mlbst' ? 'mlb' : lg) as string };
    if (mlb) return { wp: mlb, key: 'mlb' };
    return { wp: null, key: 'mlb' };
  }, [own, mlb, lg]);
}

// ── Temporada ────────────────────────────────────────────────────────────────

const seasons = new Map<string, Season>();

/** ¿Es una temporada anterior a la que se muestra hoy de su liga? */
export function isPastSeason(leagueId: string, season: string): boolean {
  return Number(season) < Number(bbCurrentSeason(bbLeagueKeyOfId(leagueId)));
}

/** Una temporada anterior de las que la app trae ya armadas (`history.ts`), lista para la pantalla del juego. */
function pastOf(leagueId: string, season: string): Season | null {
  if (!isPastSeason(leagueId, season)) return null;
  const key = bbSeasonKey(leagueId, season);
  const hit = seasons.get(key);
  if (hit?.official) return hit;
  const k = bbLeagueKeyOfId(leagueId);
  const d = bbhSeason(k, season);
  if (!d) return null;
  const s = pastSeason(leagueId, k, season, bbhEntry(k, season)?.[1] ?? d.lbl ?? season, d);
  seasons.set(key, s);
  return s;
}

/** El índice de la temporada (todos los juegos) y la fecha de la segunda vuelta de la LMP. */
export async function loadSeason(leagueId: string, season: string): Promise<Season | null> {
  const key = bbSeasonKey(leagueId, season);
  const past = pastOf(leagueId, season);
  if (past) return past;
  const read = (maxAgeMs?: number) => Promise.all([
    readBb<BbSeasonIndexDoc>(`${BB_COL.seasonIndex}/${key}`, maxAgeMs),
    readBb<BbStandingsDoc>(`${BB_COL.standings}/${key}`, maxAgeMs),
  ]);
  let [ix, st] = await read();
  // Liga fuera de temporada: el servidor no la tiene hasta que alguien la pide.
  if (!ix && (await askBbSeason(leagueId, season))) [ix, st] = await read(0);
  if (!ix) return null;
  const prev = seasons.get(key);
  // El mismo índice: la misma temporada (lo calculado se guarda en ella).
  if (prev && (prev as unknown as { _ix?: unknown })._ix === ix) return prev;
  const half2 = st?.half2From ?? st?.groups?.find(g => g.kind === 'half2')?.from ?? null;
  const s = buildSeason(ix, half2);
  (s as unknown as { _ix?: unknown })._ix = ix;
  seasons.set(key, s);
  return s;
}

export function useBbSeason(leagueId: string | null, season: string | null): Season | null | undefined {
  const key = leagueId && season ? bbSeasonKey(leagueId, season) : null;
  const [state, setState] = useState<{ key: string | null; data: Season | null | undefined }>(() => ({ key, data: key ? (leagueId && season ? pastOf(leagueId, season) : null) ?? seasons.get(key) : null }));
  useEffect(() => {
    if (!leagueId || !season) return;
    let alive = true;
    const k = bbSeasonKey(leagueId, season);
    loadSeason(leagueId, season).then(data => { if (alive) setState({ key: k, data }); });
    return () => { alive = false; };
  }, [leagueId, season]);
  return state.key === key ? state.data : key ? undefined : null;
}

/** La liga de un perfil de equipo (por nuestras tablas). */
export function leagueOfTeam(teamId: string): { leagueId: string; lg: BbLg } | null {
  if (LMP_TEAMS[teamId]) return { leagueId: '22', lg: 'lmp' };
  if (LMB_TEAMS[teamId]) return { leagueId: '21', lg: 'lmb' };
  if (MLB_TEAMS[teamId]) return { leagueId: '1', lg: 'mlb' };
  return null;
}

/** La temporada que se muestra de una liga: la misma regla que la pantalla de la liga (`bbCurrentSeason`). */
export function currentSeason(leagueId: string): Promise<Season | null> {
  return loadSeason(leagueId, bbCurrentSeason(bbLeagueKeyOfId(leagueId)));
}

export function useBbTeamSeason(teamId: string): { season: Season | null | undefined; lg: BbLg | null } {
  const where = leagueOfTeam(teamId);
  const [state, setState] = useState<{ id: string; data: Season | null | undefined }>({ id: teamId, data: undefined });
  useEffect(() => {
    if (!where) { setState({ id: teamId, data: null }); return; }
    let alive = true;
    currentSeason(where.leagueId).then(data => { if (alive) setState({ id: teamId, data }); });
    return () => { alive = false; };
  }, [teamId, where?.leagueId]); // eslint-disable-line react-hooks/exhaustive-deps
  return { season: state.id === teamId ? state.data : undefined, lg: where?.lg ?? null };
}

// ── Cara a cara ──────────────────────────────────────────────────────────────

/** Historial entre los dos (perfiles; el servidor ordena y usa el club con el proveedor). */
export function useBbH2H(a: string, b: string, enabled: boolean): BbH2HDoc | null | undefined {
  const [lo, hi] = [a, b].sort((x, y) => Number(x) - Number(y));
  const path = `${BB_COL.h2h}/${lo}_${hi}`;
  const [state, setState] = useState<{ path: string; data: BbH2HDoc | null | undefined }>(() => ({ path, data: peekBb<BbH2HDoc>(path) }));
  useEffect(() => {
    if (!enabled || !a || !b || a === b) return;
    let alive = true;
    (async () => {
      const cached = await readBb<BbH2HDoc>(path);
      if (cached && Date.now() - (cached.fetchedAt ?? 0) < H2H_TTL_MS) return cached;
      const ok = await callOnDemand({ kind: 'h2h', teamA: lo, teamB: hi });
      if (!ok) return cached;
      return (await readBb<BbH2HDoc>(path, 0)) ?? cached;
    })().then(data => { if (alive) setState({ path, data }); });
    return () => { alive = false; };
  }, [path, lo, hi, a, b, enabled]);
  return enabled && state.path === path ? state.data : undefined;
}
