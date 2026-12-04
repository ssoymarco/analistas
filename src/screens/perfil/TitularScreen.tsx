// Hazte Titular (versión 2): copia de la pantalla del prototipo (ap.js
// `titular()`), con la compra real de la app (SubscriptionContext: paquetes de
// RevenueCat, comprar y restaurar).
//
// Precios: los que da la tienda para la cuenta (`priceString`); lo derivado
// (lo que equivale al mes y lo que ahorras) se calcula en la misma moneda.
// La prueba sin costo solo se menciona si la tienda la ofrece (`introPrice`).
// Al comprar o restaurar, la pantalla pasa sola a «Ya eres Titular».
// Si la tienda no entregó productos, el botón queda apagado y se dice por qué.
import React, { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { PurchasesPackage } from 'react-native-purchases';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { scoreFont } from '../../theme/fonts';
import { Blk } from '../../ui/v2/Blk';
import { useTabBarScrollProps } from '../../navigation/tabBar';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { haptics } from '../../utils/haptics';
import { Crown, Cta, Row, SLabel, Sec, TickIcon, TopBar, mix, ps } from './parts';
import { APP_ICONS } from './appIcons';
import { LEGAL_PRIVACY_URL, LEGAL_TERMS_URL } from './PerfilSheets';
import { useProInfo } from './useProInfo';

type Plan = 'y' | 'm';

/** Días de la prueba sin costo que ofrece la tienda (0 si no hay). */
function trialDays(pkg: PurchasesPackage | null): number {
  const ip = pkg?.product.introPrice;
  if (!ip || ip.price !== 0) return 0;
  const k = ip.periodNumberOfUnits * (ip.cycles || 1);
  const unit = String(ip.periodUnit).toUpperCase();
  return unit === 'DAY' ? k : unit === 'WEEK' ? k * 7 : unit === 'MONTH' ? k * 30 : unit === 'YEAR' ? k * 365 : 0;
}

export function TitularScreen() {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const navigation = useNavigation();
  const tabBarScroll = useTabBarScrollProps();
  const { isProUser, monthlyPackage, yearlyPackage, storeReady, purchasePackage, restorePurchases } = useSubscription();
  const { renewsAt, manageUrl } = useProInfo(isProUser);
  const [plan, setPlan] = useState<Plan>('y');
  const [busy, setBusy] = useState(false);

  // ── Precios ──
  const yearlyStr = yearlyPackage?.product.priceString ?? '$149';
  const monthlyStr = monthlyPackage?.product.priceString ?? '$19';
  const monthlyNum = monthlyPackage?.product.price ?? 19;
  const yearlyNum = yearlyPackage?.product.price ?? 149;
  const currency = (monthlyPackage ?? yearlyPackage)?.product.currencyCode ?? 'MXN';
  const money = (amount: number) => {
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency,
        minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
        maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      }).format(amount);
    } catch {
      return `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
    }
  };
  const perMonth = money(Math.round((yearlyNum / 12) * 100) / 100);
  const save = money(Math.max(0, Math.round(monthlyNum * 12 - yearlyNum)));
  const trial = trialDays(yearlyPackage);

  const subscribe = useCallback(async () => {
    const pkg = plan === 'y' ? yearlyPackage : monthlyPackage;
    if (!pkg || busy) return;
    haptics.medium();
    setBusy(true);
    try {
      await purchasePackage(pkg);
    } catch {
      /* la persona canceló o la tienda falló: no se hace nada */
    } finally {
      setBusy(false);
    }
  }, [plan, yearlyPackage, monthlyPackage, busy, purchasePackage]);

  const restore = useCallback(async () => {
    if (busy) return;
    haptics.light();
    setBusy(true);
    try {
      const ok = await restorePurchases();
      if (!ok) Alert.alert(t('pfx.restore'), t('pfx.restoreNone'));
    } catch {
      Alert.alert(t('common.error'), t('pfx.restoreNone'));
    } finally {
      setBusy(false);
    }
  }, [busy, restorePurchases, t]);

  const longDate = (d: Date) => {
    try {
      return d.toLocaleDateString(i18n.language || 'es', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch {
      return d.toDateString();
    }
  };

  const benefits = [
    { e: '🚫', l: t('pfx.b1'), d: t('pfx.b1d') },
    { e: '⚡', l: t('pfx.b2'), d: t('pfx.b2d') },
    { e: '🎨', l: t('pfx.b3'), d: t('pfx.b3d', { n: APP_ICONS.length }) },
    { e: '💚', l: t('pfx.b4'), d: t('pfx.b4d') },
  ];
  const compare: [string, boolean][] = [
    [t('pfx.cmp1'), true],
    [t('pfx.cmp2'), true],
    [t('pfx.cmp3'), true],
    [t('pfx.cmp4'), false],
    [t('pfx.cmp5'), false],
    [t('pfx.cmp6'), false],
  ];

  const planBtn = (k: Plan, name: string, price: string, per: string, sub: string, tag?: string) => {
    const on = plan === k;
    return (
      <Pressable
        key={k}
        onPress={() => {
          haptics.selection();
          setPlan(k);
        }}
        accessibilityRole="radio"
        accessibilityState={{ selected: on }}
        style={[s.appl, { backgroundColor: on ? mix(v.brand, v.card, 0.09) : v.card, borderColor: on ? v.emerald : v.border }]}
      >
        <View style={[s.rd, { borderColor: on ? v.emerald : v.t3 }]}>{on && <View style={[s.rdIn, { backgroundColor: v.emerald }]} />}</View>
        <View style={s.applTx}>
          <View style={s.applName}>
            <Text numberOfLines={1} style={[s.applB, { color: v.t1 }]}>{name}</Text>
            {!!tag && (
              <View style={s.tag}>
                <Text style={s.tagT}>{tag}</Text>
              </View>
            )}
          </View>
          <Text style={[s.applS, { color: v.t3 }]}>{sub}</Text>
        </View>
        <View style={s.pr}>
          <Text allowFontScaling={false} style={[scoreFont(19, '800'), s.prB, { color: v.t1 }]}>{price}</Text>
          <Text style={[s.prS, { color: v.t3 }]}>{per}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: v.bg }]} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      <TopBar
        title={t('subscription.title')}
        onBack={() => navigation.goBack()}
        right={
          <Pressable onPress={restore} disabled={busy} accessibilityRole="button" hitSlop={6} style={s.aprs}>
            <Text style={[s.aprsT, { color: v.accent }]}>{t('pfx.restore')}</Text>
          </Pressable>
        }
      />
      <ScrollView {...tabBarScroll} style={s.scroll} contentContainerStyle={ps.pane} showsVerticalScrollIndicator={false}>
        <View style={s.apth}>
          <Crown size={58} radius={18} icon={30} />
          <Text style={[s.h2, { color: v.t1 }]}>{t(isProUser ? 'pfx.heroPro' : 'pfx.heroTitle')}</Text>
          <Text style={[s.p, { color: v.t2 }]}>
            {isProUser ? (renewsAt ? t('pfx.heroProRenews', { date: longDate(renewsAt) }) : t('pfx.heroProBody')) : t('pfx.heroBody')}
          </Text>
        </View>

        <Sec>
          {benefits.map(b => (
            <Row key={b.l} emoji={b.e} label={b.l} sub={b.d} right={<TickIcon size={18} color={v.emerald} />} />
          ))}
        </Sec>

        <Blk title={t('pfx.cmpTitle')}>
          <View style={[s.cmR, s.cmH]}>
            <View style={s.cmL} />
            <Text style={[s.cmHB, s.cmC1, { color: v.t3 }]}>{t('pfx.fan')}</Text>
            <Text style={[s.cmHB, s.cmC2, { color: v.t3 }]}>{t('pfx.pro')}</Text>
          </View>
          {compare.map(([l, free]) => (
            <View key={l} style={[s.cmR, { borderTopWidth: 1, borderTopColor: v.border2 }]}>
              <Text style={[s.cmL, s.cmT, { color: v.t2 }]}>{l}</Text>
              <Text style={[s.cmI, s.cmC1, { color: free ? v.emerald : v.t3 }]}>{free ? '✓' : '—'}</Text>
              <Text style={[s.cmI, s.cmC2, { color: v.emerald }]}>✓</Text>
            </View>
          ))}
        </Blk>

        {isProUser ? (
          <Cta label={t('pfx.manage')} kind="ghost" onPress={() => Linking.openURL(manageUrl)} style={{ marginTop: 12 }} />
        ) : (
          <>
            <SLabel>{t('pfx.choosePlan')}</SLabel>
            {planBtn('y', t('pfx.annual'), yearlyStr, t('pfx.perYear'), t('pfx.annualSub', { perMonth, save }), t('pfx.bestPrice'))}
            {planBtn('m', t('pfx.monthly'), monthlyStr, t('pfx.perMonth'), t('pfx.cancelAnytime'))}
            {trial > 0 && (
              <View style={[s.note, { backgroundColor: v.surface, borderColor: v.border }]}>
                <Text style={[s.noteT, { color: v.t3 }]}>
                  <Text style={{ fontWeight: '700', color: v.t2 }}>{t('pfx.trialStrong', { count: trial })}</Text>
                  {t('pfx.trialRest')}
                </Text>
              </View>
            )}
            <Cta
              label={plan === 'y' ? t('pfx.ctaYear', { price: yearlyStr }) : t('pfx.ctaMonth', { price: monthlyStr })}
              onPress={subscribe}
              disabled={!storeReady || !(plan === 'y' ? yearlyPackage : monthlyPackage)}
              busy={busy}
            />
            {!storeReady && <Text style={[s.unavail, { color: v.amber }]}>{t('subscription.storeUnavailable')}</Text>}
            <Text style={[s.legal, { color: v.t3 }]}>
              {t('pfx.legalText')}{' '}
              <Text accessibilityRole="link" onPress={() => Linking.openURL(LEGAL_TERMS_URL)} style={[s.link, { color: v.accent }]}>
                {t('pfx.termsLink')}
              </Text>
              {' · '}
              <Text accessibilityRole="link" onPress={() => Linking.openURL(LEGAL_PRIVACY_URL)} style={[s.link, { color: v.accent }]}>
                {t('pfx.privacyLink')}
              </Text>
            </Text>
            <Pressable onPress={() => navigation.goBack()} accessibilityRole="button" style={s.apfree}>
              <Text style={[s.apfreeT, { color: v.t2 }]}>{t('pfx.stayFree')}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flex: 1 },

  aprs: { paddingVertical: 8, paddingHorizontal: 4 },
  aprsT: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },

  apth: { alignItems: 'center', paddingTop: 14, paddingHorizontal: 12, paddingBottom: 4 },
  h2: { fontSize: 25, fontWeight: '800', lineHeight: lh(25), letterSpacing: -0.4, marginTop: 14, marginBottom: 4, textAlign: 'center' },
  p: { fontSize: 14, lineHeight: lh(14), maxWidth: 300, textAlign: 'center' },

  cmR: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9 },
  cmH: { paddingTop: 0 },
  cmL: { flex: 1, minWidth: 0 },
  cmC1: { width: 78, textAlign: 'center' },
  cmC2: { width: 60, textAlign: 'center' },
  cmHB: { fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.525, textTransform: 'uppercase' },
  cmT: { fontSize: 13, lineHeight: lh(13) },
  cmI: { fontSize: 13, fontWeight: '900', lineHeight: lh(13) },

  appl: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1.5, borderRadius: 14 },
  rd: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  rdIn: { width: 10, height: 10, borderRadius: 5 },
  applTx: { flex: 1, minWidth: 0 },
  applName: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  applB: { fontSize: 15.5, fontWeight: '800', lineHeight: lh(15.5), flexShrink: 1 },
  applS: { fontSize: 12, lineHeight: lh(12), marginTop: 1 },
  tag: { backgroundColor: '#f5b301', paddingVertical: 2, paddingHorizontal: 6, borderRadius: 6 },
  tagT: { color: '#241800', fontSize: 9.5, fontWeight: '800', lineHeight: lh(9.5), letterSpacing: 0.475, textTransform: 'uppercase' },
  pr: { alignItems: 'flex-end' },
  prB: { lineHeight: 27.55 },
  prS: { fontSize: 11, lineHeight: 20.3 },

  note: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 11 },
  noteT: { fontSize: 11.5, lineHeight: lh(11.5) },
  unavail: { fontSize: 12, lineHeight: 17, textAlign: 'center' },
  legal: { fontSize: 11, lineHeight: 16.5, textAlign: 'center' },
  link: { textDecorationLine: 'underline' },
  apfree: { padding: 8, alignItems: 'center' },
  apfreeT: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), textAlign: 'center' },
});
