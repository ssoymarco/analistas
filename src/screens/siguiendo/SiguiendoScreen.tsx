// Siguiendo (versión 2): todo lo que sigues, en una sola lista.
//
// Copia de la pantalla del prototipo (docs/prototipos/f1/app.js: `sigScreen`,
// `sigBody`, `sigRow`, `rvRows`): encabezado con la cuenta, búsqueda, lo que
// sigues por tipo (Equipos, Jugadores, Ligas y torneos), «Tus rivales» y los
// sugeridos en carrusel. Reglas que vienen del prototipo:
//   - la lista no se reacomoda mientras estás en ella: lo que dejas de seguir
//     se queda en su lugar, atenuado, y lo que sigues desde un sugerido se
//     queda en el carrusel; todo se acomoda al salir de la pestaña, al cambiar
//     de filtro o al borrar la búsqueda;
//   - seguir o dejar de seguir no levanta avisos: el botón ya muestra el cambio;
//   - las ligas no mandan avisos: seguirlas solo las fija arriba (📌).
//
// La app hoy solo tiene fútbol. Los filtros por deporte del prototipo («Todo»,
// un deporte cada uno y «＋ Más deportes») y la vista «Todo» agrupada por
// deporte están construidos, pero solo se muestran cuando hay más de un
// deporte; con uno solo se ve directo la vista de ese deporte.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Text, TextInput } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { SearchIcon, type SportId } from '../../ui/v2/icons';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useTabBarScrollProps } from '../../navigation/tabBar';
import type { FavoritosStackParamList } from '../../navigation/AppNavigator';
import { MODO_RIVAL_ENABLED } from '../../config/features';
import { SPORTS, sportEntry } from '../../config/sports';
import { rankByQuery } from '../../services/football/search';
import { normalize } from '../../utils/normalize';
import {
  HeartIcon,
  RivalsSection,
  SigEmpty,
  SigRow,
  SigSection,
  SportChips,
  SuggestCarousel,
  type RivalRowData,
  type SportChip,
} from './Parts';
import { sigKey, useSigCatalog, type SigItem, type SigType } from './useSigCatalog';

/** Los deportes que ya existen en la app (sin «Favoritos», que no es un deporte). */
const BUILT_SPORTS: SportId[] = SPORTS.filter(sp => sp.built && sp.id !== 'mio').map(sp => sp.id);

/** Orden de las secciones dentro de un deporte (`TYO` en el prototipo). */
const TYPES: SigType[] = ['team', 'player', 'league'];
const TYPE_TITLE: Record<SigType, string> = { team: 'sx.teams', player: 'sx.players', league: 'sx.leagues' };

/** Resultados por deporte al buscar y sugeridos por carrusel, como en el prototipo. */
const MAX_RESULTS = 8;
const MAX_SUGGESTED = 14;
const MAX_SUGGESTED_ALL = 4;
const NO_IDS: string[] = [];

interface Props {
  /** Fuerza los filtros por deporte (pruebas). Por defecto salen con más de un deporte. */
  showChips?: boolean;
}

export function SiguiendoScreen({ showChips }: Props) {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<FavoritosStackParamList>>();
  const tabBarScroll = useTabBarScrollProps();
  const {
    followedTeamIds,
    isFollowingTeam,
    toggleFollowTeam,
    followedPlayerIds,
    isFollowingPlayer,
    toggleFollowPlayer,
    followedLeagueIds,
    isFollowingLeague,
    toggleFollowLeague,
    rivalTeamIds,
    toggleRivalTeam,
  } = useFavorites();

  const chips = showChips ?? BUILT_SPORTS.length > 1;
  const [sport, setSport] = useState<'all' | SportId>(chips ? 'all' : BUILT_SPORTS[0] ?? 'fb');
  const [query, setQuery] = useState('');
  const [remoteQuery, setRemoteQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (debounce.current) clearTimeout(debounce.current);
  }, []);

  const rivalIds = MODO_RIVAL_ENABLED ? rivalTeamIds : NO_IDS;
  const neededTeamIds = useMemo(() => [...followedTeamIds, ...rivalIds], [followedTeamIds, rivalIds]);
  const catalog = useSigCatalog({
    teamIds: neededTeamIds,
    playerIds: followedPlayerIds,
    leagueIds: followedLeagueIds,
    query: remoteQuery,
  });

  // ── Qué sigues ahora ──
  const followedKeys = useMemo(
    () =>
      new Set<string>([
        ...followedTeamIds.map(id => sigKey('team', id)),
        ...followedPlayerIds.map(id => sigKey('player', id)),
        ...followedLeagueIds.map(id => sigKey('league', id)),
      ]),
    [followedTeamIds, followedPlayerIds, followedLeagueIds],
  );
  const isFol = useCallback(
    (it: SigItem) =>
      it.type === 'team' ? isFollowingTeam(it.id) : it.type === 'player' ? isFollowingPlayer(it.id) : isFollowingLeague(it.id),
    [isFollowingTeam, isFollowingPlayer, isFollowingLeague],
  );

  // ── La foto de lo seguido (`S.snap`): decide qué va en la lista y qué en los sugeridos ──
  const followedRef = useRef(followedKeys);
  followedRef.current = followedKeys;
  /** Lo que se tocó aquí desde la última foto: eso no se mueve de lugar. */
  const touched = useRef<Set<string>>(new Set());
  const [snap, setSnap] = useState<Set<string>>(() => new Set(followedKeys));
  const resetSnap = useCallback(() => {
    touched.current = new Set();
    setSnap(new Set(followedRef.current));
  }, []);
  // Lo que se siguió en otra parte (al cargar la cuenta, desde un perfil) sí entra a la lista.
  useEffect(() => {
    setSnap(prev => {
      let next: Set<string> | null = null;
      followedKeys.forEach(k => {
        if (!prev.has(k) && !touched.current.has(k)) (next ??= new Set(prev)).add(k);
      });
      return next ?? prev;
    });
  }, [followedKeys]);
  // Al salir de la pestaña se toma una foto nueva: a la vuelta todo está acomodado.
  useEffect(() => {
    const parent = navigation.getParent?.();
    return parent?.addListener?.('blur' as never, resetSnap);
  }, [navigation, resetSnap]);

  const toggle = useCallback(
    (it: SigItem) => {
      touched.current.add(it.key);
      if (it.type === 'team') toggleFollowTeam(it.id);
      else if (it.type === 'player') toggleFollowPlayer(it.id);
      else toggleFollowLeague(it.id);
    },
    [toggleFollowTeam, toggleFollowPlayer, toggleFollowLeague],
  );

  const open = useCallback(
    (it: SigItem) => {
      const id = Number(it.id);
      if (!id) return;
      if (it.type === 'team') {
        navigation.navigate('TeamDetail', { teamId: id, teamName: it.name, teamLogo: it.image, seasonId: it.seasonId });
      } else if (it.type === 'league') {
        navigation.navigate('LeagueDetail', { leagueId: id, leagueName: it.name, leagueLogo: it.emoji, seasonId: it.seasonId });
      } else {
        navigation.navigate('PlayerDetail', {
          playerId: id,
          playerName: it.name,
          playerImage: it.image,
          teamName: it.teamName,
          teamLogo: it.teamLogo,
          jerseyNumber: it.jerseyNumber,
        });
      }
    },
    [navigation],
  );

  const onChangeQuery = useCallback(
    (text: string) => {
      setQuery(text);
      if (!text) resetSnap();
      if (debounce.current) clearTimeout(debounce.current);
      debounce.current = setTimeout(() => setRemoteQuery(text), 250);
    },
    [resetSnap],
  );

  const onChangeSport = useCallback(
    (key: string) => {
      setSport(key as 'all' | SportId);
      resetSnap();
    },
    [resetSnap],
  );

  // ── Textos ──
  const followingLabel = t('sx.following');
  const followLabel = t('sx.follow');
  const pinnedLabel = t('sx.pinned');
  const sportName = (id: SportId) => t(`sports.${sportEntry(id).nameKey}`);
  const total = followedKeys.size;

  const byType: Record<SigType, SigItem[]> = { team: catalog.teams, player: catalog.players, league: catalog.leagues };
  const was = (it: SigItem) => snap.has(it.key);
  const nfol = (l: SigItem[]) => l.filter(isFol).length;

  const rows = (items: SigItem[]) =>
    items.map((it, i) => {
      const followed = isFol(it);
      return (
        <SigRow
          key={it.key}
          item={it}
          followed={followed}
          dimmed={!followed && was(it)}
          last={i === items.length - 1}
          followingLabel={followingLabel}
          followLabel={followLabel}
          pinnedLabel={pinnedLabel}
          onOpen={() => open(it)}
          onToggle={() => toggle(it)}
        />
      );
    });

  const rivals = useMemo<RivalRowData[]>(() => {
    if (!rivalIds.length) return [];
    const byId = new Map(catalog.teams.map(it => [it.id, it]));
    return rivalIds
      .map(id => byId.get(String(id)))
      .filter((it): it is SigItem => !!it)
      .map(it => ({ id: it.id, name: it.name, logo: it.image }));
  }, [rivalIds, catalog.teams]);

  // ── Cuerpo ──
  const q = normalize(query.trim());
  let body: React.ReactNode;
  if (q) {
    // La búsqueda cubre todo; lo que ya seguías sale primero.
    const pool = [...catalog.teams, ...catalog.players, ...catalog.leagues].filter(it =>
      normalize([it.name, it.sub, ...(it.aliases ?? [])].join(' ')).includes(q),
    );
    const ranked = rankByQuery(pool, query, it => [it.name, ...(it.aliases ?? [])].join(' '));
    const res = [...ranked.filter(was), ...ranked.filter(it => !was(it))].slice(0, MAX_RESULTS);
    body = res.length ? (
      <SigSection title={sportName('fb')} sport="fb">
        {rows(res)}
      </SigSection>
    ) : (
      <SigEmpty emoji="🔎" title={t('sx.noResults')} body={t(chips ? 'sx.noResultsBodySports' : 'sx.noResultsBody')} />
    );
  } else {
    const followed = TYPES.map(ty => ({ ty, items: byType[ty].filter(was) })).filter(g => g.items.length);
    const any = followed.length > 0;
    const sug = (ty: SigType, max: number) =>
      (ty === 'player' ? catalog.popularPlayers : byType[ty]).filter(it => !was(it)).slice(0, max);
    const carousel = (label: string, items: SigItem[]) => (
      <SuggestCarousel
        label={label}
        items={items}
        isFollowed={isFol}
        followingLabel={followingLabel}
        followLabel={followLabel}
        onToggle={toggle}
      />
    );
    const all = sport === 'all';
    // En «Todo» el renglón chico de un sugerido dice su deporte; dentro de un deporte, su liga o país.
    const max = all ? MAX_SUGGESTED_ALL : MAX_SUGGESTED;
    const relabel = (items: SigItem[]) => (all ? items.map(it => ({ ...it, sub: sportName('fb') })) : items);
    body = (
      <>
        {all
          ? any && (
              <SigSection
                title={sportName('fb')}
                sport="fb"
                count={nfol(followed.flatMap(g => g.items))}
                moreLabel={t('sx.see')}
                onMore={() => onChangeSport('fb')}
              >
                {rows(followed.flatMap(g => g.items))}
              </SigSection>
            )
          : followed.map(g => (
              <SigSection key={g.ty} title={t(TYPE_TITLE[g.ty])} count={nfol(g.items)}>
                {rows(g.items)}
              </SigSection>
            ))}
        {!any &&
          (chips && !all ? (
            <SigEmpty sport={sport as SportId} title={t('sx.emptyTitleSport', { sport: sportName(sport as SportId) })} body={t('sx.emptyBody')} />
          ) : (
            <SigEmpty emoji="🤍" title={t('sx.emptyTitle')} body={t('sx.emptyBody')} />
          ))}
        <RivalsSection
          title={t('sx.rivals')}
          sub={t('sx.rivalSub')}
          removeLabel={t('sx.rivalRemove')}
          rivals={rivals}
          onRemove={r => toggleRivalTeam(r.id)}
        />
        {carousel(t('sx.sugTeams'), relabel(sug('team', max)))}
        {carousel(t('sx.sugPlayers'), relabel(sug('player', max)))}
        {carousel(t('sx.sugLeagues'), relabel(sug('league', max)))}
      </>
    );
  }

  const sportChips: SportChip[] = [
    { key: 'all', label: t('sx.all'), count: total },
    ...BUILT_SPORTS.map<SportChip>(id => ({ key: id, label: sportName(id), sport: id, count: id === 'fb' ? total : 0 })),
  ];

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: v.bg }]} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />

      <View style={[s.hdr, { borderBottomColor: v.border }]}>
        <View style={s.hdrL}>
          <View style={[s.chip, { backgroundColor: v.emeraldDim }]}>
            <HeartIcon size={17} color={v.emerald} />
          </View>
          <Text numberOfLines={1} style={[s.title, { color: v.t1 }]}>
            {t('sx.title')}
          </Text>
        </View>
        <View style={[s.cntp, { backgroundColor: v.surface }]}>
          <Text style={[s.cntpT, { color: v.t2 }]}>{t('sx.count', { count: total })}</Text>
        </View>
      </View>

      <View style={s.sqw}>
        <View style={[s.sq, { backgroundColor: v.surface, borderColor: focused ? v.accent : v.border }]}>
          <SearchIcon size={16} color={v.t3} />
          <TextInput
            value={query}
            onChangeText={onChangeQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={t('sx.searchPh')}
            placeholderTextColor={v.t3}
            style={[s.input, { color: v.t1 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
            accessibilityLabel={t('sx.searchPh')}
          />
        </View>
      </View>

      {chips && <SportChips chips={sportChips} activeKey={sport} onChange={onChangeSport} moreLabel={t('sx.moreSports')} />}

      <ScrollView
        {...tabBarScroll}
        style={s.scroll}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {body}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flex: 1 },

  // `.hdr`: el prototipo deja 14 arriba porque no dibuja la barra de estado;
  // aquí empieza bajo ella y lleva 8, como el encabezado de Partidos.
  hdr: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  hdrL: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 },
  chip: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800', lineHeight: lh(18), flexShrink: 1 },
  cntp: { paddingVertical: 6, paddingHorizontal: 11, borderRadius: 14 },
  cntpT: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },

  sqw: { paddingTop: 10, paddingHorizontal: 16 },
  sq: { height: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, height: 38, padding: 0, fontSize: 14 },

  list: { paddingTop: 10, paddingBottom: 26 },
});
