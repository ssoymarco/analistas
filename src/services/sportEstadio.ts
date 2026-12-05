/**
 * services/sportEstadio.ts — Modo Estadio de un partido de básquetbol, NFL o béisbol.
 *
 * Como el de fútbol (services/estadio.ts), lo hace el servidor (`spEstadio`,
 * functions/src/sport-estadio.ts): el teléfono le manda su token, el retraso y los
 * temas que tiene de ese deporte; el servidor lo silencia en ese partido y le manda
 * los avisos por token unos minutos después. Aquí se guarda qué partidos lo tienen
 * encendido (para el botón 🏟️, la franja y para no quitar el tema de silencio).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { getFunctions, httpsCallable } from 'firebase/functions';
import app from './firebase';
import { fcmReady } from './fcmInit';
import { EstadioError } from './estadio';
import { sportTopics, type SportTopicsInput } from './sportTopicsCore';
import {
  SP_GAME_SPAN_SEC, spMuteTopic,
  type SpEstadioRequest, type SpEstadioResponse, type SpEstadioSport,
} from '../../functions/src/shared/sport-estadio';

export type { SpEstadioSport };

const KEY = 'analistas_sp_estadio_v1';

/** `${sport}:${gameId}` → retraso y hasta cuándo vale. */
type Sessions = Record<string, { delayMin: number; endsAt: number; kickoff?: number; sig?: string }>;

let sessions: Sessions = {};
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

const keyOf = (sport: SpEstadioSport, gameId: string) => `${sport}:${gameId}`;

function alive(all: Sessions): Sessions {
  const now = Math.floor(Date.now() / 1000);
  const out: Sessions = {};
  for (const [k, s] of Object.entries(all)) if (s && s.endsAt > now) out[k] = s;
  return out;
}

async function load(): Promise<void> {
  if (loaded) return;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    sessions = alive(raw ? (JSON.parse(raw) as Sessions) : {});
  } catch { sessions = {}; }
  loaded = true;
  emit();
}

async function save(next: Sessions): Promise<void> {
  sessions = alive(next);
  emit();
  await AsyncStorage.setItem(KEY, JSON.stringify(sessions)).catch(() => {});
}

/** Partidos con el modo encendido, por deporte (para services/sportTopics.ts). */
export function sportEstadioHeld(): { bk: string[]; nfl: string[]; bb: string[] } {
  const out = { bk: [] as string[], nfl: [] as string[], bb: [] as string[] };
  for (const k of Object.keys(alive(sessions))) {
    const [sp, id] = k.split(':') as [SpEstadioSport, string];
    if (out[sp]) out[sp].push(id);
  }
  return out;
}

export function sportEstadioLoaded(): boolean { return loaded; }

/** Cambia cuando se enciende o apaga uno (y al leerse del teléfono). */
export function useSportEstadioVersion(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    const l = () => setN(x => x + 1);
    listeners.add(l);
    load();
    return () => { listeners.delete(l); };
  }, []);
  return n;
}

/** El modo de un partido: si está encendido y con cuántos minutos. */
export function useSportEstadio(sport: SpEstadioSport, gameId: string): { on: boolean; delayMin: number } {
  useSportEstadioVersion();
  const s = alive(sessions)[keyOf(sport, gameId)];
  return { on: !!s, delayMin: s?.delayMin ?? 0 };
}

async function call(req: SpEstadioRequest): Promise<SpEstadioResponse> {
  try {
    const fn = httpsCallable<SpEstadioRequest, SpEstadioResponse>(getFunctions(app, 'us-central1'), 'spEstadio', { timeout: 20_000 });
    return (await fn(req)).data;
  } catch (err) {
    const text = `${(err as { code?: string }).code ?? ''} ${(err as Error)?.message ?? ''}`;
    throw new EstadioError(/match-finished/.test(text) ? 'match-finished' : 'failed');
  }
}

async function token(): Promise<string> {
  const t = await fcmReady();
  if (!t) throw new EstadioError('no-push');
  return t;
}

/**
 * Enciende (o cambia el retraso). `topicsInput` es lo mismo que usa la
 * reconciliación de temas: de ahí salen los temas que el servidor revisa.
 */
export async function startSportEstadio(
  sport: SpEstadioSport, gameId: string, kickoffSec: number, delayMin: number, topicsInput: SportTopicsInput,
): Promise<void> {
  await load();
  const topics = topicsFor(sport, gameId, topicsInput);
  const res = await call({
    action: 'start', sport, gameId, fcmToken: await token(), delayMin, topics, kickoff: kickoffSec,
    platform: Platform.OS === 'android' ? 'android' : 'ios',
  });
  const endsAt = res.endsAt ?? Math.max(kickoffSec, Math.floor(Date.now() / 1000)) + SP_GAME_SPAN_SEC[sport];
  await save({ ...sessions, [keyOf(sport, gameId)]: { delayMin: res.delayMin || delayMin, endsAt, kickoff: kickoffSec, sig: topics.join(',') } });
}

/** Los temas de ese deporte que le van al servidor (sin los silencios de otros partidos). */
function topicsFor(sport: SpEstadioSport, gameId: string, input: SportTopicsInput): string[] {
  const { wanted } = sportTopics({ ...input, held: undefined });
  const mute = spMuteTopic(sport, gameId);
  return [...wanted].filter(t => t.startsWith(`${sport}_`) && (!t.includes('_mute_') || t === mute)).sort();
}

/**
 * Si a media sesión cambió lo que sigues o tus avisos de ese deporte, el servidor
 * recibe los temas nuevos (un `start` con el mismo retraso). Solo llama cuando
 * cambian; lo usa services/sportTopics.ts en cada reconciliación.
 */
export async function refreshSportEstadio(input: SportTopicsInput): Promise<void> {
  await load();
  for (const [k, s] of Object.entries(alive(sessions))) {
    const [sport, gameId] = k.split(':') as [SpEstadioSport, string];
    const topics = topicsFor(sport, gameId, input);
    if (s.sig === topics.join(',') || !s.kickoff) continue;
    try {
      await startSportEstadio(sport, gameId, s.kickoff, s.delayMin, input);
    } catch { /* se intenta en la próxima */ }
  }
}

export async function stopSportEstadio(sport: SpEstadioSport, gameId: string): Promise<void> {
  await load();
  await call({ action: 'stop', sport, gameId, fcmToken: await token() });
  const next = { ...sessions };
  delete next[keyOf(sport, gameId)];
  await save(next);
}
