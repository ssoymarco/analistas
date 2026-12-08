// Catálogo de Siguiendo: todo lo que se puede seguir de fútbol (equipos,
// jugadores y ligas), ya con su nombre, su renglón chico y su imagen.
//
// Es el `catalog()` del prototipo con los datos reales de la app, y carga igual
// que la pantalla anterior (FavoritosScreen):
//   - al instante, sin red: las listas curadas (popular.ts) en el orden de
//     popularidad del país del usuario;
//   - con una lectura de Firestore: todos los equipos de las ligas curadas;
//   - lo que sigues y no está en esas listas (un club de otra liga, un jugador
//     seguido desde su perfil) se resuelve por id;
//   - al buscar tres letras o más, la búsqueda del servidor suma sus respuestas.
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import type { SportId } from '../../ui/v2/icons';
import type { GameBellSport } from '../../services/sportNotif';
import type { F1GpRow } from '../../services/f1/types';
import {
  getAllSearchableLeagues,
  getAllSearchableTeams,
  getSearchableLeagues,
  getSearchablePlayers,
  getSearchableTeams,
  resolveFollowedPlayers,
  resolveFollowedTeams,
  searchRemote,
  type SearchableLeague,
  type SearchablePlayer,
  type SearchableTeam,
} from '../../services/football/search';
import {
  buildOnboardingLeagueOrder,
  buildOnboardingPlayerNames,
  buildOnboardingTeamGrid,
} from '../../services/onboardingGrid';
import { useUserCountry } from '../../hooks/useUserCountry';
import { isImageUri } from '../../utils/imageUri';
import { translateLeagueCountry } from '../../utils/nationalTeams';
import { normalize } from '../../utils/normalize';
import { isCopyrightSensitiveLeague } from '../../config/leagues';
import { leagueLogoFor } from '../../services/football/leagueData';
import { POPULAR_LEAGUES, POPULAR_PLAYERS, POPULAR_TEAMS, type PopularItem } from './popular';

/** El Mundial (liga 1). */
export const WORLD_CUP_ID = '1';

export type SigType = 'team' | 'player' | 'league' | 'event';

/** Un renglón de Siguiendo. `key` distingue tipos con el mismo id («t541», «p278», «l262»). */
export interface SigItem {
  key: string;
  /** Id con el que se guarda el seguimiento. */
  id: string;
  type: SigType;
  name: string;
  sub: string;
  /** Escudo o foto. */
  image?: string;
  /** Bandera de la liga, para las que no pueden mostrar su logotipo. */
  emoji?: string;
  /** Palabras ocultas para la búsqueda. */
  aliases?: string[];
  seasonId?: number;
  teamName?: string;
  teamLogo?: string;
  jerseyNumber?: number;
  /** Deporte (sin él, fútbol). */
  sp?: SportId;
  /** Los demás deportes se siguen con «deporte:tipo:id» (`FavoritesContext`); en ellos `key` es esa misma clave. */
  fkey?: string;
  /** Su imagen ya armada (escudo, cara del piloto, ícono de la liga) para la caja de `size`. */
  icon?: (size: number) => React.ReactNode;
  /** La imagen va sola, en círculo, sin la caja (pilotos). */
  round?: boolean;
  /** Pantalla que abre. */
  route?: { name: string; params?: object };
  /**
   * «Solo un evento»: un partido con su campana (básquetbol, NFL o béisbol), un partido de fútbol
   * seguido solo (se guarda en los partidos seguidos uno por uno) o un Gran Premio.
   */
  ev?: { kind: 'game'; sp: GameBellSport; id: string; ts: number }
    | { kind: 'fb'; id: string; homeTeamId: string; awayTeamId: string }
    | { kind: 'gp'; g: F1GpRow };
}

export const sigKey = (type: SigType, id: string | number): string => `${type[0]}${id}`;

/** Siglas de dos letras, para quien no tiene imagen. */
export function initials(name: string | null | undefined): string {
  if (!name) return '';
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
}

function dedupe(items: SigItem[]): SigItem[] {
  const seen = new Set<string>();
  return items.filter(it => (seen.has(it.key) ? false : (seen.add(it.key), true)));
}

const img = (uri?: string): string | undefined => (isImageUri(uri) ? uri : undefined);

export interface SigCatalog {
  teams: SigItem[];
  /** Todos los jugadores conocidos (curados + plantillas + búsqueda): para lo seguido y la búsqueda. */
  players: SigItem[];
  /** Solo los curados: lo que se sugiere. */
  popularPlayers: SigItem[];
  leagues: SigItem[];
}

interface Args {
  /** Equipos de los que hace falta nombre y escudo aunque no estén en las listas (seguidos y rivales). */
  teamIds: string[];
  playerIds: string[];
  leagueIds: string[];
  /** Lo que se está buscando (ya con su pausa), para la búsqueda del servidor. */
  query: string;
}

export function useSigCatalog({ teamIds, playerIds, leagueIds, query }: Args): SigCatalog {
  const { country, language } = useUserCountry();
  const [smTeams, setSmTeams] = useState<SearchableTeam[]>([]);
  const [smPlayers, setSmPlayers] = useState<SearchablePlayer[]>([]);
  const [smLeagues, setSmLeagues] = useState<SearchableLeague[]>(() => getSearchableLeagues());
  const [playersLoaded, setPlayersLoaded] = useState(false);
  const [teamIndexLoaded, setTeamIndexLoaded] = useState(false);

  // Las listas curadas, y después todos los equipos de las ligas curadas.
  useEffect(() => {
    let alive = true;
    getSearchableTeams().then(l => alive && setSmTeams(prev => (prev.length > l.length ? prev : l))).catch(() => {});
    getSearchablePlayers()
      .then(l => alive && setSmPlayers(prev => (prev.length ? prev : l)))
      .catch(() => {})
      .finally(() => alive && setPlayersLoaded(true));
    getAllSearchableTeams()
      .then(full => alive && setSmTeams(prev => (full.length > prev.length ? full : prev)))
      .catch(() => {})
      .finally(() => alive && setTeamIndexLoaded(true));
    return () => {
      alive = false;
    };
  }, []);

  // Lo seguido (o rival) que las listas no traen.
  const teamIdsKey = teamIds.join(',');
  const smTeamIdsKey = useMemo(() => smTeams.map(t => t.id).join(','), [smTeams]);
  useEffect(() => {
    if (!teamIndexLoaded) return;
    const known = new Set(smTeams.map(t => String(t.id)));
    const missing = teamIds.filter(id => !known.has(String(id)));
    if (!missing.length) return;
    let alive = true;
    resolveFollowedTeams(missing.map(String))
      .then(found => {
        if (!alive || !found.length) return;
        setSmTeams(prev => {
          const ids = new Set(prev.map(t => t.id));
          const extras = found.filter(t => !ids.has(t.id));
          return extras.length ? [...prev, ...extras] : prev;
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [teamIndexLoaded, teamIdsKey, smTeamIdsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const playerIdsKey = playerIds.join(',');
  const smPlayerIdsKey = useMemo(() => smPlayers.map(p => p.id).join(','), [smPlayers]);
  useEffect(() => {
    if (!playersLoaded) return;
    const known = new Set(smPlayers.map(p => String(p.id)));
    const missing = playerIds.filter(id => !known.has(String(id)));
    if (!missing.length) return;
    let alive = true;
    resolveFollowedPlayers(missing.map(String))
      .then(found => {
        if (!alive || !found.length) return;
        setSmPlayers(prev => {
          const ids = new Set(prev.map(p => p.id));
          const extras = found.filter(p => !ids.has(p.id));
          return extras.length ? [...prev, ...extras] : prev;
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [playersLoaded, playerIdsKey, smPlayerIdsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const leagueIdsKey = leagueIds.join(',');
  useEffect(() => {
    const known = new Set(smLeagues.map(l => String(l.id)));
    const missing = new Set(leagueIds.map(String).filter(id => !known.has(id)));
    if (!missing.size || !smLeagues.length) return;
    let alive = true;
    getAllSearchableLeagues()
      .then(all => {
        if (!alive) return;
        const extras = all.filter(l => missing.has(String(l.id)));
        if (extras.length) setSmLeagues(prev => [...prev, ...extras.filter(l => !prev.some(p => p.id === l.id))]);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [leagueIdsKey, smLeagues.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Búsqueda del servidor: cualquier club o jugador fuera de las listas.
  useEffect(() => {
    if (query.trim().length < 3) return;
    let alive = true;
    searchRemote(query)
      .then(res => {
        if (!alive) return;
        if (res.teams.length) {
          setSmTeams(prev => {
            const ids = new Set(prev.map(t => t.id));
            const extras = res.teams.filter(t => !ids.has(t.id));
            return extras.length ? [...prev, ...extras] : prev;
          });
        }
        if (res.players.length) {
          setSmPlayers(prev => {
            const ids = new Set(prev.map(p => p.id));
            const extras = res.players.filter(p => !ids.has(p.id));
            return extras.length ? [...prev, ...extras] : prev;
          });
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [query]);

  // ── Equipos: primero el orden por país (el mismo de la bienvenida), luego el resto ──
  const teams = useMemo<SigItem[]>(() => {
    const meta = new Map<string, PopularItem>();
    POPULAR_TEAMS.forEach(t => meta.set(t.id, t));
    const byId = new Map<number, SearchableTeam>();
    smTeams.forEach(t => byId.set(t.id, t));

    const ordered = buildOnboardingTeamGrid(country, language).map<SigItem>(st => {
      const id = String(st.id);
      const pretty = meta.get(id);
      const sm = byId.get(st.id);
      return {
        key: sigKey('team', id),
        id,
        type: 'team',
        name: st.name,
        sub: pretty?.subtitle ?? st.leagueName ?? '',
        image: img(sm?.logo) ?? img(st.logo),
        seasonId: sm?.seasonId ?? st.seasonId,
        aliases: [...(pretty?.searchAliases ?? []), ...(st.searchTerms ?? [])],
      };
    });
    const extras = smTeams.map<SigItem>(t => ({
      key: sigKey('team', t.id),
      id: String(t.id),
      type: 'team',
      name: t.name,
      sub: t.leagueName || '',
      image: img(t.logo),
      seasonId: t.seasonId,
      aliases: t.searchTerms,
    }));
    return dedupe([...ordered, ...extras]);
  }, [country, language, smTeams]);

  // ── Jugadores: los curados en orden de popularidad por país; después, los demás ──
  const { players, popularPlayers } = useMemo(() => {
    const byName = new Map<string, SearchablePlayer>();
    smPlayers.forEach(p => {
      const k = normalize(p.name);
      const cur = byName.get(k);
      if (!cur || (isImageUri(p.image) && !isImageUri(cur.image))) byName.set(k, p);
    });
    const curated = new Map<string, PopularItem>();
    POPULAR_PLAYERS.forEach(p => curated.set(normalize(p.name), p));

    const orderedNames = [...buildOnboardingPlayerNames(country, language), ...POPULAR_PLAYERS.map(p => p.name)];
    const used = new Set<string>();
    const popular: SigItem[] = [];
    for (const name of orderedNames) {
      const k = normalize(name);
      const item = curated.get(k);
      if (!item || used.has(k)) continue;
      used.add(k);
      const sm = byName.get(k);
      // El club sale de los datos (los traspasos lo cambian); el país, de la lista curada.
      const nation = item.subtitle.includes(' · ') ? item.subtitle.split(' · ').pop() ?? '' : item.subtitle;
      const id = sm && sm.id > 0 ? String(sm.id) : item.id;
      popular.push({
        key: sigKey('player', id),
        id,
        type: 'player',
        name: item.name,
        sub: sm?.teamName ? `${sm.teamName} · ${nation}` : item.subtitle,
        image: img(sm?.image) ?? img(item.image),
        teamName: sm?.teamName,
        teamLogo: sm?.teamLogo,
        jerseyNumber: sm?.jerseyNumber,
      });
    }
    const extras = smPlayers
      .filter(p => !curated.has(normalize(p.name)))
      .map<SigItem>(p => ({
        key: sigKey('player', p.id),
        id: String(p.id),
        type: 'player',
        name: p.name,
        sub: [p.teamName, p.leagueName || p.position].filter(Boolean).join(' · '),
        image: img(p.image),
        teamName: p.teamName,
        teamLogo: p.teamLogo,
        jerseyNumber: p.jerseyNumber,
      }));
    return { popularPlayers: dedupe(popular), players: dedupe([...popular, ...extras]) };
  }, [country, language, smPlayers]);

  // ── Ligas: primero las sugeridas para el país, luego las curadas y al final el resto ──
  const leagues = useMemo<SigItem[]>(() => {
    const byId = new Map<number, SearchableLeague>();
    smLeagues.forEach(l => byId.set(l.id, l));
    const curated = new Map<string, PopularItem>();
    POPULAR_LEAGUES.forEach(l => curated.set(l.id, l));

    // El Mundial ya pasó: no va primero (decisión del dueño), queda después de las curadas.
    const first = [...buildOnboardingLeagueOrder(country, language).order.map(String), ...POPULAR_LEAGUES.map(l => l.id)].filter(id => id !== WORLD_CUP_ID);
    const ids = [...first, WORLD_CUP_ID, ...smLeagues.map(l => String(l.id))];
    const out: SigItem[] = [];
    for (const id of ids) {
      const meta = curated.get(id);
      const sm = byId.get(Number(id));
      if (!meta && !sm) continue;
      out.push({
        key: sigKey('league', id),
        id,
        type: 'league',
        // El nombre, como lo escribe el resto de la app («LaLiga»).
        name: sm?.name ?? meta?.name ?? '',
        sub: meta?.subtitle ?? (sm?.country ? translateLeagueCountry(sm.country) : ''),
        emoji: meta?.emoji ?? (sm?.flag || '🏆'),
        // El logotipo oficial (decisión del dueño); las ligas de marca protegida siguen con su emoji.
        image: isCopyrightSensitiveLeague(id) ? undefined : img(sm?.image) ?? leagueLogoFor(id),
        seasonId: sm?.seasonId,
        aliases: [...(meta?.searchAliases ?? []), ...(sm?.searchAliases ?? [])],
      });
    }
    return dedupe(out);
  }, [country, language, smLeagues]);

  return { teams, players, popularPlayers, leagues };
}
