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
// Todo va según los deportes elegidos (como `obOf` del prototipo): en «Elige tus
// colores» hay una pestaña por deporte, en «Sigue a tus figuras» y en
// «Competencias» un grupo por deporte. Los deportes que aún no están en la app
// de la tienda no salen ahí (como el menú de deportes).
//
// Decisiones del dueño que cambian lo del prototipo (por llevar allá): el escudo
// de Analistas en vez de la «A», movimiento en la bienvenida y en «Todo listo»,
// el nivel de afición con cuatro tarjetas, figuras de cada deporte elegido, los
// logotipos oficiales de las ligas y el Mundial al final.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { useTranslation } from 'react-i18next';
import { Text, TextInput } from '../../ui/Text';
import { useV2 } from '../../theme/v2';
import { useObPreview, type ObPreviewItem } from './obPreview';
import { NATIONAL_TEAM_LEAGUE_NAME } from '../../services/football/popular';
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
import { WORLD_CUP_ID, useSigCatalog, type SigItem } from '../siguiendo/useSigCatalog';
import { SportChips } from '../siguiendo/Parts';
import { bbCatalogTeams, type BbCatTeam } from '../bb/catalog';
import { BbCrest } from '../bb/Crest';
import { SportIcon } from '../../ui/v2/icons';
import { useObSportData } from './obData';
import {
  Card,
  Confetti,
  Cta,
  DoneBadge,
  EmptyLine,
  EstadioCard,
  FadeIn,
  Feature,
  FollowSummary,
  Footer,
  Jersey,
  Label,
  LevelAlerts,
  LevelOption,
  LinkButton,
  Orb,
  PickRow,
  PreviewCard,
  Screen,
  Shell,
  SignInButton,
  SportHead,
  SportOption,
  StatusRow,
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
const SPORT_DESC: Partial<Record<SportId, string>> = { fb: 'bx.obSportFb' };

type FanLevel = 'espectador' | 'casual' | 'fan' | 'analista';
const LEVELS: FanLevel[] = ['espectador', 'casual', 'fan', 'analista'];
const LEVEL_EMOJI = ['👀', '🙂', '🙌', '🔥'];

/** Los avisos del prototipo (`AVI`) y los que trae cada nivel (`LVL[i][3]`). */
type AlertId = 'rec' | 'ini' | 'ano' | 'fin' | 'ali' | 'cie' | 'not';
const ALERTS: { id: AlertId; emoji: string }[] = [
  { id: 'rec', emoji: '⏰' },
  { id: 'ini', emoji: '▶️' },
  { id: 'ano', emoji: '🎯' },
  { id: 'fin', emoji: '🏁' },
  { id: 'ali', emoji: '📋' },
  { id: 'cie', emoji: '🔥' },
  { id: 'not', emoji: '📰' },
];
// Decisión del dueño (9-dic-2026): cada nivel suma algo al anterior; el Casual ya trae el recordatorio
// del partido (unos minutos antes), para no ser igual al Espectador.
const LEVEL_ALERTS: AlertId[][] = [['fin'], ['rec', 'fin'], ['rec', 'ini', 'ano', 'fin', 'ali'], ['rec', 'ini', 'ano', 'fin', 'ali', 'cie', 'not']];
const ALERT_KEY: Record<AlertId, string> = { rec: 'Rec', ini: 'Ini', ano: 'Ano', fin: 'Fin', ali: 'Ali', cie: 'Cie', not: 'Not' };

/** Equipos que se ven antes de «Mostrar más», jugadores que se ofrecen y ligas sugeridas que ya van elegidas. */
const TEAMS_FIRST = 12;
const MAX_FIGS = 20;
const PRESELECT_LEAGUES = 4;
/** Figuras que se ven de cada deporte antes de «Mostrar más», según cuántos deportes traen figuras. */
const figsFirst = (n: number) => (n <= 1 ? 12 : n === 2 ? 8 : 6);
/** Las que van siempre arriba en fútbol, sigas a quien sigas. */
const FB_ICONS = ['lionel messi', 'cristiano ronaldo', 'neymar jr'];
/** Cada cuánto cambia el deporte encendido en la primera pantalla. */
const HI_MS = 2200;
/** Ligas de fútbol que se ven antes de «Mostrar más»: menos si hay más deportes debajo. */
const leaguesFirst = (nSports: number) => (nSports > 1 ? 8 : 12);
const ANO_KEY: Record<SportId, string> = { mio: '', fb: 'bx.obAnoFb', bk: 'bx.obAnoBk', nfl: 'bx.obAnoNfl', bb: 'bx.obAnoBb', f1: 'bx.obAnoF1' } as Record<SportId, string>;
const sportOfKey = (key: string) => key.split(':')[0];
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
  // Los demás deportes: lo que se sigue con su clave («bb:team:303», «nfl:player:1197»).
  const [spTeams, setSpTeams] = useState<string[]>([]);
  const [spFigs, setSpFigs] = useState<string[]>([]);
  // La pestaña de deporte del paso Equipos (`o.tsp`) y los deportes con «Mostrar más» abierto en Figuras.
  const [tsp, setTsp] = useState<SportId>('fb');
  const [figs, setFigs] = useState<string[]>([]);
  const [figMore, setFigMore] = useState<SportId[]>([]);
  const [ligMore, setLigMore] = useState(false);
  const [hi, setHi] = useState(0);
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

  const catalog = useSigCatalog({ teamIds: teams, playerIds: figs, leagueIds: (ligas ?? []).filter(id => !id.includes(':')), query: remoteQ });
  const ob = useObSportData(sports);
  /** Los deportes que se ofrecen, en el orden del prototipo. */
  const obSports = useMemo(() => OB_SPORTS.filter(id => SPORTS.some(sp => sp.id === id)), []);
  // Primera pantalla: se va encendiendo un deporte tras otro.
  useEffect(() => {
    if (i !== 0) return;
    const id = setInterval(() => setHi(x => x + 1), HI_MS);
    return () => clearInterval(id);
  }, [i]);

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
  /** Equipos (o escuderías) de básquetbol, NFL y Motor, con lo que se busca. */
  const spTeamList = useCallback((sp: SportId): SigItem[] => {
    const all = ob.teams[sp] ?? [];
    return nq ? all.filter(it => normalize([it.name, it.sub, ...(it.aliases ?? [])].join(' ')).includes(nq)) : all;
  }, [ob.teams, nq]);
  /** Deportes con equipos en este paso (`.schs` cuando hay más de uno). */
  const teamSports = useMemo(
    () => OB_SPORTS.filter(x => sports.includes(x) && (x === 'fb' || x === 'bb' || (ob.teams[x]?.length ?? 0) > 0)),
    [sports, ob.teams],
  );
  const tspOn: SportId = teamSports.includes(tsp) ? tsp : teamSports[0] ?? 'fb';
  const spCount = (list: string[], sp: SportId) => list.filter(k => sportOfKey(k) === sp).length;

  const teamNames = useMemo(() => {
    const byId = new Map(catalog.teams.map(it => [it.id, it.name]));
    return teams.map(id => normalize(byId.get(id) ?? '')).filter(Boolean);
  }, [teams, catalog.teams]);
  const isMine = useCallback((it: SigItem) => teamNames.some(n => normalize(it.sub).includes(n)), [teamNames]);
  /** Las figuras de cada deporte elegido: `mine` marca a quien juega en un equipo que ya elegiste. */
  const figGroups = useMemo(() => {
    const out: { sp: SportId; list: { item: SigItem; mine: boolean }[] }[] = [];
    for (const sp of OB_SPORTS) {
      if (!sports.includes(sp)) continue;
      let list: { item: SigItem; mine: boolean }[];
      if (sp === 'fb') {
        // Messi, Cristiano y Neymar siempre; luego los de tus equipos, los de tu país y el resto.
        const all = catalog.popularPlayers;
        const icons = FB_ICONS.map(n => all.find(it => normalize(it.name) === n)).filter((it): it is SigItem => !!it);
        const mine = all.filter(it => isMine(it) && !icons.includes(it)).slice(0, 3);
        const rest = all.filter(it => !icons.includes(it) && !mine.includes(it));
        list = [...icons, ...mine, ...rest].map(item => ({ item, mine: isMine(item) }));
      } else {
        const all = (ob.figs[sp] ?? []).map(f => ({ item: f.item, mine: !!f.teamKey && spTeams.includes(f.teamKey) }));
        list = [...all.filter(f => f.mine), ...all.filter(f => !f.mine)];
      }
      if (list.length) out.push({ sp, list: list.slice(0, MAX_FIGS) });
    }
    return out;
  }, [sports, catalog.popularPlayers, isMine, ob.figs, spTeams]);

  const preset = useMemo(() => getCountryPreset(country, language), [country, language]);
  // «Sugerida» lleva lo que ya va elegido al llegar (`SUG` del prototipo): las primeras ligas del país.
  const suggested = useMemo(() => new Set(preset.suggestedLeagueIds.map(String).filter(id => id !== WORLD_CUP_ID).slice(0, PRESELECT_LEAGUES)), [preset]);
  /** Las ligas de cada deporte elegido. En fútbol: las de tu país, las grandes y el Mundial hasta el final. */
  const leagueGroups = useMemo(() => {
    const out: { sp: SportId; list: SigItem[] }[] = [];
    for (const sp of OB_SPORTS) {
      if (!sports.includes(sp)) continue;
      let list: SigItem[];
      if (sp === 'fb') {
        const ids = [...preset.suggestedLeagueIds, ...preset.secondaryLeagueIds].map(String).concat(POPULAR_LEAGUES.map(l => l.id))
          .filter(id => id !== WORLD_CUP_ID).concat(WORLD_CUP_ID);
        const byId = new Map(catalog.leagues.map(it => [it.id, it]));
        const seen = new Set<string>();
        list = ids.filter(id => (seen.has(id) ? false : (seen.add(id), true))).map(id => byId.get(id)).filter((it): it is SigItem => !!it);
      } else {
        // Se guardan con su clave («bk:league:12»).
        list = (ob.leagues[sp] ?? []).map(it => ({ ...it, id: it.key }));
      }
      if (list.length) out.push({ sp, list });
    }
    return out;
  }, [sports, preset, catalog.leagues, ob.leagues]);
  const isSuggested = useCallback((it: SigItem) => it.id.includes(':') || suggested.has(it.id), [suggested]);
  // Al llegar a Ligas por primera vez (o después de cambiar de deportes), las sugeridas ya van elegidas:
  // las primeras de tu país en fútbol y las de los otros deportes (`it.sp !== 'fb'`).
  useEffect(() => {
    if (step === 'ligas' && ligas === null) {
      setLigas(leagueGroups.flatMap(g => g.list).filter(isSuggested).map(it => it.id));
    }
  }, [step, ligas, leagueGroups, isSuggested]);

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

  // Los demás deportes elegidos: una tarjeta de cada uno. Con ellos, de fútbol salen dos (lo que viene y lo último).
  const obPrev = useObPreview(step === 'vista' || step === 'listo', sports, spTeams);
  const fbPrev = useMemo(
    () => (sports.length > 1
      ? [preview.find(p => p.badge !== 'last'), preview.find(p => p.badge === 'last')].filter((p): p is PreviewItem => !!p)
      : preview),
    [preview, sports.length],
  );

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
    replaceFollowedLeagues((ligas ?? []).filter(id => !id.includes(':')));
    // Los demás deportes se siguen con sus claves (equipos, figuras y ligas).
    for (const key of new Set([...spTeams, ...spFigs, ...(ligas ?? []).filter(id => id.includes(':'))])) {
      if (!isFollowingSport(key)) toggleFollowSport(key);
    }
    updatePrefs({
      matchReminder: alerts.has('rec'),
      matchStart: alerts.has('ini'),
      goals: alerts.has('ano'),
      matchEnd: alerts.has('fin'),
      lineups: alerts.has('ali'),
    });
    const method: AuthMethod = via || 'guest';
    login(method, name.trim() || 'Analista').catch(() => {});
    setCurrentSport(sports.length === 1 ? sports[0] : 'mio');
    completeOnboarding();
  }, [lvl, teams, spTeams, spFigs, figs, ligas, alerts, via, name, sports, setFanLevel, replaceFollowedTeams, replaceFollowedPlayers, replaceFollowedLeagues, isFollowingSport, toggleFollowSport, updatePrefs, login, completeOnboarding]);

  // ── Textos que se repiten ──
  const skipLabel = t('bx.obSkip');
  const backLabel = t('bx.obBack');
  const sportName = (id: SportId) => t(`sports.${sportEntry(id).nameKey}`);
  const sportDesc = (id: SportId) => {
    const sub = sportEntry(id).subKey;
    return SPORT_DESC[id] ? t(SPORT_DESC[id]!) : sub ? t(`sports.${sub}`) : '';
  };
  const nTeams = teams.length + spTeams.length;
  const nFigs = figs.length + spFigs.length;
  // El recordatorio usa los textos de Notificaciones («Recordatorio del partido»).
  const alertTitle = (a: AlertId) => (a === 'rec' ? t('notifications.matchReminder') : t(`bx.obAlert${ALERT_KEY[a]}`));
  const contN = (n: number) => (n ? t('bx.obContinueN', { count: n }) : t('bx.obContinue'));
  const shell = (
    title: string,
    sub: string,
    body: React.ReactNode,
    footer: React.ReactNode,
    opt: { skip?: () => void; foot?: string; footerBehindKeyboard?: boolean; scrollKey?: string; back?: () => void } = {},
  ) => (
    <Shell
      step={i}
      title={title}
      sub={sub}
      onBack={opt.back ?? back}
      backLabel={backLabel}
      skipLabel={opt.skip ? skipLabel : undefined}
      onSkip={opt.skip}
      footer={footer}
      foot={opt.foot}
      footerBehindKeyboard={opt.footerBehindKeyboard}
      scrollKey={opt.scrollKey}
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

  const badgeOf = (tone: 'live' | 'next' | 'last') => t(tone === 'live' ? 'bx.obViewLive' : tone === 'next' ? 'bx.obViewNext' : 'bx.obViewLast');
  const spPreviewCard = (p: ObPreviewItem) => (
    <PreviewCard key={p.key} tone={p.tone} badge={badgeOf(p.tone)}>
      {p.node}
    </PreviewCard>
  );
  // En el orden en que se eligieron los deportes.
  const previewCards = sports.flatMap(sp => (sp === 'fb' ? fbPrev.map(previewCard) : obPrev.filter(p => p.sp === sp).map(spPreviewCard)));

  let content: React.ReactNode;
  switch (step) {
    case 'hola': {
      const on = obSports[hi % obSports.length];
      content = (
        <Screen>
          <View style={s.hi}>
            <Orb active={on} />
            <FadeIn key={on} dy={6} style={s.hiSp}>
              <SportIcon sport={on} size={15} color={v.brand} />
              <Text numberOfLines={1} style={[s.hiSpT, { color: v.t2 }]}>
                <Text style={[s.hiSpB, { color: v.t1 }]}>{sportName(on)}</Text>
                {sportDesc(on) && sportDesc(on) !== sportName(on) ? ` · ${sportDesc(on)}` : ''}
              </Text>
            </FadeIn>
            <FadeIn delay={150} style={s.hiT}>
              <Text style={[s.hiH, { color: v.t1 }]}>{t('bx.obHiTitle')}</Text>
              <Text style={[s.hiS, { color: v.t2 }]}>{t('bx.obHiSub')}</Text>
            </FadeIn>
            <FadeIn delay={300} style={[s.pill, { backgroundColor: v.surface, borderColor: v.border }]}>
              <Text style={[s.pillT, { color: v.t2 }]}>{t('bx.obHiPill')}</Text>
            </FadeIn>
          </View>
          <FadeIn delay={450}>
            <Footer>
              <Cta label={t('bx.obStart')} onPress={next} />
              <LinkButton label={t('bx.obHaveAccount')} onPress={haveAccount} />
            </Footer>
          </FadeIn>
        </Screen>
      );
      break;
    }

    case 'deportes': {
      const list = obSports;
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
                // Lo elegido de un deporte que se quita, se quita también.
                if (sports.includes(id)) {
                  if (id === 'fb') { setTeams([]); setFigs([]); }
                  setSpTeams(prev => prev.filter(k => sportOfKey(k) !== id));
                  setSpFigs(prev => prev.filter(k => sportOfKey(k) !== id));
                }
                setSports(prev => OB_SPORTS.filter(x => (x === id ? !prev.includes(x) : prev.includes(x))));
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
      const rows = (j: number) => LEVEL_ALERTS[j].filter(a => a !== 'ali' || sports.includes('fb')).map(alertTitle);
      content = shell(
        t('bx.obLevelTitle'),
        t('bx.obLevelSub'),
        <View style={s.gap10} accessibilityRole="radiogroup">
          {LEVELS.map((_, j) => (
            <LevelOption
              key={j}
              emoji={LEVEL_EMOJI[j]}
              name={t(`bx.obLevel${j}`)}
              desc={t(`bx.obLevel${j}Sub`)}
              level={j}
              on={j === lvl}
              onPress={() => {
                setLvl(j);
                setAv(null);
              }}
            >
              <LevelAlerts label={t('bx.obLevelNote')} items={rows(j)} />
            </LevelOption>
          ))}
        </View>,
        <Cta label={t('bx.obContinue')} onPress={next} />,
        { skip: next },
      );
      break;
    }

    case 'equipos': {
      const isBb = tspOn === 'bb';
      const isFb = tspOn === 'fb';
      const all: (SigItem | BbCatTeam)[] = isBb ? bbTeamList : isFb ? teamList : spTeamList(tspOn);
      const shown = more || nq ? all : all.slice(0, TEAMS_FIRST);
      const tileW = Math.floor((width - 40 - 16) / 3);
      const at = teamSports.indexOf(tspOn);
      const nextSp = at >= 0 && at < teamSports.length - 1 ? teamSports[at + 1] : null;
      const prevSp = at > 0 ? teamSports[at - 1] : null;
      const goSport = (sp: SportId) => {
        setTsp(sp);
        setMore(false);
        setQ('');
        setRemoteQ('');
      };
      content = shell(
        t('bx.obTeamsTitle'),
        t('bx.obTeamsSub'),
        <>
          {teamSports.length > 1 && (
            <View style={s.apoc}>
              <SportChips
                contentStyle={s.apocIn}
                chips={teamSports.map(id => ({
                  key: id, label: sportName(id), sport: id, count: id === 'fb' ? teams.length : spCount(spTeams, id),
                }))}
                activeKey={tspOn}
                onChange={k => goSport(k as SportId)}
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
              placeholder={t(tspOn === 'f1' ? 'bx.obTeamsSearchF1' : 'bx.obTeamsSearch')}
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
                  on={spTeams.includes(it.key)}
                  onPress={() => setSpTeams(prev => toggle(prev, it.key))}
                />
              )) : !isFb ? (shown as SigItem[]).map(it => (
                <TeamTile
                  key={it.key}
                  item={it}
                  icon={it.icon?.(44)}
                  tag={tspOn === 'bk' ? it.sub : undefined}
                  width={tileW}
                  on={spTeams.includes(it.key)}
                  onPress={() => setSpTeams(prev => toggle(prev, it.key))}
                />
              )) : (shown as SigItem[]).map(it => (
                <TeamTile
                  key={it.key}
                  item={it}
                  // «México» sola no dice si es el país o su equipo: las selecciones lo llevan escrito.
                  tag={it.sub === NATIONAL_TEAM_LEAGUE_NAME ? t('bx.obNational') : undefined}
                  width={tileW}
                  on={teams.includes(it.id)}
                  onPress={() => setTeams(prev => toggle(prev, it.id))}
                />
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
        // Con varios deportes el botón lleva al siguiente («Siguiente: Básquetbol») y solo el último
        // continúa (decisión del dueño, 9-dic-2026): así nadie se salta los equipos de un deporte.
        nextSp ? (
          <Cta label={t('bx.obNextSport', { sport: sportName(nextSp) })} onPress={() => goSport(nextSp)} />
        ) : (
          <Cta label={contN(nTeams)} onPress={next} />
        ),
        { skip: next, scrollKey: tspOn, back: prevSp ? () => goSport(prevSp) : undefined },
      );
      break;
    }

    case 'figuras': {
      const first = figsFirst(figGroups.length);
      const isOn = (it: SigItem) => (it.sp && it.sp !== 'fb' ? spFigs.includes(it.key) : figs.includes(it.id));
      const press = (it: SigItem) => (it.sp && it.sp !== 'fb' ? setSpFigs(prev => toggle(prev, it.key)) : setFigs(prev => toggle(prev, it.id)));
      // Deportes elegidos que aún no tienen jugadores para seguir (béisbol).
      const without = sports.filter(sp => !figGroups.some(g => g.sp === sp));
      content = shell(
        t('bx.obFigsTitle'),
        t('bx.obFigsSub'),
        <>
          {figGroups.length ? (
            figGroups.map(g => {
              const open = figMore.includes(g.sp);
              const shown = open ? g.list : g.list.slice(0, first);
              return (
                <React.Fragment key={g.sp}>
                  {sports.length > 1 && <SportHead sport={g.sp} name={sportName(g.sp)} count={g.sp === 'fb' ? figs.length : spCount(spFigs, g.sp)} />}
                  <Card>
                    {shown.map((f, j) => (
                      <PickRow
                        key={f.item.key}
                        item={f.item}
                        first={j === 0}
                        on={isOn(f.item)}
                        tag={f.mine ? t('bx.obFigsMine') : undefined}
                        onPress={() => press(f.item)}
                      />
                    ))}
                  </Card>
                  {!open && g.list.length > first && (
                    <Pressable onPress={() => setFigMore(prev => [...prev, g.sp])} accessibilityRole="button" style={s.moreUp}>
                      <Text style={[s.moreT, { color: v.accent }]}>{t('bx.obTeamsMore', { count: g.list.length - first })}</Text>
                    </Pressable>
                  )}
                </React.Fragment>
              );
            })
          ) : (
            <Card>
              <EmptyLine text={t('bx.obFigsNone')} />
            </Card>
          )}
          {figGroups.length > 0 && without.length > 0 && (
            <Text style={[s.cap, { color: v.t3 }]}>{t('bx.obFigsNoneIn', { list: without.map(sportName).join(', ') })}</Text>
          )}
        </>,
        <Cta label={contN(nFigs)} onPress={next} />,
        { skip: next },
      );
      break;
    }

    case 'ligas': {
      const chosen = ligas ?? [];
      content = shell(
        t('bx.obLeaguesTitle'),
        t('bx.obLeaguesSub'),
        <>
          {leagueGroups.map(g => {
            const first = leaguesFirst(sports.length);
            const cut = g.sp === 'fb' && !ligMore && g.list.length > first;
            // Lo ya elegido no se esconde.
            const shown = cut ? g.list.filter((it, j) => j < first || chosen.includes(it.id)) : g.list;
            return (
            <React.Fragment key={g.sp}>
              {sports.length > 1 && <SportHead sport={g.sp} name={sportName(g.sp)} count={g.list.filter(it => chosen.includes(it.id)).length} />}
              <Card>
                {shown.map((it, j) => (
                  <PickRow
                    key={it.key}
                    item={it}
                    first={j === 0}
                    on={chosen.includes(it.id)}
                    tag={isSuggested(it) ? t('bx.obLeaguesSuggested') : undefined}
                    onPress={() => setLigas(prev => toggle(prev ?? [], it.id))}
                  />
                ))}
              </Card>
              {cut && (
                <Pressable onPress={() => setLigMore(true)} accessibilityRole="button" style={s.moreUp}>
                  <Text style={[s.moreT, { color: v.accent }]}>{t('bx.obTeamsMore', { count: g.list.length - shown.length })}</Text>
                </Pressable>
              )}
            </React.Fragment>
            );
          })}
        </>,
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
          {previewCards.length ? (
            <View style={s.gap10}>{previewCards}</View>
          ) : (
            <Note strong={t('bx.obViewNoneStrong')}>{t(nTeams ? 'bx.obViewNone' : 'bx.obViewNoneTeams')}</Note>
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
      // «Goles, canastas clave, touchdowns.»: lo que anota cada deporte elegido (`ANO`).
      const ano = sports.map(sp => t(ANO_KEY[sp])).join(', ');
      const subOf = (id: AlertId) => (id === 'ano' ? `${ano.charAt(0).toUpperCase()}${ano.slice(1)}.` : id === 'rec' ? t('notifications.matchReminderDescription') : t(`bx.obAlert${ALERT_KEY[id]}Sub`));
      content = shell(
        t('bx.obAlertsTitle'),
        t('bx.obAlertsSub'),
        <>
          <View style={[s.pcard, { backgroundColor: v.card, borderColor: v.border }]}>
            {rows.map((a, j) => (
              <SwitchRow
                key={a.id}
                emoji={a.emoji}
                title={alertTitle(a.id)}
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
              {t('bx.obSaveBody', { teams: t('bx.obTeams', { count: nTeams }), leagues: t('bx.obLeagues', { count: nl }) })}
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
        // Al escribir el nombre, «Continuar sin cuenta» no sube con el teclado: se tocaba sin querer.
        { footerBehindKeyboard: true },
      );
      break;
    }

    case 'listo':
    default: {
      const nm = name.trim();
      const nl = (ligas ?? []).length;
      const account = via === 'apple' ? t('bx.obDoneApple') : via === 'google' ? t('bx.obDoneGoogle') : t('bx.obDoneGuest');
      const on = alerts.size > 0 && perm;
      // Lo que se sigue, con su escudo o su cara: equipos y figuras de todos los deportes.
      const fbTeamById = new Map(catalog.teams.map(it => [it.id, it]));
      const fbFigById = new Map(catalog.players.map(it => [it.id, it]));
      const followItems = [
        ...teams.map(id => fbTeamById.get(id)),
        ...spTeams.map(k => ob.byKey.get(k)),
        ...figs.map(id => fbFigById.get(id)),
        ...spFigs.map(k => ob.byKey.get(k)),
      ].filter((it): it is SigItem => !!it);
      content = (
        <Screen>
          <ScrollView style={s.flex} contentContainerStyle={s.done} showsVerticalScrollIndicator={false}>
            <DoneBadge />
            <FadeIn delay={250} style={s.doneT}>
              <Text style={[s.h1, { color: v.t1 }]}>{nm ? t('bx.obDoneTitleName', { name: nm }) : t('bx.obDoneTitle')}</Text>
              <Text style={[s.sub, s.doneS, { color: v.t2 }]}>{t('bx.obDoneSub')}</Text>
            </FadeIn>
            <FadeIn delay={350} style={s.stretch}>
              <Tiles
                items={[
                  { value: sports.length, label: t('bx.obDoneSports', { count: sports.length }) },
                  { value: nTeams + nFigs, label: t('bx.obDoneFollowing') },
                  { value: nl, label: t('bx.obDoneLeagues', { count: nl }) },
                ]}
              />
            </FadeIn>
            <FadeIn delay={450} style={s.stretch}>
              <FollowSummary title={t('bx.obDoneYours')} sports={sports.map(id => ({ id, name: sportName(id) }))} items={followItems} />
            </FadeIn>
            {previewCards.length > 0 && (
              <FadeIn delay={550} style={[s.stretch, s.gap14]}>
                <Label text={t('bx.obDoneFirst')} />
                {previewCards[0]}
              </FadeIn>
            )}
            <FadeIn delay={650} style={[s.stretch, s.gap8]}>
              <StatusRow emoji="👤" text={account} />
              <StatusRow emoji={on ? '🔔' : '🔕'} text={on ? t('bx.obDoneAlertsOn') : t('bx.obDoneAlertsOff')} />
            </FadeIn>
            <Confetti />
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
  gap14: { gap: 14 },
  // `.schs.apf.apoc`: la fila de deportes del paso Equipos, sin relleno (6 abajo) y 2 hacia afuera.
  apoc: { marginHorizontal: -2 },
  apocIn: { paddingTop: 0, paddingHorizontal: 0, paddingBottom: 6 },
  full: { width: '100%' },
  stretch: { alignSelf: 'stretch' },

  // 1 · `.apohi`
  hi: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22, paddingVertical: 30, paddingHorizontal: 24 },
  hiT: { alignItems: 'center' },
  hiSp: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: -8, maxWidth: '100%' },
  hiSpT: { flexShrink: 1, fontSize: 13, lineHeight: 18.85 },
  hiSpB: { fontWeight: '800' },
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
  moreUp: { alignSelf: 'center', padding: 8, marginTop: -8 },
  cap: { fontSize: 12, lineHeight: 17, textAlign: 'center' },
  moreT: { fontSize: 13.5, fontWeight: '700', lineHeight: 19.575 },

  pcard: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },

  // 9 · `.apocu`
  cu: { gap: 8, padding: 16, borderRadius: 16 },
  cuB: { fontSize: 15.5, fontWeight: '800', lineHeight: 22.475 },
  cuS: { marginBottom: 4, fontSize: 12.5, lineHeight: 17.5 },

  // 10 · `.apob.c`
  done: { alignItems: 'center', gap: 14, paddingTop: 44, paddingHorizontal: 20, paddingBottom: 20 },
  doneT: { alignItems: 'center', gap: 14 },
  doneS: { marginBottom: 0 },
  h1: { marginTop: 6, fontSize: 27, fontWeight: '800', lineHeight: 30.24, letterSpacing: -0.5, textAlign: 'center' },
  sub: { marginTop: -6, marginBottom: 4, fontSize: 14.5, lineHeight: 21.025, textAlign: 'center' },
});

