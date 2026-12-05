// Bienvenida (versión 2): el recorrido de quien abre la app por primera vez.
//
// Copia del prototipo (docs/prototipos/f1/ap.js: `onboard`, `obClick`), 10
// pantallas: 1 hola · 2 deportes · 3 nivel · 4 equipos · 5 jugadores · 6 ligas
// · 7 vista previa · 8 avisos · 9 nombre y cuenta · 10 listo. Lo elegido se
// aplica al tocar «Empezar» en la última: se sigue lo elegido, se guardan el
// nivel y los avisos, y la app abre en Favoritos o en el único deporte elegido.
//
// Lo que se conserva de la bienvenida anterior (OnboardingScreen): los datos
// (equipos y jugadores en el orden del país, ligas sugeridas del país), la
// forma de guardar lo elegido (reemplaza lo seguido), el permiso de avisos y
// la cuenta (Apple, Google o visitante), y al final `completeOnboarding`.
//
// La app hoy solo tiene fútbol: en «¿Qué deportes sigues?» los demás salen
// atenuados en la Beta y no salen en la app de la tienda (como el menú de
// deportes). Lo que en el prototipo depende de otros deportes (las pestañas de
// deporte en «Elige tus colores») no aparece con uno solo.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { useTranslation } from 'react-i18next';
import { Text, TextInput } from '../../ui/Text';
import { useV2 } from '../../theme/v2';
import { SearchIcon, type SportId } from '../../ui/v2/icons';
import { Note } from '../../ui/v2/Blk';
import { MatchCard } from '../../components/MatchCard';
import { useOnboarding } from '../../contexts/OnboardingContext';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useAuth, type AuthMethod } from '../../contexts/AuthContext';
import { useNotificationPrefs } from '../../contexts/NotificationPrefsContext';
import { useUserCountry } from '../../hooks/useUserCountry';
import { SPORTS, sportEntry } from '../../config/sports';
import { getCountryPreset } from '../../config/countryPresets';
import { setCurrentSport } from '../../navigation/currentSport';
import { rankByQuery } from '../../services/football/search';
import { getTeamsFixturesBetween } from '../../services/football/matches';
import { buildOnboardingTeamGrid } from '../../services/onboardingGrid';
import { requestPermissionsAndGetToken } from '../../services/notifications';
import { initializeFCM } from '../../services/fcmInit';
import { useGoogleAuth } from '../../services/authGoogle';
import { isAppleAuthAvailable, signInWithApple } from '../../services/authApple';
import { normalize } from '../../utils/normalize';
import { isPreKickoffStateId } from '../../utils/deadState';
import type { Match } from '../../data/types';
import { POPULAR_LEAGUES } from '../siguiendo/popular';
import { useSigCatalog, type SigItem } from '../siguiendo/useSigCatalog';
import { SportChips } from '../siguiendo/Parts';
import { bbCatalogLeagues, bbCatalogTeams, type BbCatTeam } from '../bb/catalog';
import { BbCrest } from '../bb/Crest';
import { bbLeagueLogo } from '../../services/baseball/read';
import {
  Card,
  Confetti,
  Cta,
  EmptyLine,
  EstadioCard,
  Feature,
  Footer,
  Jersey,
  Label,
  LevelCard,
  LevelTrack,
  LinkButton,
  Orb,
  PickRow,
  PreviewCard,
  Screen,
  Shell,
  SignInButton,
  SportOption,
  SwitchRow,
  TeamTile,
  Tiles,
  gridStyle,
} from './Parts';
import { MetaLine } from './MetaLine';

const STEPS = ['hola', 'deportes', 'nivel', 'equipos', 'figuras', 'ligas', 'vista', 'avisos', 'cuenta', 'listo'] as const;
type Step = (typeof STEPS)[number];

/** Los deportes de la bienvenida, en el orden del prototipo (`OSP`). */
const OB_SPORTS: SportId[] = ['fb', 'bk', 'nfl', 'bb', 'f1'];
const SPORT_DESC: Partial<Record<SportId, string>> = { fb: 'bx.obSportFb', nfl: 'bx.obSportNfl' };

type FanLevel = 'espectador' | 'casual' | 'fan' | 'analista';
const LEVELS: FanLevel[] = ['espectador', 'casual', 'fan', 'analista'];
const LEVEL_EMOJI = ['👀', '🙂', '🙌', '🔥'];

/** Los avisos del prototipo (`AVI`) y los que trae cada nivel (`LVL[i][3]`). */
type AlertId = 'ini' | 'ano' | 'fin' | 'ali' | 'cie' | 'not';
const ALERTS: { id: AlertId; emoji: string }[] = [
  { id: 'ini', emoji: '▶️' },
  { id: 'ano', emoji: '🎯' },
  { id: 'fin', emoji: '🏁' },
  { id: 'ali', emoji: '📋' },
  { id: 'cie', emoji: '🔥' },
  { id: 'not', emoji: '📰' },
];
const LEVEL_ALERTS: AlertId[][] = [['fin'], ['fin'], ['ini', 'ano', 'fin', 'ali'], ['ini', 'ano', 'fin', 'ali', 'cie', 'not']];
const ALERT_KEY: Record<AlertId, string> = { ini: 'Ini', ano: 'Ano', fin: 'Fin', ali: 'Ali', cie: 'Cie', not: 'Not' };

/** Equipos que se ven antes de «Mostrar más», jugadores que se ofrecen y ligas sugeridas que ya van elegidas. */
const TEAMS_FIRST = 12;
const MAX_FIGS = 14;
const PRESELECT_LEAGUES = 3;
/** Ventana de partidos para la vista previa: dos semanas a cada lado de hoy. */
const PREVIEW_DAYS = 14;

interface PreviewItem {
  badge: 'live' | 'next' | 'last';
  match: Match;
}

export function BienvenidaScreen() {
  const v = useV2();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { country, language } = useUserCountry();
  const { completeOnboarding, setFanLevel } = useOnboarding();
  const { replaceFollowedTeams, replaceFollowedPlayers, replaceFollowedLeagues, isFollowingSport, toggleFollowSport } = useFavorites();
  const { login } = useAuth();
  const { updatePrefs } = useNotificationPrefs();
  const { signInWithGoogle } = useGoogleAuth();

  // ── Lo elegido (`S.ob` del prototipo) ──
  const [i, setI] = useState(0);
  const step: Step = STEPS[i];
  const [sports, setSports] = useState<SportId[]>([]);
  const [lvl, setLvl] = useState(2);
  const [teams, setTeams] = useState<string[]>([]);
  // Béisbol: lo que se sigue por club («bb:team:303»); la pestaña de deporte del paso Equipos (`o.tsp`).
  const [bbTeams, setBbTeams] = useState<string[]>([]);
  const [tsp, setTsp] = useState<SportId>('fb');
  const [figs, setFigs] = useState<string[]>([]);
  const [ligas, setLigas] = useState<string[] | null>(null);
  const [av, setAv] = useState<Set<AlertId> | null>(null);
  const [perm, setPerm] = useState(false);
  const [name, setName] = useState('');
  const [via, setVia] = useState<'' | 'apple' | 'google'>('');
  const [q, setQ] = useState('');
  const [remoteQ, setRemoteQ] = useState('');
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    isAppleAuthAvailable().then(setAppleAvailable).catch(() => {});
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, []);

  const catalog = useSigCatalog({ teamIds: teams, playerIds: figs, leagueIds: ligas ?? [], query: remoteQ });

  // ── Pasos ──
  const next = useCallback(() => {
    setQ('');
    setRemoteQ('');
    setI(x => Math.min(STEPS.length - 1, x + 1));
  }, []);
  const back = useCallback(() => setI(x => Math.max(0, x - 1)), []);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (i === 0) return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [i, back]);

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]);

  // ── Datos de cada paso ──
  const gridIds = useMemo(() => buildOnboardingTeamGrid(country, language).map(tm => String(tm.id)), [country, language]);
  const nq = normalize(q.trim());
  const teamList = useMemo(() => {
    if (!sports.includes('fb')) return [];
    if (nq) {
      const hits = catalog.teams.filter(it => normalize([it.name, it.sub, ...(it.aliases ?? [])].join(' ')).includes(nq));
      return rankByQuery(hits, q, it => [it.name, ...(it.aliases ?? [])].join(' '));
    }
    const byId = new Map(catalog.teams.map(it => [it.id, it]));
    return gridIds.map(id => byId.get(id)).filter((it): it is SigItem => !!it);
  }, [sports, nq, q, catalog.teams, gridIds]);

  // Los equipos de béisbol (`catalog()` de bb.js): uno por club, con su liga debajo del nombre y los
  // sugeridos mezclando México y EUA.
  const bbTeamList = useMemo(() => {
    if (!sports.includes('bb')) return [];
    const all = bbCatalogTeams();
    return nq ? all.filter(it => normalize(`${it.name} ${it.tag}`).includes(nq) || it.hay.includes(nq)) : all;
  }, [sports, nq]);
  /** Deportes con equipos en este paso (`.schs` cuando hay más de uno). */
  const teamSports = useMemo(() => (['fb', 'bb'] as SportId[]).filter(x => sports.includes(x)), [sports]);
  const tspOn: SportId = teamSports.includes(tsp) ? tsp : teamSports[0] ?? 'fb';

  const teamNames = useMemo(() => {
    const byId = new Map(catalog.teams.map(it => [it.id, it.name]));
    return teams.map(id => normalize(byId.get(id) ?? '')).filter(Boolean);
  }, [teams, catalog.teams]);
  const isMine = useCallback((it: SigItem) => teamNames.some(n => normalize(it.sub).includes(n)), [teamNames]);
  const figList = useMemo(() => {
    if (!sports.includes('fb')) return [];
    const all = catalog.popularPlayers;
    return [...all.filter(isMine), ...all.filter(it => !isMine(it))].slice(0, MAX_FIGS);
  }, [sports, catalog.popularPlayers, isMine]);

  const preset = useMemo(() => getCountryPreset(country, language), [country, language]);
  // «Sugerida» lleva lo que ya va elegido al llegar (`SUG` del prototipo): las primeras ligas del país.
  const suggested = useMemo(() => new Set(preset.suggestedLeagueIds.slice(0, PRESELECT_LEAGUES).map(String)), [preset]);
  const bbLeagueList = useMemo<SigItem[]>(() => (sports.includes('bb') ? bbCatalogLeagues().map(l => ({
    key: l.key, id: l.key, type: 'league' as const, name: l.name, sub: t(l.k === 'mlb' ? 'bb.country.us' : 'bb.country.mx'), image: bbLeagueLogo(l.k),
  })) : []), [sports, t]);
  const leagueList = useMemo(() => {
    if (!sports.includes('fb')) return bbLeagueList;
    const ids = [...preset.suggestedLeagueIds, ...preset.secondaryLeagueIds].map(String).concat(POPULAR_LEAGUES.map(l => l.id));
    const byId = new Map(catalog.leagues.map(it => [it.id, it]));
    const seen = new Set<string>();
    return ids
      .filter(id => (seen.has(id) ? false : (seen.add(id), true)))
      .map(id => byId.get(id))
      .filter((it): it is SigItem => !!it)
      .concat(bbLeagueList);
  }, [sports, preset, catalog.leagues, bbLeagueList]);
  // Al llegar a Ligas por primera vez (o después de cambiar de deportes), las sugeridas ya van elegidas.
  useEffect(() => {
    if (step === 'ligas' && ligas === null) {
      // Las de los otros deportes también van sugeridas (`it.sp !== 'fb'`).
      setLigas([...[...suggested].filter(id => leagueList.some(it => it.id === id)), ...bbLeagueList.map(it => it.id)]);
    }
  }, [step, ligas, suggested, leagueList, bbLeagueList]);

  // Avisos: los del nivel, hasta que se tocan.
  const alerts = av ?? new Set(LEVEL_ALERTS[lvl]);

  // ── Vista previa: los partidos de los equipos elegidos (`obFeed`) ──
  const [preview, setPreview] = useState<PreviewItem[]>([]);
  const teamsKey = teams.join(',');
  useEffect(() => {
    if (step !== 'vista' && step !== 'listo') return;
    if (!teams.length) {
      setPreview([]);
      return;
    }
    let alive = true;
    const now = Date.now() / 1000;
    getTeamsFixturesBetween(teams, Math.floor(now - PREVIEW_DAYS * 86400), Math.ceil(now + PREVIEW_DAYS * 86400))
      .then(list => {
        if (!alive) return;
        const isLive = (m: Match) => !isPreKickoffStateId(m.stateId) && (m.status === 'live' || m.status === 'interrupted');
        const live = list.filter(isLive);
        const upcoming = list.filter(m => !isLive(m) && m.status !== 'finished' && (m.timestamp ?? 0) > now).slice(0, 3 - Math.min(live.length, 2));
        const last = list.filter(m => m.status === 'finished').slice(-1);
        setPreview([
          ...live.slice(0, 2).map(match => ({ badge: 'live' as const, match })),
          ...upcoming.map(match => ({ badge: 'next' as const, match })),
          ...last.map(match => ({ badge: 'last' as const, match })),
        ]);
      })
      .catch(() => alive && setPreview([]));
    return () => {
      alive = false;
    };
  }, [step, teamsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Cuenta ──
  const signIn = useCallback(
    async (method: 'apple' | 'google'): Promise<boolean> => {
      setBusy(true);
      try {
        if (method === 'apple') await signInWithApple();
        else await signInWithGoogle();
        return true;
      } catch (err: unknown) {
        const e = err as { code?: string; message?: string };
        // Cerrar la hoja de Apple o de Google no es un error.
        const cancelled = method === 'apple' ? e.code === 'ERR_REQUEST_CANCELED' : e.message === 'cancelled';
        if (!cancelled) Alert.alert(t('common.error'), t(method === 'apple' ? 'onboarding.appleSignInError' : 'onboarding.googleSignInError'));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [signInWithGoogle, t],
  );

  /** «Ya tengo cuenta»: entra con su cuenta y recupera lo que seguía; no se le vuelve a preguntar nada. */
  const haveAccount = useCallback(() => {
    const go = (m: 'apple' | 'google') => {
      signIn(m).then(ok => ok && completeOnboarding());
    };
    Alert.alert(t('bx.obSignInTitle'), t('bx.obSignInBody'), [
      ...(appleAvailable ? [{ text: t('bx.obApple'), onPress: () => go('apple') }] : []),
      { text: t('bx.obGoogle'), onPress: () => go('google') },
      { text: t('bx.obCancel'), style: 'cancel' as const },
    ]);
  }, [appleAvailable, signIn, completeOnboarding, t]);

  // ── Al terminar: se aplica lo elegido ──
  const finish = useCallback(() => {
    setFanLevel(LEVELS[lvl]);
    replaceFollowedTeams(teams);
    replaceFollowedPlayers(figs);
    replaceFollowedLeagues((ligas ?? []).filter(id => !id.startsWith('bb:')));
    // Béisbol se sigue con las claves por deporte (equipos por club y las ligas).
    for (const key of [...bbTeams, ...(ligas ?? []).filter(id => id.startsWith('bb:'))]) {
      if (!isFollowingSport(key)) toggleFollowSport(key);
    }
    updatePrefs({
      matchStart: alerts.has('ini'),
      goals: alerts.has('ano'),
      matchEnd: alerts.has('fin'),
      lineups: alerts.has('ali'),
    });
    const method: AuthMethod = via || 'guest';
    login(method, name.trim() || 'Analista').catch(() => {});
    setCurrentSport(sports.length === 1 ? sports[0] : 'mio');
    completeOnboarding();
  }, [lvl, teams, bbTeams, figs, ligas, alerts, via, name, sports, setFanLevel, replaceFollowedTeams, replaceFollowedPlayers, replaceFollowedLeagues, isFollowingSport, toggleFollowSport, updatePrefs, login, completeOnboarding]);

  // ── Textos que se repiten ──
  const skipLabel = t('bx.obSkip');
  const backLabel = t('bx.obBack');
  const sportName = (id: SportId) => t(`sports.${sportEntry(id).nameKey}`);
  const sportDesc = (id: SportId) => {
    const sub = sportEntry(id).subKey;
    return SPORT_DESC[id] ? t(SPORT_DESC[id]!) : sub ? t(`sports.${sub}`) : '';
  };
  const contN = (n: number) => (n ? t('bx.obContinueN', { count: n }) : t('bx.obContinue'));
  const shell = (
    title: string,
    sub: string,
    body: React.ReactNode,
    footer: React.ReactNode,
    opt: { skip?: () => void; foot?: string } = {},
  ) => (
    <Shell
      step={i}
      title={title}
      sub={sub}
      onBack={back}
      backLabel={backLabel}
      skipLabel={opt.skip ? skipLabel : undefined}
      onSkip={opt.skip}
      footer={footer}
      foot={opt.foot}
    >
      {body}
    </Shell>
  );
  const previewCard = (p: PreviewItem) => (
    <PreviewCard
      key={p.match.id}
      tone={p.badge}
      badge={t(p.badge === 'live' ? 'bx.obViewLive' : p.badge === 'next' ? 'bx.obViewNext' : 'bx.obViewLast')}
    >
      <MetaLine match={p.match} />
      <MatchCard match={p.match} last />
    </PreviewCard>
  );

  let content: React.ReactNode;
  switch (step) {
    case 'hola':
      content = (
        <Screen>
          <View style={s.hi}>
            <Orb />
            <View style={s.hiT}>
              <Text style={[s.hiH, { color: v.t1 }]}>{t('bx.obHiTitle')}</Text>
              <Text style={[s.hiS, { color: v.t2 }]}>{t('bx.obHiSub')}</Text>
            </View>
            <View style={[s.pill, { backgroundColor: v.surface, borderColor: v.border }]}>
              <Text style={[s.pillT, { color: v.t2 }]}>{t('bx.obHiPill')}</Text>
            </View>
          </View>
          <Footer>
            <Cta label={t('bx.obStart')} onPress={next} />
            <LinkButton label={t('bx.obHaveAccount')} onPress={haveAccount} />
          </Footer>
        </Screen>
      );
      break;

    case 'deportes': {
      const list = OB_SPORTS.filter(id => SPORTS.some(sp => sp.id === id));
      content = shell(
        t('bx.obSportsTitle'),
        t('bx.obSportsSub'),
        <View style={s.gap10}>
          {list.map(id => (
            <SportOption
              key={id}
              sport={id}
              name={sportName(id)}
              desc={sportDesc(id)}
              on={sports.includes(id)}
              soon={!sportEntry(id).built}
              onPress={() => {
                setSports(prev => toggle(prev, id) as SportId[]);
                setLigas(null);
              }}
            />
          ))}
        </View>,
        <Cta label={sports.length ? t('bx.obContinueN', { count: sports.length }) : t('bx.obSportsNone')} onPress={next} disabled={!sports.length} />,
      );
      break;
    }

    case 'nivel': {
      const names = LEVEL_ALERTS[lvl].map(a => t(`bx.obNote${ALERT_KEY[a]}`)).join(', ');
      content = shell(
        t('bx.obLevelTitle'),
        t('bx.obLevelSub'),
        <>
          <LevelCard
            emoji={LEVEL_EMOJI[lvl]}
            sport={lvl === 2 ? sports[0] ?? 'fb' : undefined}
            name={t(`bx.obLevel${lvl}`)}
            desc={t(`bx.obLevel${lvl}Sub`)}
          />
          <LevelTrack
            labels={[0, 1, 2, 3].map(j => t(`bx.obLevel${j}`))}
            value={lvl}
            onChange={j => {
              setLvl(j);
              setAv(null);
            }}
          />
          <Note strong={t('bx.obLevelNote')}>{t('bx.obLevelNoteEnd', { list: names })}</Note>
        </>,
        <Cta label={t('bx.obContinue')} onPress={next} />,
        { skip: next },
      );
      break;
    }

    case 'equipos': {
      const isBb = tspOn === 'bb';
      const all: (SigItem | BbCatTeam)[] = isBb ? bbTeamList : teamList;
      const shown = more || nq ? all : all.slice(0, TEAMS_FIRST);
      const tileW = Math.floor((width - 40 - 16) / 3);
      const nTeams = teams.length + bbTeams.length;
      content = shell(
        t('bx.obTeamsTitle'),
        t('bx.obTeamsSub'),
        <>
          {teamSports.length > 1 && (
            <View style={s.apoc}>
              <SportChips
                contentStyle={s.apocIn}
                chips={teamSports.map(id => ({
                  key: id, label: sportName(id), sport: id, count: id === 'bb' ? bbTeams.length : teams.length,
                }))}
                activeKey={tspOn}
                onChange={k => { setTsp(k as SportId); setMore(false); }}
              />
            </View>
          )}
          <View style={[s.sq, { backgroundColor: v.surface, borderColor: v.border }]}>
            <SearchIcon size={16} color={v.t3} />
            <TextInput
              value={q}
              onChangeText={text => {
                setQ(text);
                if (debounce.current) clearTimeout(debounce.current);
                debounce.current = setTimeout(() => setRemoteQ(text), 250);
              }}
              placeholder={t('bx.obTeamsSearch')}
              placeholderTextColor={v.t3}
              style={[s.input, { color: v.t1 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              clearButtonMode="while-editing"
              accessibilityLabel={t('bx.obTeamsSearch')}
            />
          </View>
          <View style={gridStyle}>
            {shown.length ? (
              isBb ? (shown as BbCatTeam[]).map(it => (
                <TeamTile
                  key={it.key}
                  item={{ key: it.key, id: it.key, type: 'team', name: it.name, sub: it.tag, image: it.noLogo ? undefined : it.logo }}
                  icon={it.noLogo ? <BbCrest team={it} size={44} /> : undefined}
                  tag={it.tag}
                  width={tileW}
                  on={bbTeams.includes(it.key)}
                  onPress={() => setBbTeams(prev => toggle(prev, it.key))}
                />
              )) : (shown as SigItem[]).map(it => (
                <TeamTile key={it.key} item={it} width={tileW} on={teams.includes(it.id)} onPress={() => setTeams(prev => toggle(prev, it.id))} />
              ))
            ) : (
              <View style={s.full}>
                <EmptyLine text={t('bx.obTeamsNone')} />
              </View>
            )}
          </View>
          {!more && !nq && all.length > TEAMS_FIRST && (
            <Pressable onPress={() => setMore(true)} accessibilityRole="button" style={s.more}>
              <Text style={[s.moreT, { color: v.accent }]}>{t('bx.obTeamsMore', { count: all.length - TEAMS_FIRST })}</Text>
            </Pressable>
          )}
        </>,
        <Cta label={contN(nTeams)} onPress={next} />,
        { skip: next },
      );
      break;
    }

    case 'figuras':
      content = shell(
        t('bx.obFigsTitle'),
        t('bx.obFigsSub'),
        <Card>
          {figList.length ? (
            figList.map((it, j) => (
              <PickRow
                key={it.key}
                item={it}
                first={j === 0}
                on={figs.includes(it.id)}
                tag={isMine(it) ? t('bx.obFigsMine') : undefined}
                onPress={() => setFigs(prev => toggle(prev, it.id))}
              />
            ))
          ) : (
            <EmptyLine text={t('bx.obFigsNone')} />
          )}
        </Card>,
        <Cta label={contN(figs.length)} onPress={next} />,
        { skip: next },
      );
      break;

    case 'ligas': {
      const chosen = ligas ?? [];
      content = shell(
        t('bx.obLeaguesTitle'),
        t('bx.obLeaguesSub'),
        <Card>
          {leagueList.map((it, j) => (
            <PickRow
              key={it.key}
              item={it}
              first={j === 0}
              on={chosen.includes(it.id)}
              tag={suggested.has(it.id) ? t('bx.obLeaguesSuggested') : undefined}
              onPress={() => setLigas(prev => toggle(prev ?? [], it.id))}
            />
          ))}
        </Card>,
        <Cta label={t('bx.obContinueN', { count: chosen.length })} onPress={next} />,
        { skip: next },
      );
      break;
    }

    case 'vista':
      content = shell(
        t('bx.obViewTitle'),
        t('bx.obViewSub'),
        <>
          {preview.length ? (
            <View style={s.gap10}>{preview.map(previewCard)}</View>
          ) : (
            <Note strong={t('bx.obViewNoneStrong')}>{t(teams.length + bbTeams.length ? 'bx.obViewNone' : 'bx.obViewNoneTeams')}</Note>
          )}
          <View style={s.gap8}>
            <Feature emoji="📊" title={t('bx.obViewTables')} sub={t('bx.obViewTablesSub')} />
            <Feature emoji="🔔" title={t('bx.obViewAlerts')} sub={t('bx.obViewAlertsSub')} />
            <Feature emoji="📰" title={t('bx.obViewNews')} sub={t('bx.obViewNewsSub')} />
          </View>
        </>,
        <Cta label={t('bx.obViewCta')} onPress={next} />,
      );
      break;

    case 'avisos': {
      const rows = ALERTS.filter(a => a.id !== 'ali' || sports.includes('fb'));
      const subOf = (id: AlertId) => (id === 'ano' ? t('bx.obAlertAnoFb') : t(`bx.obAlert${ALERT_KEY[id]}Sub`));
      content = shell(
        t('bx.obAlertsTitle'),
        t('bx.obAlertsSub'),
        <>
          <View style={[s.pcard, { backgroundColor: v.card, borderColor: v.border }]}>
            {rows.map((a, j) => (
              <SwitchRow
                key={a.id}
                emoji={a.emoji}
                title={t(`bx.obAlert${ALERT_KEY[a.id]}`)}
                sub={subOf(a.id)}
                on={alerts.has(a.id)}
                first={j === 0}
                onPress={() =>
                  setAv(() => {
                    const n = new Set(alerts);
                    if (n.has(a.id)) n.delete(a.id);
                    else n.add(a.id);
                    return n;
                  })
                }
              />
            ))}
          </View>
          <EstadioCard title={t('bx.obEstadio')} badge={t('bx.obEstadioNew')} body={t('bx.obEstadioBody')} />
        </>,
        <Cta
          label={t('bx.obAlertsCta')}
          disabled={busy}
          onPress={async () => {
            if (!alerts.size) {
              setPerm(false);
              next();
              return;
            }
            // El teléfono muestra su propio aviso de permiso.
            setBusy(true);
            try {
              await requestPermissionsAndGetToken().catch(() => null);
              initializeFCM().catch(() => {});
              const st = await Notifications.getPermissionsAsync().catch(() => null);
              setPerm(!!st?.granted);
            } finally {
              setBusy(false);
              next();
            }
          }}
        />,
        {
          foot: t('bx.obAlertsFoot'),
          skip: () => {
            setAv(new Set());
            setPerm(false);
            next();
          },
        },
      );
      break;
    }

    case 'cuenta': {
      const nl = (ligas ?? []).length;
      content = shell(
        t('bx.obNameTitle'),
        t('bx.obNameSub'),
        <>
          <Jersey name={name} placeholder={t('bx.obNameJersey')} />
          <View style={[s.sq, s.sqBig, { backgroundColor: v.surface, borderColor: v.border }]}>
            <TextInput
              value={name}
              onChangeText={setName}
              maxLength={16}
              placeholder={t('bx.obNamePh')}
              placeholderTextColor={v.t3}
              style={[s.input, s.inputBig, { color: v.t1 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
              autoCorrect={false}
              returnKeyType="done"
              accessibilityLabel={t('bx.obNamePh')}
            />
          </View>
          <View style={[s.cu, { backgroundColor: v.card }]}>
            <Text style={[s.cuB, { color: v.t1 }]}>{t('bx.obSaveTitle')}</Text>
            <Text style={[s.cuS, { color: v.t2 }]}>
              {t('bx.obSaveBody', { teams: t('bx.obTeams', { count: teams.length }), leagues: t('bx.obLeagues', { count: nl }) })}
            </Text>
            {/* «Usar mi correo» no sale: la app no tiene entrada con correo. */}
            {appleAvailable && (
              <SignInButton
                kind="apple"
                label={t('bx.obApple')}
                disabled={busy}
                onPress={() =>
                  signIn('apple').then(ok => {
                    if (ok) {
                      setVia('apple');
                      next();
                    }
                  })
                }
              />
            )}
            <SignInButton
              kind="google"
              label={t('bx.obGoogle')}
              disabled={busy}
              onPress={() =>
                signIn('google').then(ok => {
                  if (ok) {
                    setVia('google');
                    next();
                  }
                })
              }
            />
          </View>
        </>,
        <LinkButton
          label={t('bx.obNoAccount')}
          onPress={() => {
            setVia('');
            next();
          }}
        />,
      );
      break;
    }

    case 'listo':
    default: {
      const nm = name.trim();
      const nl = (ligas ?? []).length;
      const account = via === 'apple' ? t('bx.obDoneApple') : via === 'google' ? t('bx.obDoneGoogle') : t('bx.obDoneGuest');
      const on = alerts.size > 0 && perm;
      content = (
        <Screen>
          <ScrollView style={s.flex} contentContainerStyle={s.done} showsVerticalScrollIndicator={false}>
            <Confetti />
            <Text allowFontScaling={false} style={s.big}>
              🎉
            </Text>
            <Text style={[s.h1, { color: v.t1 }]}>{nm ? t('bx.obDoneTitleName', { name: nm }) : t('bx.obDoneTitle')}</Text>
            <Text style={[s.sub, { color: v.t2 }]}>{t('bx.obDoneSub')}</Text>
            <Tiles
              items={[
                { value: sports.length, label: t('bx.obDoneSports', { count: sports.length }) },
                { value: teams.length + figs.length, label: t('bx.obDoneFollowing') },
                { value: nl, label: t('bx.obDoneLeagues', { count: nl }) },
              ]}
            />
            {preview.length > 0 && (
              <>
                <Label text={t('bx.obDoneFirst')} />
                <View style={s.stretch}>{previewCard(preview[0])}</View>
              </>
            )}
            <Note style={s.stretch}>{`${account} ${on ? t('bx.obDoneAlertsOn') : t('bx.obDoneAlertsOff')}`}</Note>
          </ScrollView>
          <Footer>
            <Cta label={t('bx.obStart')} onPress={finish} />
          </Footer>
        </Screen>
      );
    }
  }

  return (
    <>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      {content}
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  gap8: { gap: 8 },
  gap10: { gap: 10 },
  // `.schs.apf.apoc`: la fila de deportes del paso Equipos, sin relleno (6 abajo) y 2 hacia afuera.
  apoc: { marginHorizontal: -2 },
  apocIn: { paddingTop: 0, paddingHorizontal: 0, paddingBottom: 6 },
  full: { width: '100%' },
  stretch: { alignSelf: 'stretch' },

  // 1 · `.apohi`
  hi: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22, paddingVertical: 30, paddingHorizontal: 24 },
  hiT: { alignItems: 'center' },
  hiH: { fontSize: 40, fontWeight: '800', lineHeight: 40, letterSpacing: -1, textAlign: 'center' },
  hiS: { marginTop: 10, fontSize: 20, fontWeight: '600', lineHeight: 26, letterSpacing: -0.2, textAlign: 'center' },
  pill: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1 },
  pillT: { fontSize: 13, fontWeight: '700', lineHeight: 18.85 },

  // `.sq.apoq`
  sq: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  sqBig: { height: 52, borderRadius: 14 },
  input: { flex: 1, minWidth: 0, height: 40, padding: 0, fontSize: 14 },
  inputBig: { height: 48, fontSize: 18, fontWeight: '700', textAlign: 'center' },

  more: { alignSelf: 'center', padding: 8 },
  moreT: { fontSize: 13.5, fontWeight: '700', lineHeight: 19.575 },

  pcard: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },

  // 9 · `.apocu`
  cu: { gap: 8, padding: 16, borderRadius: 16 },
  cuB: { fontSize: 15.5, fontWeight: '800', lineHeight: 22.475 },
  cuS: { marginBottom: 4, fontSize: 12.5, lineHeight: 17.5 },

  // 10 · `.apob.c`
  done: { alignItems: 'center', gap: 14, paddingTop: 44, paddingHorizontal: 20, paddingBottom: 20 },
  big: { fontSize: 58, lineHeight: 58 },
  h1: { marginTop: 6, fontSize: 27, fontWeight: '800', lineHeight: 30.24, letterSpacing: -0.5, textAlign: 'center' },
  sub: { marginTop: -6, marginBottom: 4, fontSize: 14.5, lineHeight: 21.025, textAlign: 'center' },
});

