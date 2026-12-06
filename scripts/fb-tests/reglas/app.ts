// El lado de la app de la prueba de reglas: un «teléfono de mentira» es lo que la app guarda en el teléfono (a quién
// sigue, sus rivales, sus interruptores). Con eso, el código REAL de la app decide a qué temas se suscribe
// (src/services/fcmTopics.ts) y qué pide al servidor al encender Modo Estadio (src/services/estadio.ts).
// reglas.check.js empaqueta este archivo con los mismos sustitutos que estadio-app.check.js.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as mensajeria from '@react-native-firebase/messaging';
import { reconcileSubscriptions, rivalEventsFromPrefs, teamEventsFromPrefs } from '../../../src/services/fcmTopics';
import { wantsForMatch } from '../../../src/services/estadio';
import { needsMatchSession } from '../../../src/services/matchSession';
import { FAVORITES_KEYS } from '../../../src/services/football/legacyMigration';
import { DEFAULT_NOTIFICATION_PREFS, MUTED_KEY, OVERRIDES_KEY, PREFS_KEY } from '../../../src/contexts/NotificationPrefsContext';

export interface Telefono {
  equipos?: string[];
  rivales?: string[];
  jugadores?: string[];
  /** Interruptores que cambian respecto a los de fábrica. */
  prefs?: Record<string, boolean>;
  /** Partidos silenciados. */
  silenciados?: string[];
  /** «Notificaciones de este partido»: interruptores de un solo partido. */
  ajustesPartido?: Record<string, Record<string, boolean>>;
  /** Partidos seguidos uno por uno con su campana («Seguir solo este partido»). */
  partidosSeguidos?: string[];
}

export const PREFS_DE_FABRICA = DEFAULT_NOTIFICATION_PREFS;

/** Los temas a los que queda suscrito el teléfono, según el código de la app. */
export async function temasDe(t: Telefono): Promise<string[]> {
  await AsyncStorage.clear();
  const llamadas = (mensajeria as unknown as { calls: Array<{ op: 'sub' | 'unsub'; topic: string }> }).calls;
  llamadas.length = 0;
  const prefs = { ...DEFAULT_NOTIFICATION_PREFS, ...(t.prefs ?? {}) };
  await reconcileSubscriptions({
    teamIds: t.equipos ?? [],
    leagueIds: [],
    playerIds: t.jugadores ?? [],
    rivalTeamIds: t.rivales ?? [],
    rivalEvents: rivalEventsFromPrefs(prefs),
    teamEvents: teamEventsFromPrefs(prefs),
    reminderLead: prefs.matchReminderMinutes,
    enabled: prefs.notificationsEnabled,
    muteMatchIds: t.silenciados ?? [],
  });
  const temas = new Set<string>();
  for (const c of llamadas) { if (c.op === 'sub') temas.add(c.topic); else temas.delete(c.topic); }
  return [...temas].sort();
}

async function guarda(t: Telefono) {
  await AsyncStorage.clear();
  const pon = (k: string, v: unknown) => AsyncStorage.setItem(k, JSON.stringify(v));
  await pon(FAVORITES_KEYS.teams, t.equipos ?? []);
  await pon(FAVORITES_KEYS.rivals, t.rivales ?? []);
  await pon(FAVORITES_KEYS.players, t.jugadores ?? []);
  await pon(FAVORITES_KEYS.matches, t.partidosSeguidos ?? []);
  await pon(PREFS_KEY, { ...DEFAULT_NOTIFICATION_PREFS, ...(t.prefs ?? {}) });
  if (t.ajustesPartido) await pon(OVERRIDES_KEY, t.ajustesPartido);
  await pon(MUTED_KEY, t.silenciados ?? []);
}

/** Lo que la app le pide al servidor al encender Modo Estadio en un partido. */
export async function estadioDe(t: Telefono, partido: { id: string; homeTeamId: string; awayTeamId: string }) {
  await guarda(t);
  return wantsForMatch(partido);
}

/**
 * «Notificaciones de este partido» (o su campana) sin Modo Estadio: si la app abre una sesión sin retraso en el
 * servidor (src/services/matchSession.ts), lo que le pide; si no, null.
 */
export async function sesionDe(t: Telefono, partido: { id: string; homeTeamId: string; awayTeamId: string }) {
  await guarda(t);
  if (!(await needsMatchSession(partido.id))) return null;
  return wantsForMatch(partido);
}
