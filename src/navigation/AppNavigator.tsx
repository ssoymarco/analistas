import React, { useMemo, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import * as Notifications from 'expo-notifications';
import { navigationRef, openPushNotification, flushPendingMatchNavigation } from '../utils/navigationRef';
import { requestMatchMuteFromNotification } from '../contexts/NotificationPrefsContext';
import { handleEstadioNotificationResponse } from '../services/notifications';
import { logScreenView } from '../services/analytics';
import { View, Platform, Animated, Easing } from 'react-native';
import { NavigationContainer, StackActions } from '@react-navigation/native';
import { createNativeBottomTabNavigator } from '@bottom-tabs/react-navigation';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useThemeColors } from '../theme/useTheme';
import { useDarkMode } from '../contexts/DarkModeContext';
import { useOnboarding } from '../contexts/OnboardingContext';
import { BienvenidaScreen as OnboardingScreen } from '../screens/bienvenida/BienvenidaScreen';
import { SportHome } from '../screens/home/SportHome';
import { SiguiendoScreen as FavoritosScreen } from '../screens/siguiendo/SiguiendoScreen';
import { NoticiasScreen } from '../screens/noticias/NoticiasScreen';
import { NewsScreen as NewsDetailScreen } from '../screens/noticias/NewsScreen';
import { PerfilScreen } from '../screens/perfil/PerfilScreen';
import { TitularScreen as HazteTitularScreen } from '../screens/perfil/TitularScreen';
import { IconoScreen as AppIconScreen } from '../screens/perfil/IconoScreen';
import { MatchScreen as MatchDetailScreen } from '../screens/match/MatchScreen';
import { TeamScreen as TeamDetailScreen } from '../screens/team/TeamScreen';
import { PlayerScreen as PlayerDetailScreen } from '../screens/player/PlayerScreen';
import { LeagueScreen as LeagueDetailScreen } from '../screens/league/LeagueScreen';
import { BuscarScreen as GlobalSearchScreen } from '../screens/buscar/BuscarScreen';
import { AvisosScreen as NotificationSettingsScreen } from '../screens/avisos/AvisosScreen';
import { RachaScreen as StreakScreen } from '../screens/perfil/RachaScreen';
import { BkMatchScreen } from '../screens/bk/match/BkMatchScreen';
import { BkTeamScreen } from '../screens/bk/profiles/BkTeamScreen';
import { BkLeagueScreen } from '../screens/bk/profiles/BkLeagueScreen';
import { BkPlayerScreen } from '../screens/bk/profiles/BkPlayerScreen';
import { NflMatchScreen } from '../screens/nfl/match/NflMatchScreen';
import { NflTeamScreen } from '../screens/nfl/profiles/NflTeamScreen';
import { NflLeagueScreen } from '../screens/nfl/profiles/NflLeagueScreen';
import { NflPlayerScreen } from '../screens/nfl/profiles/NflPlayerScreen';
import { F1GpScreen } from '../screens/f1/gp/F1GpScreen';
import { F1ChampScreen } from '../screens/f1/profiles/F1ChampScreen';
import { F1DriverScreen } from '../screens/f1/profiles/F1DriverScreen';
import { F1TeamScreen } from '../screens/f1/profiles/F1TeamScreen';
import { BbMatchScreen } from '../screens/bb/match/BbMatchScreen';
import { BbTeamScreen } from '../screens/bb/profiles/BbTeamScreen';
import { BbLeagueScreen } from '../screens/bb/profiles/BbLeagueScreen';
import { BbSearchScreen } from '../screens/bb/BbSearchScreen';
import type { ColorPalette } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { SEARCH_IN_TAB_BAR, TabBarSpaceContext, androidTabBarColors, tabBarSpaceFor } from './tabBar';
import { GlassTabBar } from './GlassTabBar';
import { SportSheet } from '../components/v2/SportSheet';
import { openSportSheet } from './sportSheet';
import type { Match, NewsArticle } from '../data/types';

// ── Param lists ───────────────────────────────────────────────────────────────

/**
 * Pantallas de básquetbol (fase 4). Van en toda pila que tenga MatchDetail,
 * para abrirse sin cambiar de pestaña. Los ids son los del proveedor.
 */
export type BkStackParams = {
  BkMatch: { gameId: number };
  BkTeam: { teamId: number };
  BkLeague: { leagueId: number; season?: string };
  BkPlayer: { playerId: number };
};

/** Pantallas de la NFL (fase 4), en las mismas pilas que las de básquetbol. Ids del proveedor. */
export type NflStackParams = {
  NflMatch: { gameId: number };
  NflTeam: { teamId: number };
  NflLeague: { season?: string } | undefined;
  NflPlayer: { playerId: number };
};

/** Pantallas de Fórmula 1 (Motor), en las mismas pilas. `gpId`: id de la sesión de carrera del Gran Premio. */
export type F1StackParams = {
  F1Gp: { gpId: string; tab?: string };
  F1Champ: { season?: string; tab?: string } | undefined;
  F1Driver: { driverId: string };
  F1Team: { teamId: string };
};

/**
 * Pantallas de béisbol (MLB, LMB y LMP), en las mismas pilas. `teamId` es el perfil
 * (Charros en la LMP: 100303); `lg` la liga de la app.
 */
export type BbStackParams = {
  BbMatch: { gameId: string };
  BbTeam: { teamId: string };
  BbLeague: { lg: 'mlb' | 'lmb' | 'lmp'; tab?: 'tabla' | 'post' | 'nums' | 'equipos'; season?: string };
  BbSearch: undefined;
};

/**
 * Stack nested inside the Partidos tab.
 * MatchDetail and TeamDetail live here so the bottom tab bar stays visible.
 */
export type PartidosStackParamList = {
  PartidosHome: undefined;
  MatchDetail: { match: Match };
  TeamDetail: { teamId: number; teamName: string; teamLogo?: string; seasonId?: number };
  PlayerDetail: {
    playerId: number;
    playerName: string;
    playerImage?: string;
    teamName?: string;
    teamLogo?: string;
    jerseyNumber?: number;
  };
  LeagueDetail: {
    leagueId: number;
    leagueName: string;
    leagueLogo?: string;
    seasonId?: number;
  };
  GlobalSearch: undefined;
  NotificationSettings: { sport?: 'fb' | 'bk' | 'nfl' | 'f1' | 'bb' } | undefined;
  Streak: undefined;
} & BkStackParams & NflStackParams & F1StackParams & BbStackParams;

/**
 * Stack nested inside the Favoritos tab.
 * Same detail screens as Partidos — navigable without switching tabs.
 */
export type FavoritosStackParamList = {
  FavoritosHome: undefined;
  MatchDetail: { match: Match };
  TeamDetail: { teamId: number; teamName: string; teamLogo?: string; seasonId?: number };
  PlayerDetail: {
    playerId: number;
    playerName: string;
    playerImage?: string;
    teamName?: string;
    teamLogo?: string;
    jerseyNumber?: number;
  };
  LeagueDetail: {
    leagueId: number;
    leagueName: string;
    leagueLogo?: string;
    seasonId?: number;
  };
} & BkStackParams & NflStackParams & F1StackParams & BbStackParams;

/**
 * Stack nested inside the Noticias tab.
 * NewsDetail slides in from the right, tab bar stays visible.
 */
export type NoticiasStackParamList = {
  NoticiasHome: undefined;
  NewsDetail: { article: NewsArticle };
  // Un resultado destacado abre el partido sin salir de Noticias.
  MatchDetail: FavoritosStackParamList['MatchDetail'];
  TeamDetail: FavoritosStackParamList['TeamDetail'];
  PlayerDetail: FavoritosStackParamList['PlayerDetail'];
  LeagueDetail: FavoritosStackParamList['LeagueDetail'];
} & BkStackParams & NflStackParams & F1StackParams & BbStackParams;

/**
 * Stack nested inside the Perfil tab.
 * HazteTitular (premium paywall) lives here.
 */
export type PerfilStackParamList = {
  PerfilHome: undefined;
  HazteTitular: { source?: 'icon' | 'momios' | 'promo' | 'level_badge' } | undefined;
  AppIcon: undefined;
  Streak: undefined;
  NotificationSettings: { sport?: 'fb' | 'bk' | 'nfl' | 'f1' | 'bb' } | undefined;
};

/**
 * Pila de la pestaña Buscar. Solo existe en iPhone con iOS 26 o posterior,
 * donde la búsqueda vive en la barra inferior (ver ./tabBar.ts).
 */
export type BuscarStackParamList = Pick<
  PartidosStackParamList,
  'MatchDetail' | 'TeamDetail' | 'PlayerDetail' | 'LeagueDetail' | keyof BkStackParams | keyof NflStackParams | keyof F1StackParams | keyof BbStackParams
> & {
  GlobalSearch: undefined;
};

// Barra inferior de la versión 2: Partidos · Siguiendo · Noticias · Perfil
// (y Buscar en iPhone con iOS 26). La pestaña «Favoritos» conserva su nombre
// de ruta para no romper enlaces; en pantalla se llama «Siguiendo».
export type RootTabParamList = {
  Partidos: undefined;
  Favoritos: undefined;
  Noticias: undefined;
  Perfil: undefined;
  Buscar: undefined;
};

// Keep for backward compat (MatchDetailScreen imports this)
export type RootStackParamList = PartidosStackParamList;

const PartidosStack  = createNativeStackNavigator<PartidosStackParamList>();
const FavoritosStack = createNativeStackNavigator<FavoritosStackParamList>();
const NoticiasStack  = createNativeStackNavigator<NoticiasStackParamList>();
const PerfilStack    = createNativeStackNavigator<PerfilStackParamList>();
const BuscarStack    = createNativeStackNavigator<BuscarStackParamList>();
const Tab            = createNativeBottomTabNavigator<RootTabParamList>();
const IosTab         = createBottomTabNavigator<RootTabParamList>();

// ── Partidos nested stack ─────────────────────────────────────────────────────
// Nesting the stack INSIDE the tab means the tab bar stays rendered
// when MatchDetail is on screen.

function PartidosNavigator() {
  return (
    <PartidosStack.Navigator screenOptions={{ headerShown: false }}>
      <PartidosStack.Screen name="PartidosHome" component={SportHome} />
      <PartidosStack.Screen
        name="MatchDetail"
        component={MatchDetailScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="TeamDetail"
        component={TeamDetailScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="PlayerDetail"
        component={PlayerDetailScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="LeagueDetail"
        component={LeagueDetailScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="BkMatch"
        component={BkMatchScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="BkTeam"
        component={BkTeamScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="BkLeague"
        component={BkLeagueScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="BkPlayer"
        component={BkPlayerScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="NflMatch"
        component={NflMatchScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="NflTeam"
        component={NflTeamScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="NflLeague"
        component={NflLeagueScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="NflPlayer"
        component={NflPlayerScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="F1Gp"
        component={F1GpScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="F1Champ"
        component={F1ChampScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="F1Driver"
        component={F1DriverScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="F1Team"
        component={F1TeamScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="BbMatch"
        component={BbMatchScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="BbTeam"
        component={BbTeamScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="BbLeague"
        component={BbLeagueScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="BbSearch"
        component={BbSearchScreen}
        options={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      />
      <PartidosStack.Screen
        name="GlobalSearch"
        component={GlobalSearchScreen}
        options={{
          animation: 'slide_from_bottom',
          gestureEnabled: true,
          gestureDirection: 'vertical',
        }}
      />
      <PartidosStack.Screen
        name="NotificationSettings"
        component={NotificationSettingsScreen}
        options={{
          animation: 'slide_from_bottom',
          gestureEnabled: true,
          gestureDirection: 'vertical',
        }}
      />
      <PartidosStack.Screen
        name="Streak"
        component={StreakScreen}
        options={{
          animation: 'slide_from_bottom',
          gestureEnabled: true,
          gestureDirection: 'vertical',
        }}
      />
    </PartidosStack.Navigator>
  );
}

// ── Favoritos nested stack ────────────────────────────────────────────────────

const detailScreenOpts = {
  animation: 'slide_from_right' as const,
  gestureEnabled: true,
  gestureDirection: 'horizontal' as const,
};

function FavoritosNavigator() {
  return (
    <FavoritosStack.Navigator screenOptions={{ headerShown: false }}>
      <FavoritosStack.Screen name="FavoritosHome" component={FavoritosScreen} />
      <FavoritosStack.Screen name="MatchDetail"  component={MatchDetailScreen}  options={detailScreenOpts} />
      <FavoritosStack.Screen name="TeamDetail"   component={TeamDetailScreen}   options={detailScreenOpts} />
      <FavoritosStack.Screen name="PlayerDetail" component={PlayerDetailScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="LeagueDetail" component={LeagueDetailScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="BkMatch" component={BkMatchScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="BkTeam" component={BkTeamScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="BkLeague" component={BkLeagueScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="BkPlayer" component={BkPlayerScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="NflMatch" component={NflMatchScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="NflTeam" component={NflTeamScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="NflLeague" component={NflLeagueScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="NflPlayer" component={NflPlayerScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="F1Gp" component={F1GpScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="F1Champ" component={F1ChampScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="F1Driver" component={F1DriverScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="F1Team" component={F1TeamScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="BbMatch" component={BbMatchScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="BbTeam" component={BbTeamScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="BbLeague" component={BbLeagueScreen} options={detailScreenOpts} />
      <FavoritosStack.Screen name="BbSearch" component={BbSearchScreen} options={detailScreenOpts} />
    </FavoritosStack.Navigator>
  );
}

// ── Noticias nested stack ─────────────────────────────────────────────────

function NoticiasNavigator() {
  return (
    <NoticiasStack.Navigator screenOptions={{ headerShown: false }}>
      <NoticiasStack.Screen name="NoticiasHome" component={NoticiasScreen} />
      <NoticiasStack.Screen name="NewsDetail"   component={NewsDetailScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="MatchDetail"  component={MatchDetailScreen}  options={detailScreenOpts} />
      <NoticiasStack.Screen name="TeamDetail"   component={TeamDetailScreen}   options={detailScreenOpts} />
      <NoticiasStack.Screen name="PlayerDetail" component={PlayerDetailScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="LeagueDetail" component={LeagueDetailScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="BkMatch" component={BkMatchScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="BkTeam" component={BkTeamScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="BkLeague" component={BkLeagueScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="BkPlayer" component={BkPlayerScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="NflMatch" component={NflMatchScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="NflTeam" component={NflTeamScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="NflLeague" component={NflLeagueScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="NflPlayer" component={NflPlayerScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="F1Gp" component={F1GpScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="F1Champ" component={F1ChampScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="F1Driver" component={F1DriverScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="F1Team" component={F1TeamScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="BbMatch" component={BbMatchScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="BbTeam" component={BbTeamScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="BbLeague" component={BbLeagueScreen} options={detailScreenOpts} />
      <NoticiasStack.Screen name="BbSearch" component={BbSearchScreen} options={detailScreenOpts} />
    </NoticiasStack.Navigator>
  );
}

// ── Perfil nested stack ─────────────────────────────────────────────────────

function PerfilNavigator() {
  return (
    <PerfilStack.Navigator screenOptions={{ headerShown: false }}>
      <PerfilStack.Screen name="PerfilHome" component={PerfilScreen} />
      <PerfilStack.Screen name="HazteTitular" component={HazteTitularScreen} options={detailScreenOpts} />
      <PerfilStack.Screen name="AppIcon" component={AppIconScreen} options={detailScreenOpts} />
      <PerfilStack.Screen
        name="Streak"
        component={StreakScreen}
        options={{
          animation: 'slide_from_bottom',
          gestureEnabled: true,
          gestureDirection: 'vertical',
        }}
      />
      <PerfilStack.Screen
        name="NotificationSettings"
        component={NotificationSettingsScreen}
        options={{
          animation: 'slide_from_bottom',
          gestureEnabled: true,
          gestureDirection: 'vertical',
        }}
      />
    </PerfilStack.Navigator>
  );
}

// ── Buscar nested stack (solo iPhone con iOS 26 o posterior) ────────────────

function BuscarNavigator() {
  return (
    <BuscarStack.Navigator screenOptions={{ headerShown: false }}>
      <BuscarStack.Screen name="GlobalSearch" component={GlobalSearchScreen} />
      <BuscarStack.Screen name="MatchDetail"  component={MatchDetailScreen}  options={detailScreenOpts} />
      <BuscarStack.Screen name="TeamDetail"   component={TeamDetailScreen}   options={detailScreenOpts} />
      <BuscarStack.Screen name="PlayerDetail" component={PlayerDetailScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="LeagueDetail" component={LeagueDetailScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="BkMatch" component={BkMatchScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="BkTeam" component={BkTeamScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="BkLeague" component={BkLeagueScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="BkPlayer" component={BkPlayerScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="NflMatch" component={NflMatchScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="NflTeam" component={NflTeamScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="NflLeague" component={NflLeagueScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="NflPlayer" component={NflPlayerScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="F1Gp" component={F1GpScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="F1Champ" component={F1ChampScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="F1Driver" component={F1DriverScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="F1Team" component={F1TeamScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="BbMatch" component={BbMatchScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="BbTeam" component={BbTeamScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="BbLeague" component={BbLeagueScreen} options={detailScreenOpts} />
      <BuscarStack.Screen name="BbSearch" component={BbSearchScreen} options={detailScreenOpts} />
    </BuscarStack.Navigator>
  );
}

// ── Barra inferior (versión 2) ───────────────────────────────────────────────
// iPhone: la dibuja la app con vidrio (GlassTabBar), con la forma del
// prototipo. Android: la barra de navegación nativa de Material 3.
// Decisiones en docs/REDISENO_V2.md, paso 3.
//
// Los íconos son dibujos propios (assets/tabs/, los arma
// scripts/v2/tab-icons.js).

const TAB_ICONS = {
  Partidos:  require('../../assets/tabs/partidos.png'),
  Favoritos: require('../../assets/tabs/siguiendo.png'),
  Noticias:  require('../../assets/tabs/noticias.png'),
  Perfil:    require('../../assets/tabs/perfil.png'),
  Buscar:    require('../../assets/tabs/buscar.png'),
} as const;

/** iPhone: pestañas de React Navigation con la barra de vidrio propia. */
function IosTabs() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <TabBarSpaceContext.Provider value={tabBarSpaceFor(insets.bottom)}>
      {/* Cada pestaña lleva su propia pila: así la barra sigue visible en el
          partido, los perfiles y las demás pantallas. */}
      <IosTab.Navigator
        screenOptions={{ headerShown: false }}
        tabBar={props => <GlassTabBar {...props} icons={TAB_ICONS} />}
      >
        <IosTab.Screen name="Partidos" component={PartidosNavigator} options={{ tabBarLabel: t('nav.matches') }} />
        <IosTab.Screen name="Favoritos" component={FavoritosNavigator} options={{ tabBarLabel: t('nav.following') }} />
        <IosTab.Screen name="Noticias" component={NoticiasNavigator} options={{ tabBarLabel: t('nav.news') }} />
        <IosTab.Screen name="Perfil" component={PerfilNavigator} options={{ tabBarLabel: t('nav.profile') }} />
        {SEARCH_IN_TAB_BAR && (
          <IosTab.Screen name="Buscar" component={BuscarNavigator} options={{ tabBarLabel: t('common.search') }} />
        )}
      </IosTab.Navigator>
    </TabBarSpaceContext.Provider>
  );
}

/** Android: barra nativa de Material 3. */
function AndroidTabs() {
  const c = useThemeColors();
  const { isDark } = useDarkMode();
  const { t } = useTranslation();
  const android = androidTabBarColors(isDark);
  const icon = (name: keyof typeof TAB_ICONS) => () => TAB_ICONS[name];
  return (
    <Tab.Navigator
      labeled
      tabBarActiveTintColor={c.textPrimary}
      tabBarInactiveTintColor={c.textSecondary}
      // Superficie tonal y píldora tras la pestaña activa.
      tabBarStyle={{ backgroundColor: android.bar }}
      activeIndicatorColor={android.indicator}
      rippleColor={android.ripple}
      tabLabelStyle={{ fontFamily: fonts.text, fontSize: 12, fontWeight: '600' }}
      screenListeners={({ navigation, route }) => ({
        // Tocar la pestaña en la que ya estás regresa al inicio de esa pestaña
        // (desde un partido o un perfil). La barra nativa no lo hace sola.
        tabPress: () => {
          if (!navigation.isFocused()) return;
          const nested = navigation.getState().routes.find(r => r.key === route.key)?.state;
          if (nested?.key && (nested.index ?? 0) > 0) {
            navigation.dispatch({ ...StackActions.popToTop(), target: nested.key });
          } else if (route.name === 'Partidos') {
            // En su inicio, la primera pestaña abre el cambio de deporte.
            openSportSheet();
          }
        },
      })}
    >
      <Tab.Screen name="Partidos" component={PartidosNavigator} options={{ tabBarLabel: t('nav.matches'), tabBarIcon: icon('Partidos') }} />
      <Tab.Screen name="Favoritos" component={FavoritosNavigator} options={{ tabBarLabel: t('nav.following'), tabBarIcon: icon('Favoritos') }} />
      <Tab.Screen name="Noticias" component={NoticiasNavigator} options={{ tabBarLabel: t('nav.news'), tabBarIcon: icon('Noticias') }} />
      <Tab.Screen name="Perfil" component={PerfilNavigator} options={{ tabBarLabel: t('nav.profile'), tabBarIcon: icon('Perfil') }} />
    </Tab.Navigator>
  );
}

function MainTabs() {
  return (
    <>
      {Platform.OS === 'ios' ? <IosTabs /> : <AndroidTabs />}
      <SportSheet />
    </>
  );
}

// ── Nav theme ─────────────────────────────────────────────────────────────────

function makeNavTheme(c: ColorPalette, isDark: boolean) {
  return {
    dark: isDark,
    colors: {
      primary:      c.accent,
      background:   c.bg,
      card:         c.tabBg,
      text:         c.textPrimary,
      border:       c.border,
      notification: c.live,
    },
    fonts: {
      regular: { fontFamily: fonts.text, fontWeight: '400' as const },
      medium:  { fontFamily: fonts.text, fontWeight: '500' as const },
      bold:    { fontFamily: fonts.text, fontWeight: '700' as const },
      heavy:   { fontFamily: fonts.text, fontWeight: '800' as const },
    },
  };
}

// ── Root navigator ────────────────────────────────────────────────────────────

export const AppNavigator: React.FC = () => {
  const c = useThemeColors();
  const { isDark } = useDarkMode();
  const { hasCompletedOnboarding, ready } = useOnboarding();
  const navTheme = useMemo(() => makeNavTheme(c, isDark), [c, isDark]);

  // Fade-in the main app after onboarding completes (Feature 9)
  const mainFade     = useRef(new Animated.Value(0)).current;
  const wasOnboarding = useRef(false);
  // Last-seen route name for analytics screen-view dedup. MUST live here with
  // the other hooks — above the `if (!ready)` / `if (!hasCompletedOnboarding)`
  // early returns below. Declaring it after those returns made the hook count
  // change between renders (3 → 4) and crashed with "Rendered more hooks than
  // during the previous render" (Sentry REACT-NATIVE-9, Build 23). Never move it down.
  const routeNameRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!ready) return;
    if (!hasCompletedOnboarding) {
      wasOnboarding.current = true;
      return;
    }
    if (wasOnboarding.current) {
      // Coming from onboarding — fade in smoothly
      Animated.timing(mainFade, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else {
      // Returning user — show immediately, no animation
      mainFade.setValue(1);
    }
  }, [ready, hasCompletedOnboarding]); // eslint-disable-line react-hooks/exhaustive-deps

  // Wait for AsyncStorage to resolve before deciding what to show
  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  }

  // First launch — show onboarding flow
  if (!hasCompletedOnboarding) {
    return <OnboardingScreen />;
  }

  // Track screen views centrally: capture the active route name on first
  // render (onReady) and on every navigation change (onStateChange), then
  // forward to Firebase Analytics. `routeNameRef` is declared at the top with
  // the other hooks (Rules of Hooks); these are plain functions, not hooks, so
  // they're safe to define here after the early returns.
  const handleNavReady = () => {
    const current = navigationRef.getCurrentRoute()?.name;
    routeNameRef.current = current;
    if (current) logScreenView(current);

    // Cold-start deep link: if the app was killed and the user tapped a
    // notification, the response handler fires before the navigator is ready
    // and can't navigate yet. Two recovery paths, deduped in navigateToMatch:
    //   1. expo-notifications' getLastNotificationResponseAsync() — the iOS
    //      APNs-swizzle path; returns the tap that launched the app.
    //   2. flushPendingMatchNavigation() — replays a target that RNFB's
    //      getInitialNotification() (fcmInit.ts) queued before mount, covering
    //      Android (and iOS) killed-state taps.
    Notifications.getLastNotificationResponseAsync().then(response => {
      if (!response) return;
      const data = response.notification.request.content.data as Record<string, unknown>;
      // La acción "Silenciar este partido" no debe abrir el partido. Además,
      // si la app estaba MUERTA cuando iOS entregó la acción, el listener
      // vivo de App.tsx pudo no dispararse — re-aplicar el mute aquí es
      // idempotente (nunca des-silencia), así que cubre ese hueco sin riesgo.
      if (response.actionIdentifier === 'MUTE_MATCH') {
        const matchId = typeof data?.matchId === 'string' ? data.matchId : null;
        if (matchId) requestMatchMuteFromNotification(matchId);
        return;
      }
      // Botones de Modo Estadio: mismo hueco (app muerta al tocar el botón).
      // Cada toque se atiende una sola vez aunque llegue por las dos vías.
      if (handleEstadioNotificationResponse(response)) return;
      openPushNotification(data);
    }).catch(() => {});

    flushPendingMatchNavigation();
  };
  const handleNavStateChange = () => {
    const previous = routeNameRef.current;
    const current = navigationRef.getCurrentRoute()?.name;
    if (current && previous !== current) {
      routeNameRef.current = current;
      logScreenView(current);
    }
  };

  return (
    <Animated.View style={{ flex: 1, opacity: mainFade }}>
      <NavigationContainer
        ref={navigationRef}
        theme={navTheme}
        onReady={handleNavReady}
        onStateChange={handleNavStateChange}
      >
        <MainTabs />
      </NavigationContainer>
    </Animated.View>
  );
};
