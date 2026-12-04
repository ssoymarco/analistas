// Perfil (versión 2): copia de la pestaña del prototipo (docs/prototipos/f1/ap.js,
// `profile()`, y ap.css). Tres estados: visitante (sin cuenta o cuenta de
// invitado), con cuenta y Titular.
//
// Todo lo que hace va a lo que la app ya tenía: inicio de sesión con Apple y
// Google (sobre la cuenta de invitado), editar perfil, tema, formato de hora,
// idioma, ajustes de notificaciones, racha, compras de Titular, ícono, compartir,
// calificar, contacto, textos legales, liberar espacio, cerrar sesión y borrar
// la cuenta (con la palabra de confirmación).
//
// Lo que el prototipo muestra y la app no puede hacer se oculta:
//   - «Sistema» en Apariencia (el tema de la app es claro u oscuro);
//   - «Deportes que ves» (la app solo tiene fútbol y no hay dónde elegirlos);
//   - «Usar mi correo» (no hay registro con correo);
//   - las redes sociales de «Sobre Analistas» (la app no tiene sus enlaces).
// Lo de Titular solo aparece cuando la tienda está lista (o ya eres Titular).
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { RoundButton } from '../../ui/v2/RoundButton';
import { BellIcon } from '../../ui/v2/icons';
import { useTabBarScrollProps } from '../../navigation/tabBar';
import type { PerfilStackParamList } from '../../navigation/AppNavigator';
import { useDarkMode } from '../../contexts/DarkModeContext';
import { useAuth } from '../../contexts/AuthContext';
import { useGoogleAuth } from '../../services/authGoogle';
import { upgradeWithApple, isAppleAuthAvailable } from '../../services/authApple';
import { useOnboarding } from '../../contexts/OnboardingContext';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useUserStats } from '../../contexts/UserStatsContext';
import { useTimeFormat } from '../../contexts/TimeFormatContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { PREMIUM_ENABLED } from '../../config/features';
import { APP_STORE_URL, CONTACT_EMAIL, PLAY_STORE_URL, SITE_HOST, SITE_URL } from '../../config/site';
import { EditProfileModal } from '../../components/EditProfileModal';
import i18n, { LANGUAGE_STORAGE_KEY } from '../../i18n';
import { haptics } from '../../utils/haptics';
import { Apup, Appr, Chevron, IconPic, Ldc, ON_ORANGE, ORANGE, Row, SLabel, Sec, Tile, Tiles, UserIcon, hborder, ps } from './parts';
import { AboutSheet, DeleteSheet, LANGS, LangSheet, LegalSheet, LogoutSheet } from './PerfilSheets';
import { appIconOf, useAppIcon } from './appIcons';
import { enteredOn, thisWeek } from './streak';
import { useProInfo } from './useProInfo';

type Nav = NativeStackNavigationProp<PerfilStackParamList>;
type SheetKey = 'lang' | 'about' | 'out' | 'del' | null;

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w.charAt(0).toUpperCase())
    .join('');

export function PerfilScreen() {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const tabBarScroll = useTabBarScrollProps();
  const { isDark, toggleDark } = useDarkMode();
  const { user, logout, deleteAccount } = useAuth();
  const { upgradeWithGoogle, googleAuthReady } = useGoogleAuth();
  const { resetOnboarding } = useOnboarding();
  const { isProUser, storeReady } = useSubscription();
  const { followedTeamIds, followedPlayerIds, followedLeagueIds } = useFavorites();
  const { streakDays, activeDates, matchesThisWeek, matchesThisMonth, newsThisWeek, newsThisMonth } = useUserStats();
  const { timeFormat, setTimeFormat } = useTimeFormat();
  const icon = useAppIcon();

  const guest = !user || user.isGuest;
  const premium = PREMIUM_ENABLED && (isProUser || storeReady);
  const pro = premium && isProUser;
  const { renewsAt } = useProInfo(pro);
  const lang = i18n.language || 'es';
  const L = LANGS.find(l => l.id === lang.slice(0, 2)) ?? LANGS[0];
  const version = Constants.expoConfig?.version ?? '';

  const [per, setPer] = useState<'7' | '30'>('7');
  const [sheet, setSheet] = useState<SheetKey>(null);
  const [legal, setLegal] = useState<'privacy' | 'terms' | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [appleAvailable, setAppleAvailable] = useState(false);
  useEffect(() => {
    isAppleAuthAvailable().then(setAppleAvailable).catch(() => {});
  }, []);

  const nFol = followedTeamIds.length + followedPlayerIds.length + followedLeagueIds.length;
  const seen = per === '7' ? matchesThisWeek : matchesThisMonth;
  const read = per === '7' ? newsThisWeek : newsThisMonth;

  const fmtDate = useCallback(
    (d: Date, o: Intl.DateTimeFormatOptions) => {
      try {
        return d.toLocaleDateString(lang, o).replace(/\./g, '');
      } catch {
        return d.toDateString();
      }
    },
    [lang],
  );

  // ── Semana de la racha ──
  const week = useMemo(() => {
    const was = enteredOn(new Set(activeDates), streakDays);
    const labels = t('pfx.weekDays').split(',');
    return thisWeek().map(({ date, back }, i) => ({ label: labels[i] ?? '', ok: back >= 0 && was(date, back), today: back === 0 }));
  }, [activeDates, streakDays, t]);

  // ── Acciones ──
  const goTitular = useCallback((source?: 'icon' | 'promo' | 'level_badge') => navigation.navigate('HazteTitular', source ? { source } : undefined), [navigation]);

  const withApple = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    haptics.medium();
    try {
      await upgradeWithApple();
      Alert.alert('', t('profile.upgradeSuccess'));
    } catch (err: unknown) {
      if ((err as { code?: string }).code !== 'ERR_REQUEST_CANCELED') Alert.alert(t('common.error'), t('profile.upgradeError'));
    } finally {
      setBusy(false);
    }
  }, [busy, t]);

  const withGoogle = useCallback(async () => {
    if (!googleAuthReady || busy) return;
    setBusy(true);
    haptics.medium();
    try {
      await upgradeWithGoogle();
      Alert.alert('', t('profile.upgradeSuccess'));
    } catch (err: unknown) {
      if ((err as { message?: string }).message !== 'cancelled') Alert.alert(t('common.error'), t('profile.upgradeError'));
    } finally {
      setBusy(false);
    }
  }, [googleAuthReady, busy, upgradeWithGoogle, t]);

  const pickLang = useCallback(async (id: string) => {
    haptics.selection();
    setSheet(null);
    await i18n.changeLanguage(id);
    await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, id);
  }, []);

  const setTheme = useCallback(
    (k: 'light' | 'dark') => {
      if ((k === 'dark') !== isDark) {
        haptics.selection();
        toggleDark();
      }
    },
    [isDark, toggleDark],
  );

  const share = useCallback(async () => {
    try {
      await Share.share({ message: `Descarga Analistas, la mejor app para seguir el fútbol en tiempo real ⚽\n${SITE_URL}` });
    } catch {
      /* se cerró sin compartir */
    }
  }, []);

  const rate = useCallback(() => {
    Linking.openURL(Platform.OS === 'ios' ? APP_STORE_URL : PLAY_STORE_URL);
  }, []);

  const contact = useCallback(async () => {
    haptics.selection();
    const platform = Platform.OS === 'ios' ? 'iOS' : 'Android';
    const subject = `[App ${platform}] ${t('profile.contactSubject')}`;
    const body =
      `${t('profile.contactBodyGreeting')}\n\n${t('profile.contactBodyPlaceholder')}\n\n---\n` +
      t('profile.contactBodyFooter', { version: version || '1.1.1', platform });
    try {
      await Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
    } catch {
      Alert.alert(t('profile.contactFallbackTitle'), t('profile.contactFallbackBody', { email: CONTACT_EMAIL }), [{ text: t('common.close') }]);
    }
  }, [t, version]);

  const clean = useCallback(() => {
    Alert.alert(t('profile.clearCache'), t('profile.clearCacheConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('profile.clearCache'),
        style: 'destructive',
        onPress: async () => {
          try {
            await AsyncStorage.multiRemove(['analistas_fixtures_cache', 'analistas_news_cache']);
            Alert.alert(t('common.done'), t('profile.cacheCleared'));
          } catch {
            Alert.alert(t('common.error'), t('profile.cacheClearError'));
          }
        },
      },
    ]);
  }, [t]);

  const doLogout = useCallback(() => {
    haptics.heavy();
    setSheet(null);
    logout();
    resetOnboarding();
  }, [logout, resetOnboarding]);

  const doDelete = useCallback(async () => {
    if (deleting) return;
    setDeleting(true);
    haptics.heavy();
    const result = await deleteAccount();
    setDeleting(false);
    setSheet(null);
    if (result.ok) {
      resetOnboarding();
      return;
    }
    if (result.reason === 'requires-recent-login') {
      Alert.alert(t('profile.deleteAccountReauthTitle'), t('profile.deleteAccountReauthBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('profile.deleteAccountReauthAction'),
          onPress: async () => {
            await logout();
            resetOnboarding();
          },
        },
      ]);
      return;
    }
    Alert.alert(t('common.error'), t('profile.deleteAccountError'));
  }, [deleteAccount, deleting, logout, resetOnboarding, t]);

  // ── Encabezado de la cuenta ──
  const name = user?.name ?? t('pfx.guestName');
  const handle = user?.username ? `@${user.username}` : '';
  const since = user?.createdAt ? t('pfx.since', { date: fmtDate(user.createdAt, { month: 'long', year: 'numeric' }) }) : '';

  const account = guest ? (
    <>
      <View style={s.appu}>
        <View style={[s.av, { backgroundColor: v.surface, borderColor: v.border }]}>
          <UserIcon size={26} color={v.t3} />
        </View>
        <View style={s.appuTx}>
          <Text numberOfLines={1} style={[s.appuB, { color: v.t1 }]}>{t('pfx.guestName')}</Text>
          <Text style={[s.appuS, { color: v.t3 }]}>{t('pfx.guestSub')}</Text>
        </View>
      </View>
      <View style={[s.apg, { backgroundColor: v.card }]}>
        <Text style={[s.apgB, { color: v.t1 }]}>{t('pfx.saveTitle')}</Text>
        <Text style={[s.apgP, { color: v.t2 }]}>{t('pfx.saveBody')}</Text>
        {appleAvailable && (
          <Pressable
            onPress={withApple}
            disabled={busy}
            accessibilityRole="button"
            style={({ pressed }) => [s.apsi, { backgroundColor: v.t1, borderColor: 'transparent' }, (pressed || busy) && { opacity: 0.7 }]}
          >
            <Text style={[s.apsiT, { color: v.bg }]}>{t('profile.connectWithApple')}</Text>
          </Pressable>
        )}
        <Pressable
          onPress={withGoogle}
          disabled={busy || !googleAuthReady}
          accessibilityRole="button"
          style={({ pressed }) => [s.apsi, { backgroundColor: v.surface, borderColor: v.border }, (pressed || busy) && { opacity: 0.7 }]}
        >
          <Text style={[s.apsiG, { color: v.t1 }]}>G</Text>
          <Text style={[s.apsiT, { color: v.t1 }]}>{t('profile.connectWithGoogle')}</Text>
        </Pressable>
      </View>
    </>
  ) : (
    <>
      <View style={s.appu}>
        <View style={[s.av, { backgroundColor: '#1d4ed8', borderColor: v.border }]}>
          <Text style={s.avT}>{initials(name)}</Text>
        </View>
        <View style={s.appuTx}>
          <Text numberOfLines={1} style={[s.appuB, { color: v.t1 }]}>{name}</Text>
          <Text numberOfLines={1} style={[s.appuS, { color: v.t3 }]}>{[handle, since].filter(Boolean).join(' · ')}</Text>
        </View>
        <Pressable
          onPress={() => setEditing(true)}
          accessibilityRole="button"
          style={({ pressed }) => [s.fbtn, { borderColor: hborder(v) }, pressed && { opacity: 0.7 }]}
        >
          <Text style={[s.fbtnT, { color: v.t1 }]}>{t('pfx.edit')}</Text>
        </Pressable>
      </View>
      {premium && (
        <Pressable
          onPress={() => goTitular(pro ? undefined : 'level_badge')}
          accessibilityRole="button"
          style={({ pressed }) => [s.aplv, { backgroundColor: v.card }, pro && s.aplvPro, pressed && { opacity: 0.85 }]}
        >
          <Text style={s.aplvE}>{pro ? '👑' : '🛡️'}</Text>
          <View style={s.aplvTx}>
            <Text numberOfLines={1} style={[s.aplvB, { color: v.t1 }]}>{t(pro ? 'pfx.pro' : 'pfx.fan')}</Text>
            <Text style={[s.aplvS, { color: v.t3 }]}>
              {pro
                ? [t('pfx.proSub'), renewsAt ? t('pfx.proRenews', { date: fmtDate(renewsAt, { day: 'numeric', month: 'short', year: 'numeric' }) }) : '']
                    .filter(Boolean)
                    .join(' · ')
                : t('pfx.fanSub')}
            </Text>
          </View>
          {pro ? <Chevron /> : <Apup>{t('pfx.goPro')}</Apup>}
        </Pressable>
      )}
    </>
  );

  const iconPic = appIconOf(pro ? icon : 'DEFAULT');

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: v.bg }]} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />

      <View style={[s.hdr, { borderBottomColor: v.border }]}>
        <View style={s.hdrL}>
          <View style={[s.chip, { backgroundColor: v.emeraldDim }]}>
            <UserIcon size={17} color={v.emerald} />
          </View>
          <Text numberOfLines={1} style={[s.title, { color: v.t1 }]}>{t('pfx.title')}</Text>
        </View>
        <RoundButton onPress={() => navigation.navigate('NotificationSettings')} accessibilityLabel={t('pfx.notif')}>
          {c => <BellIcon size={18} color={c} />}
        </RoundButton>
      </View>

      <ScrollView {...tabBarScroll} style={s.scroll} contentContainerStyle={ps.pane} showsVerticalScrollIndicator={false}>
        {account}

        {/* Racha */}
        <Pressable onPress={() => navigation.navigate('Streak')} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.85 }}>
          <View style={[s.aprc, { backgroundColor: v.card }]}>
            <LinearGradient
              colors={['rgba(255,122,0,0.2)', 'rgba(255,122,0,0.05)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={s.aprcTop}>
              <Text style={s.aprcFl}>🔥</Text>
              <View style={s.aprcTx}>
                <Text numberOfLines={1} style={[s.aprcB, { color: v.t1 }]}>{t('pfx.streakDays', { count: streakDays })}</Text>
                <Text style={[s.aprcS, { color: v.t2 }]}>{t('pfx.streakNext', { n: streakDays + 1 })}</Text>
              </View>
            </View>
            <View style={s.wk}>
              {week.map((d, i) => (
                <View key={i} style={s.wkD}>
                  <View style={[s.wkI, d.ok ? { backgroundColor: ORANGE, borderColor: ORANGE } : { borderColor: hborder(v) }]}>
                    {d.ok && <Text style={s.wkTick}>✓</Text>}
                  </View>
                  <Text style={[s.wkL, { color: d.today ? v.t1 : v.t3 }]}>{d.label}</Text>
                </View>
              ))}
            </View>
          </View>
        </Pressable>

        {/* Tu actividad */}
        <View style={[s.apst, { backgroundColor: v.card }]}>
          <View style={s.apstH}>
            <Text style={[s.apstB, { color: v.t1 }]}>{t('pfx.activity')}</Text>
            <Ldc
              options={[
                { key: '7', label: t('pfx.days7') },
                { key: '30', label: t('pfx.days30') },
              ]}
              value={per}
              onChange={k => setPer(k)}
            />
          </View>
          <Tiles>
            <Tile value={String(seen ?? 0)} label={t('pfx.seen')} />
            <Tile value={String(read ?? 0)} label={t('pfx.read')} />
            <Tile value={String(nFol)} label={t('pfx.following')} onPress={() => navigation.getParent()?.navigate('Favoritos' as never)} />
          </Tiles>
        </View>

        {premium && !pro && !guest && (
          <Appr title={t('pfx.promoTitle')} sub={t('pfx.promoSub')} cta={t('pfx.seePlans')} onPress={() => goTitular('promo')} />
        )}

        <SLabel>{t('pfx.prefs')}</SLabel>
        <Sec>
          <Row emoji="🔔" label={t('pfx.notif')} sub={t('pfx.notifSub')} onPress={() => navigation.navigate('NotificationSettings')} />
          <Row emoji="🏟️" label={t('pfx.estadio')} sub={t('pfx.estadioSub')} onPress={() => navigation.navigate('NotificationSettings')} />
          <Row
            emoji="🌗"
            label={t('pfx.appearance')}
            right={
              <Ldc
                options={[
                  { key: 'light', label: t('pfx.themeLight') },
                  { key: 'dark', label: t('pfx.themeDark') },
                ]}
                value={isDark ? 'dark' : 'light'}
                onChange={setTheme}
              />
            }
          />
          <Row
            emoji="🕒"
            label={t('pfx.hourFormat')}
            right={
              <Ldc
                options={[
                  { key: '24h', label: t('pfx.h24') },
                  { key: '12h', label: t('pfx.h12') },
                ]}
                value={timeFormat}
                onChange={k => {
                  haptics.selection();
                  setTimeFormat(k);
                }}
              />
            }
          />
          <Row
            emoji="🌐"
            label={t('pfx.language')}
            onPress={() => setSheet('lang')}
            right={
              <>
                <Text style={[s.apval, { color: v.t3 }]}>
                  {L.flag} {L.name}
                </Text>
                <Chevron />
              </>
            }
          />
          {premium && (
            <Row
              emoji="🎨"
              label={t('pfx.appIcon')}
              sub={pro ? iconPic.label : t('pfx.appIconSub')}
              onPress={() => navigation.navigate('AppIcon')}
              right={
                <>
                  <IconPic source={iconPic.source} size={26} style={s.apic} />
                  {pro ? <Chevron /> : <Text style={s.lock}>🔒</Text>}
                </>
              }
            />
          )}
        </Sec>

        <SLabel>{t('pfx.analistas')}</SLabel>
        <Sec>
          <Row emoji="🎁" label={t('pfx.invite')} sub={t('pfx.inviteSub')} onPress={share} />
          <Row emoji="⭐" label={t('pfx.rate')} onPress={rate} />
          <Row emoji="✉️" label={t('pfx.contact')} onPress={contact} />
          <Row emoji="ℹ️" label={t('pfx.about')} onPress={() => setSheet('about')} />
        </Sec>

        <SLabel>{t('pfx.legal')}</SLabel>
        <Sec>
          <Row emoji="🔒" label={t('pfx.privacy')} onPress={() => setLegal('privacy')} />
          <Row emoji="📄" label={t('pfx.terms')} onPress={() => setLegal('terms')} />
          <Row emoji="🧹" label={t('pfx.clean')} sub={t('pfx.cleanSub')} onPress={clean} chevron={false} />
        </Sec>

        {!guest && (
          <>
            <Pressable
              onPress={() => setSheet('out')}
              accessibilityRole="button"
              style={({ pressed }) => [s.apout, { backgroundColor: v.card }, pressed && { opacity: 0.8 }]}
            >
              <Text style={[s.apoutT, { color: v.live }]}>{t('pfx.logout')}</Text>
            </Pressable>
            <Pressable onPress={() => setSheet('del')} accessibilityRole="button" style={s.apdel}>
              <Text style={[s.apdelT, { color: v.t3 }]}>{t('pfx.deleteAccount')}</Text>
            </Pressable>
          </>
        )}

        <Text style={[s.apft, { color: v.t3 }]}>
          {t('pfx.footVersion', { version })}
          {'\n'}
          {t('pfx.footMade')}
        </Text>
      </ScrollView>

      <LangSheet visible={sheet === 'lang'} onClose={() => setSheet(null)} current={L.id} onPick={pickLang} />
      <AboutSheet visible={sheet === 'about'} onClose={() => setSheet(null)} version={version} site={SITE_HOST} onSite={() => Linking.openURL(SITE_URL)} />
      <LogoutSheet visible={sheet === 'out'} onClose={() => setSheet(null)} onConfirm={doLogout} />
      <DeleteSheet visible={sheet === 'del'} onClose={() => !deleting && setSheet(null)} onConfirm={doDelete} busy={deleting} />
      <LegalSheet kind={legal} onClose={() => setLegal(null)} />
      <EditProfileModal visible={editing} onClose={() => setEditing(false)} />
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
  chip: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800', lineHeight: lh(18), flexShrink: 1 },

  appu: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 2, paddingHorizontal: 2 },
  av: { width: 56, height: 56, borderRadius: 28, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  avT: { color: '#ffffff', fontSize: 19, fontWeight: '800', lineHeight: lh(19) },
  appuTx: { flex: 1, minWidth: 0 },
  appuB: { fontSize: 18, fontWeight: '800', lineHeight: lh(18), letterSpacing: -0.2 },
  appuS: { fontSize: 12, lineHeight: lh(12) },
  fbtn: { paddingVertical: 7, paddingHorizontal: 14, borderWidth: 1, borderRadius: 18 },
  fbtnT: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },

  apg: { borderRadius: 16, padding: 16, gap: 8 },
  apgB: { fontSize: 16, fontWeight: '800', lineHeight: lh(16) },
  apgP: { fontSize: 13, lineHeight: lh(13), marginBottom: 4 },
  apsi: { height: 46, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  apsiT: { fontSize: 14.5, fontWeight: '700', lineHeight: lh(14.5) },
  apsiG: { fontSize: 16, fontWeight: '900', lineHeight: lh(16) },

  aplv: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14 },
  aplvPro: { boxShadow: 'inset 0px 0px 0px 1.5px #d9a100' },
  aplvE: { fontSize: 19, lineHeight: lh(19) },
  aplvTx: { flex: 1, minWidth: 0 },
  aplvB: { fontSize: 14.5, fontWeight: '800', lineHeight: lh(14.5) },
  aplvS: { fontSize: 11.5, lineHeight: lh(11.5) },

  aprc: { padding: 14, borderRadius: 16, overflow: 'hidden' },
  aprcTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  aprcFl: { fontSize: 28, lineHeight: 34 },
  aprcTx: { flex: 1, minWidth: 0 },
  aprcB: { fontSize: 16.5, fontWeight: '800', lineHeight: lh(16.5) },
  aprcS: { fontSize: 12, lineHeight: lh(12) },
  wk: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  wkD: { alignItems: 'center', gap: 4 },
  wkI: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  wkTick: { fontSize: 12, fontWeight: '900', lineHeight: lh(12), color: ON_ORANGE },
  wkL: { fontSize: 10, fontWeight: '700', lineHeight: lh(10) },

  apst: { borderRadius: 14, padding: 14, gap: 10 },
  apstH: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  apstB: { fontSize: 14, fontWeight: '800', lineHeight: lh(14) },

  apval: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  apic: { marginRight: 6 },
  lock: { fontSize: 13, lineHeight: lh(13) },

  apout: { height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  apoutT: { fontSize: 14.5, fontWeight: '700', lineHeight: lh(14.5) },
  apdel: { alignSelf: 'center', padding: 4 },
  apdelT: { fontSize: 12.5, lineHeight: lh(12.5), textDecorationLine: 'underline' },
  apft: { textAlign: 'center', fontSize: 11.5, lineHeight: 18.4, paddingTop: 6, paddingBottom: 2 },
});
