// La cancha con los dos quintetos (`court()` y `.court2` del prototipo): duela a
// escala real (50 × 90 pies), las zonas pintadas del color de cada equipo, el
// visitante arriba y el local abajo; cada jugador es un punto con sus iniciales
// y una etiqueta con su cifra. Debajo, el pie y el botón para compartirla como
// imagen.
import React, { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { BlkTitle } from '../../../../ui/v2/Blk';
import { ShareIcon } from '../../../../ui/v2/icons';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import { bkLum } from '../../../../config/bkTeamColors';
import { ShareBanner } from '../../../match/alin/ShareBanner';
import type { BkTeamRef } from '../../../../services/basketball/types';
import { initials } from '../model';

// Compartir como imagen: los módulos son opcionales (si faltan, no hay botón), igual que en fútbol.
let ViewShot: any = null;
let Sharing: any = null;
try { ViewShot = require('react-native-view-shot').default; } catch {}
try { Sharing = require('expo-sharing'); } catch {}

/** Centro, aleros y bases: la mitad de arriba, con el aro arriba. */
const SLOTS: [number, number][] = [[50, 12], [17, 21.5], [83, 21.5], [31, 36.5], [69, 36.5]];

export interface CourtPlayer {
  id: string;
  fullName: string;
  name: string;
  /** Cifra de la etiqueta (`null` = sin etiqueta). */
  value: string | null;
  sub: string;
}

/** Colores de la duela: madera en claro, gris en oscuro (`--ct-*`). */
function courtColors(isDark: boolean) {
  return isDark
    ? { a: '#1a1a1a', b: '#242424', line: 'rgba(255,255,255,0.82)', edge: 'rgba(255,255,255,0.07)' }
    : { a: '#c8935a', b: '#d09d66', line: 'rgba(255,255,255,0.95)', edge: 'rgba(0,0,0,0.1)' };
}

export function Court({
  title,
  caption,
  L,
  R,
  left,
  right,
  colL,
  colR,
  onPlayer,
}: {
  title: string;
  caption: string;
  L: BkTeamRef;
  R: BkTeamRef;
  left: CourtPlayer[];
  right: CourtPlayer[];
  /** Color puro de cada equipo. */
  colL: string;
  colR: string;
  onPlayer: (id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const c = courtColors(v.isDark);
  const [capturing, setCapturing] = useState(false);
  const shotRef = useRef<any>(null);
  const values = [...left, ...right].map(p => Number(p.value) || 0);
  const anyValue = [...left, ...right].some(p => p.value != null);
  const best = anyValue ? Math.max(...values) : -1;

  const share = useCallback(async () => {
    if (!ViewShot || !Sharing || !shotRef.current) return;
    try {
      setCapturing(true);
      await new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      const uri: string = await shotRef.current.capture();
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: title });
      }
    } catch {
      // Sin imagen no hay nada que compartir.
    } finally {
      setCapturing(false);
    }
  }, [title]);

  const end = (col: string) => (
    <>
      <Rect x={170} y={0} width={160} height={190} fill={col} opacity={0.5} />
      <G fill="none" stroke={c.line} strokeWidth={3}>
        <Rect x={170} y={0} width={160} height={190} />
        <Path d="M190 190 a60 60 0 0 0 120 0" />
        <Path d="M190 190 a60 60 0 0 1 120 0" strokeDasharray="10 9" />
        <Path d="M30 0 V142 A237.5 237.5 0 0 0 470 142 V0" />
        <Path d="M210 52 a40 40 0 0 0 80 0" />
        <Line x1={220} x2={280} y1={40} y2={40} strokeWidth={5} />
        <Circle cx={250} cy={52.5} r={8} />
      </G>
    </>
  );

  const half = (list: CourtPlayer[], col: string, flip: boolean) => {
    const tt = bkLum(col) > 0.62 ? '#111827' : '#fff';
    return list.map((p, n) => {
      const [x, y] = SLOTS[n] ?? SLOTS[0];
      const top = flip ? 100 - y : y;
      const mx = p.value != null && (Number(p.value) || 0) === best;
      return (
        <Pressable
          key={p.id}
          onPress={() => onPlayer(p.id)}
          accessibilityRole="button"
          accessibilityLabel={p.fullName}
          style={[s.pl, { left: `${x}%`, top: `${top}%` }]}
        >
          <View style={[s.dot, { backgroundColor: col }]}>
            <Text allowFontScaling={false} style={[s.ini, { color: tt }]}>{initials(p.fullName)}</Text>
            {p.value != null && (
              <View style={[s.bdg, mx && { backgroundColor: v.brand }]}>
                <Text allowFontScaling={false} style={[s.bdgText, mx && { color: v.onBrand }]}>{p.value}</Text>
              </View>
            )}
          </View>
          <View style={s.lb}>
            <Text allowFontScaling={false} numberOfLines={1} style={s.lbName}>{p.name}</Text>
            {!!p.sub && <Text allowFontScaling={false} numberOfLines={1} style={s.lbSub}>{p.sub}</Text>}
          </View>
        </Pressable>
      );
    });
  };

  const court = (
    <View collapsable={false} style={capturing && s.shot}>
      {capturing && <ShareBanner />}
      <View style={[s.court, { backgroundColor: c.a, boxShadow: `0px 0px 0px 3px ${c.edge}` }]}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 500 900" preserveAspectRatio="none">
          {Array.from({ length: 9 }, (_, n) => (
            <Rect key={n} x={0} y={n * 100} width={500} height={100} fill={n % 2 ? c.b : c.a} />
          ))}
          <G>{end(colL)}</G>
          <G transform="translate(0,900) scale(1,-1)">{end(colR)}</G>
          <G fill="none" stroke={c.line} strokeWidth={3}>
            <Rect x={1.5} y={1.5} width={497} height={897} />
            <Line x1={0} x2={500} y1={450} y2={450} />
            <Circle cx={250} cy={450} r={60} />
          </G>
        </Svg>
        <View style={[s.mid, { backgroundColor: c.a }]}><TeamLogo logo={R.logo} size={34} /></View>
        <View style={[s.ctag, { top: 10 }]}>
          <TeamLogo logo={L.logo} size={18} />
          <Text allowFontScaling={false} style={s.ctagText}>{L.code}</Text>
        </View>
        <View style={[s.ctag, { bottom: 10 }]}>
          <TeamLogo logo={R.logo} size={18} />
          <Text allowFontScaling={false} style={s.ctagText}>{R.code}</Text>
        </View>
        {half(left, colL, false)}
        {half(right, colR, true)}
      </View>
      {capturing && <ShareBanner />}
    </View>
  );
  const canShare = !!(ViewShot && Sharing);

  return (
    <View style={[s.blk, { backgroundColor: v.card }]}>
      <BlkTitle style={s.h3}>{title}</BlkTitle>
      {canShare ? <ViewShot ref={shotRef} options={{ format: 'png', quality: 1.0 }}>{court}</ViewShot> : court}
      <Text style={[s.cap, { color: v.t3 }]}>{caption}</Text>
      {canShare && (
        <Pressable onPress={share} accessibilityRole="button" style={[s.share, { backgroundColor: v.brand }]}>
          <ShareIcon size={16} color={v.onBrand} />
          <Text style={[s.shareText, { color: v.onBrand }]}>{t('bkm.share')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const SHADOW = '0px 1px 3px rgba(0,0,0,0.95), 0px 0px 2px rgba(0,0,0,0.6)';

const s = StyleSheet.create({
  blk: { borderRadius: 14, paddingTop: 14, paddingHorizontal: 10, paddingBottom: 12 },
  h3: { paddingHorizontal: 4, marginBottom: 10 },
  court: { position: 'relative', aspectRatio: 500 / 900, borderRadius: 16, overflow: 'hidden' },
  shot: { borderRadius: 12, overflow: 'hidden' },
  mid: {
    position: 'absolute', left: '50%', top: '50%', width: 46, height: 46, marginLeft: -23, marginTop: -23,
    borderRadius: 23, alignItems: 'center', justifyContent: 'center',
  },
  ctag: {
    position: 'absolute', left: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 10, paddingTop: 4, paddingRight: 9, paddingBottom: 4, paddingLeft: 5,
  },
  ctagText: { color: '#fff', fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.42 },
  pl: { position: 'absolute', width: 98, marginLeft: -49, marginTop: -22, alignItems: 'center' },
  dot: {
    width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center', justifyContent: 'center', boxShadow: '0px 3px 8px rgba(0,0,0,0.45)',
  },
  ini: { fontSize: 13, fontWeight: '900', lineHeight: lh(13), letterSpacing: 0.26 },
  bdg: {
    position: 'absolute', top: -10, right: -18, minWidth: 26, height: 19, paddingHorizontal: 5, borderRadius: 10,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 1px 4px rgba(0,0,0,0.45)',
  },
  bdgText: { color: '#111827', fontSize: 11, fontWeight: '900', lineHeight: 19, fontVariant: ['tabular-nums'] },
  lb: {
    marginTop: 4, maxWidth: '100%', alignItems: 'center', backgroundColor: 'rgba(12,14,20,0.52)', borderRadius: 7,
    paddingTop: 2, paddingHorizontal: 6, paddingBottom: 3,
  },
  lbName: { color: '#fff', fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), textShadow: SHADOW } as any,
  lbSub: { color: 'rgba(255,255,255,0.92)', fontSize: 9, fontWeight: '700', lineHeight: lh(9), textShadow: SHADOW } as any,
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8, paddingHorizontal: 4 },
  share: {
    alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 12, marginBottom: 2, borderRadius: 24, paddingVertical: 11, paddingHorizontal: 26,
  },
  shareText: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
});
