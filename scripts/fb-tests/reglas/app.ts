// El lado de la app de la prueba de reglas: un «teléfono de mentira» es lo que la app guarda en el teléfono (a quién
// sigue, sus rivales, sus interruptores). Con eso, el código REAL de la app decide a qué temas se suscribe
// (src/services/fcmTopics.ts) y qué pide al servidor al encender Modo Estadio (src/services/estadio.ts).
// reglas.check.js empaqueta este archivo con los mismos sustitutos que estadio-app.check.js.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as mensajeria from '@react-native-firebase/messaging';
import { reconcileSubscriptions, rivalEventsFromPrefs, teamEventsFromPrefs } from '../../../src/services/fcmTopics';
import { wantsForMatch } from '../../../src/services/estadio';
import { FAVORITES_KEYS } from '../../../src/services/football/legacyMigration';
import { DEFAULT_NOTIFICATION_PREFS, OVERRIDES_KEY, PREFS_KEY } from '../../../src/contexts/NotificationPrefsContext';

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
    enabled: prefs.notificationsEnabled,
    muteMatchIds: t.silenciados ?? [],
  });
  const temas = new Set<string>();
  for (const c of llamadas) { if (c.op === 'sub') temas.add(c.topic); else temas.delete(c.topic); }
  return [...temas].sort();
}

/** Lo que la app le pide al servidor al encender Modo Estadio en un partido. */
export async function estadioDe(t: Telefono, partido: { id: string; homeTeamId: string; awayTeamId: string }) {
  await AsyncStorage.clear();
  const pon = (k: string, v: unknown) => AsyncStorage.setItem(k, JSON.stringify(v));
  await pon(FAVORITES_KEYS.teams, t.equipos ?? []);
  await pon(FAVORITES_KEYS.rivals, t.rivales ?? []);
  await pon(FAVORITES_KEYS.players, t.jugadores ?? []);
  await pon(PREFS_KEY, { ...DEFAULT_NOTIFICATION_PREFS, ...(t.prefs ?? {}) });
  if (t.ajustesPartido) await pon(OVERRIDES_KEY, t.ajustesPartido);
  return wantsForMatch(partido);
}
