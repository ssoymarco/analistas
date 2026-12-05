// Datos de las pantallas de Notificaciones: el permiso del teléfono, los
// interruptores agrupados como los muestra el prototipo y los próximos partidos
// de tus equipos para la hoja de Modo Estadio.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useNotificationPrefs, type NotificationPrefs } from '../../contexts/NotificationPrefsContext';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useTeamsWithFamily } from '../../hooks/useTeamsWithFamily';
import { getTeamsFixturesBetween } from '../../services/football/matches';
import { resolveFollowedTeams } from '../../services/football/search';
import type { Match } from '../../data/types';

/**
 * Permiso de avisos del teléfono, leído del sistema al abrir y cada vez que la
 * app vuelve al frente (por si la persona lo cambió en Ajustes).
 */
export function useSystemPermission(): 'granted' | 'denied' | 'undetermined' {
  const [status, setStatus] = useState<'granted' | 'denied' | 'undetermined'>('granted');
  useEffect(() => {
    let alive = true;
    const read = () => {
      Notifications.getPermissionsAsync()
        .then(r => { if (alive) setStatus(r.status === 'granted' ? 'granted' : r.status === 'denied' ? 'denied' : 'undetermined'); })
        .catch(() => {});
    };
    read();
    const sub = AppState.addEventListener('change', st => { if (st === 'active') read(); });
    return () => { alive = false; sub.remove(); };
  }, []);
  return status;
}

/**
 * Los interruptores de fútbol del prototipo, sobre los ajustes que la app ya
 * guarda. El servidor solo distingue seis clases de aviso por equipo, así que
 * «Tarjetas» mueve amarillas y rojas juntas, «Desarrollo y final» mueve medio
 * tiempo, final, cambios y VAR juntos (igual que la pantalla anterior), y «Avisos
 * de tus rivales» mueve las tres clases de Modo Rival.
 */
export function useFootballToggles() {
  const { prefs, togglePref, updatePrefs, setMatchReminderMinutes } = useNotificationPrefs();
  const cards = prefs.yellowCards || prefs.redCards;
  const flow = prefs.halftime || prefs.matchEnd || prefs.substitutions;
  const rival = prefs.rivalResult || prefs.rivalRedCard || prefs.rivalPenMiss;
  const toggleCards = useCallback(() => updatePrefs({ yellowCards: !cards, redCards: !cards }), [cards, updatePrefs]);
  const toggleFlow = useCallback(
    () => updatePrefs({ halftime: !flow, matchEnd: !flow, substitutions: !flow, var: !flow }),
    [flow, updatePrefs],
  );
  const toggleRival = useCallback(
    () => updatePrefs({ rivalResult: !rival, rivalRedCard: !rival, rivalPenMiss: !rival }),
    [rival, updatePrefs],
  );
  return { prefs, togglePref, setMatchReminderMinutes, cards, flow, rival, toggleCards, toggleFlow, toggleRival };
}

/** Lo que dice el renglón de fútbol en el índice («goles, tarjetas, final» o «Apagadas»). */
export function footballSummary(prefs: NotificationPrefs, words: { off: string; goals: string; cards: string; end: string }): string {
  if (prefs.footballEnabled === false) return words.off;
  const cards = prefs.yellowCards || prefs.redCards;
  const flow = prefs.halftime || prefs.matchEnd || prefs.substitutions;
  return [prefs.goals && words.goals, cards && words.cards, flow && words.end].filter(Boolean).join(', ');
}

/** Nombres de tus rivales de fútbol, para «Cuando le va mal a …». */
export function useRivalNames(): string[] {
  const { rivalTeamIds } = useFavorites();
  const [names, setNames] = useState<Record<string, string>>({});
  const key = rivalTeamIds.join(',');
  useEffect(() => {
    if (!rivalTeamIds.length) return;
    let alive = true;
    resolveFollowedTeams(rivalTeamIds.map(String))
      .then(found => {
        if (!alive) return;
        setNames(Object.fromEntries(found.map(t => [String(t.id), t.name])));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => rivalTeamIds.map(id => names[String(id)]).filter((n): n is string => !!n), [key, names]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** «A», «A y B», «A, B y C». */
export function joinNames(names: string[], and: string): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} ${and} ${names[names.length - 1]}`;
}

const HOUR = 3600;
/** Lo que dura un partido de fútbol, para no ofrecer uno que ya terminó (el `DUR` del prototipo). */
const MATCH_SPAN = 2.5 * HOUR;

/**
 * Los próximos tres partidos de tus equipos (o en juego), para la hoja de Modo
 * Estadio. Lee `fb_matches` solo mientras la hoja está abierta: dos consultas
 * por cada 30 equipos, nunca al proveedor.
 */
export function useEstadioMatches(open: boolean): { matches: Match[]; loading: boolean } {
  const { followedTeamIds } = useFavorites();
  const teamIds = useTeamsWithFamily(followedTeamIds);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(false);
  const key = teamIds.join(',');
  useEffect(() => {
    if (!open) return;
    if (!teamIds.length) { setMatches([]); return; }
    let alive = true;
    setLoading(true);
    const now = Math.floor(Date.now() / 1000);
    getTeamsFixturesBetween(teamIds, now - MATCH_SPAN, now + 15 * 24 * HOUR)
      .then(list => {
        if (!alive) return;
        setMatches(list.filter(m => m.status === 'scheduled' || m.status === 'live' || m.status === 'interrupted').slice(0, 3));
      })
      .catch(() => alive && setMatches([]))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [open, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return { matches, loading };
}
