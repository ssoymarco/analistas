// Ganchos de lectura de la pantalla del partido de básquetbol. El partido y su
// detalle se escuchan en vivo (el servidor los reescribe cada 15 s mientras se
// juega); lo demás se lee una vez y se guarda unos minutos (ver `read.ts`).
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BK_COL,
  bkSeasonKey,
  type BkGameDetailDoc,
  type BkGameDoc,
  type BkH2HDoc,
  type BkLeadersDoc,
  type BkOddsDoc,
  type BkPlayerSeasonDoc,
  type BkSeasonIndexDoc,
  type BkStandingsDoc,
  type BkTeamDoc,
} from '../../../services/basketball/types';
import { cachedBkGame } from '../../../services/basketball/read';
import { loadOnDemand, peekBk, readBk, requestBox, watchBk } from './read';

/** El partido y su detalle (estadísticas, jugadores), escuchados mientras la pantalla está abierta. */
export function useBkGame(gameId: string) {
  const gPath = `${BK_COL.games}/${gameId}`;
  const dPath = `${BK_COL.details}/${gameId}`;
  // Abre al instante con lo que ya traía la ficha de la lista; un vivo guardado hace rato no enseña su marcador
  // ni sus estadísticas hasta que llega lo nuevo.
  const [seen] = useState(() => cachedBkGame(gameId));
  const [game, setGame] = useState<BkGameDoc | null | undefined>(seen?.game);
  const [detail, setDetail] = useState<BkGameDetailDoc | null | undefined>(() => (seen?.stale ? undefined : peekBk<BkGameDetailDoc>(dPath)));
  useEffect(() => {
    const a = watchBk<BkGameDoc>(gPath, setGame);
    const b = watchBk<BkGameDetailDoc>(dPath, setDetail);
    return () => { a(); b(); };
  }, [gPath, dPath]);

  // Un final que llegó sin estadísticas: se piden una vez (el servidor reintenta solo unos días).
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || !game || game.status !== 'finished' || game.hasBox || detail === undefined) return;
    if (detail?.players?.length) return;
    asked.current = true;
    void requestBox(game.id);
  }, [game, detail]);

  return { game, detail, loading: game === undefined };
}

/** Lee un documento una vez (con la memoria de `read.ts`); `undefined` mientras llega. */
export function useBkDoc<T>(path: string | null): T | null | undefined {
  const [state, setState] = useState<{ path: string | null; data: T | null | undefined }>(() => ({
    path,
    data: path ? peekBk<T>(path) : null,
  }));
  useEffect(() => {
    if (!path) return;
    let alive = true;
    let again: ReturnType<typeof setTimeout> | undefined;
    readBk<T>(path).then(data => {
      if (!alive) return;
      setState({ path, data });
      // Vacío puede ser una lectura que falló (señal débil): un segundo intento a los 4 s. Si de verdad
      // no existe, `readBk` ya lo tiene en memoria y no vuelve a leer.
      if (data === null) {
        again = setTimeout(() => {
          readBk<T>(path).then(d => { if (alive && d !== null) setState({ path, data: d }); });
        }, 4000);
      }
    });
    return () => { alive = false; if (again) clearTimeout(again); };
  }, [path]);
  return state.path === path ? state.data : path ? undefined : null;
}

/** Varios documentos a la vez (las temporadas de los jugadores, los detalles de dos partidos). */
export function useBkDocs<T>(paths: string[]): Record<string, T | null> | undefined {
  const key = paths.join('|');
  const [state, setState] = useState<{ key: string; data: Record<string, T | null> | undefined }>({ key, data: undefined });
  useEffect(() => {
    let alive = true;
    const list = key ? key.split('|') : [];
    Promise.all(list.map(p => readBk<T>(p))).then(docs => {
      if (!alive) return;
      const data: Record<string, T | null> = {};
      list.forEach((p, i) => { data[p] = docs[i]; });
      setState({ key, data });
    });
    return () => { alive = false; };
  }, [key]);
  return state.key === key ? state.data : undefined;
}

export function useBkStandings(leagueId: string | undefined, season: string | undefined) {
  return useBkDoc<BkStandingsDoc>(leagueId && season ? `${BK_COL.standings}/${bkSeasonKey(leagueId, season)}` : null);
}

export function useBkIndex(leagueId: string | undefined, season: string | undefined) {
  return useBkDoc<BkSeasonIndexDoc>(leagueId && season ? `${BK_COL.seasonIndex}/${bkSeasonKey(leagueId, season)}` : null);
}

export function useBkOdds(gameId: string, enabled: boolean) {
  return useBkDoc<BkOddsDoc>(enabled ? `${BK_COL.odds}/${gameId}` : null);
}

export function useBkLeaders(leagueId: string | undefined, season: string | undefined, enabled: boolean) {
  return useBkDoc<BkLeadersDoc>(enabled && leagueId && season ? `${BK_COL.leaders}/${bkSeasonKey(leagueId, season)}` : null);
}

const H2H_TTL_MS = 12 * 3600_000;
const TEAM_TTL_MS = 7 * 86400_000;

/** Los últimos 20 partidos entre los dos (lo guarda el servidor a pedido, 12 h). */
export function useBkH2H(a: string, b: string, enabled: boolean): BkH2HDoc | null | undefined {
  const [lo, hi] = [a, b].sort((x, y) => Number(x) - Number(y));
  const path = `${BK_COL.h2h}/${lo}_${hi}`;
  const [state, setState] = useState<{ path: string; data: BkH2HDoc | null | undefined }>({ path, data: peekBk<BkH2HDoc>(path) });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    loadOnDemand<BkH2HDoc>(path, { kind: 'h2h', teamA: lo, teamB: hi }, d => Date.now() - d.fetchedAt < H2H_TTL_MS)
      .then(data => { if (alive) setState({ path, data }); });
    return () => { alive = false; };
  }, [path, lo, hi, enabled]);
  return enabled && state.path === path ? state.data : undefined;
}

/** Posición de cada jugador (G, F, C) según el plantel de sus equipos (a pedido, 7 días). */
export function useBkPositions(teamIds: string[], enabled: boolean): ((id: string) => 'G' | 'F' | 'C' | null) | undefined {
  const key = teamIds.join(',');
  const [state, setState] = useState<{ key: string; map: Map<string, 'G' | 'F' | 'C' | null> | undefined }>({ key, map: undefined });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const ids = key.split(',').filter(Boolean);
    Promise.all(ids.map(id => loadOnDemand<BkTeamDoc>(
      `${BK_COL.teams}/${id}`, { kind: 'team', teamId: id }, d => Date.now() - d.fetchedAt < TEAM_TTL_MS,
    ))).then(docs => {
      if (!alive) return;
      const map = new Map<string, 'G' | 'F' | 'C' | null>();
      for (const d of docs) for (const p of d?.roster ?? []) map.set(p.id, p.position);
      setState({ key, map });
    });
    return () => { alive = false; };
  }, [key, enabled]);
  const map = state.key === key ? state.map : undefined;
  return useMemo(() => (map ? (id: string) => map.get(id) ?? null : undefined), [map]);
}

/** Temporadas de unos jugadores (para su promedio de puntos, rebotes y asistencias). */
export function useBkPlayerSeasons(ids: string[], leagueId: string, season: string, enabled: boolean) {
  const paths = enabled ? ids.map(id => `${BK_COL.playerSeasons}/${id}_${bkSeasonKey(leagueId, season)}`) : [];
  const docs = useBkDocs<BkPlayerSeasonDoc>(paths);
  return useMemo(() => {
    if (!docs) return undefined;
    const out = new Map<string, BkPlayerSeasonDoc>();
    for (const d of Object.values(docs)) if (d) out.set(d.playerId, d);
    return out;
  }, [docs]);
}
