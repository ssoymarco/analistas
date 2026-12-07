/**
 * la/f1.ts — Live Activity de Motor (carrera y sprint de F1), pura.
 *
 * Maqueta: `D.f1` de `la.js`. En vez del marcador: «Vuelta 34/58» con barra de avance, el
 * podio (siglas, color de la escudería, diferencia), el renglón del piloto que sigues
 * (posición, lugares ganados, diferencia) y lo último (parada, nuevo líder, bandera roja,
 * vuelta rápida). Si no sigues a nadie, no hay renglón y la isla muestra al líder.
 *
 * ⚠️ Lo que entrega el proveedor durante una carrera se mide el 6-dic-2026 (Abu Dabi): de esa
 * medición depende qué tan vivo va (cada cuánto cambian posiciones y diferencias, qué valores
 * trae el estado en una bandera roja). Aquí se usa lo que el poller ya guarda: las filas en
 * vivo de la sesión (`s.R`), la vuelta del líder (`s.lap`) y el estado de `/races`.
 */

import {
  F1_SESSION_SHORT,
  type F1GpDoc,
  type F1ResultRow,
  type F1SeasonDoc,
  type F1SessionDoc,
} from '../shared/f1/model';
import {
  liveActivityKey,
  type LiveActivityMine,
  type LiveActivityPhaseV3,
  type LiveActivityPodiumRow,
  type MatchActivityAttributes,
  type MatchActivityState,
} from '../live-activity-contract';
import { EVENT_SEC, HOT_SEC, LABELS_ES, clean, ord, wasPre } from './common';
import type { Built } from './bk';

export const f1Key = (sessionId: string) => liveActivityKey('f1', sessionId);
export const f1Sessions = new Set(['race', 'spr']);

type Names = Pick<F1SeasonDoc, 'drivers' | 'teams'>;

/** Lo que se recuerda de una sesión entre lecturas (la_state/{clave}). */
export interface F1Mem {
  leader?: string;
  pits?: Record<string, number>;
  ev?: string;
  evAt?: number;
  hotAt?: number;
  red?: number;
}

const BRAND = '#00E096';
const code = (n: Names, d: string) => n.drivers?.[d]?.a || d.slice(0, 3).toUpperCase();
const short = (n: Names, d: string) => n.drivers?.[d]?.s || n.drivers?.[d]?.n || d;
const teamColor = (n: Names, t: string | null | undefined) => {
  const c = t ? n.teams?.[t]?.c : null;
  return c ? (c.startsWith('#') ? c : `#${c}`) : '#8a8f98';
};

/** Bandera roja / carrera detenida según el texto de estado del proveedor (sin medir aún). */
export const isRedFlag = (status: string | null | undefined) => /red\s*flag|suspend|stopp|interrupt/i.test(status ?? '');

export function f1Attributes(gp: Pick<F1GpDoc, 'full' | 'n'>, s: Pick<F1SessionDoc, 'id' | 'k'>): MatchActivityAttributes {
  const name = (gp.full || gp.n || '').replace(/^Gran Premio\b/, 'GP');
  const blank = { name: '', shortName: '', colorHex: BRAND };
  return {
    matchId: f1Key(s.id),
    home: blank,
    away: blank,
    leagueName: `F1 · ${name} · ${F1_SESSION_SHORT[s.k]}`,
    sport: 'f1',
    labels: LABELS_ES,
  };
}

/** Lo que pasó entre la lectura anterior y esta: nuevo líder, parada, bandera roja (puro; devuelve la memoria nueva). */
export function f1Observe(prev: F1Mem, s: F1SessionDoc, status: string | null | undefined, names: Names, nowSec: number): F1Mem {
  const m: F1Mem = { ...prev, pits: { ...(prev.pits ?? {}) } };
  const rows = (s.R ?? []).filter(r => !r.o);
  const lead = rows[0]?.d;
  const lap = s.lap ?? 0;
  if (isRedFlag(status) && !prev.red) {
    m.red = lap || 1;
    m.ev = `🔴 Bandera roja en la vuelta ${lap}`;
    m.evAt = nowSec;
  } else if (!isRedFlag(status) && prev.red) {
    delete m.red;
  }
  if (lead && prev.leader && lead !== prev.leader && lap > 0) {
    m.ev = `⚡ Nuevo líder · ${short(names, lead)} pasa a ${short(names, prev.leader)}`;
    m.evAt = nowSec;
    m.hotAt = nowSec;
  }
  if (lead) m.leader = lead;
  // Paradas de los diez primeros (el primer conteo de cada piloto solo sirve de base).
  for (const r of rows) {
    if (r.pit == null) continue;
    const before = prev.pits?.[r.d];
    if (before != null && r.pit > before && r.p <= 10 && (!m.evAt || m.evAt !== nowSec)) {
      m.ev = `🔧 Parada de ${short(names, r.d)} · regresa ${ord(r.p)}`;
      m.evAt = nowSec;
    }
    m.pits![r.d] = r.pit;
  }
  return m;
}

/** Diferencia de una fila para el podio y el renglón propio («+2.4», «+1 v»). */
function gapOf(r: F1ResultRow, i: number): string {
  if (i === 0) return 'Líder';
  if (r.gl != null && r.gl > 0) return `+${r.gl} v`;
  if (r.gs != null) return `+${r.gs.toFixed(1)}`;
  const tm = (r.tm ?? '').trim();
  return tm.startsWith('+') ? tm.replace(/^\+\s*/, '+') : '';
}

const secs = (t: string | null | undefined) => {
  const m = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec((t ?? '').trim());
  return m ? Number(m[1] ?? 0) * 60 + Number(m[2]) : null;
};

/** El piloto del renglón propio: el primero que sigues en `follows`; si sigues una escudería, su mejor colocado. */
export function f1MineOf(follows: string[], rows: Array<{ d: string; t: string | null; p: number }>, names: Names): string | null {
  for (const f of follows) {
    if (f.startsWith('f1d:')) {
      const id = f.slice(4);
      if (names.drivers?.[id] || rows.some(r => r.d === id)) return id;
    } else if (f.startsWith('f1t:')) {
      const t = f.slice(4);
      const best = rows.filter(r => r.t === t).sort((a, b) => a.p - b.p)[0];
      if (best) return best.d;
    }
  }
  return null;
}

export function buildF1State(
  s: F1SessionDoc,
  names: Names,
  mem: F1Mem,
  status: string | null | undefined,
  mineId: string | null,
  nowSec: number,
): Built {
  const laps = s.laps ?? 0;
  const lap = Math.min(s.lap ?? 0, laps || Number.POSITIVE_INFINITY);
  const red = isRedFlag(status) || !!mem.red;
  let phase: LiveActivityPhaseV3;
  let st: string | undefined;
  let stShort: string | undefined;
  let end = false;
  if (s.st === 'done') { phase = 'FT'; st = 'Final'; end = true; }
  else if (s.st === 'canc') { phase = 'FT'; st = 'Cancelada'; end = true; }
  else if (s.st === 'live' && red) { phase = 'BRK'; st = 'Carrera detenida'; stShort = 'Bandera roja'; }
  else if (s.st === 'live') { phase = 'LIVE'; st = lap > 0 && laps > 0 ? `Vuelta ${lap}/${laps}` : 'En vivo'; stShort = 'En vivo'; }
  else phase = 'pre';

  const state: MatchActivityState = { homeScore: 0, awayScore: 0, phase: phase as never };
  if (laps) state.laps = laps;
  if (phase !== 'pre') state.lap = phase === 'FT' ? laps || lap : lap;
  state.status = st;
  state.statusShort = stShort;

  if (phase === 'pre') {
    state.kickoffAt = Math.floor(Date.parse(s.d) / 1000) || undefined;
    state.lap = 0;
    // La parrilla: la pole y las diferencias de la clasificación.
    const grid = [...(s.grid ?? [])].sort((a, b) => a.p - b.p);
    const t0 = secs(grid[0]?.tm);
    state.podium = grid.slice(0, 3).map((g, i): LiveActivityPodiumRow => {
      const t = secs(g.tm);
      const gap = i === 0 ? 'Pole' : t0 != null && t != null ? `+${(t - t0).toFixed(3)}` : '';
      return { code: code(names, g.d), gap, colorHex: teamColor(names, g.t) };
    });
    if (!state.podium.length) delete state.podium;
    if (mineId) {
      const g = grid.find(x => x.d === mineId);
      const t = names.drivers?.[mineId]?.t ?? g?.t ?? null;
      state.mine = {
        code: code(names, mineId), name: short(names, mineId), colorHex: teamColor(names, t),
        pos: g?.p ?? 0, gap: g ? `Sale ${ord(g.p)}` : '',
      };
    }
    state.lastEventText = laps ? `Parrilla de salida · ${laps} vueltas` : 'Parrilla de salida';
  } else {
    const rows = (s.R ?? []).slice().sort((a, b) => a.p - b.p);
    const run = rows.filter(r => !r.o);
    state.podium = run.slice(0, 3).map((r, i) => ({
      code: code(names, r.d),
      gap: i === 0 ? (phase === 'FT' ? 'Ganador' : 'Líder') : gapOf(r, i),
      colorHex: teamColor(names, r.t),
    }));
    if (!state.podium.length) delete state.podium;
    if (mineId) {
      const r = rows.find(x => x.d === mineId);
      if (r) {
        const idx = run.indexOf(r);
        const mine: LiveActivityMine = {
          code: code(names, mineId), name: short(names, mineId), colorHex: teamColor(names, r.t),
          pos: r.p, gap: r.o ?? (idx >= 0 ? gapOf(r, idx) : ''),
        };
        if (r.g && r.g > r.p && !r.o) mine.gained = r.g - r.p;
        state.mine = mine;
      }
    }
    if (phase === 'FT' && s.fl?.d) {
      state.lastEventText = `⏱ Vuelta rápida · ${short(names, s.fl.d)}${s.fl.time ? ` ${s.fl.time}` : ''}`;
    } else if (mem.ev && mem.evAt && (nowSec - mem.evAt <= EVENT_SEC || phase === 'BRK')) {
      state.lastEventText = mem.ev;
    }
    if (mem.hotAt && nowSec - mem.hotAt <= HOT_SEC && phase === 'LIVE') state.hot = 0;
  }

  const leader = state.podium?.[0]?.code ?? '';
  const winner = phase === 'FT' ? (s.R ?? []).filter(r => !r.o).sort((a, b) => a.p - b.p)[0]?.d : undefined;
  // Urgente: fase, bandera roja, nuevo líder y la posición del piloto propio.
  const core = JSON.stringify([state.phase, st ?? '', leader, state.mine?.pos ?? 0, end]);
  return {
    state: clean(state),
    core,
    end,
    alert(prevCore) {
      if (!prevCore || prevCore === core) return null;
      if (end && st === 'Final') return { title: '🏁 Bandera a cuadros', body: winner ? `Gana ${short(names, winner)}` : 'Final' };
      // Solo las sesiones con vueltas (carrera y sprint): una práctica no tiene «luces fuera».
      if (phase === 'LIVE' && laps > 0 && wasPre(prevCore)) return { title: '🚦 ¡Luces fuera!', body: `${laps} vueltas` };
      return null;
    },
  };
}
