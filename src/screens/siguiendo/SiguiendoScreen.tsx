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
// Todos los deportes: filtros «Todo», uno por deporte y «＋ Más deportes»; en
// «Todo» lo seguido va agrupado por deporte con «Ver ›». Fútbol usa sus listas
// (equipos, jugadores y ligas por id); los demás, «deporte:tipo:id»
// (sportCatalog.tsx). En F1 se listan todos, sin sugeridos; básquetbol y béisbol
// sugieren por liga. Con un solo deporte se ve directo la vista de ese deporte.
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
import { useNotificationPrefs } from '../../contexts/NotificationPrefsContext';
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
import { useSigCatalog, type SigItem, type SigType } from './useSigCatalog';
import { SIG_SPORTS, sortByPop, useFbEventItems, useSportSigItems } from './sportCatalog';
import { useSigActions } from './useSigActions';
import { setRival, useRivalSet, type RivalSport } from '../../services/sportRivals';
import { setFollowMute, useFollowMute } from '../../services/followMute';
import { Toast, useToast } from '../noticias/Parts';

const spOf = (it: SigItem): SportId => it.sp ?? 'fb';

/** Los deportes que ya existen en la app (sin «Favoritos», que no es un deporte). */
const BUILT_SPORTS: SportId[] = SPORTS.filter(sp => sp.built && sp.id !== 'mio').map(sp => sp.id);

/** Orden de las secciones dentro de un deporte (`TYO` en el prototipo). */
const TYPES: SigType[] = ['team', 'player', 'league', 'event'];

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
  const { followedTeamIds, followedPlayerIds, followedLeagueIds, rivalTeamIds, toggleRivalTeam } = useFavorites();
  const { followedKeys, isFol, toggle: toggleItem, open: openItem } = useSigActions();
  const { isMatchMuted, toggleMatchMute } = useNotificationPrefs();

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
  const sportItems = useSportSigItems();
  const fbEvents = useFbEventItems();
  const built = useMemo(() => new Set<SportId>(BUILT_SPORTS), []);
  /** Todo lo que se puede seguir, de los deportes que ya están en la app. */
  const cat = useMemo(
    () => [...catalog.teams, ...catalog.players, ...catalog.leagues, ...fbEvents, ...sportItems.filter(it => built.has(spOf(it)))],
    [catalog.teams, catalog.players, catalog.leagues, fbEvents, sportItems, built],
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
      toggleItem(it);
    },
    [toggleItem],
  );
  const open = useCallback((it: SigItem) => void openItem(it), [openItem]);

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
  /** Título de cada tipo dentro de un deporte (`TYN`). */
  const typeTitle = (ty: SigType, sp: SportId) =>
    ty === 'team' ? t(sp === 'f1' ? 'sx.teamsF1' : 'sx.teams')
      : ty === 'player' ? t(sp === 'f1' ? 'sx.playersF1' : 'sx.players')
        : ty === 'league' ? t(sp === 'fb' ? 'sx.leagues' : 'sx.leaguesShort') : t('sx.events');
  const sportsShown = SIG_SPORTS.filter(sp => built.has(sp));
  const countOf = (sp: SportId) => cat.filter(it => spOf(it) === sp && isFol(it)).length;
  const total = sportsShown.reduce((n, sp) => n + countOf(sp), 0);

  const was = (it: SigItem) => snap.has(it.key);
  const nfol = (l: SigItem[]) => l.filter(isFol).length;
  const inSp = (it: SigItem) => sport === 'all' || spOf(it) === sport;

  // La campana de cada renglón (`data-smute`): apaga o enciende sus avisos y lo dice abajo, como el prototipo.
  const mutedKeys = useFollowMute();
  const [toast, showToast] = useToast();
  // Un partido de fútbol seguido solo se silencia como desde su pantalla (el servidor es quien le avisa).
  const isMuted = (it: SigItem) => (it.ev?.kind === 'fb' ? isMatchMuted(it.ev.id) : mutedKeys.has(it.key));
  const bell = (it: SigItem) => {
    const on = isMuted(it);
    if (it.ev?.kind === 'fb') toggleMatchMute(it.ev.id);
    else setFollowMute(it.key, !on);
    showToast(t(on ? 'sx.bellOn' : 'sx.bellOff', { n: it.name }));
  };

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
          muted={isMuted(it)}
          bellLabel={t('sx.bell', { n: it.name })}
          onOpen={() => open(it)}
          onToggle={() => toggle(it)}
          onBell={() => bell(it)}
        />
      );
    });

  // «Tus rivales» de cada deporte (`rvRows(sp)`): fútbol con sus ids; los demás, con su clave de Modo Rival.
  const rvBk = useRivalSet('bk'), rvNfl = useRivalSet('nfl'), rvBb = useRivalSet('bb'), rvF1 = useRivalSet('f1');
  const rivals = useMemo<Array<RivalRowData & { sp: SportId }>>(() => {
    const out: Array<RivalRowData & { sp: SportId }> = [];
    const byId = new Map(catalog.teams.map(it => [it.id, it]));
    for (const id of rivalIds) {
      const it = byId.get(String(id));
      if (it) out.push({ sp: 'fb', id: it.id, name: it.name, logo: it.image });
    }
    const byKey = new Map(sportItems.map(it => [it.key, it]));
    const add = (sp: RivalSport, set: Set<string>) => {
      for (const k of set) {
        const fk = sp === 'f1' ? `f1:${k[0] === 'd' ? 'player' : 'team'}:${k.slice(1)}` : `${sp}:team:${k}`;
        const it = byKey.get(fk);
        if (it) out.push({ sp, id: `${sp}|${k}`, name: it.name, icon: it.icon, round: it.round });
      }
    };
    add('bk', rvBk); add('nfl', rvNfl); add('bb', rvBb); add('f1', rvF1);
    return out;
  }, [rivalIds, catalog.teams, sportItems, rvBk, rvNfl, rvBb, rvF1]);
  const removeRival = (r: RivalRowData & { sp: SportId }) => {
    if (r.sp === 'fb') toggleRivalTeam(r.id);
    else setRival(r.sp as RivalSport, r.id.slice(r.id.indexOf('|') + 1), false);
  };
  const shownRivals = rivals.filter(r => sport === 'all' || r.sp === sport);
  const rivalsBlock = (
    <RivalsSection
      title={t('sx.rivals')}
      sub={t('sx.rivalSub')}
      removeLabel={t('sx.rivalRemove')}
      rivals={shownRivals}
      onRemove={r => removeRival(r as RivalRowData & { sp: SportId })}
    />
  );

  // ── Cuerpo ──
  const q = normalize(query.trim());
  let body: React.ReactNode;
  if (q) {
    // La búsqueda cubre todos los deportes; lo que ya seguías sale primero.
    const hits = cat.filter(it => inSp(it) && normalize([it.name, it.sub, ...(it.aliases ?? [])].join(' ')).includes(q));
    const groups = sportsShown
      .map(sp => {
        const ranked = rankByQuery(hits.filter(it => spOf(it) === sp), query, it => [it.name, ...(it.aliases ?? [])].join(' '));
        return { sp, items: [...ranked.filter(was), ...ranked.filter(it => !was(it))].slice(0, MAX_RESULTS) };
      })
      .filter(g => g.items.length);
    body = groups.length ? (
      groups.map(g => (
        <SigSection key={g.sp} title={sportName(g.sp)} sport={g.sp}>
          {rows(g.items)}
        </SigSection>
      ))
    ) : (
      <SigEmpty emoji="🔎" title={t('sx.noResults')} body={t(chips ? 'sx.noResultsBodySports' : 'sx.noResultsBody')} />
    );
  } else if (sport === 'f1') {
    // En F1 son pocos: se listan todos, sin sugeridos; lo que ya seguías primero y el resto en orden de campeonato.
    const f1 = cat.filter(it => it.sp === 'f1');
    const f1s = [...f1.filter(was), ...f1.filter(it => !was(it))];
    const sec = (label: string, l: SigItem[]) =>
      l.length ? (
        <SigSection key={label} title={label} count={nfol(l) || null}>
          {rows(l)}
        </SigSection>
      ) : null;
    body = (
      <>
        {sec(t('sx.leagueF1'), f1s.filter(it => it.type === 'league'))}
        {sec(t('sx.playersF1'), f1s.filter(it => it.type === 'player'))}
        {sec(t('sx.teamsF1'), f1s.filter(it => it.type === 'team'))}
        {sec(t('sx.gps'), f1s.filter(it => it.type === 'event'))}
        {rivalsBlock}
      </>
    );
  } else {
    const sorted = sortByPop(cat);
    const fol = sorted.filter(was);
    const all = sport === 'all';
    const carousel = (label: string, items: SigItem[]) => (
      <SuggestCarousel
        key={label}
        label={label}
        items={items}
        isFollowed={isFol}
        followingLabel={followingLabel}
        followLabel={followLabel}
        onToggle={toggle}
      />
    );
    // En «Todo» el renglón chico de un sugerido dice su deporte (menos en F1); dentro de un deporte, su liga o país.
    const relabel = (items: SigItem[]) => (all ? items.map(it => (it.sp === 'f1' ? it : { ...it, sub: sportName(spOf(it)) })) : items);
    const pool = (ty: SigType, sp?: SportId) =>
      (ty === 'player' && (sp ?? 'fb') === 'fb' ? sortByPop(catalog.popularPlayers) : sorted).filter(
        it => !was(it) && it.type === ty && (sp ? spOf(it) === sp : inSp(it)),
      );
    const sug = (ty: SigType) =>
      all
        ? sportsShown.flatMap(sp => {
            if (sp === 'bk' && ty === 'team') {
              const bk = pool(ty, 'bk');
              return [...bk.filter(it => it.sub === 'NBA').slice(0, 3), ...bk.filter(it => it.sub === 'LNBP').slice(0, 2)];
            }
            return pool(ty, sp).slice(0, MAX_SUGGESTED_ALL);
          })
        : pool(ty).slice(0, MAX_SUGGESTED);
    const any = fol.some(inSp);
    const followedBlock = all
      ? sportsShown
          .map(sp => ({ sp, items: fol.filter(it => spOf(it) === sp).sort((a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type)) }))
          .filter(g => g.items.length)
          .map(g => (
            <SigSection
              key={g.sp}
              title={sportName(g.sp)}
              sport={g.sp}
              count={nfol(g.items)}
              moreLabel={t('sx.see')}
              onMore={() => onChangeSport(g.sp)}
            >
              {rows(g.items)}
            </SigSection>
          ))
      : TYPES.map(ty => ({ ty, items: fol.filter(it => spOf(it) === sport && it.type === ty) }))
          .filter(g => g.items.length)
          .map(g => (
            <SigSection key={g.ty} title={typeTitle(g.ty, sport as SportId)} count={nfol(g.items)}>
              {rows(g.items)}
            </SigSection>
          ));
    const teamsOf = (sp: SportId, lg: string) => pool('team', sp).filter(it => it.sub === lg);
    let carousels: React.ReactNode;
    if (sport === 'bb') {
      carousels = (
        <>
          {carousel(t('sx.sugTeamsOf', { lg: 'MLB' }), teamsOf('bb', 'MLB').slice(0, MAX_SUGGESTED))}
          {carousel(t('sx.sugTeamsOf', { lg: 'LMB' }), teamsOf('bb', 'LMB').slice(0, MAX_SUGGESTED))}
          {carousel(t('sx.sugLeaguesShort'), sug('league'))}
        </>
      );
    } else if (sport === 'bk') {
      carousels = (
        <>
          {carousel(t('sx.sugTeamsOf', { lg: 'NBA' }), sug('team').filter(it => it.sub === 'NBA'))}
          {carousel(t('sx.sugTeamsOf', { lg: 'LNBP' }), teamsOf('bk', 'LNBP'))}
          {carousel(t('sx.sugLeaguesShort'), sug('league'))}
        </>
      );
    } else {
      carousels = (
        <>
          {carousel(t('sx.sugTeams'), relabel(sug('team')))}
          {carousel(t(all ? 'sx.sugPlayersAll' : 'sx.sugPlayers'), relabel(sug('player')))}
          {carousel(t('sx.sugLeagues'), relabel([...sug('league'), ...sug('event')]))}
        </>
      );
    }
    body = (
      <>
        {followedBlock}
        {!any &&
          (!all ? (
            <SigEmpty sport={sport as SportId} title={t('sx.emptyTitleSport', { sport: sportName(sport as SportId) })} body={t('sx.emptyBody')} />
          ) : (
            <SigEmpty emoji="🤍" title={t('sx.emptyTitle')} body={t('sx.emptyBody')} />
          ))}
        {rivalsBlock}
        {carousels}
      </>
    );
  }

  const sportChips: SportChip[] = [
    { key: 'all', label: t('sx.all'), count: total },
    ...sportsShown.map<SportChip>(id => ({ key: id, label: sportName(id), sport: id, count: countOf(id) })),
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
      <Toast message={toast} />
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
