// ── Noticias (v2) ────────────────────────────────────────────────────────────
// Copia del prototipo (docs/prototipos/f1/ap.js: `news`, `listBody`; ap.css).
// Encabezado con el marcador (notas guardadas) y la lupa; debajo, la nota
// principal, el anuncio, «Resultados destacados», «Lo último» y «Estás al día».
// La lupa abre la barra de búsqueda con «Cancelar»; el marcador cambia la
// lista por las guardadas. Noticias generales, sin filtros por deporte ni
// «Para ti» (decisión del dueño, 3-dic-2026).
//
// En iPhone con iOS 26 la búsqueda vive en la barra inferior (pestaña Buscar,
// que también encuentra notas): ahí el encabezado solo lleva el marcador,
// como el prototipo.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NavigationProp, ParamListBase } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Text, TextInput } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { SkeletonNoticias } from '../../components/Skeleton';
import { RoundButton } from '../../ui/v2/RoundButton';
import { SearchIcon } from '../../ui/v2/icons';
import { SEARCH_IN_TAB_BAR, useTabBarScrollProps } from '../../navigation/tabBar';
import { getWPNews } from '../../services/wordpressApi';
import { useSubscription } from '../../contexts/SubscriptionContext';
import AdMobBanner from '../../components/AdMobBanner';
import { ADMOB_ENABLED } from '../../config/features';
import { haptics } from '../../utils/haptics';
import type { Match, NewsArticle } from '../../data/types';
import { isFresh, kickerOf, metaLine, norm, publishedMs, searchText, summaryOf } from './format';
import { readLastList, setFeed, useFeed, useSavedNews, writeLastList } from './store';
import { Empty, MarkIcon, NewsHero, NewsIcon, NewsList, SectionHead, type NewsItem } from './Parts';
import { Briefs, useBriefs } from './Briefs';

type Status = 'loading' | 'ready';

export function NoticiasScreen() {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const tabBarScroll = useTabBarScrollProps();
  const { isProUser } = useSubscription();

  const feed = useFeed();
  const saved = useSavedNews();
  const briefs = useBriefs(6);

  const [status, setStatus] = useState<Status>(feed.length ? 'ready' : 'loading');
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'saved'>('all');
  const [query, setQuery] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [bannerKey, setBannerKey] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  // «hace 5 min» se pone al día cada vez que se vuelve a la pestaña; el anuncio se vuelve a pedir.
  useFocusEffect(useCallback(() => {
    setNow(Date.now());
    setBannerKey(k => k + 1);
  }, []));

  const load = useCallback(async () => {
    const list = await getWPNews(20);
    if (list.length) {
      setFeed(list);
      writeLastList(list);
    }
    setNow(Date.now());
    setStatus('ready');
  }, []);

  useEffect(() => {
    let alive = true;
    // Primero la última lista guardada (abre sin conexión); luego la del sitio.
    readLastList().then(cached => {
      if (alive && cached.length && !feed.length) {
        setFeed(cached);
        setStatus('ready');
      }
    });
    load();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  // ── Datos de cada renglón ──
  const freshLabel = t('nwx.fresh');
  const toItem = useCallback((a: NewsArticle): NewsItem => ({
    id: a.id,
    kicker: kickerOf(a),
    title: a.title,
    summary: summaryOf(a),
    meta: metaLine(a, t, now),
    image: a.image,
    fresh: isFresh(a, now),
  }), [t, now]);

  const byId = useMemo(() => {
    const m = new Map<string, NewsArticle>();
    for (const a of saved) m.set(a.id, a);
    for (const a of feed) m.set(a.id, a);
    return m;
  }, [feed, saved]);

  const open = useCallback((id: string) => {
    const article = byId.get(id);
    if (!article) return;
    haptics.light();
    navigation.navigate('NewsDetail', { article });
  }, [byId, navigation]);

  const openMatch = useCallback((match: Match) => {
    haptics.light();
    if (navigation.getState()?.routeNames?.includes('MatchDetail')) {
      navigation.navigate('MatchDetail', { match });
    } else {
      navigation.getParent()?.navigate('Partidos', { screen: 'MatchDetail', params: { match } });
    }
  }, [navigation]);

  // ── Encabezado ──
  const toggleSaved = () => {
    haptics.selection();
    setFilter(f => (f === 'saved' ? 'all' : 'saved'));
    setQuery(null);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };
  const openSearch = () => {
    haptics.selection();
    setQuery('');
    setFilter('all');
  };
  const closeSearch = () => setQuery(null);

  // ── Cuerpo (`listBody`) ──
  const q = query != null ? norm(query.trim()) : '';
  let body: React.ReactNode;
  if (query != null && q) {
    const r = feed.filter(a => searchText(a).includes(q));
    body = r.length ? (
      <>
        <SectionHead title={t('nwx.notes', { count: r.length })} />
        <NewsList items={r.map(toItem)} freshLabel={freshLabel} onPress={open} />
      </>
    ) : (
      <Empty emoji="🔍" title={t('nwx.noResultsT')} body={t('nwx.noResultsB', { q: query.trim() })} />
    );
  } else if (filter === 'saved') {
    const r = [...saved].sort((a, b) => (publishedMs(b) || 0) - (publishedMs(a) || 0));
    body = r.length ? (
      <>
        <SectionHead title={t('nwx.saved')} note={t('nwx.notes', { count: r.length })} />
        <NewsList items={r.map(toItem)} freshLabel={freshLabel} onPress={open} />
      </>
    ) : (
      <Empty emoji="🔖" title={t('nwx.savedEmptyT')} body={t('nwx.savedEmptyB')} />
    );
  } else if (status === 'loading' && !feed.length) {
    body = <SkeletonNoticias />;
  } else if (!feed.length) {
    body = <Empty emoji="📰" title={t('nwx.emptyT')} body={t('nwx.emptyB')} />;
  } else {
    const [hero, ...rest] = feed;
    body = (
      <>
        <NewsHero item={toItem(hero)} freshLabel={freshLabel} onPress={open} />
        {ADMOB_ENABLED && !isProUser && (
          <View style={s.ad}>
            <AdMobBanner key={bannerKey} />
          </View>
        )}
        <Briefs matches={briefs} onPress={openMatch} />
        {rest.length > 0 && (
          <>
            <SectionHead title={t('nwx.latest')} />
            <NewsList items={rest.map(toItem)} freshLabel={freshLabel} onPress={open} />
          </>
        )}
        <Text style={[s.apend, { color: v.t3 }]}>{t('nwx.upToDate')}</Text>
      </>
    );
  }

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: v.bg }]} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />

      {/* ── Encabezado (`.hdr`) ── */}
      <View style={[s.hdr, { borderBottomColor: v.border }]}>
        <View style={s.hdrL}>
          <View style={[s.chip, { backgroundColor: v.emeraldDim }]}>
            <NewsIcon size={17} color={v.emerald} />
          </View>
          <Text numberOfLines={1} style={[s.title, { color: v.t1 }]}>{t('news.title')}</Text>
        </View>
        <View style={s.hdrR}>
          <RoundButton onPress={toggleSaved} accessibilityLabel={t('nwx.savedA11y')}>
            {c => <MarkIcon size={18} color={filter === 'saved' ? v.emerald : c} />}
          </RoundButton>
          {!SEARCH_IN_TAB_BAR && (
            <RoundButton onPress={openSearch} accessibilityLabel={t('nwx.searchA11y')}>
              {c => <SearchIcon size={18} color={c} />}
            </RoundButton>
          )}
        </View>
      </View>

      {/* ── Búsqueda (`.sqw.apq`) ── */}
      {query != null && (
        <View style={s.sqw}>
          <View style={[s.sq, { backgroundColor: v.surface, borderColor: focused ? v.accent : v.border }]}>
            <SearchIcon size={16} color={v.t3} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder={t('nwx.searchPh')}
              placeholderTextColor={v.t3}
              style={[s.input, { color: v.t1 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
              // Sin teclado al abrir (decisión del dueño, 5-dic-2026): sube al tocar la caja.
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              clearButtonMode="while-editing"
              accessibilityLabel={t('nwx.searchPh')}
            />
          </View>
          <Pressable onPress={closeSearch} accessibilityRole="button" hitSlop={8}>
            <Text style={[s.apx, { color: v.accent }]}>{t('nwx.cancel')}</Text>
          </Pressable>
        </View>
      )}

      <ScrollView
        ref={scrollRef}
        {...tabBarScroll}
        style={s.scroll}
        contentContainerStyle={s.apn}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={v.t3} colors={[v.emerald]} />}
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
  // aquí empieza bajo ella y lleva 8, como Partidos y Siguiendo.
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
  hdrR: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chip: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800', lineHeight: lh(18), flexShrink: 1 },

  sqw: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10, paddingHorizontal: 16, paddingBottom: 8 },
  sq: { flex: 1, height: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, height: 38, padding: 0, fontSize: 14 },
  apx: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },

  apn: { paddingTop: 10, paddingBottom: 26 },
  ad: { marginTop: 12, marginHorizontal: 16 },
  apend: { textAlign: 'center', fontSize: 12, lineHeight: lh(12), paddingTop: 20, paddingHorizontal: 16, paddingBottom: 4 },
});
