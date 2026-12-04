// Encabezado del inicio de un deporte, igual al del prototipo (`.hdr`):
// a la izquierda el ícono y el nombre del deporte con una flecha, que abren el
// menú «Cambiar de deporte»; a la derecha la racha y la campana.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { BellIcon, ChevronDownIcon, SearchIcon, SportIcon, type SportId } from '../../ui/v2/icons';
import { RoundButton } from '../../ui/v2/RoundButton';
import { sportEntry } from '../../config/sports';

interface SportHeaderProps {
  sport: SportId;
  menuOpen: boolean;
  onToggleMenu: () => void;
  streakDays: number;
  onPressStreak: () => void;
  onPressBell: () => void;
  /** Solo donde la búsqueda no vive en la barra inferior (Android, iOS anterior a 26). */
  onPressSearch?: () => void;
}

export function SportHeader({
  sport,
  menuOpen,
  onToggleMenu,
  streakDays,
  onPressStreak,
  onPressBell,
  onPressSearch,
}: SportHeaderProps) {
  const v = useV2();
  const { t } = useTranslation();
  const name = t(`sports.${sportEntry(sport).nameKey}`);

  return (
    <View style={[s.hdr, { backgroundColor: v.bg, borderBottomColor: v.border }]}>
      <Pressable
        onPress={onToggleMenu}
        style={s.title}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`${name}. ${t('sports.changeSport')}`}
        accessibilityState={{ expanded: menuOpen }}
      >
        <View style={[s.chip, { backgroundColor: v.emeraldDim }]}>
          <SportIcon sport={sport} size={19} color={v.emerald} />
        </View>
        <Text numberOfLines={1} style={[s.name, { color: v.t1 }]}>
          {name}
        </Text>
        <View style={[s.chev, menuOpen && s.chevOpen]}>
          <ChevronDownIcon size={16} color={v.t3} />
        </View>
      </Pressable>

      <View style={s.right}>
        <Pressable
          onPress={onPressStreak}
          style={({ pressed }) => [s.streak, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={`${t('streak.title', { defaultValue: 'Racha' })}: ${streakDays}`}
        >
          <Text style={s.streakText}>{streakDays} 🔥</Text>
        </Pressable>
        <RoundButton onPress={onPressBell} accessibilityLabel={t('notifications.title')}>
          {color => <BellIcon size={18} color={color} />}
        </RoundButton>
        {onPressSearch && (
          <RoundButton onPress={onPressSearch} accessibilityLabel={t('search.title', { defaultValue: 'Buscar' })}>
            {color => <SearchIcon size={18} color={color} />}
          </RoundButton>
        )}
      </View>
    </View>
  );
}

/** Alto del encabezado sin contar la raya de abajo: lo usa el menú para colocarse. */
export const SPORT_HEADER_HEIGHT = 8 + 38 + 12;

const s = StyleSheet.create({
  hdr: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    // El prototipo deja 14 arriba porque no dibuja la barra de estado; aquí
    // el encabezado empieza bajo ella y lleva 8, como el resto de las pestañas.
    paddingTop: 8,
    paddingBottom: 12,
    minHeight: SPORT_HEADER_HEIGHT + 1,
    borderBottomWidth: 1,
  },
  title: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 },
  chip: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 18, fontWeight: '800', lineHeight: lh(18), flexShrink: 1 },
  chev: { marginLeft: -4 },
  chevOpen: { transform: [{ rotate: '180deg' }] },
  right: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  streak: { paddingVertical: 5, paddingHorizontal: 8, borderRadius: 12, backgroundColor: 'rgba(255,122,0,0.13)' },
  streakText: { fontSize: 14, fontWeight: '800', lineHeight: lh(14), color: '#ff7a00' },
});
