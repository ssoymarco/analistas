// Tu racha (versión 2): copia de la pantalla del prototipo (ap.js `streak()`),
// con los datos reales de UserStatsContext: días de racha, la mejor, las
// recuperaciones que quedan este mes, los días que entraste y el aviso de la
// noche. «Compartir» manda una imagen del recuadro de la racha, como la de las
// alineaciones.
import React, { useCallback, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { scoreFont } from '../../theme/fonts';
import { Blk } from '../../ui/v2/Blk';
import { RoundButton } from '../../ui/v2/RoundButton';
import { ShareIcon } from '../../ui/v2/icons';
import { useTabBarScrollProps } from '../../navigation/tabBar';
import { useUserStats } from '../../contexts/UserStatsContext';
import { haptics } from '../../utils/haptics';
import { ON_ORANGE, ORANGE, Switch, Tile, Tiles, TopBar, ps } from './parts';
import { HITOS, MAX_RECOVERIES, enteredOn, fiveWeeks, milestones } from './streak';

/* eslint-disable @typescript-eslint/no-require-imports */
let ViewShot: any = null; // eslint-disable-line @typescript-eslint/no-explicit-any
let Sharing: any = null; // eslint-disable-line @typescript-eslint/no-explicit-any
try {
  ViewShot = require('react-native-view-shot').default;
} catch {
  /* sin captura no se comparte */
}
try {
  Sharing = require('expo-sharing');
} catch {
  /* sin módulo para compartir */
}
/* eslint-enable @typescript-eslint/no-require-imports */

export function RachaScreen() {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const navigation = useNavigation();
  const tabBarScroll = useTabBarScrollProps();
  const { streakDays: n, longestStreak, recoveriesRemaining, activeDates, streakNotifyEnabled, setStreakNotify } = useUserStats();
  const shotRef = useRef<{ capture: () => Promise<string> } | null>(null);

  const { cur, next, prev, pct } = milestones(n);
  const best = Math.max(longestStreak, n);
  const nDays = (count: number) => t('pfx.nDays', { count });

  const cal = useMemo(() => {
    const was = enteredOn(new Set(activeDates), n);
    let month = (d: Date) => String(d.getMonth() + 1);
    try {
      const f = new Intl.DateTimeFormat(i18n.language || 'es', { month: 'short' });
      month = d => f.format(d).replace(/\./g, '');
    } catch {
      /* sin Intl: el número del mes */
    }
    return fiveWeeks().map(({ date, back }) => ({
      day: date.getDate(),
      month: date.getDate() === 1 ? month(date) : '',
      on: back >= 0 && was(date, back),
      today: back === 0,
      future: back < 0,
    }));
  }, [activeDates, n, i18n.language]);
  const head = t('pfx.weekDays').split(',');

  const share = useCallback(async () => {
    if (!ViewShot || !Sharing || !shotRef.current) return;
    try {
      const uri = await shotRef.current.capture();
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('pfx.streakTitle') });
      }
    } catch {
      /* sin imagen no hay nada que compartir */
    }
  }, [t]);

  const hero = (
    <View style={[s.apsh, { backgroundColor: v.card }]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          {/* radial-gradient(circle at 50% -10%, rgba(255,122,0,.38), rgba(255,122,0,.07) 72%) */}
          <RadialGradient id="g" cx="50%" cy="-10%" r="72%" fx="50%" fy="-10%" gradientUnits="objectBoundingBox">
            <Stop offset="0" stopColor="#ff7a00" stopOpacity={0.38} />
            <Stop offset="1" stopColor="#ff7a00" stopOpacity={0.07} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#g)" />
      </Svg>
      <Text style={s.apshFl}>🔥</Text>
      <Text allowFontScaling={false} style={[scoreFont(68, '800'), s.apshN, { color: v.t1 }]}>{n}</Text>
      <Text style={[s.apshL, { color: v.t2 }]}>{t('pfx.streakLabel', { count: n })}</Text>
      {!!cur && (
        <View style={[s.apshEm, { backgroundColor: v.bg }]}>
          <Text style={[s.apshEmT, { color: v.t1 }]}>
            {cur.emoji} {t(`pfx.${cur.key}`)} · {t(`pfx.${cur.key}d`)}
          </Text>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: v.bg }]} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      <TopBar
        title={t('pfx.streakTitle')}
        onBack={() => navigation.goBack()}
        right={
          ViewShot && Sharing ? (
            <RoundButton size={34} onPress={share} accessibilityLabel={t('pfx.streakShare')}>
              {c => <ShareIcon size={17} color={c} />}
            </RoundButton>
          ) : undefined
        }
      />
      <ScrollView {...tabBarScroll} style={s.scroll} contentContainerStyle={ps.pane} showsVerticalScrollIndicator={false}>
        {ViewShot ? (
          <ViewShot ref={shotRef} options={{ format: 'png', quality: 1.0 }} style={{ backgroundColor: v.bg }}>
            {hero}
          </ViewShot>
        ) : (
          hero
        )}

        <Tiles>
          <Tile value={String(best)} label={t('pfx.best')} />
          <Tile value={String(recoveriesRemaining)} extra={` ${t('pfx.ofMax', { n: MAX_RECOVERIES })}`} label={t('pfx.recoveries')} />
          <Tile value={String(next ? next.days - n : 0)} label={t('pfx.toNext')} />
        </Tiles>

        {!!next && (
          <Blk title={t('pfx.nextTitle')}>
            <View style={s.apnx}>
              <Text style={s.apnxE}>{next.emoji}</Text>
              <View style={s.apnxTx}>
                <Text numberOfLines={1} style={[s.apnxB, { color: v.t1 }]}>{t(`pfx.${next.key}`)}</Text>
                <Text style={[s.apnxS, { color: v.t3 }]}>
                  {t(`pfx.${next.key}d`)} · {nDays(next.days)}
                </Text>
              </View>
              <Text style={[s.pc2, { color: v.t1 }]}>{pct}%</Text>
            </View>
            <View style={[s.apbar, { backgroundColor: v.surface }]}>
              <View style={[s.apbarI, { width: `${pct}%` }]} />
            </View>
            <View style={s.apbl}>
              <Text style={[s.apblT, { color: v.t3 }]}>{nDays(prev)}</Text>
              <Text style={[s.apblT, { color: v.t3 }]}>{nDays(next.days)}</Text>
            </View>
          </Blk>
        )}

        <Blk title={t('pfx.calTitle')}>
          <View style={[s.cal, s.calH]}>
            {head.map((l, i) => (
              <View key={i} style={s.calHd}>
                <Text style={[s.calHdT, { color: v.t3 }]}>{l}</Text>
              </View>
            ))}
          </View>
          {[0, 1, 2, 3, 4].map(w => (
            <View key={w} style={[s.cal, w > 0 && { marginTop: 12 }]}>
              {cal.slice(w * 7, w * 7 + 7).map((d, i) => (
                <View
                  key={i}
                  style={[
                    s.calD,
                    d.on && { backgroundColor: ORANGE },
                  ]}
                >
                  {d.today && <View style={[s.hoy, { borderColor: v.t1 }]} />}
                  {!!d.month && <Text style={[s.calM, { color: v.t3 }]}>{d.month}</Text>}
                  <Text
                    style={[
                      s.calT,
                      { color: d.on ? ON_ORANGE : d.future ? v.t3 : v.t2 },
                      d.on && { fontWeight: '800' },
                    ]}
                  >
                    {d.day}
                  </Text>
                </View>
              ))}
            </View>
          ))}
          <View style={s.lg}>
            <View style={s.lgI}>
              <View style={[s.dot, { backgroundColor: ORANGE }]} />
              <Text style={[s.lgT, { color: v.t3 }]}>{t('pfx.entered')}</Text>
            </View>
            <View style={s.lgI}>
              <View style={[s.dot, { borderWidth: 2, borderColor: v.t1 }]} />
              <Text style={[s.lgT, { color: v.t3 }]}>{t('pfx.today')}</Text>
            </View>
          </View>
        </Blk>

        <Blk title={t('pfx.achievements')}>
          <View style={s.aphs}>
            {HITOS.map(h => {
              const ok = h.days <= n;
              return (
                <View key={h.days} style={[s.aph, { backgroundColor: v.surface, borderColor: ok ? ORANGE : v.border }]}>
                  <Text style={[s.aphE, !ok && s.aphOff]}>{h.emoji}</Text>
                  <Text style={[s.aphB, { color: ok ? v.t1 : v.t2 }]}>{t(`pfx.${h.key}`)}</Text>
                  <Text style={[s.aphS, { color: v.t3 }]}>{nDays(h.days)}</Text>
                  {ok && (
                    <View style={[s.aphOk, { backgroundColor: v.emerald }]}>
                      <Text style={[s.aphOkT, { color: v.bg }]}>✓</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </Blk>

        <View style={[s.pc, { backgroundColor: v.card, borderColor: v.border }]}>
          <View style={s.swr}>
            <Text style={s.nic}>🔔</Text>
            <View style={s.swrTx}>
              <Text style={[s.swrB, { color: v.t1 }]}>{t('pfx.remind')}</Text>
              <Text style={[s.swrS, { color: v.t3 }]}>{t('pfx.remindSub')}</Text>
            </View>
            <Switch
              value={streakNotifyEnabled}
              onChange={on => {
                haptics.selection();
                setStreakNotify(on);
              }}
              accessibilityLabel={t('pfx.remind')}
            />
          </View>
        </View>

        <Blk title={t('pfx.how')}>
          {(['1', '2', '3'] as const).map((k, i) => (
            <Text key={k} style={[s.howP, { color: v.t2 }, i === 2 && { marginBottom: 0 }]}>
              <Text style={{ fontWeight: '700', color: v.t1 }}>{t(`pfx.how${k}b`)}</Text>
              {t(`pfx.how${k}`)}
            </Text>
          ))}
        </Blk>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flex: 1 },

  apsh: { alignItems: 'center', gap: 2, paddingTop: 22, paddingHorizontal: 16, paddingBottom: 20, borderRadius: 20, overflow: 'hidden' },
  apshFl: { fontSize: 34, lineHeight: 40, marginTop: -3, marginBottom: -3 },
  apshN: { lineHeight: 68, letterSpacing: -1 },
  apshL: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  apshEm: { marginTop: 10, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14 },
  apshEmT: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },

  apnx: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  apnxE: { fontSize: 28, lineHeight: lh(28) },
  apnxTx: { flex: 1, minWidth: 0 },
  apnxB: { fontSize: 15, fontWeight: '800', lineHeight: lh(15) },
  apnxS: { fontSize: 12, lineHeight: lh(12) },
  pc2: { fontSize: 16, fontWeight: '800', lineHeight: lh(16) },
  apbar: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 10 },
  apbarI: { height: '100%', borderRadius: 4, backgroundColor: ORANGE },
  apbl: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 },
  apblT: { fontSize: 11, lineHeight: lh(11) },

  cal: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 5 },
  calH: { marginBottom: 2 },
  calHd: { width: 34, height: 18, alignItems: 'center', justifyContent: 'center' },
  calHdT: { fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5) },
  calD: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  calT: { fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
  // `.hoy`: aro de 2 a 1 del círculo (outline con offset).
  hoy: { position: 'absolute', top: -3, left: -3, right: -3, bottom: -3, borderRadius: 20, borderWidth: 2 },
  calM: {
    position: 'absolute',
    top: -9,
    left: -10,
    right: -10,
    textAlign: 'center',
    fontSize: 8.5,
    fontWeight: '800',
    lineHeight: lh(8.5),
    letterSpacing: 0.34,
    textTransform: 'uppercase',
  },
  lg: { flexDirection: 'row', gap: 12, marginTop: 12 },
  lgI: { flexDirection: 'row', alignItems: 'center' },
  lgT: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  // `.lg i`: 8×8 con esquinas de 2.
  dot: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },

  aphs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  aph: {
    width: '31.6%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 2,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 6,
  },
  aphE: { fontSize: 24, lineHeight: 26.4 },
  // `filter: grayscale(1)`: solo Android lo dibuja; en iPhone queda la opacidad.
  aphOff: { opacity: 0.45, filter: [{ grayscale: 1 }] },
  aphB: { fontSize: 11.5, fontWeight: '700', lineHeight: 13.8, textAlign: 'center' },
  aphS: { fontSize: 10.5, lineHeight: lh(10.5) },
  aphOk: { position: 'absolute', top: 6, right: 6, width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  aphOkT: { fontSize: 10, fontWeight: '900', lineHeight: 12 },

  pc: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  swr: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 14 },
  nic: { width: 28, textAlign: 'center', fontSize: 17, lineHeight: lh(17) },
  swrTx: { flex: 1, minWidth: 0 },
  swrB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  swrS: { fontSize: 11.5, lineHeight: 15.525 },

  howP: { fontSize: 13, lineHeight: lh(13), marginBottom: 6 },
});
