// Hoja «En este partido» del prototipo (`sheet('pl-…')` de `fb.js`): se abre al
// tocar la Figura del partido o a un jugador de la alineación. Arriba quién es
// (dorsal o iniciales, nombre, equipo y posición) con su calificación; luego
// cuatro cifras, unos renglones con el detalle y el botón a su perfil. Es la
// misma hoja de vidrio que «Cambiar de deporte» (`.sheet`).
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { Glass } from '../../../ui/v2/Glass';
import { Kv, Note } from '../../../ui/v2/Blk';
import { CaraJugador } from '../../../ui/v2/CaraJugador';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { TEAM_KIT_COLORS } from '../../../config/teamKitColors';
import { DEFAULT_AWAY, DEFAULT_HOME, teamColor } from '../../../utils/teamColors';
import { alphaColor, mixColor } from '../../match/resumen/calc';
import { RatingChip } from '../../match/resumen/Bits';
import type { SheetPlayer } from './logic';

const IOS = Platform.OS === 'ios';

/** Iniciales: la primera letra de las dos primeras palabras. */
const initials = (n: string) =>
  n.replace(/[^\p{L} ]/gu, '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

export function PlayerMatchSheet({
  player,
  onClose,
  onOpenProfile,
}: {
  /** El jugador a mostrar; `null` cierra la hoja. */
  player: SheetPlayer | null;
  onClose: () => void;
  /** «Ver su perfil ›». */
  onOpenProfile: (p: SheetPlayer) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const open = !!player;

  // Se queda con el último jugador mientras baja, para no vaciarse al cerrar.
  const [shown, setShown] = useState<SheetPlayer | null>(player);
  const [mounted, setMounted] = useState(open);
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (player) { setShown(player); setMounted(true); }
    Animated.timing(anim, {
      toValue: open ? 1 : 0,
      duration: open ? 320 : 220,
      easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !open) setMounted(false);
    });
  }, [open, player, anim]);

  if (!mounted || !shown) return null;
  const p = shown;
  const st = p.stats;
  const played = !!st && p.finished && st.rating > 0;
  const gk = p.pos === 'G';
  const tc = TEAM_KIT_COLORS[Number(p.team.id)]?.[0] ?? teamColor(p.team.shortName) ?? (p.side === 'home' ? DEFAULT_HOME : DEFAULT_AWAY);
  const n = (x: number | undefined) => (x == null ? '—' : String(x));

  // Las cuatro cifras del prototipo. Del portero no llegan sus pases por partido.
  const tiles: Array<[string, string]> = !st ? [] : [
    [st.minutes != null ? `${st.minutes}'` : '—', t('px.sheet.minutes')],
    gk ? [n(st.saves), t('px.sheet.saves')] : [n(st.goals ?? 0), t('px.sheet.goals')],
    gk ? ['—', t('px.sheet.passes')] : [n(st.assists ?? 0), t('px.sheet.assists')],
    gk ? [n(st.duelsWon), t('px.sheet.duels')] : [n(st.shots), t('px.sheet.shots')],
  ];
  // Renglones del detalle: solo los que tienen dato (remates al arco, pases, entradas,
  // regates y faltas no se guardan por jugador).
  const kvs: Array<[string, string]> = [];
  if (st?.duelsWon != null) kvs.push([t('px.sheet.duelsWon'), String(st.duelsWon)]);

  const close = (
    <Pressable onPress={onClose} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('common.close')}>
      <Glass radius={18} shadow="0px 2px 10px rgba(0,0,0,0.22)" androidColor="transparent" style={s.close}>
        <Text style={[s.closeText, { color: IOS ? v.t1 : v.t2 }]}>✕</Text>
      </Glass>
    </Pressable>
  );

  const body = (
    <>
      <View
        style={[
          IOS ? s.grab : s.grabAndroid,
          { backgroundColor: IOS ? (v.isDark ? 'rgba(255,255,255,0.3)' : 'rgba(17,17,17,0.3)') : v.t3 },
        ]}
      />
      <View style={s.head}>
        <Text style={[IOS ? s.title : s.titleAndroid, { color: v.t1 }]}>{t(played ? 'px.sheet.title' : 'px.sheet.player')}</Text>
        {close}
      </View>

      {/* Quién es (`.fbps`) */}
      <View style={s.ps}>
        <View style={s.pf}>
          <CaraJugador uri={p.imageUrl} size={52} />
          {p.number != null && (
            <View style={[s.pfNum, { backgroundColor: v.t1, boxShadow: `0px 0px 0px 2px ${v.surface}` }]}>
              <Text allowFontScaling={false} style={[s.pfNumText, { color: v.bg }]}>{p.number}</Text>
            </View>
          )}
        </View>
        <View style={s.tx}>
          <Text numberOfLines={1} style={[s.name, { color: v.t1 }]}>{p.name}</Text>
          <View style={s.sub}>
            <TeamLogo logo={p.team.logo} size={15} />
            <Text numberOfLines={1} style={[s.subText, { color: v.t3 }]}>
              {p.team.name}{p.pos ? ` · ${t(`px.pos.${p.pos}`)}` : ''}
            </Text>
          </View>
        </View>
        {played && <RatingChip value={st!.rating} big />}
      </View>

      {played ? (
        <>
          <View style={s.tiles}>
            {tiles.map(([val, label], i) => (
              <View key={i} style={[s.tile, { backgroundColor: v.surface, borderColor: v.border }]}>
                <Text allowFontScaling={false} style={[scoreFont(15, '800'), s.tileNum, { color: v.t1 }]}>{val}</Text>
                <Text numberOfLines={1} style={[s.tileLabel, { color: v.t3 }]}>{label}</Text>
              </View>
            ))}
          </View>
          {kvs.length > 0 && (
            <View style={[s.kvs, { borderTopColor: v.border2 }]}>
              {kvs.map(([l, val], i) => (
                <Kv key={l} label={l} value={val} first={i === 0} last={i === kvs.length - 1} />
              ))}
            </View>
          )}
        </>
      ) : (
        // Su margen de 10 se funde con el de 12 de `.fbps`: no suma nada.
        <Note>{t(p.finished ? 'px.sheet.notPlayed' : 'px.sheet.notYet')}</Note>
      )}

      {p.id > 0 ? (
        <Pressable
          onPress={() => onOpenProfile(p)}
          accessibilityRole="button"
          style={({ pressed }) => [s.cta, { backgroundColor: v.surface, opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={[s.ctaText, { color: v.t1 }]}>{t('px.sheet.viewProfile')}</Text>
        </Pressable>
      ) : played ? (
        <Text style={[s.cap, { color: v.t3 }]}>{t('px.sheet.cap')}</Text>
      ) : null}
    </>
  );

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [520, 0] });

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: anim }]}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: IOS ? v.scrim : 'rgba(0,0,0,0.32)' }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
      </Animated.View>
      <Animated.View style={[IOS ? s.pos : s.posAndroid, { transform: [{ translateY }] }]} pointerEvents="box-none">
        {IOS ? (
          <Glass variant="sheet" radius={32} style={s.sheet}>
            {body}
          </Glass>
        ) : (
          <View style={[s.sheetAndroid, { backgroundColor: v.isDark ? v.card : '#f4f4f4', paddingBottom: 34 + insets.bottom }]}>
            {body}
          </View>
        )}
      </Animated.View>
    </Modal>
  );
}

const s = StyleSheet.create({
  pos: { position: 'absolute', left: 8, right: 8, bottom: 8 },
  sheet: { paddingTop: 8, paddingHorizontal: 16, paddingBottom: 26 },
  grab: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, marginBottom: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  title: { fontSize: 16, fontWeight: '800', lineHeight: lh(16), letterSpacing: -0.16 },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 14, lineHeight: lh(14) },

  // Quién es (`.fbps`)
  ps: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  pf: { position: 'relative', flexShrink: 0 },
  pfNum: { position: 'absolute', right: -5, bottom: -3, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  pfNumText: { fontSize: 11.5, fontWeight: '800', lineHeight: 14, fontVariant: ['tabular-nums'] },
  av: { width: 46, height: 46, borderRadius: 23, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  avText: { fontSize: 15, fontWeight: '800', lineHeight: lh(15) },
  tx: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 17, fontWeight: '800', lineHeight: lh(17) },
  sub: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  subText: { fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5), flexShrink: 1 },

  // Cuatro cifras (`.sheet .tiles.c4`): 10/4 de relleno, cifra de 15 y rótulo de 10 asentado en un renglón de 20.3.
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 4, alignItems: 'center' },
  tileNum: { lineHeight: lh(15), textAlign: 'center' },
  tileLabel: { fontSize: 10, fontWeight: '600', lineHeight: 17.3, marginTop: 3, textAlign: 'center' },

  // Detalle (`.kvs`)
  kvs: { marginTop: 12, borderTopWidth: 1, paddingTop: 8 },
  cta: { marginTop: 10, borderRadius: 12, padding: 12, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 6 },

  // Android · Material 3
  posAndroid: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheetAndroid: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16 },
  grabAndroid: { alignSelf: 'center', width: 32, height: 4, borderRadius: 2, marginTop: 14, marginBottom: 12 },
  titleAndroid: { fontSize: 18, fontWeight: '600', lineHeight: lh(18) },
});
