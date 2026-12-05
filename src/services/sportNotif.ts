/**
 * services/sportNotif.ts
 *
 * Lo que la persona eligió de avisos en básquetbol, NFL, Motor y béisbol, guardado en el
 * teléfono (`analistas_sport_notif`):
 *
 *   · prefs  — los interruptores de cada «Notificaciones de …» (`S.np` del
 *              prototipo, con sus mismos valores por omisión);
 *   · games  — partidos de NBA/LNBP, NFL o béisbol seguidos uno por uno con su campana
 *              («Seguir solo este partido»): id → hora de inicio (s);
 *   · mutes  — partidos de un equipo que sigues silenciados con su campana;
 *   · gps    — Grandes Premios con su campana: las sesiones elegidas una por una
 *              (tipo → id de la sesión), las que apagaste a propósito (`o`, para
 *              no recibirlas aunque sigas toda la F1 o a un piloto) y hasta cuándo
 *              dura el fin de semana (los temas se sueltan entonces; el registro se
 *              queda para «Lo seguiste»).
 *
 * Fútbol no vive aquí (NotificationPrefsContext). Con esto y lo que se sigue,
 * services/sportTopics.ts calcula los temas `bk_*`, `nfl_*`, `f1_*` y `bb_*`.
 */
import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GAME_SPAN_SEC } from './sportTopicsCore';

export type Lead = 5 | 15 | 30;

export interface BkNotifPrefs { on: boolean; rem: boolean; lead: Lead; start: boolean; close: boolean; end: boolean; player: boolean; rival: boolean }
export interface NflNotifPrefs { on: boolean; rem: boolean; lead: Lead; inact: boolean; start: boolean; score: boolean; close: boolean; end: boolean; player: boolean; rival: boolean }
/** Béisbol (`S.np.bb` del prototipo): E1–E8 de docs/NOTIFICACIONES_REGLAS.md. `runs` empieza apagado. */
export interface BbNotifPrefs { on: boolean; rem: boolean; lead: Lead; start: boolean; runs: boolean; flip: boolean; close: boolean; extra: boolean; end: boolean; rival: boolean }
export interface F1NotifPrefs { on: boolean; rem: boolean; lead: Lead; fp: boolean; q: boolean; spr: boolean; race: boolean; res: boolean; live: boolean; rival: boolean }

export interface SportNotifPrefs { bk: BkNotifPrefs; nfl: NflNotifPrefs; f1: F1NotifPrefs; bb: BbNotifPrefs }
/** Deportes con campana de partido (seguir solo ese partido o silenciarlo). */
export type GameBellSport = 'bk' | 'nfl' | 'bb';
export type NotifSport = keyof SportNotifPrefs;

/**
 * Un Gran Premio con su campana. `s` vacío = elegiste ninguna sesión. `o`: las
 * sesiones que apagaste en la campana (tipo → id): mientras sigas toda la F1 o
 * a un piloto o escudería, el teléfono tiene `f1_off_{id}` y no le llega nada
 * de esa sesión (decisión del dueño, fase 5).
 */
export interface GpBell { s: Record<string, string>; o?: Record<string, string>; until: number }

export interface SportNotifState {
  prefs: SportNotifPrefs;
  games: Record<GameBellSport, Record<string, number>>;
  mutes: Record<GameBellSport, Record<string, number>>;
  gps: Record<string, GpBell>;
}

/** Los de `S.np` del prototipo; «Avisos de tus rivales» empieza encendido (`p.rival == null → true`). */
export const DEFAULT_PREFS: SportNotifPrefs = {
  bk: { on: true, rem: true, lead: 15, start: true, close: true, end: true, player: true, rival: true },
  nfl: { on: true, rem: true, lead: 15, inact: true, start: true, score: true, close: true, end: true, player: true, rival: true },
  f1: { on: true, rem: true, lead: 15, fp: false, q: true, spr: true, race: true, res: true, live: true, rival: true },
  bb: { on: true, rem: true, lead: 15, start: true, runs: false, flip: true, close: true, extra: true, end: true, rival: true },
};

export const EMPTY_STATE: SportNotifState = {
  prefs: DEFAULT_PREFS,
  games: { bk: {}, nfl: {}, bb: {} },
  mutes: { bk: {}, nfl: {}, bb: {} },
  gps: {},
};


const KEY = 'analistas_sport_notif';
const GP_MEMORY_SEC = 183 * 86400;
let state: SportNotifState = EMPTY_STATE;
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

/** Quita lo que ya terminó: partidos seguidos o silenciados y Grandes Premios de hace más de medio año. */
export function pruneState(s: SportNotifState, nowSec: number): SportNotifState {
  const keep = (m: Record<string, number>, span: number) =>
    Object.fromEntries(Object.entries(m).filter(([, ts]) => ts + span > nowSec));
  return {
    ...s,
    games: { bk: keep(s.games.bk, GAME_SPAN_SEC.bk), nfl: keep(s.games.nfl, GAME_SPAN_SEC.nfl), bb: keep(s.games.bb, GAME_SPAN_SEC.bb) },
    mutes: { bk: keep(s.mutes.bk, GAME_SPAN_SEC.bk), nfl: keep(s.mutes.nfl, GAME_SPAN_SEC.nfl), bb: keep(s.mutes.bb, GAME_SPAN_SEC.bb) },
    // Los Grandes Premios se recuerdan medio año más: el calendario dice «🔔 Lo seguiste» (sin temas: ver sportTopicsCore).
    gps: Object.fromEntries(Object.entries(s.gps).filter(([, g]) => g.until + GP_MEMORY_SEC > nowSec)),
  };
}

function merge(raw: Partial<SportNotifState> | null): SportNotifState {
  const p = raw?.prefs;
  return {
    prefs: {
      bk: { ...DEFAULT_PREFS.bk, ...(p?.bk ?? {}) },
      nfl: { ...DEFAULT_PREFS.nfl, ...(p?.nfl ?? {}) },
      f1: { ...DEFAULT_PREFS.f1, ...(p?.f1 ?? {}) },
      bb: { ...DEFAULT_PREFS.bb, ...(p?.bb ?? {}) },
    },
    games: { bk: { ...(raw?.games?.bk ?? {}) }, nfl: { ...(raw?.games?.nfl ?? {}) }, bb: { ...(raw?.games?.bb ?? {}) } },
    mutes: { bk: { ...(raw?.mutes?.bk ?? {}) }, nfl: { ...(raw?.mutes?.nfl ?? {}) }, bb: { ...(raw?.mutes?.bb ?? {}) } },
    gps: { ...(raw?.gps ?? {}) },
  };
}

export function loadSportNotif(): Promise<void> {
  if (!loading) {
    loading = AsyncStorage.getItem(KEY)
      .then(raw => {
        const disk = merge(raw ? (JSON.parse(raw) as Partial<SportNotifState>) : null);
        // Lo que se tocó antes de terminar de leer gana sobre lo del disco.
        state = loaded ? state : pruneState(disk, Date.now() / 1000);
      })
      .catch(() => {})
      .finally(() => { loaded = true; state = { ...state }; listeners.forEach(l => l()); });
  }
  return loading;
}

export function sportNotifLoaded(): boolean {
  return loaded;
}

export function getSportNotif(): SportNotifState {
  return state;
}

function update(fn: (s: SportNotifState) => SportNotifState) {
  state = pruneState(fn(state), Date.now() / 1000);
  loaded = true;
  AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  listeners.forEach(l => l());
}

// ── Interruptores ───────────────────────────────────────────────────────────

export function setSportPref<S extends NotifSport, K extends keyof SportNotifPrefs[S]>(sp: S, k: K, value: SportNotifPrefs[S][K]): void {
  update(s => ({ ...s, prefs: { ...s.prefs, [sp]: { ...s.prefs[sp], [k]: value } } }));
}

export function toggleSportPref<S extends NotifSport>(sp: S, k: keyof SportNotifPrefs[S]): void {
  const cur = state.prefs[sp][k];
  if (typeof cur === 'boolean') setSportPref(sp, k, !cur as SportNotifPrefs[S][typeof k]);
}

// ── Campana de un partido (NBA / LNBP / NFL / béisbol) ────────────────────────────────

/**
 * La campana de un partido, como el prototipo (`data-gf` / `gf:`): si sigues a
 * uno de los equipos, silencia o reactiva ese partido; si no, lo sigue solo a
 * él o deja de seguirlo. Devuelve si quedó encendida.
 */
export function toggleGameBell(sp: GameBellSport, gameId: string, ts: number, teamFollowed: boolean): boolean {
  const on = gameBellOn(state, sp, gameId, teamFollowed);
  update(s => {
    const games = { ...s.games[sp] };
    const mutes = { ...s.mutes[sp] };
    if (on) {
      if (teamFollowed) mutes[gameId] = ts;
      delete games[gameId];
    } else {
      delete mutes[gameId];
      if (!teamFollowed) games[gameId] = ts;
    }
    return { ...s, games: { ...s.games, [sp]: games }, mutes: { ...s.mutes, [sp]: mutes } };
  });
  return !on;
}

/** `gfOn` del prototipo: sigues a un equipo y no lo silenciaste, o lo sigues solo a él. */
export function gameBellOn(s: SportNotifState, sp: GameBellSport, gameId: string, teamFollowed: boolean): boolean {
  return (teamFollowed && !(gameId in s.mutes[sp])) || gameId in s.games[sp];
}

// ── Campana de un Gran Premio ───────────────────────────────────────────────

export function setGpBell(gpId: string, bell: GpBell | null): void {
  update(s => {
    const gps = { ...s.gps };
    if (bell) gps[gpId] = bell; else delete gps[gpId];
    return { ...s, gps };
  });
}

// ── React ───────────────────────────────────────────────────────────────────

const subscribe = (l: () => void) => { loadSportNotif(); listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => state;

export function useSportNotif(): SportNotifState {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
