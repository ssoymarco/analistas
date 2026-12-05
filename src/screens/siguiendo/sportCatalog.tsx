// Lo que se puede seguir de los demás deportes, con la forma de los renglones de
// Siguiendo (`catalog()` del prototipo, app.js, y `NF.catalog()` / `BB.catalog()`):
//   - Básquetbol: los equipos de la NBA y de la LNBP (del calendario de cada liga) y las dos ligas;
//   - NFL: los 32 equipos (del calendario) y la liga;
//   - Béisbol: los clubes de MLB, LMB y LMP y las tres ligas (de nuestras tablas, sin leer nada);
//   - Motor: los pilotos y las escuderías en el orden del campeonato, y la Fórmula 1.
// Lo que sigues se guarda con «deporte:tipo:id» y esa misma clave es la `key` del renglón.
// Los calendarios y la temporada de F1 ya se leen en sus inicios; aquí se reusan (con su caché).
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { SportIcon, type SportId } from '../../ui/v2/icons';
import { useV2 } from '../../theme/v2';
import { sportFollowKey } from '../../contexts/FavoritesContext';
import { getBkCurrentIndexes, type BkSeasonIndex } from '../../services/basketball/read';
import { getNflCurrentIndex, type NflSeasonIndex } from '../../services/nfl/read';
import { BK_LEAGUES } from '../../services/basketball/types';
import { BB_LEAGUE_ID } from '../../services/baseball/read';
import { bbCatalogLeagues, bbCatalogTeams } from '../bb/catalog';
import { BbCrest, BbLeagueLogo } from '../bb/Crest';
import { useF1Season } from '../f1/home/useF1Home';
import { Dv, TeamLogo as F1TeamLogo } from '../f1/home/F1Bits';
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

function SportGlyph({ sport, size }: { sport: SportId; size: number }) {
  const v = useV2();
  return <SportIcon sport={sport} size={Math.round(size * 0.7)} color={v.t2} />;
}

/** Todo lo que se puede seguir de básquetbol, NFL, béisbol y Motor, ya ordenado. */
export function useSportSigItems(): SigItem[] {
  const { t } = useTranslation();
  const [bk, setBk] = useState<BkSeasonIndex[]>([]);
  const [nfl, setNfl] = useState<NflSeasonIndex | null>(null);
  const sd = useF1Season(true);

  useEffect(() => {
    let alive = true;
    getBkCurrentIndexes().then(l => alive && setBk(l)).catch(() => {});
    getNflCurrentIndex().then(ix => alive && setNfl(ix)).catch(() => {});
    return () => { alive = false; };
  }, []);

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
    }
    return out;
  }, [bk, nfl, sd, t]);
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
