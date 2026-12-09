// Lo que se puede seguir de los demás deportes, con la forma de los renglones de
// Siguiendo (`catalog()` del prototipo, app.js, y `NF.catalog()` / `BB.catalog()`):
//   - Básquetbol: los equipos de la NBA y de la LNBP (del calendario de cada liga) y las dos ligas;
//   - NFL: los 32 equipos (del calendario) y la liga;
//   - Béisbol: los clubes de MLB, LMB y LMP y las tres ligas (de nuestras tablas, sin leer nada);
//   - Motor: los pilotos y las escuderías en el orden del campeonato, y la Fórmula 1.
// Lo que sigues se guarda con «deporte:tipo:id» y esa misma clave es la `key` del renglón.
// Los calendarios y la temporada de F1 ya se leen en sus inicios; aquí se reusan (con su caché).
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { doc, getDoc } from 'firebase/firestore';
import type { TFunction } from 'i18next';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { SportIcon, type SportId } from '../../ui/v2/icons';
import { useV2 } from '../../theme/v2';
import { sportFollowIds, sportFollowKey, useFavorites } from '../../contexts/FavoritesContext';
import { CaraJugador } from '../../ui/v2/CaraJugador';
import { Text } from '../../ui/Text';
import { useSportNotif } from '../../services/sportNotif';
import { getBbLeaguesNow, bbIndexesOf, type BbSeasonIndex } from '../../services/baseball/read';
import { getLeaders as getNflLeaders, getPlayers as getNflPlayers } from '../nfl/profiles/data';
import { bkPlayerPhoto } from '../../services/basketball/photos';
import { findPlayerSeason } from '../bk/profiles/data';
import { gpState } from '../f1/home/f1Model';
import { dm, dwl, gpRange } from '../f1/home/f1Labels';
import type { NflPlayerDoc } from '../../services/nfl/types';
import type { BkPlayerSeasonDoc } from '../../services/basketball/types';
import { getBkCurrentIndexes, type BkSeasonIndex } from '../../services/basketball/read';
import { getNflCurrentIndex, type NflSeasonIndex } from '../../services/nfl/read';
import { BK_LEAGUES } from '../../services/basketball/types';
import { BB_LEAGUE_ID } from '../../services/baseball/read';
import { bbCatalogLeagues, bbCatalogTeams } from '../bb/catalog';
import { BbCrest, BbLeagueLogo } from '../bb/Crest';
import { useF1Season } from '../f1/home/useF1Home';
import { Dv, TeamLogo as F1TeamLogo } from '../f1/home/F1Bits';
import { db } from '../../services/firebase';
import { matchFromFb } from '../../services/football/mappers';
import type { FbMatchDoc } from '../../../functions/src/shared/football/model';
import type { Match } from '../../data/types';
import type { SigItem } from './useSigCatalog';

/** Orden de los deportes en «Todo» y en la búsqueda (`SPN`). */
export const SIG_SPORTS: SportId[] = ['fb', 'bk', 'nfl', 'bb', 'f1'];

/**
 * Sugeridos por popularidad (`POP` del prototipo). En la app el orden saldrá de cuánta gente sigue
 * cada cosa en tu país; por ahora es el orden de ejemplo para México. Fútbol usa sus listas curadas.
 */
const POP = ['Lakers', 'Warriors', 'Celtics', 'Bulls', 'Heat', 'Knicks', 'Mavericks', 'Spurs', 'Suns', 'Bucks', 'Cowboys', 'Steelers', '49ers', 'Chiefs', 'Patriots', 'Raiders', 'Packers', 'Eagles', 'Dolphins', 'Broncos',
  'Fuerza Regia', 'Diablos Rojos', 'Soles', 'Astros', 'Dorados', 'NBA', 'NFL', 'LNBP'];
const pop = (it: SigItem) => { const i = POP.indexOf(it.name); return i < 0 ? 999 : i; };

const bkLeagueLogo = (id: string) => `https://media.api-sports.io/basketball/leagues/${id}.png`;

function Logo({ uri, size }: { uri?: string | null; size: number }) {
  if (!uri) return null;
  return <Image source={{ uri }} style={{ width: size, height: size }} contentFit="contain" recyclingKey={uri} />;
}

function Emoji({ e, size }: { e: string; size: number }) {
  return <Text allowFontScaling={false} style={{ fontSize: Math.round(size * 0.6), lineHeight: Math.round(size * 0.8) }}>{e}</Text>;
}

/** Iniciales de un nombre («LeBron James» → «LJ»), para la NBA, que no trae fotos. */
const ini2 = (n: string) => n.split(/\s+/).map(w => w[0] ?? '').slice(0, 2).join('').toUpperCase();

/** Claves de los eventos sueltos: un partido con su campana o un Gran Premio. */
export const evKey = (sp: 'fb' | 'bk' | 'nfl' | 'bb' | 'f1', id: string) => `ev:${sp}:${id}`;

/** «sáb 12 dic · se quita solo al terminar». */
const evSubOf = (ts: number, t: TFunction) => {
  const iso = new Date(ts * 1000).toISOString();
  return t('sx.evGone', { d: `${dwl(iso, t)} ${dm(iso, t)}` });
};

/** Cuántos partidos de fútbol seguidos uno por uno se revisan (los más recientes). */
const MAX_FB_EVENTS = 30;

/**
 * Los partidos de fútbol que sigues solo con su campana (ninguno de los dos equipos), para «Solo un
 * evento». Se guardan en los partidos seguidos uno por uno (`FavoritesContext`); aquí salen los que
 * no han terminado, como los de los demás deportes. Se releen al volver a la pestaña.
 */
export function useFbEventItems(): SigItem[] {
  const { t } = useTranslation();
  const { favoriteIds } = useFavorites();
  const ids = useMemo(() => favoriteIds.slice(-MAX_FB_EVENTS), [favoriteIds]);
  const idsKey = ids.join(',');
  const [list, setList] = useState<Match[]>([]);
  const [tick, setTick] = useState(0);
  useFocusEffect(useCallback(() => { setTick(n => n + 1); }, []));
  useEffect(() => {
    if (!idsKey) { setList([]); return; }
    let alive = true;
    Promise.all(idsKey.split(',').map(id =>
      getDoc(doc(db, 'fb_matches', id))
        .then(s => (s.exists() ? matchFromFb(s.data() as FbMatchDoc) : null))
        .catch(() => null)))
      .then(l => { if (alive) setList(l.filter((m): m is Match => !!m)); });
    return () => { alive = false; };
  }, [idsKey, tick]);

  return useMemo(() => {
    const now = Date.now() / 1000;
    const followed = new Set(ids);
    return list
      // Sin terminar; y uno «programado» de hace más de un día ya no se va a jugar así.
      .filter(m => followed.has(m.id) && m.status !== 'finished' && (m.timestamp ?? 0) > now - 86_400)
      .sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0))
      .map<SigItem>(m => ({
        key: evKey('fb', m.id), id: m.id, sp: 'fb', type: 'event',
        name: `${m.homeTeam.shortName || m.homeTeam.name} vs ${m.awayTeam.shortName || m.awayTeam.name}`,
        sub: evSubOf(m.timestamp ?? now, t), aliases: [m.homeTeam.name, m.awayTeam.name, m.league ?? ''],
        icon: s => <Emoji e="⚽" size={s} />, route: { name: 'MatchDetail', params: { match: m } },
        ev: { kind: 'fb', id: m.id, homeTeamId: m.homeTeam.id, awayTeamId: m.awayTeam.id },
      }));
  }, [list, ids, t]);
}

function SportGlyph({ sport, size }: { sport: SportId; size: number }) {
  const v = useV2();
  return <SportIcon sport={sport} size={Math.round(size * 0.7)} color={v.t2} />;
}

/** Todo lo que se puede seguir de básquetbol, NFL, béisbol y Motor, ya ordenado. */
export function useSportSigItems(): SigItem[] {
  const { t } = useTranslation();
  const [bk, setBk] = useState<BkSeasonIndex[]>([]);
  const [nfl, setNfl] = useState<NflSeasonIndex | null>(null);
  const [bbIx, setBbIx] = useState<BbSeasonIndex[]>([]);
  const [nflSug, setNflSug] = useState<string[]>([]);
  const [nflP, setNflP] = useState<Record<string, NflPlayerDoc>>({});
  const [bkP, setBkP] = useState<Record<string, BkPlayerSeasonDoc>>({});
  const sd = useF1Season(true);
  const notif = useSportNotif();
  const { followedSportKeys } = useFavorites();
  const nflFol = useMemo(() => sportFollowIds(followedSportKeys, 'nfl', 'player'), [followedSportKeys]);
  const bkFol = useMemo(() => sportFollowIds(followedSportKeys, 'bk', 'player'), [followedSportKeys]);

  useEffect(() => {
    let alive = true;
    getBkCurrentIndexes().then(l => alive && setBk(l)).catch(() => {});
    getNflCurrentIndex()
      .then(ix => {
        if (!alive) return;
        setNfl(ix);
        // Jugadores sugeridos: los 4 primeros en yardas por pase, por tierra y por recepción (`CAT.sug`).
        if (ix) getNflLeaders(ix.season).then(ld => {
          if (!alive || !ld) return;
          setNflSug([...new Set(['py', 'ry', 'cy'].flatMap(k => (ld.categories[k] ?? []).slice(0, 4).map(x => x.split(',')[0])))]);
        }).catch(() => {});
      })
      .catch(() => {});
    getBbLeaguesNow().then(l => alive && setBbIx(bbIndexesOf(l))).catch(() => {});
    return () => { alive = false; };
  }, []);

  // Nombre y foto de los jugadores de NFL (seguidos y sugeridos) y de básquetbol (seguidos).
  const nflIds = useMemo(() => [...new Set([...nflFol, ...nflSug])].sort().join(','), [nflFol, nflSug]);
  useEffect(() => {
    if (!nflIds) return;
    let alive = true;
    getNflPlayers(nflIds.split(',')).then(m => alive && setNflP(m)).catch(() => {});
    return () => { alive = false; };
  }, [nflIds]);
  const bkIds = bkFol.slice().sort().join(',');
  useEffect(() => {
    if (!bkIds) return;
    let alive = true;
    Promise.all(bkIds.split(',').map(id => findPlayerSeason(id).catch(() => null))).then(l => {
      if (!alive) return;
      const m: Record<string, BkPlayerSeasonDoc> = {};
      for (const d of l) if (d) m[d.playerId] = d;
      setBkP(m);
    });
    return () => { alive = false; };
  }, [bkIds]);

  return useMemo(() => {
    const out: SigItem[] = [];
    const us = t('bb.country.us'), mx = t('bb.country.mx');

    // ── Básquetbol ──
    const seen = new Set<string>();
    const bkTeams: SigItem[] = [];
    for (const ix of bk) {
      const lnbp = ix.leagueId === BK_LEAGUES.lnbp.id;
      if (!lnbp && ix.leagueId !== BK_LEAGUES.nba.id && ix.leagueId !== BK_LEAGUES.nbaCup.id) continue;
      for (const tm of Object.values(ix.teams)) {
        if (seen.has(tm.id)) continue;
        seen.add(tm.id);
        const key = sportFollowKey('bk', 'team', tm.id);
        bkTeams.push({
          key, fkey: key, id: tm.id, sp: 'bk', type: 'team', name: tm.shortName || tm.name, sub: lnbp ? 'LNBP' : 'NBA',
          aliases: [tm.name, tm.code], icon: s => <Logo uri={tm.logo} size={s} />, route: { name: 'BkTeam', params: { teamId: Number(tm.id) } },
        });
      }
    }
    bkTeams.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    out.push(...bkTeams);
    for (const [lg, sub] of [[BK_LEAGUES.nba, us], [BK_LEAGUES.lnbp, mx]] as const) {
      const key = sportFollowKey('bk', 'league', lg.id);
      out.push({
        key, fkey: key, id: lg.id, sp: 'bk', type: 'league', name: lg.name, sub,
        icon: s => <Logo uri={bkLeagueLogo(lg.id)} size={s} />, route: { name: 'BkLeague', params: { leagueId: Number(lg.id) } },
      });
    }

    const bkTeamName = (id: string) => {
      for (const ix of bk) { const tm = ix.teams[id]; if (tm) return tm.shortName || tm.name; }
      return '';
    };
    for (const id of bkFol) {
      const d = bkP[id];
      if (!d) continue;
      const key = sportFollowKey('bk', 'player', id);
      out.push({
        key, fkey: key, id, sp: 'bk', type: 'player', name: d.name, sub: bkTeamName(d.teamId) || (d.leagueId === BK_LEAGUES.lnbp.id ? 'LNBP' : 'NBA'),
        aliases: [d.fullName], round: true, icon: s => <CaraJugador initials={ini2(d.fullName || d.name)} source={bkPlayerPhoto(id)} size={s} />,
        route: { name: 'BkPlayer', params: { playerId: Number(id) } },
      });
    }

    // Partidos sueltos con su campana (se quitan solos al terminar).
    const evSub = (ts: number) => evSubOf(ts, t);
    for (const [gid, ts] of Object.entries(notif.games.bk)) {
      let g: BkSeasonIndex['games'][number] | undefined, ix: BkSeasonIndex | undefined;
      for (const x of bk) { const y = x.games.find(r => r.id === gid); if (y) { g = y; ix = x; break; } }
      if (!g || !ix) continue;
      const a = ix.teams[g.awayId], h = ix.teams[g.homeId];
      out.push({
        key: evKey('bk', gid), id: gid, sp: 'bk', type: 'event', name: t('sx.evName', { a: a?.shortName || a?.name || '', h: h?.shortName || h?.name || '' }), sub: evSub(ts),
        icon: s => <Emoji e="🏀" size={s} />, route: { name: 'BkMatch', params: { gameId: Number(gid) } }, ev: { kind: 'game', sp: 'bk', id: gid, ts },
      });
    }

    // ── NFL ──
    const nflTeams = Object.values(nfl?.teams ?? {}).map<SigItem>(tm => {
      const key = sportFollowKey('nfl', 'team', tm.id);
      return {
        key, fkey: key, id: tm.id, sp: 'nfl', type: 'team', name: tm.shortName || tm.name,
        sub: [tm.conference, tm.division].filter(Boolean).join(' '), aliases: [tm.name, tm.code, tm.city ?? ''],
        icon: s => <Logo uri={tm.logo} size={s} />, route: { name: 'NflTeam', params: { teamId: Number(tm.id) } },
      };
    });
    nflTeams.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    out.push(...nflTeams);
    {
      const key = sportFollowKey('nfl', 'league', '1');
      out.push({ key, fkey: key, id: '1', sp: 'nfl', type: 'league', name: 'NFL', sub: us, icon: s => <SportGlyph sport="nfl" size={s} />, route: { name: 'NflLeague' } });
    }
    // Jugadores: los que sigues y los sugeridos (líderes).
    for (const id of [...new Set([...nflFol, ...nflSug])]) {
      const p = nflP[id];
      if (!p) continue;
      const key = sportFollowKey('nfl', 'player', id);
      const tm = p.teamId ? nfl?.teams[p.teamId] : undefined;
      out.push({
        key, fkey: key, id, sp: 'nfl', type: 'player', name: p.name, sub: tm ? tm.shortName || tm.name : 'NFL',
        round: true, icon: s => <CaraJugador uri={p.photo} size={s} />, route: { name: 'NflPlayer', params: { playerId: Number(id) } },
      });
    }
    for (const [gid, ts] of Object.entries(notif.games.nfl)) {
      const g = nfl?.games.find(x => x.id === gid);
      if (!g || !nfl) continue;
      const a = nfl.teams[g.awayId], h = nfl.teams[g.homeId];
      out.push({
        key: evKey('nfl', gid), id: gid, sp: 'nfl', type: 'event', name: t('sx.evName', { a: a?.shortName ?? '', h: h?.shortName ?? '' }), sub: evSub(ts),
        icon: s => <Emoji e="🏈" size={s} />, route: { name: 'NflMatch', params: { gameId: Number(gid) } }, ev: { kind: 'game', sp: 'nfl', id: gid, ts },
      });
    }

    // ── Béisbol ──
    for (const tm of bbCatalogTeams()) {
      out.push({
        key: tm.key, fkey: tm.key, id: tm.id, sp: 'bb', type: 'team', name: tm.name, sub: tm.tag, aliases: [tm.full, tm.code, tm.city],
        icon: s => <BbCrest team={tm} size={tm.noLogo ? s * 1.25 : s} />, route: { name: 'BbTeam', params: { teamId: tm.id } },
      });
    }
    for (const lg of bbCatalogLeagues()) {
      out.push({
        key: lg.key, fkey: lg.key, id: BB_LEAGUE_ID[lg.k], sp: 'bb', type: 'league', name: lg.name, sub: lg.k === 'mlb' ? us : mx,
        aliases: [lg.full], icon: s => <BbLeagueLogo k={lg.k} size={s} />, route: { name: 'BbLeague', params: { lg: lg.k } },
      });
    }

    for (const [gid, ts] of Object.entries(notif.games.bb)) {
      let g: { away: string; home: string } | undefined, ix: BbSeasonIndex | undefined;
      for (const x of bbIx) { const y = x.byId.get(gid); if (y) { g = y; ix = x; break; } }
      if (!g || !ix) continue;
      out.push({
        key: evKey('bb', gid), id: gid, sp: 'bb', type: 'event', name: t('sx.evName', { a: ix.teams[g.away]?.short ?? '', h: ix.teams[g.home]?.short ?? '' }), sub: evSub(ts),
        icon: s => <Emoji e="⚾" size={s} />, route: { name: 'BbMatch', params: { gameId: gid } }, ev: { kind: 'game', sp: 'bb', id: gid, ts },
      });
    }

    // ── Motor: en el orden del campeonato ──
    if (sd) {
      for (const e of sd.table.t) {
        const tm = sd.teams[e.id];
        if (!tm) continue;
        const key = sportFollowKey('f1', 'team', e.id);
        out.push({
          key, fkey: key, id: e.id, sp: 'f1', type: 'team', name: tm.n, sub: t('sx.f1Ctor', { pos: t('f1h.ord', { n: e.pos }) }),
          aliases: [tm.full], icon: s => <F1TeamLogo sd={sd} id={e.id} box={s} size={s} />, route: { name: 'F1Team', params: { teamId: e.id } },
        });
      }
      for (const e of sd.table.d) {
        const dr = sd.drivers[e.id];
        if (!dr || !e.t) continue;
        const key = sportFollowKey('f1', 'player', e.id);
        out.push({
          key, fkey: key, id: e.id, sp: 'f1', type: 'player', name: dr.n, sub: sd.teams[e.t]?.n ?? '', aliases: [dr.a],
          round: true, icon: s => <Dv sd={sd} id={e.id} team={e.t} size={s} />, route: { name: 'F1Driver', params: { driverId: e.id } },
        });
      }
      const key = sportFollowKey('f1', 'league', 'f1');
      out.push({ key, fkey: key, id: 'f1', sp: 'f1', type: 'league', name: t('sx.f1Name'), sub: t('sx.f1Sub'), icon: s => <SportGlyph sport="f1" size={s} />, route: { name: 'F1Champ' } });
      // Grandes Premios que faltan: se siguen con su campana y se quitan solos al terminar.
      const now = Date.now();
      for (const g of sd.gps) {
        if (g.x || g.r == null || gpState(sd, g, now) === 'done') continue;
        out.push({
          key: evKey('f1', g.id), id: g.id, sp: 'f1', type: 'event', name: t('sx.gpName', { n: g.n }), sub: t('sx.evGone', { d: gpRange(g, t) }),
          icon: s => <Emoji e={g.fl} size={s} />, route: { name: 'F1Gp', params: { gpId: g.id } }, ev: { kind: 'gp', g },
        });
      }
    }
    return out;
  }, [bk, nfl, sd, t, bkFol, bkP, nflFol, nflSug, nflP, notif.games, bbIx]);
}

/** Los sugeridos van por popularidad; la F1 conserva el orden del campeonato (`cat.sort` del prototipo). */
export function sortByPop(items: SigItem[]): SigItem[] {
  return [...items].sort((x, y) => (x.sp === 'f1' || y.sp === 'f1' ? 0 : pop(x) - pop(y)));
}

/** La caja de la imagen de un renglón de otro deporte (para SigAvatar). */
export function SportAvatarBox({ item, box, radius }: { item: SigItem; box: number; radius: number }) {
  const v = useV2();
  if (!item.icon) return null;
  if (item.round) return <>{item.icon(box)}</>;
  const inner = Math.round(box * (32 / 44));
  return (
    <View style={{ width: box, height: box, borderRadius: radius, backgroundColor: v.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {item.icon(inner)}
    </View>
  );
}
