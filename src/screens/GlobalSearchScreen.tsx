import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTabBarScrollProps } from '../navigation/tabBar';
import {
  View,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Keyboard,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Text, TextInput } from '../ui/Text';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import { SkeletonSearch } from '../components/Skeleton';
import { useThemeColors } from '../theme/useTheme';
import { useDarkMode } from '../contexts/DarkModeContext';
import type { PartidosStackParamList } from '../navigation/AppNavigator';
import {
  getSearchableTeams, getSearchablePlayers, getSearchableLeagues, getSearchableNationalTeams,
  getAllSearchableTeams, getAllSearchableLeagues, searchRemote, rankByQuery,
  type SearchableTeam, type SearchablePlayer, type SearchableLeague,
} from '../services/football/search';
import { SearchIcon } from '../components/NavIcons';
import { ChevronRight as SharedChevron } from '../components/ChevronRight';
import { radius, ui } from '../theme/tokens';

const RECENT_KEY = 'analistas_recent_searches_fb';
const MAX_RECENT = 8;

// ── Types ────────────────────────────────────────────────────────────────────

type SearchResultType = 'team' | 'player' | 'league';

interface SearchResult {
  id: string;
  type: SearchResultType;
  name: string;
  subtitle: string;
  image?: string;
  data: SearchableTeam | SearchablePlayer | SearchableLeague;
}

interface RecentSearch {
  id: string;
  type: SearchResultType;
  name: string;
  subtitle: string;
  image?: string;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

import { normalize } from '../utils/normalize';
import { isImageUri } from '../utils/imageUri';

/** Drop later occurrences of any id we've already seen.
 *  Defensive against SportMonks data where multiple records can share a
 *  fallback id like `-1` (unknown player), which would otherwise produce
 *  duplicate React keys when rendered through `.map()`. */
function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

/**
 * Bidirectional country name translations.
 * Key = normalized English name → value = normalized Spanish name.
 * Used to match "España" → "spain", "Alemania" → "germany", etc.
 */
const COUNTRY_EN_TO_ES: Record<string, string> = {
  'spain':         'espana',
  'germany':       'alemania',
  'france':        'francia',
  'england':       'inglaterra',
  'italy':         'italia',
  'portugal':      'portugal',
  'netherlands':   'holanda',
  'belgium':       'belgica',
  'turkey':        'turquia',
  'scotland':      'escocia',
  'denmark':       'dinamarca',
  'russia':        'rusia',
  'egypt':         'egipto',
  'morocco':       'marruecos',
  'brazil':        'brasil',
  'colombia':      'colombia',
  'chile':         'chile',
  'uruguay':       'uruguay',
  'paraguay':      'paraguay',
  'peru':          'peru',
  'ecuador':       'ecuador',
  'honduras':      'honduras',
  'japan':         'japon',
  'canada':        'canada',
  'usa':           'estados unidos',
  'south korea':   'corea',
  'iran':          'iran',
  'saudi arabia':  'arabia saudita',
  'europe':        'europa',
  'south america': 'sudamerica',
  'north america': 'norteamerica',
  'africa':        'africa',
  'world':         'mundo',
};

/** Reverse map: normalized Spanish → normalized English */
const COUNTRY_ES_TO_EN: Record<string, string> = Object.fromEntries(
  Object.entries(COUNTRY_EN_TO_ES).map(([en, es]) => [es, en])
);

/**
 * Returns true if `query` matches this country name (in English or Spanish).
 * Handles "España" → matches league with country "Spain", and vice-versa.
 */
function matchesCountry(country: string, q: string): boolean {
  // The catalog spells multi-word countries with hyphens ("South-Korea").
  const normCountry = normalize(country).replace(/-/g, ' ');
  if (normCountry.includes(q)) return true;
  // Translate query from Spanish to English and retry
  const qInEn = COUNTRY_ES_TO_EN[q] ?? q;
  if (normCountry.includes(qInEn)) return true;
  // Check if the query matches the Spanish version of this country's English name
  const countryInEs = COUNTRY_EN_TO_ES[normCountry];
  if (countryInEs && countryInEs.includes(q)) return true;
  return false;
}

function highlightMatch(text: string, query: string): React.ReactNode[] {
  if (!query) return [text];
  const normText = normalize(text);
  const normQuery = normalize(query);
  const idx = normText.indexOf(normQuery);
  if (idx === -1) return [text];
  return [
    text.slice(0, idx),
    text.slice(idx, idx + query.length),
    text.slice(idx + query.length),
  ];
}

// ── Screen ───────────────────────────────────────────────────────────────────

export const GlobalSearchScreen: React.FC = () => {
  const c = useThemeColors();
  const tabBarScroll = useTabBarScrollProps();
  const { isDark } = useDarkMode();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const inputRef = useRef<TextInput>(null);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [teams, setTeams] = useState<SearchableTeam[]>([]);
  const [players, setPlayers] = useState<SearchablePlayer[]>([]);
  const [leagues, setLeagues] = useState<SearchableLeague[]>(() => getSearchableLeagues());
  const [loading, setLoading] = useState(true);
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);

  // ── Load data & recent searches on mount ──────────────────────────────────
  useEffect(() => {
    let mounted = true;
    (async () => {
      // Phase 1: load club teams + players instantly (hardcoded data, no API call)
      const [clubTeams, p, stored] = await Promise.all([
        getSearchableTeams().catch(() => [] as SearchableTeam[]),
        getSearchablePlayers().catch(() => []),
        AsyncStorage.getItem(RECENT_KEY),
      ]);
      if (!mounted) return;
      setTeams(clubTeams);
      setPlayers(p);
      if (stored) {
        // Dedupe defensively — legacy storage may have entries with the
        // same id (e.g. multiple players that share a fallback `-1` id).
        // Duplicates produce React-key collisions downstream.
        try { setRecentSearches(dedupeById(JSON.parse(stored))); } catch { /* ignore */ }
      }
      setLoading(false);

      // Phase 2: national teams
      getSearchableNationalTeams().then(nationals => {
        if (!mounted) return;
        if (nationals.length > 0) {
          // Merge: nationals first so they appear at top of "EQUIPOS" section
          setTeams(prev => {
            const prevIds = new Set(prev.map(t => t.id));
            const newNationals = nationals.filter(n => !prevIds.has(n.id));
            return [...newNationals, ...prev];
          });
        }
      }).catch(() => { /* silently ignore */ });

      // Phase 3: every team of the curated leagues (one cached Firestore read)
      // and every league of the catalog. Anything beyond that — any club, any
      // player — comes from the remote search below.
      getAllSearchableTeams().then(all => {
        if (!mounted || all.length === 0) return;
        setTeams(prev => {
          const prevIds = new Set(prev.map(t => t.id));
          const extras = all.filter(t => !prevIds.has(t.id));
          return extras.length > 0 ? [...prev, ...extras] : prev;
        });
      }).catch(() => {});

      getAllSearchableLeagues().then(all => {
        if (mounted && all.length > 0) setLeagues(all);
      }).catch(() => {});
    })();
    return () => { mounted = false; };
  }, []);

  // ── Auto-focus input ──────────────────────────────────────────────────────
  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 350);
    return () => clearTimeout(timer);
  }, []);

  // ── Debounce query ────────────────────────────────────────────────────────
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  // ── Remote search ─────────────────────────────────────────────────────────
  // The local lists cover the popular teams/players and the curated leagues.
  // For everything else the backend searches the full database; its answers
  // are merged into the same lists, so the filter below treats them alike.
  useEffect(() => {
    if (debouncedQuery.length < 3) return;
    let cancelled = false;
    searchRemote(debouncedQuery).then(res => {
      if (cancelled) return;
      if (res.teams.length) {
        setTeams(prev => {
          const ids = new Set(prev.map(t => t.id));
          const extras = res.teams.filter(t => !ids.has(t.id));
          return extras.length ? [...prev, ...extras] : prev;
        });
      }
      if (res.players.length) {
        setPlayers(prev => {
          const ids = new Set(prev.map(p => p.id));
          const extras = res.players.filter(p => !ids.has(p.id));
          return extras.length ? [...prev, ...extras] : prev;
        });
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [debouncedQuery]);

  // ── Search logic ──────────────────────────────────────────────────────────
  const results = useMemo<SearchResult[]>(() => {
    if (!debouncedQuery) return [];
    const q = normalize(debouncedQuery);
    const out: SearchResult[] = [];

    // Teams — match name, shortName, or extra searchTerms (for national teams / aliases)
    for (const team of teams) {
      const nameMatch = normalize(team.name).includes(q) || normalize(team.shortName).includes(q);
      const aliasMatch = team.searchTerms?.some(term => normalize(term).includes(q)) ?? false;
      if (nameMatch || aliasMatch) {
        out.push({
          id: `team-${team.id}`,
          type: 'team',
          name: team.name,
          subtitle: team.leagueName,
          image: isImageUri(team.logo) ? team.logo : undefined,
          data: team,
        });
      }
    }

    // Players
    for (const p of players) {
      if (normalize(p.name).includes(q)) {
        out.push({
          id: `player-${p.id}`,
          type: 'player',
          name: p.name,
          subtitle: p.teamName ?? '',
          image: isImageUri(p.image) ? p.image : undefined,
          data: p,
        });
      }
    }

    // Leagues — match name, country (bilingual), OR hidden aliases (e.g. "FIFA",
    // "world cup" → Mundial 2026 without exposing trademarked terms in the UI).
    for (const l of leagues) {
      const aliasHit = l.searchAliases?.some(a => normalize(a).includes(q) || q.includes(normalize(a)));
      if (normalize(l.name).includes(q) || matchesCountry(l.country, q) || aliasHit) {
        out.push({
          id: `league-${l.id}`,
          type: 'league',
          name: l.name,        // displayed name is always the safe label
          subtitle: l.country,
          image: l.suppressLogo ? undefined : l.image,
          data: l,
        });
      }
    }

    // Dedupe — guards against e.g. two players sharing a fallback `-1` id.
    return dedupeById(out);
  }, [debouncedQuery, teams, players, leagues]);

  // ── Grouped results ───────────────────────────────────────────────────────
  const groupedResults = useMemo(() => {
    const sections: { title: string; icon: string; data: SearchResult[] }[] = [];
    // Best name matches first inside each section.
    const ranked = (type: SearchResult['type']) =>
      // A club found by a nickname ("Chivas" → Guadalajara) ranks by that nickname.
      rankByQuery(results.filter(r => r.type === type), debouncedQuery, r =>
        r.type === 'team' ? [r.name, ...((r.data as SearchableTeam).searchTerms ?? [])].join(' ') : r.name);
    const teamResults = ranked('team');
    const playerResults = ranked('player');
    const leagueResults = ranked('league');
    if (teamResults.length > 0)   sections.push({ title: t('search.sectionTeams'), icon: '🏟', data: teamResults });
    if (playerResults.length > 0) sections.push({ title: t('search.sectionPlayers'), icon: '⚽', data: playerResults });
    if (leagueResults.length > 0) sections.push({ title: t('search.sectionLeagues'), icon: '🏆', data: leagueResults });
    return sections;
  }, [results, debouncedQuery, t]);

  // ── Trending items ────────────────────────────────────────────────────────
  const trending = useMemo<SearchResult[]>(() => {
    const items: SearchResult[] = [];
    // Interleave teams and players for variety
    const maxItems = 10;
    let ti = 0, pi = 0;
    while (items.length < maxItems && (ti < teams.length || pi < players.length)) {
      if (ti < teams.length) {
        const team = teams[ti++];
        // Skip national teams from trending (they belong in search, not trending)
        if (team.leagueName !== 'Selección Nacional') {
          items.push({
            id: `team-${team.id}`,
            type: 'team',
            name: team.name,
            subtitle: team.leagueName,
            image: isImageUri(team.logo) ? team.logo : undefined,
            data: team,
          });
        }
      }
      if (items.length >= maxItems) break;
      if (pi < players.length) {
        const player = players[pi++];
        items.push({
          id: `player-${player.id}`,
          type: 'player',
          name: player.name,
          subtitle: player.teamName || t('search.labelPlayer'),
          image: isImageUri(player.image) ? player.image : undefined,
          data: player,
        });
      }
    }
    return dedupeById(items);
  }, [teams, players, t]);

  // ── Navigate to result ────────────────────────────────────────────────────
  const handleResultPress = useCallback((item: SearchResult) => {
    Keyboard.dismiss();
    // Save to recent
    const recent: RecentSearch = {
      id: item.id,
      type: item.type,
      name: item.name,
      subtitle: item.subtitle,
      image: item.image,
    };
    setRecentSearches(prev => {
      // `prev` is already deduped on load, but run dedupeById again as a
      // safety net so AsyncStorage never persists a duplicate even if some
      // legacy code path slipped one in.
      const next = dedupeById([recent, ...prev.filter(r => r.id !== item.id)]).slice(0, MAX_RECENT);
      AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next));
      return next;
    });

    if (item.type === 'team') {
      const t = item.data as SearchableTeam;
      navigation.navigate('TeamDetail', {
        teamId: t.id,
        teamName: t.name,
        teamLogo: t.logo,
        seasonId: t.seasonId,
      });
    } else if (item.type === 'player') {
      const p = item.data as SearchablePlayer;
      navigation.navigate('PlayerDetail', {
        playerId: p.id,
        playerName: p.name,
        playerImage: p.image,
        teamName: p.teamName,
        teamLogo: p.teamLogo,
        jerseyNumber: p.jerseyNumber,
      });
    } else if (item.type === 'league') {
      const l = item.data as SearchableLeague;
      navigation.navigate('LeagueDetail', {
        leagueId: l.id,
        leagueName: l.name,
        leagueLogo: l.image,
        seasonId: l.seasonId,
      });
    }
  }, [navigation]);

  const handleRecentPress = useCallback((item: RecentSearch) => {
    Keyboard.dismiss();
    if (item.type === 'team') {
      const id = Number(item.id.replace('team-', ''));
      // A team found through remote search in an earlier session isn't in
      // the local list: its id, name and crest are enough to open it.
      const team = teams.find(t => t.id === id)
        ?? { id, name: item.name, shortName: '', logo: item.image ?? '', leagueName: item.subtitle, leagueId: 0 };
      handleResultPress({ ...item, data: team });
    } else if (item.type === 'player') {
      const id = Number(item.id.replace('player-', ''));
      const player = players.find(p => p.id === id)
        ?? { id, name: item.name, image: item.image, teamName: item.subtitle };
      handleResultPress({ ...item, data: player });
    } else if (item.type === 'league') {
      const id = Number(item.id.replace('league-', ''));
      const league = leagues.find(l => l.id === id);
      if (league) {
        handleResultPress({
          ...item,
          data: league,
        });
      }
    }
  }, [teams, players, leagues, handleResultPress]);

  const clearRecent = useCallback(() => {
    setRecentSearches([]);
    AsyncStorage.removeItem(RECENT_KEY);
  }, []);

  const removeRecent = useCallback((id: string) => {
    setRecentSearches(prev => {
      const next = prev.filter(r => r.id !== id);
      AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // ── Theme-aware colors ────────────────────────────────────────────────────
  // `c.surface` matches the search bar in Favoritos and Noticias so all three
  // search inputs across the app share the exact same look.
  const inputBg = c.surface;
  const badgeBg = c.surface;
  const typeLabelColor = c.accent;

  // ── Render helpers ────────────────────────────────────────────────────────

  const renderAvatar = (
    image: string | undefined,
    type: SearchResultType,
    size = 40,
    fallbackIcon?: string,
  ) => {
    if (image) {
      return (
        <Image
          source={{ uri: image }}
          style={{
            width: size, height: size,
            borderRadius: type === 'player' ? size / 2 : 8,
            backgroundColor: badgeBg,
          }}
          contentFit="contain"
        />
      );
    }
    const icon = fallbackIcon ?? (type === 'team' ? '🏟' : type === 'player' ? '👤' : '🏆');
    return (
      <View style={[s.avatarPlaceholder, {
        width: size, height: size,
        borderRadius: type === 'player' ? size / 2 : 8,
        backgroundColor: badgeBg,
      }]}>
        <Text style={{ fontSize: size * 0.45 }}>{icon}</Text>
      </View>
    );
  };

  const renderTypeLabel = (type: SearchResultType, subtitle?: string) => {
    const isNational = type === 'team' && subtitle === 'Selección Nacional';
    const label = isNational
      ? t('search.labelNational')
      : type === 'team' ? t('search.labelTeam')
      : type === 'player' ? t('search.labelPlayer')
      : t('search.labelLeague');
    return (
      <Text style={[s.typeLabel, { color: typeLabelColor }]}>{label}</Text>
    );
  };

  const ChevronRightRow = () => <SharedChevron color={c.textTertiary} size={16} />;


  // ── Search icon for input — uses the shared SearchIcon from NavIcons ──────
  const SearchInputIcon = () => (
    <View style={{ marginRight: 8 }}>
      <SearchIcon color={c.textTertiary} size={14} />
    </View>
  );

  // ── Close (X) icon for clear ──────────────────────────────────────────────
  const ClearIcon = () => (
    <View style={{ width: 16, height: 16, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: 12, height: 1.5, borderRadius: 1, backgroundColor: c.textTertiary, transform: [{ rotate: '45deg' }] }} />
      <View style={{ position: 'absolute', width: 12, height: 1.5, borderRadius: 1, backgroundColor: c.textTertiary, transform: [{ rotate: '-45deg' }] }} />
    </View>
  );

  // ── Main content ──────────────────────────────────────────────────────────

  const isSearching = debouncedQuery.length > 0;

  return (
    <SafeAreaView style={[s.container, { backgroundColor: c.bg }]} edges={['top']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* ── Header with search bar ── */}
      <View style={[s.header, { borderBottomColor: c.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={12} activeOpacity={0.7}>
          <Text style={[s.backText, { color: c.accent }]}>{t('common.back')}</Text>
        </TouchableOpacity>
        <View style={[s.inputWrap, { backgroundColor: inputBg }]}>
          <SearchInputIcon />
          <TextInput
            ref={inputRef}
            style={[s.input, { color: c.textPrimary }]}
            placeholder={t('search.placeholder')}
            placeholderTextColor={c.textTertiary}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')} style={s.clearBtn} activeOpacity={0.7}>
              <ClearIcon />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ── Subtitle ── */}
      <View style={[s.subtitleRow, { borderBottomColor: c.border }]}>
        <Text style={[s.subtitleText, { color: c.textTertiary }]}>
          {t('search.subtitle')}
        </Text>
      </View>

      {loading ? (
        <SkeletonSearch />
      ) : isSearching ? (
        /* ── Search results ── */
        results.length === 0 ? (
          <View style={s.emptyWrap}>
            <Text style={{ fontSize: 40 }}>🔍</Text>
            <Text style={[s.emptyTitle, { color: c.textPrimary }]}>{t('search.noResults')}</Text>
            <Text style={[s.emptySubtitle, { color: c.textSecondary }]}>
              {t('search.noResultsFor', { query: debouncedQuery })}
            </Text>
          </View>
        ) : (
          <FlatList {...tabBarScroll}
            data={groupedResults}
            keyExtractor={(section) => section.title}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 40 }}
            renderItem={({ item: section }) => (
              <View>
                {/* Section header */}
                <View style={[s.sectionHeader, { borderBottomColor: c.border }]}>
                  <Text style={{ fontSize: 13 }}>{section.icon}</Text>
                  <Text style={[s.sectionTitle, { color: c.textTertiary }]}>{section.title}</Text>
                  <Text style={[s.sectionCount, { color: c.textTertiary }]}>{section.data.length}</Text>
                </View>
                {/* Items */}
                {section.data.map((item) => {
                  const parts = highlightMatch(item.name, debouncedQuery);
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[s.resultRow, { borderBottomColor: c.border }]}
                      onPress={() => handleResultPress(item)}
                      activeOpacity={0.7}
                    >
                      {renderAvatar(
                        item.image,
                        item.type,
                        40,
                        item.type === 'league' ? (item.data as SearchableLeague).flag : undefined,
                      )}
                      <View style={s.resultInfo}>
                        <Text style={[s.resultName, { color: c.textPrimary }]} numberOfLines={1}>
                          {parts.map((part, i) =>
                            i === 1 ? (
                              <Text key={i} style={{ color: c.accent, fontWeight: '700' }}>{part}</Text>
                            ) : (
                              <Text key={i}>{part}</Text>
                            )
                          )}
                        </Text>
                        <Text style={[s.resultSubtitle, { color: c.textTertiary }]} numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      </View>
                      {renderTypeLabel(item.type, item.subtitle)}
                      <ChevronRightRow />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          />
        )
      ) : (
        /* ── Default state: recent + trending ── */
        <FlatList {...tabBarScroll}
          data={[{ key: 'content' }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 40 }}
          renderItem={() => (
            <View>
              {/* Recent searches */}
              {recentSearches.length > 0 && (
                <View>
                  <View style={[s.sectionHeader, { borderBottomColor: c.border }]}>
                    <Text style={{ fontSize: 13 }}>🕐</Text>
                    <Text style={[s.sectionTitle, { color: c.textTertiary }]}>{t('search.sectionRecent')}</Text>
                    <View style={{ flex: 1 }} />
                    <TouchableOpacity onPress={clearRecent} activeOpacity={0.7}>
                      <Text style={[s.clearAllText, { color: c.accent }]}>{t('search.clearAll')}</Text>
                    </TouchableOpacity>
                  </View>
                  {recentSearches.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[s.resultRow, { borderBottomColor: c.border }]}
                      onPress={() => handleRecentPress(item)}
                      activeOpacity={0.7}
                    >
                      {renderAvatar(item.image, item.type, 36)}
                      <View style={s.resultInfo}>
                        <Text style={[s.resultName, { color: c.textPrimary }]} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text style={[s.resultSubtitle, { color: c.textTertiary }]} numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => removeRecent(item.id)}
                        style={s.removeRecentBtn}
                        activeOpacity={0.7}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <ClearIcon />
                      </TouchableOpacity>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Trending */}
              {trending.length > 0 && (
                <View>
                  <View style={[s.sectionHeader, { borderBottomColor: c.border }]}>
                    <Text style={{ fontSize: 13 }}>📈</Text>
                    <Text style={[s.sectionTitle, { color: c.textTertiary }]}>{t('search.sectionTrending')}</Text>
                  </View>
                  {trending.map((item, idx) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[s.resultRow, { borderBottomColor: c.border }]}
                      onPress={() => handleResultPress(item)}
                      activeOpacity={0.7}
                    >
                      {/* Ranking number */}
                      <View style={[s.rankBadge, { backgroundColor: badgeBg }]}>
                        <Text style={[s.rankText, { color: c.textSecondary }]}>{idx + 1}</Text>
                      </View>
                      {renderAvatar(item.image, item.type, 36)}
                      <View style={s.resultInfo}>
                        <Text style={[s.resultName, { color: c.textPrimary }]} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text style={[s.resultSubtitle, { color: c.textTertiary }]} numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      </View>
                      <ChevronRightRow />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
};

// ── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: 0,
  },
  backText: {
    fontSize: 15,
    fontWeight: '600',
    paddingHorizontal: 4,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    paddingHorizontal: 12,
    height: ui.searchBarHeight,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    paddingVertical: 0,
  },
  clearBtn: {
    padding: 4,
    marginLeft: 4,
  },
  subtitleRow: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  subtitleText: {
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: -0.1,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingBottom: 80,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '500',
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 80,
    gap: 8,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 4,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  sectionCount: {
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 4,
  },
  clearAllText: {
    fontSize: 12,
    fontWeight: '600',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  resultInfo: {
    flex: 1,
    gap: 2,
  },
  resultName: {
    fontSize: 15,
    fontWeight: '600',
  },
  resultSubtitle: {
    fontSize: 12,
    fontWeight: '400',
  },
  typeLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    fontSize: 13,
    fontWeight: '700',
  },
  removeRecentBtn: {
    padding: 6,
  },
  chevron: {
    width: 12,
    height: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  chevronLine1: {
    position: 'absolute',
    width: 6,
    height: 1.5,
    borderRadius: 1,
    transform: [{ rotate: '45deg' }, { translateY: -2 }],
  },
  chevronLine2: {
    position: 'absolute',
    width: 6,
    height: 1.5,
    borderRadius: 1,
    transform: [{ rotate: '-45deg' }, { translateY: 2 }],
  },
});
