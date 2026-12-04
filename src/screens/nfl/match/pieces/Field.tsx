// El campo con la ofensiva de un equipo contra la defensiva del otro
// (`field()` y `.court2.gf` del prototipo): pasto a rayas, yardas, la línea de
// golpeo al centro, la defensiva arriba y la ofensiva abajo. Cada jugador es un
// punto del color de su equipo con su foto o iniciales, su cifra (yardas o
// tacleadas) y un «?» si está en duda; la línea ofensiva va como cinco
// círculos sin nombre. Arriba, el selector «Ataca …»; debajo, el pie y el
// botón para compartirlo como imagen.
import React, { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { BlkTitle } from '../../../../ui/v2/Blk';
import { ShareIcon } from '../../../../ui/v2/icons';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import { nflLum } from '../../../../config/nflTeamColors';
import { ShareBanner } from '../../../match/alin/ShareBanner';
import type { NflTeamRef } from '../../../../services/nfl/types';
import { initials, lastName, type NflPlayerInfo } from '../model';

let ViewShot: any = null;
let Sharing: any = null;
try { ViewShot = require('react-native-view-shot').default; } catch {}
try { Sharing = require('expo-sharing'); } catch {}

export interface FieldDot {
  id: string;
  /** Posición en % del campo. */
  x: number;
  y: number;
  /** Cifra de la etiqueta (`null` = sin etiqueta). */
  value: number | null;
  /** La mejor de su grupo: etiqueta verde. */
  mx: boolean;
  role: string;
  doubt: boolean;
  att: boolean;
}

/** Repartidos entre dos márgenes (`spread()`). */
export const spread = (n: number, lo: number, hi: number) =>
  Array.from({ length: n }, (_, k) => (n === 1 ? (lo + hi) / 2 : lo + ((hi - lo) * k) / (n - 1)));

/** Pasto: verde en claro, gris en oscuro (`--gf-*`). */
const fieldColors = (isDark: boolean) =>
  isDark ? { a: '#1a1a1a', b: '#2d2d2d', edge: 'rgba(255,255,255,0.07)' } : { a: '#3f8a52', b: '#38804b', edge: 'rgba(0,0,0,0.1)' };

/** Selector chico (`.tseg.sm`) con el escudo de cada equipo. */
export function SegSm<K extends string>({ options, value, onChange }: { options: { key: K; label: string; logo: string }[]; value: K; onChange: (k: K) => void }) {
  const v = useV2();
  return (
    <View style={[s.seg, { backgroundColor: v.surface }]} accessibilityRole="tablist">
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[s.segBtn, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}
          >
            <TeamLogo logo={o.logo} size={18} />
            <Text numberOfLines={1} style={[s.segText, { color: on ? v.t1 : v.t3 }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field({
  title,
  caption,
  seg,
  att,
  def,
  colAtt,
  colDef,
  dots,
  info,
  onPlayer,
}: {
  title: string;
  caption: string;
  seg: React.ReactNode;
  att: NflTeamRef;
  def: NflTeamRef;
  /** Color puro de cada equipo. */
  colAtt: string;
  colDef: string;
  dots: FieldDot[];
  info: (id: string) => NflPlayerInfo;
  onPlayer: (id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const c = fieldColors(v.isDark);
  const [capturing, setCapturing] = useState(false);
  const shotRef = useRef<any>(null);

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

  const lines: React.ReactNode[] = [];
  for (let n = 0; n <= 8; n++) lines.push(<Line key={`y${n}`} x1={0} x2={533} y1={n * 100} y2={n * 100} />);
  for (let n = 0; n < 40; n++) {
    if (!(n % 5)) continue;
    const yy = n * 20;
    for (const [a, b] of [[0, 12], [521, 533], [188, 198], [335, 345]]) lines.push(<Line key={`h${n}-${a}`} x1={a} x2={b} y1={yy} y2={yy} />);
  }
  const nums = ([[100, 20], [200, 30], [300, 40], [500, 50], [600, 40], [700, 30]] as const).flatMap(([yy, n]) => [
    <SvgText key={`l${yy}`} x={46} y={yy} transform={`rotate(90 46 ${yy})`}>{n}</SvgText>,
    <SvgText key={`r${yy}`} x={487} y={yy} transform={`rotate(-90 487 ${yy})`}>{n}</SvgText>,
  ]);

  const dot = (d: FieldDot) => {
    const p = info(d.id);
    const col = d.att ? colAtt : colDef;
    const tt = nflLum(col) > 0.62 ? '#111827' : '#fff';
    return (
      <Pressable
        key={`${d.att ? 'a' : 'd'}${d.id}`}
        onPress={() => onPlayer(d.id)}
        accessibilityRole="button"
        accessibilityLabel={p.name}
        style={[s.pl, { left: `${d.x}%`, top: `${d.y}%` }]}
      >
        <View style={[s.dot, { backgroundColor: col }]}>
          <View style={s.face}>
            <Text allowFontScaling={false} style={[s.ini, { color: tt }]}>{initials(p.name)}</Text>
            {!!p.photo && <Image source={{ uri: p.photo }} style={StyleSheet.absoluteFill} contentFit="cover" />}
          </View>
          {d.value != null && (
            <View style={[s.bdg, d.mx && { backgroundColor: v.brand }]}>
              <Text allowFontScaling={false} style={[s.bdgText, d.mx && { color: v.onBrand }]}>{d.value}</Text>
            </View>
          )}
          {d.doubt && (
            <View style={s.qm}>
              <Text allowFontScaling={false} style={s.qmText}>?</Text>
            </View>
          )}
        </View>
        <View style={s.lb}>
          <Text allowFontScaling={false} numberOfLines={1} style={s.lbName}>{lastName(p.name)}</Text>
          <Text allowFontScaling={false} numberOfLines={1} style={s.lbSub}>{`${d.role}${p.number != null ? ` · ${p.number}` : ''}`}</Text>
        </View>
      </Pressable>
    );
  };

  const field = (
    <View collapsable={false} style={capturing && s.shot}>
      {capturing && <ShareBanner />}
      <View style={[s.field, { backgroundColor: c.a, boxShadow: `0px 0px 0px 3px ${c.edge}` }]}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 533 800" preserveAspectRatio="none">
          {Array.from({ length: 8 }, (_, n) => (
            <Rect key={n} x={0} y={n * 100} width={533} height={100} fill={n % 2 ? c.b : c.a} />
          ))}
          <G fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={2.5}>{lines}</G>
          <G fill="rgba(255,255,255,0.4)" fontSize={36} fontWeight="800" textAnchor="middle">{nums}</G>
          <Line x1={0} x2={533} y1={400} y2={400} stroke="#7cc0ff" strokeWidth={5} opacity={0.9} />
        </Svg>
        <View style={[s.ctag, { top: 10 }]}>
          <TeamLogo logo={def.logo} size={18} />
          <Text allowFontScaling={false} style={s.ctagText}>{def.code}</Text>
        </View>
        <View style={[s.ctag, { bottom: 10 }]}>
          <TeamLogo logo={att.logo} size={18} />
          <Text allowFontScaling={false} style={s.ctagText}>{att.code}</Text>
        </View>
        <Text allowFontScaling={false} style={[s.nfoll, { top: '60.8%' }]}>{t('nflm.offLine')}</Text>
        {['T', 'G', 'C', 'G', 'T'].map((l, k) => (
          <View key={k} style={[s.nfol, { left: `${36 + k * 7}%`, top: '56%' }]}>
            <Text allowFontScaling={false} style={s.nfolText}>{t(`nflm.ol.${l}`)}</Text>
          </View>
        ))}
        {dots.map(dot)}
      </View>
      {capturing && <ShareBanner />}
    </View>
  );
  const canShare = !!(ViewShot && Sharing);

  return (
    <View style={[s.blk, { backgroundColor: v.card }]}>
      <BlkTitle style={s.h3}>{title}</BlkTitle>
      {seg}
      {canShare ? <ViewShot ref={shotRef} options={{ format: 'png', quality: 1.0 }}>{field}</ViewShot> : field}
      <Text style={[s.cap, { color: v.t3 }]}>{caption}</Text>
      {canShare && (
        <Pressable onPress={share} accessibilityRole="button" style={[s.share, { backgroundColor: v.brand }]}>
          <ShareIcon size={16} color={v.onBrand} />
          <Text style={[s.shareText, { color: v.onBrand }]}>{t('nflm.share')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const SHADOW = '0px 1px 3px rgba(0,0,0,0.95), 0px 0px 2px rgba(0,0,0,0.6)';

const s = StyleSheet.create({
  blk: { borderRadius: 14, paddingTop: 14, paddingHorizontal: 10, paddingBottom: 12 },
  h3: { paddingHorizontal: 4, marginBottom: 10 },
  seg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12, marginHorizontal: 4, marginBottom: 10 },
  segBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 8, paddingHorizontal: 4, borderRadius: 9 },
  segText: { fontSize: 12, fontWeight: '700', lineHeight: lh(12), flexShrink: 1 },
  field: { position: 'relative', aspectRatio: 533 / 800, borderRadius: 16, overflow: 'hidden' },
  shot: { borderRadius: 12, overflow: 'hidden' },
  ctag: {
    position: 'absolute', left: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 10, paddingTop: 4, paddingRight: 9, paddingBottom: 4, paddingLeft: 5,
  },
  ctagText: { color: '#fff', fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.42 },
  nfol: {
    position: 'absolute', width: 23, height: 23, marginLeft: -11.5, marginTop: -11.5, borderRadius: 11.5,
    backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.75)',
    alignItems: 'center', justifyContent: 'center',
  },
  nfolText: { color: '#fff', fontSize: 9.5, fontWeight: '800', lineHeight: 12 },
  nfoll: {
    position: 'absolute', left: 0, right: 0, marginTop: -6, textAlign: 'center', color: 'rgba(255,255,255,0.85)',
    fontSize: 8.5, fontWeight: '700', lineHeight: 12, letterSpacing: 0.51, textTransform: 'uppercase',
  },
  pl: { position: 'absolute', width: 70, marginLeft: -35, marginTop: -19, alignItems: 'center' },
  dot: {
    width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center', justifyContent: 'center', boxShadow: '0px 3px 8px rgba(0,0,0,0.45)',
  },
  face: { width: 34, height: 34, borderRadius: 17, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  ini: { fontSize: 11.5, fontWeight: '900', lineHeight: lh(11.5), letterSpacing: 0.23 },
  bdg: {
    position: 'absolute', top: -9, right: -17, minWidth: 24, height: 17, paddingHorizontal: 5, borderRadius: 10,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 1px 4px rgba(0,0,0,0.45)',
  },
  bdgText: { color: '#111827', fontSize: 10, fontWeight: '900', lineHeight: 17, fontVariant: ['tabular-nums'] },
  qm: {
    position: 'absolute', top: -9, left: -12, width: 17, height: 17, borderRadius: 8.5, backgroundColor: '#f59e0b',
    alignItems: 'center', justifyContent: 'center', boxShadow: '0px 1px 4px rgba(0,0,0,0.45)',
  },
  qmText: { color: '#111827', fontSize: 11, fontWeight: '900', lineHeight: 17 },
  lb: {
    marginTop: 3, maxWidth: '100%', alignItems: 'center', backgroundColor: 'rgba(12,14,20,0.52)', borderRadius: 7,
    paddingTop: 1, paddingHorizontal: 5, paddingBottom: 2,
  },
  lbName: { color: '#fff', fontSize: 10, fontWeight: '800', lineHeight: lh(10), textShadow: SHADOW } as any,
  lbSub: { color: 'rgba(255,255,255,0.92)', fontSize: 8.5, fontWeight: '700', lineHeight: lh(8.5), textShadow: SHADOW } as any,
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8, paddingHorizontal: 4 },
  share: {
    alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 12, marginBottom: 2, borderRadius: 24, paddingVertical: 11, paddingHorizontal: 26,
  },
  shareText: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
});
