// Pastilla de la temporada en el encabezado (`.seap` del prototipo): la temporada
// que se está viendo, con su flechita, que abre la hoja de temporadas. Al ver una
// temporada anterior aparece al lado «↩ Actual» (`.seab`).
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { useV2 } from '../../../theme/v2';
import { ChevronDownIcon } from '../../../ui/icons';

type T = (key: string, opts?: Record<string, unknown>) => string;

/** «2024/25» → «Temporada 2024/25»; un torneo con nombre («Apertura 2025») se queda como está. */
export function seasonWord(label: string, t: T): string {
  return /^\d/.test(label) ? t('lx.season', { label }) : label;
}

export function SeasonPill({ label, onPress, onBack }: { label: string; onPress: () => void; onBack?: () => void }) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${t('lx.changeSeason')}`}
        style={[s.seap, { backgroundColor: v.card, boxShadow: `inset 0px 0px 0px 1px ${v.border}` }]}
      >
        <Text numberOfLines={1} style={[s.seapText, { color: v.t1 }]}>{label}</Text>
        <View style={s.chev}><ChevronDownIcon size={14} color={v.t2} /></View>
      </Pressable>
      {!!onBack && (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={t('lx.backToCurrentLabel')}
          style={[s.seab, { backgroundColor: v.isDark ? 'rgba(96,165,250,0.16)' : withAlpha(v.accent, 0.16) }]}
        >
          <Text numberOfLines={1} style={[s.seabText, { color: v.accent }]}>{t('lx.backToCurrent')}</Text>
        </Pressable>
      )}
    </>
  );
}

/** `color-mix(in srgb, color X%, transparent)` del prototipo. */
export function withAlpha(hex: string, alpha: number): string {
  if (!hex.startsWith('#') || hex.length < 7) return hex;
  const n = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${n[0]},${n[1]},${n[2]},${alpha})`;
}

const s = StyleSheet.create({
  seap: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 26, paddingLeft: 10, paddingRight: 6, borderRadius: 13 },
  seapText: { fontSize: 12.5, fontWeight: '700', lineHeight: 18.125 },
  chev: { width: 14, height: 14 },
  seab: { flexDirection: 'row', alignItems: 'center', height: 26, paddingHorizontal: 10, borderRadius: 13 },
  seabText: { fontSize: 12, fontWeight: '700', lineHeight: 17.4 },
});
