// Ganchos de lectura de la pantalla del partido de la NFL. El partido y su
// detalle se escuchan en vivo (el servidor los reescribe cada 15 s mientras se
// juega); lo demás se lee una vez y se guarda unos minutos (ver `read.ts`).
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  NFL_COL,
  type NflGameDetailDoc,
  type NflGameDoc,
  type NflH2HDoc,
  type NflInjuriesDoc,
  type NflPlayerSeasonDoc,
  type NflTeamDoc,
} from '../../../services/nfl/types';
import { cachedNflGame } from '../../../services/nfl/read';
import { loadOnDemand, peekNfl, readNfl, requestBox, watchNfl } from './read';

/** El partido y su detalle (anotaciones, estadísticas, jugadores), escuchados mientras la pantalla está abierta. */
export function useNflGame(gameId: string) {
  const gPath = `${NFL_COL.games}/${gameId}`;
  const dPath = `${NFL_COL.details}/${gameId}`;
  // Abre al instante con lo que ya traía la ficha de la lista; un vivo guardado hace rato no enseña su marcador
  // ni su detalle hasta que llega lo nuevo.
  const [seen] = useState(() => cachedNflGame(gameId));
  const [game, setGame] = useState<NflGameDoc | null | undefined>(seen?.game);
  const [detail, setDetail] = useState<NflGameDetailDoc | null | undefined>(() => (seen?.stale ? undefined : peekNfl<NflGameDetailDoc>(dPath)));
  useEffect(() => {
    const a = watchNfl<NflGameDoc>(gPath, setGame);
    const b = watchNfl<NflGameDetailDoc>(dPath, setDetail);
    return () => { a(); b(); };
  }, [gPath, dPath]);

  // Un final que llegó sin detalle: se pide una vez.
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || !game || game.status !== 'finished' || game.hasDetail || detail === undefined) return;
    if (detail?.homeStats) return;
    asked.current = true;
    void requestBox(game.id);
  }, [game, detail]);

  return { game, detail, loading: game === undefined };
}

/** Lee un documento una vez (con la memoria de `read.ts`); `undefined` mientras llega. */
export function useNflDoc<T>(path: string | null): T | null | undefined {
  const [state, setState] = useState<{ path: string | null; data: T | null | undefined }>(() => ({
    path,
    data: path ? peekNfl<T>(path) : null,
  }));
  useEffect(() => {
    if (!path) return;
    let alive = true;
    readNfl<T>(path).then(data => { if (alive) setState({ path, data }); });
    return () => { alive = false; };
  }, [path]);
  return state.path === path ? state.data : path ? undefined : null;
}

/** Varios documentos a la vez. */
export function useNflDocs<T>(paths: string[]): Record<string, T | null> | undefined {
  const key = paths.join('|');
  const [state, setState] = useState<{ key: string; data: Record<string, T | null> | undefined }>({ key, data: undefined });
  useEffect(() => {
    let alive = true;
    const list = key ? key.split('|') : [];
    Promise.all(list.map(p => readNfl<T>(p))).then(docs => {
      if (!alive) return;
      const data: Record<string, T | null> = {};
      list.forEach((p, i) => { data[p] = docs[i]; });
      setState({ key, data });
    });
    return () => { alive = false; };
  }, [key]);
  return state.key === key ? state.data : undefined;
}

const TEAM_TTL_MS = 24 * 3600_000;
const H2H_TTL_MS = 24 * 3600_000;

export interface NflTeamsData {
  teams: Record<string, NflTeamDoc | null>;
  injuries: Record<string, NflInjuriesDoc | null>;
}

/**
 * Plantel con organigrama y reporte de lesiones de los dos equipos. Si el
 * plantel no está o tiene más de un día, se pide a `nflOnDemand` (que guarda
 * los dos documentos) y se vuelven a leer.
 */
export function useNflTeams(ids: string[], enabled: boolean): NflTeamsData | undefined {
  const key = ids.join(',');
  const [state, setState] = useState<{ key: string; data: NflTeamsData | undefined }>({ key, data: undefined });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const list = key.split(',').filter(Boolean);
    Promise.all(list.map(async id => {
      const tPath = `${NFL_COL.teams}/${id}`;
      const iPath = `${NFL_COL.injuries}/${id}`;
      const team = await loadOnDemand<NflTeamDoc>(tPath, { kind: 'team', teamId: id }, d => Date.now() - (d.rosterFetchedAt ?? 0) < TEAM_TTL_MS);
      // Recién pedido: el reporte también es nuevo, se lee sin la memoria.
      const justFetched = !!team && Date.now() - (team.rosterFetchedAt ?? 0) < 120_000;
      const inj = await readNfl<NflInjuriesDoc>(iPath, justFetched ? 0 : undefined);
      return [id, team, inj] as const;
    })).then(rows => {
      if (!alive) return;
      const data: NflTeamsData = { teams: {}, injuries: {} };
      for (const [id, team, inj] of rows) { data.teams[id] = team; data.injuries[id] = inj; }
      setState({ key, data });
    });
    return () => { alive = false; };
  }, [key, enabled]);
  return enabled && state.key === key ? state.data : undefined;
}

/** Enfrentamientos desde 2010 entre los dos (lo guarda el servidor a pedido, 24 h). */
export function useNflH2H(a: string, b: string, enabled: boolean): NflH2HDoc | null | undefined {
  const [lo, hi] = [a, b].sort((x, y) => Number(x) - Number(y));
  const path = `${NFL_COL.h2h}/${lo}_${hi}`;
  const [state, setState] = useState<{ path: string; data: NflH2HDoc | null | undefined }>({ path, data: peekNfl<NflH2HDoc>(path) });
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    loadOnDemand<NflH2HDoc>(path, { kind: 'h2h', teamA: lo, teamB: hi }, d => Date.now() - d.fetchedAt < H2H_TTL_MS)
      .then(data => { if (alive) setState({ path, data }); });
    return () => { alive = false; };
  }, [path, lo, hi, enabled]);
  return enabled && state.path === path ? state.data : undefined;
}

/** Temporada de unos jugadores (sus totales: la `ss` del prototipo). */
export function useNflPlayerSeasons(ids: string[], season: string, enabled: boolean) {
  const paths = enabled ? [...new Set(ids)].sort().map(id => `${NFL_COL.playerSeasons}/${id}_${season}`) : [];
  const docs = useNflDocs<NflPlayerSeasonDoc>(paths);
  return useMemo(() => {
    if (!docs) return undefined;
    const out = new Map<string, NflPlayerSeasonDoc>();
    for (const d of Object.values(docs)) if (d) out.set(d.playerId, d);
    return out;
  }, [docs]);
}
