// ── La nota (v2) ─────────────────────────────────────────────────────────────
// Copia del prototipo (docs/prototipos/f1/ap.js: `note`; ap.css: `.apa`).
// Barra de arriba (regresar, la liga, guardar y compartir), la portada, el
// balazo, el título, la entrada, «Redacción Analistas» con fecha, hora y
// minutos de lectura, el cuerpo (párrafos, subtítulos, citas, imágenes y
// «Ver el video»), las etiquetas, «¿Qué te pareció?», «Ver en
// somosanalistas.com» y «Sigue leyendo».
//
// «El partido» y «De quién se habla» salen de las líneas `[partido América vs
// Chivas]` y `[equipo Cruz Azul]` que el dueño escribe en la nota (refs.ts;
// aprobado el 6-dic-2026). Sin esas líneas no aparecen. El tipo de nota
// (Previa, Crónica…) sigue oculto: el sitio no lo manda.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { StackActions, useNavigation, useRoute } from '@react-navigation/native';
import type { NavigationProp, ParamListBase, RouteProp } from '@react-navigation/native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { RoundButton } from '../../ui/RoundButton';
import { BackIcon, ShareIcon } from '../../ui/icons';
import { useTabBarScrollProps } from '../../navigation/tabBar';
import type { NoticiasStackParamList } from '../../navigation/AppNavigator';
import { useUserStats } from '../../contexts/UserStatsContext';
import { useTimeFormat } from '../../contexts/TimeFormatContext';
import { haptics } from '../../utils/haptics';
import { isImageUri } from '../../utils/imageUri';
import type { NewsBlock } from '../../data/types';
import { byline, isFresh, kickerOf, metaLine, noteParts, publishedMs, summaryOf } from './format';
import { readReaction, toggleSaved, useFeed, useSavedNews, writeReaction } from './store';
import { useNoteRefs } from './refs';
import { MatchCard } from '../../components/MatchCard';
import { TeamLogo } from '../../ui/TeamLogo';
import { FollowButton } from '../siguiendo/Parts';
import { useFavorites } from '../../contexts/FavoritesContext';
import type { Match } from '../../data/types';
import { Cover, Kicker, MarkIcon, NewsList, PlayIcon, SectionHead, Toast, useToast, type NewsItem } from './Parts';

const REACT = ['🔥', '❤️', '😮', '👏', '😂', '😤'];
// ── Un bloque del cuerpo (`.apbody`) ─────────────────────────────────────────

function BodyImage({ src, caption, ratio, link }: { src: string; caption?: string; ratio?: number; link?: string }) {
  const v = useV2();
  const [failed, setFailed] = useState(false);
  if (!isImageUri(src) || failed) return null;
  const image = (
    <Image
      source={{ uri: src }}
      style={[s.figImg, { aspectRatio: ratio || 1.6, backgroundColor: v.surface }]}
      contentFit="cover"
      transition={150}
      onError={() => setFailed(true)}
    />
  );
  return (
    <View style={s.fig}>
      {/* Una imagen con enlace (un banner puesto en la nota) abre su destino al tocarla. */}
      {link ? (
        <Pressable
          onPress={() => { haptics.light(); Linking.openURL(link).catch(() => {}); }}
          accessibilityRole="link"
          style={({ pressed }) => pressed && { opacity: 0.7 }}
        >
          {image}
        </Pressable>
      ) : image}
      {!!caption && <Text style={[s.figcap, { color: v.t3 }]}>{caption}</Text>}
    </View>
  );
}

function Block({ b }: { b: NewsBlock }) {
  const v = useV2();
  const { t } = useTranslation();
  switch (b.k) {
    case 'h':
      return <Text style={[s.h3, { color: v.t1 }]}>{b.text}</Text>;
    case 'q':
      return (
        <View style={[s.bq, { borderLeftColor: v.brand }]}>
          <Text style={[s.bqT, { color: v.t1 }]}>{b.text}</Text>
        </View>
      );
    case 'img':
      return <BodyImage src={b.src} caption={b.caption} ratio={b.ratio} link={b.link} />;
    case 'vid': {
      const url = b.url;
      if (!url) return null;
      return (
        <Pressable
          onPress={() => { haptics.light(); Linking.openURL(url).catch(() => {}); }}
          accessibilityRole="link"
          style={({ pressed }) => [s.apv, { backgroundColor: v.card }, pressed && { opacity: 0.7 }]}
        >
          <View style={[s.play, { backgroundColor: v.brand }]}>
            <PlayIcon size={18} color={v.onBrand} />
          </View>
          <View style={s.apvTx}>
            <Text style={[s.apvB, { color: v.t1 }]}>{t('nwx.video')}</Text>
            <Text style={[s.small, { color: v.t3 }]}>{t('nwx.videoSub', { host: b.host })}</Text>
          </View>
          <Text style={[s.chv, { color: v.t3 }]}>›</Text>
        </Pressable>
      );
    }
    default:
      return <Text style={[s.p, { color: v.t2 }]}>{b.text}</Text>;
  }
}

// ── La pantalla ──────────────────────────────────────────────────────────────

export function NewsScreen() {
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<NoticiasStackParamList, 'NewsDetail'>>();
  const { article } = route.params;
  const tabBarScroll = useTabBarScrollProps();
  const [toast, showToast] = useToast();

  const feed = useFeed();
  const savedList = useSavedNews();
  const saved = savedList.some(a => a.id === article.id);

  // Lectura: cuenta para las estadísticas del perfil (igual que la nota anterior).
  const { incrementNewsRead, trackNewsOpened } = useUserStats();
  useEffect(() => {
    incrementNewsRead(article.id);
    trackNewsOpened({ tags: [article.category] });
  }, [article.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reacción: una por nota; tocar la misma la quita.
  const [reaction, setReaction] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    readReaction(article.id).then(r => { if (alive) setReaction(r); });
    return () => { alive = false; };
  }, [article.id]);
  const react = (e: string) => {
    haptics.medium();
    const next = reaction === e ? null : e;
    setReaction(next);
    writeReaction(article.id, next);
  };

  const onSave = () => {
    haptics.light();
    const on = toggleSaved(article);
    showToast(on ? t('nwx.savedToast') : t('nwx.unsavedToast'));
  };

  const onShare = useCallback(() => {
    const link = article.link;
    Share.share(
      Platform.OS === 'ios' && link
        ? { message: article.title, url: link }
        : { message: link ? `${article.title}\n${link}` : article.title },
    ).catch(() => {});
  }, [article.title, article.link]);

  // «Sigue leyendo»: misma categoría primero, luego las más recientes.
  const more = useMemo<NewsItem[]>(() => {
    const now = Date.now();
    return feed
      .filter(x => x.id !== article.id)
      .map(x => ({ x, sc: x.category === article.category ? 3 : 0 }))
      .sort((a, b) => b.sc - a.sc || (publishedMs(b.x) || 0) - (publishedMs(a.x) || 0))
      .slice(0, 3)
      .map(({ x }) => ({
        id: x.id, kicker: kickerOf(x), title: x.title, summary: summaryOf(x), meta: metaLine(x, t, now), image: x.image, fresh: isFresh(x, now),
      }));
  }, [feed, article.id, article.category, t]);

  const openMore = useCallback((id: string) => {
    const next = feed.find(x => x.id === id);
    if (!next) return;
    haptics.light();
    navigation.dispatch(StackActions.push('NewsDetail', { article: next }));
  }, [feed, navigation]);

  const kicker = kickerOf(article);
  const { summary, blocks } = useMemo(() => noteParts(article), [article]);
  const refs = useNoteRefs(article);
  const { isFollowingTeam, toggleFollowTeam } = useFavorites();
  const openMatch = useCallback((m: Match) => { haptics.light(); navigation.navigate('MatchDetail', { match: m }); }, [navigation]);

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: v.bg }]} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />

      {/* ── Barra de arriba (`.top.apnt`) ── */}
      <View style={s.top}>
        <RoundButton size={36} onPress={() => navigation.goBack()} accessibilityLabel={t('mx.shell.back')}>
          {c => <BackIcon size={20} color={c} />}
        </RoundButton>
        <View style={s.tt}>
          <Text numberOfLines={1} style={[s.ttl, { color: v.t2 }]}>{kicker || t('news.title')}</Text>
        </View>
        <RoundButton size={34} on={saved} onPress={onSave} accessibilityLabel={saved ? t('nwx.unsave') : t('nwx.save')}>
          {c => <MarkIcon size={17} color={c} filled={saved} />}
        </RoundButton>
        <RoundButton size={34} onPress={onShare} accessibilityLabel={t('nwx.share')}>
          {c => <ShareIcon size={17} color={c} />}
        </RoundButton>
      </View>

      <ScrollView {...tabBarScroll} style={s.scroll} contentContainerStyle={s.apa} showsVerticalScrollIndicator={false}>
        <Cover uri={article.image} style={s.cover} />

        <View style={s.in}>
          <Kicker label={kicker} fresh={isFresh(article)} freshLabel={t('nwx.fresh')} />
          <Text style={[s.h1, { color: v.t1 }]}>{article.title}</Text>
          {!!summary && <Text style={[s.su, { color: v.t2 }]}>{summary}</Text>}

          <View style={s.apby}>
            <View style={[s.av, { backgroundColor: v.brand }]}>
              <Text allowFontScaling={false} style={[s.avT, { color: v.onBrand }]}>A</Text>
            </View>
            <View style={s.apbyTx}>
              <Text style={[s.apbyB, { color: v.t1 }]}>{t('nwx.byline')}</Text>
              <Text style={[s.small, { color: v.t3 }]}>{byline(article, t, timeFormat)}</Text>
            </View>
          </View>

          {/* ── El partido (`.aprel`) ── */}
          {!!refs.match && (
            <View style={s.aprel}>
              <Text allowFontScaling={false} style={[s.aprelL, { color: v.t3 }]}>{t('nwx.matchL')}</Text>
              <View style={[s.aprelCard, { backgroundColor: v.card }]}>
                <MatchCard match={refs.match} onPress={openMatch} last />
              </View>
            </View>
          )}

          <View style={s.body}>
            {blocks.map((b, i) => <Block key={i} b={b} />)}
          </View>

          {!!article.tags?.length && (
            <View style={s.tags}>
              {article.tags.map(tag => (
                <View key={tag} style={[s.tag, { backgroundColor: v.surface, borderColor: v.border }]}>
                  <Text style={[s.tagT, { color: v.t2 }]}>{tag}</Text>
                </View>
              ))}
            </View>
          )}

          {/* ── De quién se habla (`.apsec` con `.apt`): tocar el equipo abre su perfil ── */}
          {refs.teams.length > 0 && (
            <View style={[s.apsec, { borderTopColor: v.border }]}>
              <Text style={[s.h4, { color: v.t1 }]}>{t('nwx.whoT')}</Text>
              {refs.teams.map(tm => {
                const on = isFollowingTeam(String(tm.id));
                return (
                  <View key={tm.id} style={s.apt}>
                    <Pressable
                      onPress={() => { haptics.light(); navigation.navigate('TeamDetail', { teamId: tm.id, teamName: tm.name, teamLogo: tm.logo, seasonId: tm.seasonId }); }}
                      accessibilityRole="button"
                      accessibilityLabel={tm.name}
                      style={({ pressed }) => [s.aptGo, pressed && { opacity: 0.7 }]}
                    >
                      <View style={s.aptLg}><TeamLogo logo={tm.logo} size={28} /></View>
                      <Text numberOfLines={1} style={[s.aptB, { color: v.t1 }]}>{tm.name}</Text>
                    </Pressable>
                    <FollowButton followed={on} label={on ? t('sx.following') : t('sx.follow')} onPress={() => toggleFollowTeam(String(tm.id))} name={tm.name} />
                  </View>
                );
              })}
            </View>
          )}

          {/* ── ¿Qué te pareció? (`.apsec.aprx`) ── */}
          <View style={[s.apsec, { borderTopColor: v.border }]}>
            <Text style={[s.h4, { color: v.t1 }]}>{t('nwx.reactT')}</Text>
            <View style={s.rxs}>
              {REACT.map(e => {
                const on = reaction === e;
                return (
                  <Pressable
                    key={e}
                    onPress={() => react(e)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={t('nwx.reactA11y', { e })}
                    style={[s.rx, { backgroundColor: on ? v.emeraldDim : v.surface, borderColor: on ? v.emerald : 'transparent' }]}
                  >
                    <Text allowFontScaling={false} style={s.rxT}>{e}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[s.rxNote, { color: v.t3 }]}>{reaction ? t('nwx.reacted', { e: reaction }) : t('nwx.reactNone')}</Text>
          </View>

          {!!article.link && (
            <Pressable
              onPress={() => { haptics.light(); Linking.openURL(article.link!).catch(() => {}); }}
              accessibilityRole="link"
              style={({ pressed }) => [s.mrw, { backgroundColor: v.card }, pressed && { opacity: 0.7 }]}
            >
              <Text allowFontScaling={false} style={s.mrwE}>🌐</Text>
              <Text style={[s.mrwB, { color: v.t1 }]}>{t('nwx.site')}</Text>
              <View style={s.flex} />
              <Text style={[s.chv, { color: v.t3 }]}>›</Text>
            </Pressable>
          )}
        </View>

        {more.length > 0 && (
          <>
            <SectionHead title={t('nwx.more')} />
            <NewsList items={more} freshLabel={t('nwx.fresh')} onPress={openMore} />
          </>
        )}
      </ScrollView>

      <Toast message={toast} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flex: 1 },
  flex: { flex: 1 },

  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 8 },
  tt: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center' },
  ttl: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },

  apa: { paddingBottom: 26 },
  cover: { width: '100%', aspectRatio: 16 / 9 },
  in: { paddingTop: 16, paddingHorizontal: 18, paddingBottom: 6, gap: 13 },
  h1: { fontSize: 25, fontWeight: '800', lineHeight: 29, letterSpacing: -0.4 },
  su: { fontSize: 15.5, fontWeight: '500', lineHeight: 22.475 },

  apby: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  av: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avT: { fontSize: 15, fontWeight: '900', lineHeight: lh(15) },
  apbyTx: { flex: 1, minWidth: 0 },
  apbyB: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  small: { fontSize: 11.5, lineHeight: lh(11.5) },

  body: { gap: 14 },
  p: { fontSize: 16, lineHeight: 25.92 },
  h3: { fontSize: 18, fontWeight: '800', lineHeight: 22.5, letterSpacing: -0.2, marginTop: 8, marginBottom: -4 },
  bq: { paddingVertical: 2, paddingLeft: 14, borderLeftWidth: 3 },
  bqT: { fontSize: 17, fontWeight: '600', lineHeight: 25.5 },
  fig: { marginHorizontal: -18, marginVertical: 2 },
  figImg: { width: '100%' },
  figcap: { fontSize: 11.5, lineHeight: lh(11.5), paddingTop: 6, paddingHorizontal: 18 },

  apv: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14 },
  play: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  apvTx: { flex: 1, minWidth: 0 },
  apvB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  chv: { fontSize: 18, lineHeight: 18 },

  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1 },
  tagT: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },

  apsec: { gap: 8, borderTopWidth: 1, paddingTop: 14 },
  aprel: { gap: 6 },
  aprelL: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.07 * 10.5, textTransform: 'uppercase', lineHeight: lh(10.5) },
  aprelCard: { borderRadius: 12, overflow: 'hidden' },
  apt: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  aptGo: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  aptLg: { width: 30, alignItems: 'center' },
  aptB: { flex: 1, fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  h4: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5) },
  rxs: { flexDirection: 'row', gap: 8 },
  rx: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  rxT: { fontSize: 20, lineHeight: 24 },
  rxNote: { fontSize: 12, lineHeight: lh(12) },

  mrw: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, paddingHorizontal: 16, borderRadius: 12 },
  mrwE: { fontSize: 17, lineHeight: 22 },
  mrwB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
});
