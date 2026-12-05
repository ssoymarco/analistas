// Avisos de Motor por Gran Premio (`gset` / `gOn` / `defK` del prototipo):
// se puede seguir un solo Gran Premio y elegir sesión por sesión. Lo elegido se
// guarda en el teléfono (services/sportNotif.ts, `gps`) y de ahí salen los temas
// `f1_ses_{id}` (services/sportTopics.ts).
//
// · `defK`: las sesiones de los avisos por omisión, según «De qué sesiones» de
//   «Notificaciones de motor» (prácticas, clasificación con la del sprint,
//   sprint, carrera).
// · `gset(gp)`: las sesiones con aviso de un Gran Premio: las que elegiste en su
//   campana; si no tocaste su campana y sigues toda la F1, las de `defK`.
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useFavorites } from '../../../contexts/FavoritesContext';
import { setGpBell, useSportNotif, type SportNotifState } from '../../../services/sportNotif';
import type { F1GpRow, F1SessionKind } from '../../../services/f1/types';
import { F1_ALL_KEY } from './useF1Home';
import { defKinds, stt } from './f1Model';
import { sesName } from './f1Labels';

export { defKinds };

export function gpSet(state: SportNotifState, all: boolean, g: Pick<F1GpRow, 'id' | 's'>): Set<string> {
  const mine = state.gps[g.id];
  if (mine) return new Set(Object.keys(mine.s));
  if (!all) return new Set();
  const def = defKinds(state.prefs.f1);
  return new Set(g.s.map(s => s.k).filter(k => def.includes(k)));
}

/**
 * Guarda las sesiones elegidas de un Gran Premio (con su id, para el tema) hasta
 * que termina, y las que se apagaron a propósito (`off`, tipos): esas no llegan
 * aunque sigas toda la F1 o a un piloto (services/sportTopicsCore, `f1_off_{id}`).
 */
function save(g: F1GpRow, kinds: Set<string>, off: Set<string>) {
  const s: Record<string, string> = {};
  const o: Record<string, string> = {};
  for (const x of g.s) {
    if (kinds.has(x.k)) s[x.k] = x.id;
    else if (off.has(x.k)) o[x.k] = x.id;
  }
  const until = Math.max(...g.s.map(x => x.end || Date.parse(x.d) / 1000)) + 3600;
  setGpBell(g.id, Object.keys(o).length ? { s, o, until } : { s, until });
}

/** Las sesiones que apagaste en la campana de este Gran Premio (tipos). */
function offSet(state: SportNotifState, gpId: string): Set<string> {
  return new Set(Object.keys(state.gps[gpId]?.o ?? {}));
}

export function useF1Bells() {
  const { t } = useTranslation();
  const state = useSportNotif();
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const all = isFollowingSport(F1_ALL_KEY);

  const gset = useCallback((g: Pick<F1GpRow, 'id' | 's'>) => gpSet(state, all, g), [state, all]);
  const gOn = useCallback((g: Pick<F1GpRow, 'id' | 's'>) => gpSet(state, all, g).size > 0, [state, all]);

  /** `data-sbell`: una sesión. Devuelve el aviso de abajo. */
  const toggleSession = useCallback((g: F1GpRow, k: F1SessionKind): string => {
    const set = new Set(gpSet(state, all, g));
    const off = offSet(state, g.id);
    const on = !set.has(k);
    if (on) { set.add(k); off.delete(k); } else { set.delete(k); off.add(k); }
    save(g, set, off);
    return t(on ? 'av5.tSesOn' : 'av5.tSesOff', { s: sesName(k, t), gp: g.n });
  }, [state, all, t]);

  /** `data-gbell`: «Seguir este Gran Premio» (las sesiones por omisión que faltan por correrse). */
  const toggleGp = useCallback((g: F1GpRow, now: number): string => {
    const on = gpSet(state, all, g).size === 0;
    const def = defKinds(state.prefs.f1);
    // Apagar el Gran Premio apaga todas sus sesiones (también las que llegarían por seguir toda la F1 o a un piloto).
    save(g, new Set(on ? g.s.filter(s => def.includes(s.k) && stt(s, now) === 'sched').map(s => s.k) : []), new Set(on ? [] : g.s.map(s => s.k)));
    return t(on ? 'av5.tGpOn' : 'av5.tGpOff', { gp: g.full });
  }, [state, all, t]);

  /** `data-allgp`: «Seguir toda la Fórmula 1». Al seguirla se olvidan los Grandes Premios sin sesiones. */
  const toggleAll = useCallback((): string => {
    if (!all) for (const [id, b] of Object.entries(state.gps)) if (!Object.keys(b.s).length) setGpBell(id, null);
    toggleFollowSport(F1_ALL_KEY);
    return t(all ? 'av5.tAllOff' : 'av5.tAllOn');
  }, [all, state.gps, toggleFollowSport, t]);

  /** Los Grandes Premios que sigues con su campana (para Favoritos). */
  const gps = useMemo(() => Object.fromEntries(Object.entries(state.gps).map(([id, b]) => [id, Object.keys(b.s)])), [state.gps]);

  return { all, gset, gOn, toggleSession, toggleGp, toggleAll, gps, kinds: defKinds(state.prefs.f1) };
}
