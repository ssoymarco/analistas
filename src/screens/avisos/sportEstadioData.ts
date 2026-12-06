// Los próximos tres partidos de tus equipos en básquetbol (NBA), NFL o béisbol, para la
// hoja «🏟️ Modo Estadio» de sus Notificaciones (`estList` de nfl.js y bb.js, `est:bk` de
// app.js). Una sola lectura al abrir la hoja: los partidos de los próximos 8 días.
import { useEffect, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { useFavorites } from '../../contexts/FavoritesContext';
import { BK_COL, type BkGameDoc } from '../../../functions/src/shared/basketball/model';
import { NFL_COL, type NflGameDoc } from '../../../functions/src/shared/nfl/model';
import { BB_COL, BB_LEAGUES, type BbGameDoc } from '../../../functions/src/shared/baseball/model';
import { bbClubOf } from '../../services/baseball/types';
import { BK_ESTADIO_LEAGUES } from '../../components/SportEstadio';
import type { SpEstadioSport } from '../../services/sportEstadio';

export interface SportEstadioItem {
  id: string;
  timestamp: number;
  /** Visitante (izquierda) y local, como en el prototipo: «Lakers en Celtics». */
  L: { name: string; logo: string };
  R: { name: string; logo: string };
  /** «NBA», «NFL · Semana 14», «LMP». */
  league: string;
  teamIds: string[];
}

const SPAN = { bk: 4 * 3600, nfl: 4 * 3600, bb: 5 * 3600 };
const AHEAD = 8 * 86400;

export function useSportEstadioGames(sport: SpEstadioSport, open: boolean): { games: SportEstadioItem[]; loading: boolean } {
  const { followedSportKeys } = useFavorites();
  const [games, setGames] = useState<SportEstadioItem[]>([]);
  const [loading, setLoading] = useState(false);
  const pre = `${sport}:team:`;
  const teams = followedSportKeys.filter(k => k.startsWith(pre)).map(k => k.slice(pre.length));
  const key = teams.sort().join(',');

  useEffect(() => {
    if (!open) return;
    const mine = new Set(key ? key.split(',') : []);
    if (!mine.size) { setGames([]); return; }
    let alive = true;
    setLoading(true);
    const now = Math.floor(Date.now() / 1000);
    const col = sport === 'bk' ? BK_COL.games : sport === 'nfl' ? NFL_COL.games : BB_COL.games;
    getDocs(query(collection(db, col), where('timestamp', '>=', now - SPAN[sport]), where('timestamp', '<', now + AHEAD)))
      .then(snap => {
        const out: SportEstadioItem[] = [];
        snap.forEach(d => {
          const it = toItem(sport, d.data());
          if (it && it.teamIds.some(id => mine.has(id))) out.push(it);
        });
        out.sort((a, b) => a.timestamp - b.timestamp);
        if (alive) setGames(out.slice(0, 3));
      })
      .catch(() => { if (alive) setGames([]); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [open, sport, key]);

  return { games, loading };
}

function toItem(sport: SpEstadioSport, raw: unknown): SportEstadioItem | null {
  if (sport === 'bb') {
    const g = raw as BbGameDoc;
    if (g.status !== 'scheduled' && g.status !== 'live') return null;
    return {
      id: String(g.id), timestamp: g.timestamp,
      L: { name: g.away.shortName, logo: g.away.logo }, R: { name: g.home.shortName, logo: g.home.logo },
      league: BB_LEAGUES[g.lg]?.short ?? '',
      teamIds: [String(g.away.club ?? bbClubOf(g.away.id)), String(g.home.club ?? bbClubOf(g.home.id))],
    };
  }
  const g = raw as BkGameDoc | NflGameDoc;
  if (g.status !== 'scheduled' && g.status !== 'live') return null;
  if (sport === 'bk' && !BK_ESTADIO_LEAGUES.has(String((g as BkGameDoc).leagueId))) return null;
  return {
    id: String(g.id), timestamp: g.timestamp,
    L: { name: g.awayTeam.shortName, logo: g.awayTeam.logo }, R: { name: g.homeTeam.shortName, logo: g.homeTeam.logo },
    league: sport === 'nfl' ? `NFL · ${(g as NflGameDoc).roundLabel}` : (g as BkGameDoc).league,
    teamIds: [String(g.awayTeam.id), String(g.homeTeam.id)],
  };
}
