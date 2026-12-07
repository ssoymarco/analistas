/**
 * la/common.ts — piezas puras de las Live Activities de todos los deportes (contrato v3).
 *
 * Diseño aprobado por el dueño el 5-dic-2026 (maqueta `la.js` / `la.css` del prototipo):
 * una sola anatomía para fútbol, NBA y NFL (liga y estado arriba, los dos equipos con el
 * marcador, lo último que pasó por lado, una franja de datos) y Motor con la vuelta y el podio.
 *
 * Nada de aquí toca Firestore ni FCM: lo usan los armadores de cada deporte (bk.ts, nfl.ts,
 * f1.ts), el que envía (send.ts), el que arranca solas las tarjetas (auto.ts) y las pruebas
 * sin red (scripts/fb-tests/la.check.js).
 */

import type { LiveActivityLabels, LiveActivitySport, MatchActivityState } from '../live-activity-contract';
import { BK_BY_CODE, BK_BY_ID, FB_KIT, FB_NATIONAL, NFL_BY_ID } from './colors.gen';

/** Textos fijos de la tarjeta. Las que arranca el servidor van en español, como todos sus avisos. */
export const LABELS_ES: LiveActivityLabels = {
  startsIn: 'Empieza en',
  startsInShort: 'En',
  today: 'Hoy',
  draw: 'Empate',
  lean: 'Hacia dónde se inclina',
  lap: 'Vuelta',
  laps: 'Vueltas',
  lightsIn: 'Luces en',
};

/** Una actualización por minuto como máximo (más las inmediatas: anotación, cambio de fase). */
export const MIN_GAP_MS = 60_000;
/** Tiempo que el número de quien anota queda encendido (un ciclo de actualización). */
export const HOT_SEC = 75;
/** Tiempo que «lo último» (racha, cambio de ventaja, nuevo líder) se queda en la tarjeta. */
export const EVENT_SEC = 180;
/** La automática se enciende este tiempo antes del inicio (la tarjeta de «antes» con su cuenta regresiva). */
export const AUTO_LEAD_SEC = 15 * 60;

// ── Ordinales y estados ───────────────────────────────────────────────────────

/** «1.er cuarto», «2.º cuarto», «3.er cuarto», «4.º cuarto», «Tiempo extra» (sin reloj: decisión del dueño). */
export function quarterName(q: number | null | undefined): string {
  if (!q || q <= 0) return '';
  if (q >= 5) return 'Tiempo extra';
  return `${q}.${q === 1 || q === 3 ? 'er' : 'º'} cuarto`;
}

/** «1.º», «14.º». */
export const ord = (n: number) => `${n}.º`;

/** Marcador por cuarto para el descanso: «1C 28–24 · 2C 31–30» (izquierda primero). */
export function quarterLine(left: number[], right: number[]): string {
  const n = Math.min(left.length, right.length);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    if (left[i] == null || right[i] == null) continue;
    out.push(`${i < 4 ? `${i + 1}C` : 'TE'} ${left[i]}–${right[i]}`);
  }
  return out.join(' · ');
}

/** «Dončić» de «L. Dončić» / «Luka Dončić»: el apellido para los renglones cortos. */
export function surname(name: string | null | undefined): string {
  const s = (name ?? '').trim();
  if (!s) return '';
  const noInitial = s.replace(/^(\S{1,3}\.\s+)+/, '');
  if (noInitial !== s) return noInitial;
  const parts = s.split(/\s+/);
  return parts.length > 1 ? parts.slice(1).join(' ') : s;
}

// ── Colores (espejo de los de la app) ─────────────────────────────────────────

const rgb = (h: string): [number, number, number] => {
  const n = parseInt(h.replace('#', '').slice(0, 6), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const near = (a: string, b: string) => {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110;
};
const GRAY = '#94a3b8';

/** Izquierda y derecha; si se parecen, la derecha usa su alterno o gris (`colors()` / `cols()` del prototipo). */
function pair(left: readonly [string, string], right: readonly [string, string]): [string, string] {
  const a = left[0];
  let b = right[0];
  if (near(a, b)) b = near(a, right[1]) ? GRAY : right[1];
  return [a, b];
}

export function fbColors(home: { id: string; shortName: string }, away: { id: string; shortName: string }): [string, string] {
  const kit = (t: { id: string; shortName: string }, fb: string): readonly [string, string] =>
    FB_KIT[t.id] ?? [FB_NATIONAL[t.shortName?.toUpperCase?.() ?? ''] ?? fb, GRAY];
  return pair(kit(home, '#ef4444'), kit(away, '#10b981'));
}

export function bkColors(left: { id: string; code?: string | null }, right: { id: string; code?: string | null }): [string, string] {
  const kit = (t: { id: string; code?: string | null }): readonly [string, string] =>
    BK_BY_CODE[t.code ?? ''] ?? [BK_BY_ID[t.id] ?? '#64748b', GRAY];
  return pair(kit(left), kit(right));
}

/** Béisbol: los colores van en el documento del juego (tabla propia, shared/baseball/teams.ts). */
export function bbColors(left: { colorHex?: string | null }, right: { colorHex?: string | null }): [string, string] {
  return pair([left.colorHex || '#64748b', GRAY], [right.colorHex || '#64748b', GRAY]);
}

export function nflColors(leftId: string, rightId: string): [string, string] {
  const kit = (id: string): readonly [string, string] => NFL_BY_ID[id] ?? ['#64748b', '#6B7280'];
  return pair(kit(leftId), kit(rightId));
}

// ── Lo último enviado y cuándo toca enviar ───────────────────────────────────

/** `lastState` de los registros de NBA, NFL y F1: cuándo se envió, lo urgente y todo. */
export interface SentMark {
  /** Unix ms del último envío. */
  t: number;
  /** Lo urgente (marcador, fase, estado, líder): si cambia, se envía en el momento. */
  c: string;
  /** Todo el estado: si no cambió, no se envía nada. */
  k: string;
}

export function encodeSent(m: SentMark): string {
  return JSON.stringify(m);
}

export function decodeSent(raw: string | undefined | null): SentMark | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<SentMark>;
    if (v && typeof v === 'object' && !Array.isArray(v) && typeof v.t === 'number' && typeof v.k === 'string') {
      return { t: v.t, c: String(v.c ?? ''), k: v.k };
    }
  } catch { /* formato viejo o roto: se trata como nunca enviado */ }
  return null;
}

/**
 * ¿Lo último enviado era la previa? `at` = posición de la fase en el núcleo de ese deporte.
 * Con esto la tarjeta avisa cuando empieza el partido (dueño, 6-dic-2026: tenía la tarjeta del
 * Clippers–Timberwolves en la pantalla de bloqueo y no se enteró del inicio).
 */
export function wasPre(prevCore: string | null, at = 0): boolean {
  if (!prevCore) return false;
  try { return (JSON.parse(prevCore) as unknown[])[at] === 'pre'; } catch { return false; }
}

export type SendDecision = 'now' | 'wait' | 'same';

/**
 * ¿Se envía ya? Igual que antes → nada. Primer envío, cambio urgente o final → ya.
 * Cualquier otro cambio, a lo más una vez por minuto (el resto del minuto espera, sin estampar).
 */
export function decideSend(prev: SentMark | null, core: string, key: string, nowMs: number, end = false): SendDecision {
  if (prev && prev.k === key) return 'same';
  if (!prev || end || prev.c !== core) return 'now';
  return nowMs - prev.t >= MIN_GAP_MS ? 'now' : 'wait';
}

/** Clave de deduplicación de un estado v3 (orden fijo de las llaves). */
export function stateKeyV3(s: MatchActivityState): string {
  const o = s as unknown as Record<string, unknown>;
  return JSON.stringify(Object.keys(o).sort().filter(k => o[k] !== undefined).map(k => [k, o[k]]));
}

/** Quita las llaves sin valor (FCM y el JSON del widget no las necesitan). */
export function clean<T extends object>(o: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') out[k] = v;
  return out as T;
}

// ── Prioridad y tope de tres ──────────────────────────────────────────────────

export interface ActiveSlot {
  /** Id del registro (liveActivities/{id}). */
  id: string;
  /** Encendida a mano (o de antes de v3, sin origen) → no se desplaza. */
  manual: boolean;
  /** Lugar en Siguiendo de lo que la hizo automática (menor = primero). */
  prio: number;
}

export type SlotPlan = { kind: 'start' } | { kind: 'evict'; id: string } | { kind: 'pending' };

/**
 * Tope de tres (decisión del dueño, 5-dic-2026): primero las que la persona encendió a mano,
 * luego las automáticas en el orden de Siguiendo; al terminar una, entra la siguiente.
 *  - Hay lugar → empieza.
 *  - Lleno y la nueva es a mano → saca a la automática de menor prioridad (si hay).
 *  - Lleno y la nueva es automática → espera (no se desplaza a otra automática a medio partido).
 */
export function planSlot(active: ActiveSlot[], cand: { manual: boolean }, max: number): SlotPlan {
  if (active.length < max) return { kind: 'start' };
  if (!cand.manual) return { kind: 'pending' };
  const autos = active.filter(a => !a.manual);
  if (!autos.length) return { kind: 'pending' };
  const worst = autos.reduce((w, a) => (a.prio > w.prio ? a : w), autos[0]);
  return { kind: 'evict', id: worst.id };
}

/** Prioridad de un partido para un dispositivo: el primer lugar en `follows` de sus equipos o pilotos. */
export function followPrio(follows: string[], teams: string[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (const t of teams) {
    const i = follows.indexOf(t);
    if (i >= 0 && i < best) best = i;
  }
  return best;
}

/** Deporte de una clave de tarjeta ('bk-123' → 'bk'; sin prefijo → 'fb'). */
export function sportOfKey(key: string): LiveActivitySport {
  const m = /^(bk|nfl|f1|bb)-/.exec(key);
  return (m ? m[1] : 'fb') as LiveActivitySport;
}
