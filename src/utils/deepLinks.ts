/**
 * deepLinks.ts — maneja las URLs `analistas://match/{id}` del Live Activity
 * (y `analistas://la/{clave}` de las de NBA, NFL, béisbol y Motor).
 *
 * El widget (targets/live-activity/index.swift) SIEMPRE tuvo su widgetURL
 * apuntando aquí, pero nadie del lado JS la escuchaba: el tap abría la app en
 * la pantalla de inicio (reporte del dueño, 4 jul 2026). Este módulo traduce
 * la URL a navegación usando la misma maquinaria que los taps de
 * notificaciones FCM (navigateToMatch + stub; MatchDetail carga el fixture
 * real vía useFixtureDetail(id), el stub solo pinta el primer frame).
 *
 * Formato aceptado (query params opcionales — el widget de builds ≥45 los
 * manda para un primer frame con nombres/marcador; el de build 44 solo manda
 * el path con el id):
 *   analistas://match/123?home=Canad%C3%A1&away=Marruecos&hs=0&as=1&phase=2H
 */

import { Linking } from 'react-native';
import { navigateToMatch, openSportTarget } from './navigationRef';
import { getF1CurrentSeason } from '../services/f1/read';
import type { Match } from '../data/types';

/**
 * La tarjeta de los demás deportes (contrato v3): analistas://la/{clave}, con la
 * clave de liveActivityKey ('bk-123', 'nfl-456', 'bb-789', 'f1-<sesión>'). Fútbol sigue
 * con analistas://match/{id}. Abre el partido como si fuera un aviso.
 */
async function openLockKey(url: string): Promise<boolean> {
  const m = /^analistas(?:beta)?:\/\/la\/([^/?#]+)/i.exec(url);
  if (!m) return false;
  const key = decodeURIComponent(m[1]);
  const sp = /^(bk|nfl|bb|f1)-(.+)$/.exec(key);
  if (!sp) {
    // Sin prefijo: un partido de fútbol.
    navigateToMatch(matchFromUrl(`analistas://match/${encodeURIComponent(key)}`) as Match);
    return true;
  }
  const [, sport, id] = sp;
  if (sport === 'bk' || sport === 'nfl') {
    openSportTarget({ sport: sport === 'bk' ? 'basketball' : 'nfl', gameId: id });
    return true;
  }
  if (sport === 'bb') {
    openSportTarget({ sport: 'baseball', gameId: id });
    return true;
  }
  // Motor: la sesión está dentro de un Gran Premio de la temporada en curso.
  try {
    const season = await getF1CurrentSeason();
    const gp = season?.gps.find(g => g.s.some(x => x.id === id));
    if (gp) openSportTarget({ sport: 'f1', gp: gp.id, k: gp.s.find(x => x.id === id)?.k ?? '', session: id });
  } catch { /* sin conexión: se queda donde está */ }
  return true;
}

function matchFromUrl(url: string): Match | null {
  // Parsing MANUAL a propósito: `new URL()`/searchParams no tienen precedente
  // en este cliente y el polyfill varía por runtime — un deep link no puede
  // depender de eso. Formato: analistas://match/{id}[?k=v&...]
  // La app de pruebas (Beta) usa el esquema analistasbeta://.
  const m = /^analistas(?:beta)?:\/\/match\/([^/?#]+)(?:\?([^#]*))?/i.exec(url);
  if (!m) return null;
  const matchId = decodeURIComponent(m[1]);
  if (!matchId) return null;

  const q: Record<string, string> = {};
  if (m[2]) {
    for (const pair of m[2].split('&')) {
      const eq = pair.indexOf('=');
      if (eq <= 0) continue;
      try {
        q[decodeURIComponent(pair.slice(0, eq))] =
          decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, ' '));
      } catch { /* param malformado — ignorar */ }
    }
  }

  const num = (v: string | undefined): number => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const phase = q.phase ?? '';
  const status: Match['status'] =
    phase === 'FT' ? 'finished' : phase === 'pre' ? 'scheduled' : 'live';

  const homeName = q.home ?? '';
  const awayName = q.away ?? '';
  return {
    id: matchId,
    homeTeam: { id: '', name: homeName, shortName: homeName, logo: '' },
    awayTeam: { id: '', name: awayName, shortName: awayName, logo: '' },
    homeScore: num(q.hs),
    awayScore: num(q.as),
    league: '',
    leagueId: '',
    date: new Date().toISOString().slice(0, 10),
    isFavorite: false,
    status,
    time: '',
  } as Match;
}

/** Registra los listeners de deep link (evento + URL inicial de cold start).
 *  Devuelve el cleanup. navigateToMatch ya maneja la cola pre-navigator y el
 *  dedup, así que aquí solo se traduce URL → stub. */
export function initDeepLinks(): () => void {
  const handle = (url: string | null) => {
    if (!url) return;
    if (/^analistas(?:beta)?:\/\/la\//i.test(url)) {
      openLockKey(url).catch(() => {});
      return;
    }
    const match = matchFromUrl(url);
    if (match) navigateToMatch(match);
  };

  // App ya abierta (background → tap del Live Activity)
  const sub = Linking.addEventListener('url', e => handle(e.url));
  // App cerrada (cold start desde el tap)
  Linking.getInitialURL().then(handle).catch(() => {});

  return () => sub.remove();
}
