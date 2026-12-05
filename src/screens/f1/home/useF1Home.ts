// Datos del inicio de Motor: la temporada que abre la app (`f1_season/current`
// → `f1_season/{año}`, en vivo), el Gran Premio que se ve (`f1_gp/{gpId}`, en
// vivo), la hora (que avanza sola para que las sesiones cambien de estado), lo
// que sigues de Fórmula 1 (en el teléfono, con FavoritesContext) y los votos de
// las encuestas (en el teléfono, como las Predicciones de fútbol).
import { useCallback, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TFunction } from 'i18next';
import {
  cachedF1CurrentSeason,
  cachedF1Gp,
  getF1Current,
  subscribeF1Gp,
  subscribeF1Season,
} from '../../../services/f1/read';
import type { F1GpDoc, F1SeasonDoc } from '../../../services/f1/types';
import { sportFollowIds, sportFollowKey, useFavorites } from '../../../contexts/FavoritesContext';
import { useSportNotif } from '../../../services/sportNotif';
import { currentGP, defKinds, gpState, seasonOver, type F1Follows, type PollKind } from './f1Model';

/** La temporada que abre la app, en vivo. undefined: cargando · null: no hay. */
export function useF1Season(enabled = true): F1SeasonDoc | null | undefined {
  const [sd, setSd] = useState<F1SeasonDoc | null | undefined>(() => cachedF1CurrentSeason());
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let off: (() => void) | undefined;
    getF1Current()
      .then(cur => {
        if (!alive) return;
        if (!cur) { setSd(null); return; }
        off = subscribeF1Season(cur.season, v => { if (alive) setSd(v); }, () => { if (alive) setSd(x => x ?? null); });
      })
      .catch(() => { if (alive) setSd(x => x ?? null); });
    return () => { alive = false; off?.(); };
  }, [enabled]);
  return sd;
}

/** Un Gran Premio con sus tablas, en vivo. */
export function useF1Gp(gpId: string | null): F1GpDoc | null | undefined {
  const [g, setG] = useState<{ id: string | null; v: F1GpDoc | null | undefined }>(() => ({ id: gpId, v: gpId ? cachedF1Gp(gpId) : null }));
  useEffect(() => {
    if (!gpId) { setG({ id: null, v: null }); return; }
    setG({ id: gpId, v: cachedF1Gp(gpId) });
    return subscribeF1Gp(gpId, v => setG({ id: gpId, v }), () => setG(x => (x.id === gpId && x.v !== undefined ? x : { id: gpId, v: null })));
  }, [gpId]);
  return g.id === gpId ? g.v : undefined;
}

/** La hora, que se renueva cada `ms` (las sesiones empiezan y terminan solas). */
export function useNow(ms = 30000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Seguir la Fórmula 1 completa se guarda como la liga «f1». */
export const F1_ALL_KEY = sportFollowKey('f1', 'league', 'f1');
export const f1DriverKey = (id: string) => sportFollowKey('f1', 'player', id);
export const f1TeamKey = (id: string) => sportFollowKey('f1', 'team', id);

/** Lo que sigues de Fórmula 1: el campeonato, pilotos y escuderías. */
export function useF1Follows(): F1Follows & { toggle: (key: string) => void; isOn: (key: string) => boolean } {
  const { followedSportKeys, isFollowingSport, toggleFollowSport } = useFavorites();
  const keys = followedSportKeys;
  const all = keys.includes(F1_ALL_KEY);
  const drivers = useMemo(() => sportFollowIds(keys, 'f1', 'player'), [keys]);
  const teams = useMemo(() => sportFollowIds(keys, 'f1', 'team'), [keys]);
  const { gps: bells, prefs } = useSportNotif();
  const gps = useMemo(() => Object.fromEntries(Object.entries(bells).map(([id, b]) => [id, Object.keys(b.s)])), [bells]);
  const kinds = useMemo(() => defKinds(prefs.f1), [prefs.f1]);
  return { all, drivers, teams, gps, kinds, toggle: toggleFollowSport, isOn: isFollowingSport };
}

// ── Votos de las encuestas ───────────────────────────────────────────────────

const VOTES_KEY = '@f1_poll_votes_';
export type F1Votes = Partial<Record<PollKind, string>>;

export function useF1Votes(gpId: string): [F1Votes, (k: PollKind, option: string) => void] {
  const [votes, setVotes] = useState<F1Votes>({});
  useEffect(() => {
    let alive = true;
    setVotes({});
    AsyncStorage.getItem(VOTES_KEY + gpId)
      .then(raw => { if (alive && raw) setVotes(JSON.parse(raw) as F1Votes); })
      .catch(() => {});
    return () => { alive = false; };
  }, [gpId]);
  const vote = useCallback((k: PollKind, option: string) => {
    setVotes(prev => {
      if (prev[k] != null) return prev;
      const next = { ...prev, [k]: option };
      AsyncStorage.setItem(VOTES_KEY + gpId, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, [gpId]);
  return [votes, vote];
}

// ── Lo que dice el menú de deportes junto a Motor ───────────────────────────

/** «Temporada terminada», «● En vivo», «Terminó el Gran Premio» o «Gran Premio esta semana» (`sportRows`). */
export function f1MenuText(sd: F1SeasonDoc, t: TFunction, now = Date.now()): { text: string; live?: boolean } {
  const cur = currentGP(sd, now);
  const st = gpState(sd, cur, now);
  if (seasonOver(sd, now)) return { text: t('f1h.menu.over') };
  if (st === 'live') return { text: t('sports.liveNow'), live: true };
  if (st === 'done') return { text: t('f1h.menu.done') };
  return { text: t('f1h.menu.week') };
}
