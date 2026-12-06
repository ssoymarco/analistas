// Búsqueda de béisbol (`search()` y `searchBody()` de bb.js): dentro del deporte
// busca solo en béisbol, equipos y ligas (no hay jugadores). Sin nada escrito:
// «Lo que sigues», «Populares» (6 equipos que no sigues) y «Ligas». Al escribir,
// cada palabra debe aparecer en el nombre, el apodo, las siglas, la ciudad, el
// estadio, la liga, la liga/zona o la división; lo que sigues va primero
// (Equipos, hasta 8, y Ligas). Sin nada: «Sin resultados en béisbol».
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Text, TextInput } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { BackIcon, SearchIcon } from '../../ui/v2/icons';
import { RoundButton } from '../../ui/v2/RoundButton';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useTabBarScrollProps } from '../../navigation/tabBar';
import type { PartidosStackParamList } from '../../navigation/AppNavigator';
import { normalize } from '../../utils/normalize';
import { BB_LEAGUE_ID, BB_LKS, bbCurrentSeason, getBbStandings } from '../../services/baseball/read';
import { FollowButton, SigEmpty, SigSection } from '../siguiendo/Parts';
import { BbCrest, BbLeagueLogo } from './Crest';
import { bbCatalogLeagues, bbCatalogTeams, type BbCatLeague, type BbCatTeam } from './catalog';

type Item = { kind: 'team'; it: BbCatTeam } | { kind: 'league'; it: BbCatLeague };

/** «MLB · Americana Este · 12-8», «LMP y LMB · Zapopan · 20-15» (`qSub`). */
function teamSub(it: BbCatTeam, t: TFunction): string {
  const where = it.lg === 'mlb'
    ? `${t(it.conf === 'LA' ? 'bb.conf.LAshort' : 'bb.conf.LNshort')} ${t(`bb.div.${it.div}`)}`
    : it.lg === 'lmp' ? it.city : t(it.conf === 'Norte' ? 'bb.conf.Norte' : 'bb.conf.Sur');
  return [it.tag, where].filter(Boolean).join(' · ');
}

/** Récord de cada perfil en la temporada en curso (tablas guardadas 10 minutos). */
function useRecords(): Record<string, string> {
  const [rec, setRec] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    Promise.all(BB_LKS.map(k => getBbStandings(BB_LEAGUE_ID[k], bbCurrentSeason(k)))).then(list => {
      if (!alive) return;
      const out: Record<string, string> = {};
      for (const st of list) {
        const g = st?.groups.find(x => x.kind === 'points') ?? null;
        for (const grp of g ? [g] : st?.groups ?? []) for (const r of grp.rows) out[r.teamId] = `${r.won}-${r.lost}`;
      }
      setRec(out);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return rec;
}

export function BbSearchScreen() {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const scroll = useTabBarScrollProps();
  const { isFollowingSport, toggleFollowSport } = useFavorites();
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  const rec = useRecords();
  const teams = useMemo(() => bbCatalogTeams(), []);
  const leagues = useMemo(() => bbCatalogLeagues(), []);
  const fol = (key: string) => isFollowingSport(key);
  const nq = normalize(q.trim());

  const open = (x: Item) => {
    if (x.kind === 'team') navigation.navigate('BbTeam', { teamId: x.it.id });
    else navigation.navigate('BbLeague', { lg: x.it.k });
  };

  const row = (x: Item, last: boolean) => {
    const key = x.it.key;
    const on = fol(key);
    const name = x.it.name;
    // El récord va aparte y nunca se corta (`qRec`, `.fx`): lo que se acorta es lo de antes.
    const r = x.kind === 'team' ? rec[x.it.id] : undefined;
    const fix = r && r !== '0-0' ? r : '';
    const sub = x.kind === 'team' ? teamSub(x.it, t) : `${t(x.it.k === 'mlb' ? 'bb.country.us' : 'bb.country.mx')}`;
    return (
      <View key={key} style={[s.sgr, !last && { borderBottomWidth: 1, borderBottomColor: v.border }]}>
        <Pressable onPress={() => open(x)} accessibilityRole="button" accessibilityLabel={name} style={({ pressed }) => [s.sgm, pressed && { opacity: 0.6 }]}>
          <View style={[s.sgi, { backgroundColor: v.surface }]}>
            {x.kind === 'team' ? <BbCrest team={x.it} size={x.it.noLogo ? 40 : 32} /> : <BbLeagueLogo k={x.it.k} size={32} />}
          </View>
          <View style={s.tx}>
            <Text numberOfLines={1} style={[s.name, { color: v.t1 }]}>{name}</Text>
            {fix ? (
              <View style={s.fx}>
                <Text numberOfLines={1} style={[s.sub, s.fxS, { color: v.t3 }]}>{sub}</Text>
                <Text numberOfLines={1} style={[s.sub, { color: v.t3 }]}>{`· ${fix}`}</Text>
              </View>
            ) : (
              <Text numberOfLines={1} style={[s.sub, { color: v.t3 }]}>{sub}</Text>
            )}
          </View>
        </Pressable>
        {on && x.kind === 'league' && (
          <View style={s.pin} accessibilityLabel={t('sx.pinned')}><Text allowFontScaling={false} style={s.pinT}>📌</Text></View>
        )}
        <FollowButton followed={on} label={on ? t('sx.following') : t('sx.follow')} onPress={() => toggleFollowSport(key)} name={name} />
      </View>
    );
  };
  const sec = (title: string, list: Item[]) => (list.length ? (
    <SigSection key={title} title={title} count={list.length}>{list.map((x, i) => row(x, i === list.length - 1))}</SigSection>
  ) : null);

  const all: Item[] = [...teams.map(it => ({ kind: 'team' as const, it })), ...leagues.map(it => ({ kind: 'league' as const, it }))];
  let body: React.ReactNode;
  if (!nq) {
    body = (
      <>
        {sec(t('bb.search.following'), all.filter(x => fol(x.it.key)))}
        {sec(t('bb.search.popular'), all.filter(x => x.kind === 'team' && !fol(x.it.key)).slice(0, 6))}
        {sec(t('bb.search.leagues'), all.filter(x => x.kind === 'league' && !fol(x.it.key)))}
      </>
    );
  } else {
    const words = nq.split(/\s+/);
    const res = all
      .filter(x => words.every(w => x.it.hay.includes(w)))
      .sort((a, b) => Number(fol(b.it.key)) - Number(fol(a.it.key)) || a.it.hay.indexOf(words[0]) - b.it.hay.indexOf(words[0]));
    body = res.length ? (
      <>
        {sec(t('bb.search.teams'), res.filter(x => x.kind === 'team').slice(0, 8))}
        {sec(t('bb.search.leagues'), res.filter(x => x.kind === 'league'))}
      </>
    ) : (
      <SigEmpty emoji="🔎" title={t('bb.search.noneTitle')} body={t('bb.search.noneBody')} />
    );
  }

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: v.bg }]} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      <View style={s.top}>
        <RoundButton size={36} onPress={() => navigation.goBack()} accessibilityLabel={t('mx.shell.back')}>
          {c => <BackIcon size={20} color={c} />}
        </RoundButton>
        <View style={[s.sq, { backgroundColor: v.surface, borderColor: focused ? v.accent : v.border }]}>
          <SearchIcon size={16} color={v.t3} />
          <TextInput
            value={q}
            onChangeText={setQ}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={t('bb.search.ph')}
            placeholderTextColor={v.t3}
            style={[s.input, { color: v.t1 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
            accessibilityLabel={t('bb.search.ph')}
          />
        </View>
      </View>
      <ScrollView {...scroll} style={s.scroll} contentContainerStyle={s.list} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {body}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingLeft: 12, paddingRight: 16, paddingBottom: 8 },
  sq: { flex: 1, height: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, height: 38, padding: 0, fontSize: 14 },
  list: { paddingTop: 10, paddingBottom: 26 },
  sgr: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 12 },
  sgm: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, paddingLeft: 14 },
  sgi: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  tx: { flex: 1, minWidth: 0 },
  name: { fontSize: 15, fontWeight: '700', lineHeight: lh(15) },
  sub: { fontSize: 12, lineHeight: lh(12) },
  fx: { flexDirection: 'row', gap: 3 },
  fxS: { flexShrink: 1, minWidth: 0 },
  pin: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', opacity: 0.8 },
  pinT: { fontSize: 13, lineHeight: lh(13) },
});
