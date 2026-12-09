// Lo que la bienvenida ofrece de los deportes que no son fútbol: equipos (o escuderías), ligas y
// figuras. Los equipos y las ligas son los mismos renglones de Siguiendo (`useSportSigItems`); las
// figuras son una lista corta, elegida a mano, de los nombres más grandes en activo de cada deporte:
//   - Motor: los pilotos de la parrilla, primero los más seguidos y después el orden del campeonato;
//   - NFL y NBA: sus estrellas, con el equipo que tienen hoy en nuestros datos;
//   - Béisbol: aún no hay jugadores para seguir (se sigue por equipo y por liga).
// Todo se sigue con las claves por deporte («nfl:player:1197»), como en el resto de la app.
import React, { useEffect, useMemo, useState } from 'react';
import { Image } from 'expo-image';
import type { SportId } from '../../ui/v2/icons';
import { CaraJugador } from '../../ui/v2/CaraJugador';
import { sportFollowKey } from '../../contexts/FavoritesContext';
import { normalize } from '../../utils/normalize';
import { BK_LEAGUES } from '../../services/basketball/types';
import type { BkPlayerSeasonDoc } from '../../services/basketball/types';
import type { NflPlayerDoc } from '../../services/nfl/types';
import { bkPlayerPhoto } from '../../services/basketball/photos';
import { findPlayerSeason } from '../bk/profiles/data';
import { getPlayers as getNflPlayers } from '../nfl/profiles/data';
import { sortByPop, useSportSigItems } from '../siguiendo/sportCatalog';
import type { SigItem } from '../siguiendo/useSigCatalog';

/** NFL: Mahomes, Allen, Lamar Jackson, Burrow, Hurts, Kelce, Barkley, Jefferson, Prescott, McCaffrey, Rodgers, Chase, Lamb, Henry. */
const NFL_STARS = ['1197', '1414', '291', '683', '830', '1215', '219', '2319', '2076', '1348', '1050', '690', '2088', '373'];
/**
 * NBA: LeBron, Curry, Durant, Giannis, Dončić, Jokić, Tatum, Jáquez (mexicano-estadounidense), Embiid,
 * Gilgeous-Alexander, Wembanyama, Edwards, Irving, Harden, Leonard, Davis, Lillard, Booker, Morant y Brunson.
 * Son los que llevan foto (services/basketball/photos.ts).
 */
const NBA_STARS = ['747', '661', '939', '807', '612', '621', '526', '793', '910', '878', '985', '820', '608', '722', '730', '745', '804', '932', '762', '856'];
/** Motor: apellidos de los pilotos más seguidos (los demás van en el orden del campeonato). */
const F1_STARS = ['verstappen', 'hamilton', 'leclerc', 'norris', 'perez', 'alonso', 'piastri', 'russell', 'sainz', 'colapinto'];

/** El logotipo de la Fórmula 1 (rojo: se ve en claro y en oscuro). Solo en la bienvenida, por decisión del dueño (9-dic-2026). */
const F1_LOGO = require('../../../assets/f1-logo.png');

const ini2 = (n: string) => n.split(/\s+/).map(w => w[0] ?? '').slice(0, 2).join('').toUpperCase();

export interface ObFig {
  item: SigItem;
  /** Clave del equipo donde juega («nfl:team:17»), para marcar «De tu equipo». */
  teamKey?: string;
}

export interface ObSportData {
  /** Equipos (o escuderías) por deporte, los más seguidos primero. Béisbol lleva su propia lista. */
  teams: Partial<Record<SportId, SigItem[]>>;
  /** Ligas por deporte. */
  leagues: Partial<Record<SportId, SigItem[]>>;
  /** Figuras por deporte. */
  figs: Partial<Record<SportId, ObFig[]>>;
  /** Todo junto, para encontrar un renglón por su clave. */
  byKey: Map<string, SigItem>;
}

export function useObSportData(sports: SportId[]): ObSportData {
  const items = useSportSigItems();
  const [nflP, setNflP] = useState<Record<string, NflPlayerDoc>>({});
  const [bkP, setBkP] = useState<Record<string, BkPlayerSeasonDoc>>({});
  const wantNfl = sports.includes('nfl');
  const wantBk = sports.includes('bk');

  useEffect(() => {
    if (!wantNfl) return;
    let alive = true;
    getNflPlayers(NFL_STARS).then(m => alive && setNflP(m)).catch(() => {});
    return () => { alive = false; };
  }, [wantNfl]);
  useEffect(() => {
    if (!wantBk) return;
    let alive = true;
    Promise.all(NBA_STARS.map(id => findPlayerSeason(id, BK_LEAGUES.nba.id).catch(() => null))).then(l => {
      if (!alive) return;
      const m: Record<string, BkPlayerSeasonDoc> = {};
      for (const d of l) if (d) m[d.playerId] = d;
      setBkP(m);
    });
    return () => { alive = false; };
  }, [wantBk]);

  return useMemo(() => {
    const teams: ObSportData['teams'] = {};
    const leagues: ObSportData['leagues'] = {};
    const figs: ObSportData['figs'] = {};
    const byKey = new Map<string, SigItem>();
    const sorted = sortByPop(items);
    for (const it of sorted) {
      if (!it.sp || it.type === 'event') continue;
      byKey.set(it.key, it);
      if (it.type === 'team') (teams[it.sp] ??= []).push(it);
      else if (it.type === 'league') {
        (leagues[it.sp] ??= []).push(it.sp === 'f1'
          ? { ...it, icon: sz => <Image source={F1_LOGO} style={{ width: sz * 1.2, height: sz * 0.3 }} contentFit="contain" /> }
          : it);
      }
    }
    const teamName = (sp: SportId, id: string | null | undefined) => (id ? byKey.get(sportFollowKey(sp as 'nfl', 'team', id))?.name : undefined);

    // Motor: los pilotos de la parrilla; los más seguidos primero.
    const drivers = items.filter(it => it.sp === 'f1' && it.type === 'player');
    const rank = (it: SigItem) => {
      const n = normalize(`${it.name} ${(it.aliases ?? []).join(' ')}`);
      const i = F1_STARS.findIndex(s => n.includes(s));
      return i < 0 ? 99 : i;
    };
    figs.f1 = drivers
      .map((it, i) => ({ it, i, r: rank(it) }))
      .sort((a, b) => a.r - b.r || a.i - b.i)
      .map(({ it }) => ({ item: it }));

    figs.nfl = NFL_STARS.filter(id => nflP[id]).map(id => {
      const p = nflP[id];
      const key = sportFollowKey('nfl', 'player', id);
      const item: SigItem = {
        key, fkey: key, id, sp: 'nfl', type: 'player', name: p.name,
        sub: [teamName('nfl', p.teamId), p.position].filter(Boolean).join(' · ') || 'NFL',
        round: true, icon: s => <CaraJugador uri={p.photo} size={s} />,
      };
      return { item, teamKey: p.teamId ? sportFollowKey('nfl', 'team', p.teamId) : undefined };
    });

    figs.bk = NBA_STARS.filter(id => bkP[id]).map(id => {
      const d = bkP[id];
      const key = sportFollowKey('bk', 'player', id);
      const name = d.fullName || d.name;
      const item: SigItem = {
        key, fkey: key, id, sp: 'bk', type: 'player', name,
        sub: teamName('bk', d.teamId) ?? 'NBA',
        round: true, icon: s => <CaraJugador initials={ini2(name)} source={bkPlayerPhoto(id)} size={s} />,
      };
      return { item, teamKey: sportFollowKey('bk', 'team', d.teamId) };
    });
    for (const l of Object.values(figs)) for (const f of l ?? []) byKey.set(f.item.key, f.item);
    return { teams, leagues, figs, byKey };
  }, [items, nflP, bkP]);
}
