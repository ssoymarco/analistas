/**
 * la/fb.ts — las automáticas de fútbol (la tarjeta en sí no cambia: football/live-activities.ts).
 *
 * El poller de fútbol (fbPollLive) ya trae los partidos de los próximos 16 minutos: una vez por
 * minuto se los pasa a la pasada de las automáticas (auto.ts), con los equipos que la hacen
 * automática ('fb:<id>') y los atributos que la app pondría (colores de la app, sin bandera:
 * el escudo sale del grupo de apps si la app lo guardó, o un círculo con las siglas y el color).
 */

import * as logger from 'firebase-functions/logger';
import type { FbMatchDoc } from '../shared/football/model';
import type { MatchActivityAttributes } from '../live-activity-contract';
import { buildStateFromMatchDoc } from '../football/live-activities';
import { displayLeague } from '../football/notify';
import { autoStartPass, type AutoGame } from './auto';
import { LABELS_ES, fbColors } from './common';
import { autoEnabled } from './send';

export function fbAttributes(m: FbMatchDoc): MatchActivityAttributes {
  const [ch, ca] = fbColors(m.homeTeam, m.awayTeam);
  const team = (t: FbMatchDoc['homeTeam'], c: string) => ({
    name: t.name || '', shortName: t.shortName || '', colorHex: c, crest: `fb-${t.id}`,
  });
  return {
    matchId: m.id,
    home: team(m.homeTeam, ch),
    away: team(m.awayTeam, ca),
    leagueName: displayLeague(m.league),
    sport: 'fb',
    labels: LABELS_ES,
  };
}

const OVER = new Set(['FT', 'AET', 'PEN', 'PST', 'CANC', 'ABD', 'AWD', 'WO']);

export async function laFootballAuto(docs: FbMatchDoc[]): Promise<void> {
  if (!autoEnabled() || !docs.length) return;
  try {
    const games: AutoGame[] = docs.map(m => ({
      key: m.id, sport: 'fb', kickoff: m.timestamp,
      over: m.status === 'finished' || OVER.has(String(m.statusShort)),
      teams: [`fb:${m.homeTeam.id}`, `fb:${m.awayTeam.id}`],
      title: `⚽ ${m.homeTeam.name} vs ${m.awayTeam.name}`,
      logos: { home: m.homeTeam.logo, away: m.awayTeam.logo },
      async build() {
        return { attrs: fbAttributes(m), state: buildStateFromMatchDoc(m, 3) };
      },
    }));
    await autoStartPass(games);
  } catch (err) {
    logger.warn('la fb auto: falló', { err: String(err) });
  }
}
