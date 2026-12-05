// Búsqueda global (versión 2): equipos, jugadores, ligas y noticias.
//
// Copia de la pantalla del prototipo (docs/prototipos/f1/ap.js: `search` y
// `searchBody`). Arriba, regresar y la caja de búsqueda; debajo, los filtros
// por deporte. Sin nada escrito: «Recientes», «Lo que sigues» (los primeros
// 4) y «Sugeridos» (5 equipos que no sigues). Al escribir: Equipos,
// «Jugadores y pilotos» y «Ligas y torneos» (4 de cada uno, lo que sigues
// primero, y «y N más…»), y al final Noticias (4). Sin nada: «Sin resultados».
// Seguir o dejar de seguir se ve al momento, sin avisos, como en el prototipo.
//
// Los renglones son los de Siguiendo (sin la campana, igual que allá). La app
// hoy solo tiene fútbol: los filtros por deporte están construidos, pero solo
// se muestran cuando hay más de un deporte, como en Siguiendo.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation, type NavigationProp, type ParamListBase } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { TextInput } from '../../ui/Text';
import { useV2 } from '../../theme/v2';
import { BackIcon, SearchIcon, type SportId } from '../../ui/v2/icons';
import { RoundButton } from '../../ui/v2/RoundButton';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useTabBarScrollProps } from '../../navigation/tabBar';
import type { PartidosStackParamList } from '../../navigation/AppNavigator';
import { SPORTS, sportEntry } from '../../config/sports';
import { rankByQuery } from '../../services/football/search';
import { getWPNews } from '../../services/wordpressApi';
import type { NewsArticle } from '../../data/types';
import { normalize } from '../../utils/normalize';
import { SigEmpty, SigRow } from '../siguiendo/Parts';
import { useSigCatalog, type SigItem, type SigType } from '../siguiendo/useSigCatalog';
import { NewsRow, RecentChips, SearchCard, SearchChips, SearchHead, SearchMore, type NewsRowData, type SearchChip } from './Parts';
import { clearRecents, loadRecents, pushRecent, type RecentSearch } from './recents';

/** Los deportes que ya existen en la app (sin «Favoritos», que no es un deporte). */
const BUILT_SPORTS: SportId[] = SPORTS.filter(sp => sp.built && sp.id !== 'mio').map(sp => sp.id);

const TYPES: SigType[] = ['team', 'player', 'league'];
const TYPE_TITLE: Record<SigType, string> = { team: 'bx.teams', player: 'bx.players', league: 'bx.leagues' };
/** Cuántos de cada cosa, como en el prototipo. */
const PER_TYPE = 4;
const MAX_NEWS = 4;
const MAX_FOLLOWED = 4;
const MAX_SUGGESTED = 5;
/** Una nota es «Nueva» durante 90 minutos. */
const FRESH_MIN = 90;

interface Props {
  /** Fuerza los filtros por deporte (pruebas). Por defecto salen con más de un deporte. */
  showChips?: boolean;
}

export function BuscarScreen({ showChips }: Props) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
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
  } = useFavorites();

  const chips = showChips ?? BUILT_SPORTS.length > 1;
  const [sport, setSport] = useState<'all' | SportId>('all');
  const [query, setQuery] = useState('');
  const [remoteQuery, setRemoteQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (debounce.current) clearTimeout(debounce.current);
  }, []);

  const catalog = useSigCatalog({
    teamIds: followedTeamIds,
    playerIds: followedPlayerIds,
    leagueIds: followedLeagueIds,
    query: remoteQuery,
  });

  // ── Recientes y noticias ──
  const [recents, setRecents] = useState<RecentSearch[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);
  useEffect(() => {
    let alive = true;
    loadRecents().then(l => alive && setRecents(l));
    // Solo las notas publicadas: si el sitio no responde, la búsqueda no muestra notas de ejemplo.
    getWPNews(20)
      .then(l => alive && setNews(l))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const isFol = useCallback(
    (it: SigItem) =>
      it.type === 'team' ? isFollowingTeam(it.id) : it.type === 'player' ? isFollowingPlayer(it.id) : isFollowingLeague(it.id),
    [isFollowingTeam, isFollowingPlayer, isFollowingLeague],
  );

  const toggle = useCallback(
    (it: SigItem) => {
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
      Keyboard.dismiss();
      setRecents(prev =>
        pushRecent(prev, { id: `${it.type}-${it.id}`, type: it.type, name: it.name, subtitle: it.sub, image: it.image }),
      );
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

  const openNews = useCallback(
    (article: NewsArticle) => {
      Keyboard.dismiss();
      // La nota vive en la pestaña Noticias.
      (navigation as unknown as NavigationProp<ParamListBase>).navigate('Noticias', { screen: 'NewsDetail', params: { article } });
    },
    [navigation],
  );

  const onChangeQuery = useCallback((text: string) => {
    setQuery(text);
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => setRemoteQuery(text), 250);
  }, []);

  const onRecent = useCallback(
    (label: string) => {
      onChangeQuery(label);
    },
    [onChangeQuery],
  );

  // ── Textos ──
  const followingLabel = t('sx.following');
  const followLabel = t('sx.follow');
  const pinnedLabel = t('sx.pinned');
  const sportName = (id: SportId) => t(`sports.${sportEntry(id).nameKey}`);

  // Hace cuánto (`ago` del prototipo): minutos y horas el mismo día, «ayer», días hasta una semana y después la fecha.
  const ago = (minutes: number) => {
    const now = new Date();
    const at = new Date(now.getTime() - minutes * 60_000);
    const day = (d: Date) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 864e5);
    const dd = day(now) - day(at);
    if (minutes < 1) return t('bx.now');
    if (minutes < 60) return t('bx.minAgo', { count: minutes });
    if (dd === 0) return t('bx.hoursAgo', { count: Math.floor(minutes / 60) });
    if (dd === 1) return t('bx.yesterday');
    if (dd < 7) return t('bx.daysAgo', { count: dd });
    return at.toLocaleDateString(i18n.language, {
      day: 'numeric',
      month: 'short',
      ...(at.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
    });
  };
  const readMin = (n: NewsArticle) =>
    Math.max(1, Math.round(`${n.summary} ${n.content ?? ''}`.split(/\s+/).filter(Boolean).length / 200));
  const newsRow = (n: NewsArticle): NewsRowData => {
    const minutes = n.timeAgo ?? Number.POSITIVE_INFINITY;
    return {
      id: n.id,
      kicker: n.category,
      title: n.title,
      meta: `${Number.isFinite(minutes) ? ago(minutes) : n.time} · ${t('bx.readTime', { count: readMin(n) })}`,
      image: n.image,
      fresh: minutes < FRESH_MIN,
    };
  };

  const rows = (items: SigItem[], lastHasMore = false) =>
    items.map((it, i) => (
      <SigRow
        key={it.key}
        item={it}
        followed={isFol(it)}
        dimmed={false}
        last={i === items.length - 1 && !lastHasMore}
        followingLabel={followingLabel}
        followLabel={followLabel}
        pinnedLabel={pinnedLabel}
        onOpen={() => open(it)}
        onToggle={() => toggle(it)}
      />
    ));

  // ── Cuerpo ──
  // Todo lo de la app es de fútbol: con otro deporte elegido no hay nada que mostrar.
  const inSport = sport === 'all' || sport === 'fb';
  const byType: Record<SigType, SigItem[]> = inSport
    ? { team: catalog.teams, player: catalog.players, league: catalog.leagues }
    : { team: [], player: [], league: [] };
  const q = normalize(query.trim());

  let body: React.ReactNode;
  if (!q) {
    const fol = TYPES.flatMap(ty => byType[ty].filter(isFol)).slice(0, MAX_FOLLOWED);
    const sug = byType.team.filter(it => !isFol(it)).slice(0, MAX_SUGGESTED);
    body = (
      <>
        {recents.length > 0 && (
          <>
            <SearchHead
              title={t('bx.recent')}
              action={t('bx.clear')}
              onAction={() => {
                setRecents([]);
                clearRecents();
              }}
            />
            <RecentChips items={recents.map(r => ({ key: r.id, label: r.name }))} onPress={onRecent} />
          </>
        )}
        {fol.length > 0 && (
          <>
            <SearchHead title={t('bx.following')} />
            <SearchCard>{rows(fol)}</SearchCard>
          </>
        )}
        {sug.length > 0 && (
          <>
            <SearchHead title={t('bx.suggested')} note={t('bx.mostFollowed')} />
            <SearchCard>{rows(sug)}</SearchCard>
          </>
        )}
      </>
    );
  } else {
    const groups = TYPES.map(ty => {
      const hits = byType[ty].filter(it => normalize([it.name, it.sub, ...(it.aliases ?? [])].join(' ')).includes(q));
      const ranked = rankByQuery(hits, query, it => [it.name, ...(it.aliases ?? [])].join(' '));
      return { ty, items: [...ranked.filter(isFol), ...ranked.filter(it => !isFol(it))] };
    }).filter(g => g.items.length);
    // El prototipo busca en el título, la liga y las etiquetas de la nota; las notas de la app no traen
    // etiquetas, y en su lugar se usa el resumen.
    const notes = inSport ? news.filter(n => normalize(`${n.title} ${n.category} ${n.summary}`).includes(q)) : [];
    body =
      groups.length || notes.length ? (
        <>
          {groups.map(g => {
            const more = g.items.length - PER_TYPE;
            return (
              <React.Fragment key={g.ty}>
                <SearchHead title={t(TYPE_TITLE[g.ty])} note={String(g.items.length)} />
                <SearchCard>
                  {rows(g.items.slice(0, PER_TYPE), more > 0)}
                  {more > 0 && <SearchMore label={t('bx.more', { count: more })} />}
                </SearchCard>
              </React.Fragment>
            );
          })}
          {notes.length > 0 && (
            <>
              <SearchHead title={t('bx.news')} note={String(notes.length)} />
              <SearchCard>
                {notes.slice(0, MAX_NEWS).map((n, i) => (
                  <NewsRow key={n.id} item={newsRow(n)} first={i === 0} newLabel={t('bx.new')} onPress={() => openNews(n)} />
                ))}
              </SearchCard>
            </>
          )}
        </>
      ) : (
        <SigEmpty emoji="🔍" title={t('bx.noResults')} body={t('bx.noResultsBody', { q: query.trim() })} />
      );
  }

  const sportChips: SearchChip[] = [
    { key: 'all', label: t('bx.all') },
    ...BUILT_SPORTS.map<SearchChip>(id => ({ key: id, label: sportName(id), sport: id })),
  ];
  const canGoBack = navigation.canGoBack?.() ?? true;

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: v.bg }]} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />

      <View style={s.top}>
        {/* En la pestaña Buscar (iPhone con iOS 26) la búsqueda es la raíz: no hay a dónde regresar. */}
        {canGoBack && (
          <RoundButton size={36} onPress={() => navigation.goBack()} accessibilityLabel={t('mx.shell.back')}>
            {c => <BackIcon size={20} color={c} />}
          </RoundButton>
        )}
        <View style={[s.sq, { backgroundColor: v.surface, borderColor: focused ? v.accent : v.border }]}>
          <SearchIcon size={16} color={v.t3} />
          <TextInput
            value={query}
            onChangeText={onChangeQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            // Sin teclado al abrir (decisión del dueño, 5-dic): primero se ven
            // las búsquedas recientes, lo que sigues y las sugerencias.
            placeholder={t('bx.searchPh')}
            placeholderTextColor={v.t3}
            style={[s.input, { color: v.t1 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
            accessibilityLabel={t('bx.searchPh')}
          />
        </View>
      </View>

      {chips && <SearchChips chips={sportChips} activeKey={sport} onChange={k => setSport(k as 'all' | SportId)} />}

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

  // `.top.bbqt`
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingLeft: 12, paddingRight: 16, paddingBottom: 8 },
  sq: { flex: 1, height: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, height: 38, padding: 0, fontSize: 14 },

  // `.list.apn` con `padding-top:6px`
  list: { paddingTop: 6, paddingBottom: 26 },
});
