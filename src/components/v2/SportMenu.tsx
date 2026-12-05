// Menú «Cambiar de deporte» que se abre desde el título del encabezado, igual
// al del prototipo (`.menu`): en iPhone un panel de vidrio con esquinas de 26;
// en Android un menú de Material 3 con esquinas de 16.
import React from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { Glass } from '../../ui/v2/Glass';
import { CheckIcon, SportIcon, type SportId } from '../../ui/v2/icons';
import { SPORTS } from '../../config/sports';
import { SPORT_HEADER_HEIGHT } from './SportHeader';
import { useSportStatus } from '../../navigation/sportSheet';
import { setCurrentSport } from '../../navigation/currentSport';

const IOS = Platform.OS === 'ios';

interface SportRowsProps {
  current: SportId;
  onSelect: (sport: SportId) => void;
  /** En la hoja los renglones van casi a ras de sus bordes (`.spsh .mi`). */
  inSheet?: boolean;
}

/**
 * Los renglones de deportes: los comparten el menú del título y la hoja de la
 * barra. Tocar uno cambia el deporte de la primera pestaña (`currentSport`) y
 * avisa a quien abrió el menú para que se cierre.
 */
export function SportRows({ current, onSelect, inSheet }: SportRowsProps) {
  const v = useV2();
  const { t } = useTranslation();
  const status = useSportStatus();
  return (
    <>
      {SPORTS.map(sp => {
    const on = sp.id === current;
    const st = status?.[sp.id];
    const tile = IOS ? (on ? v.emeraldDim : v.sheet.hairline) : on ? mix(v.brand, v.elev, 0.3) : v.elev;
    const iconColor = IOS ? (on ? v.emerald : v.t2) : on ? v.t1 : v.t2;
    return (
      <Pressable
        key={sp.id}
        disabled={!sp.built}
        onPress={() => {
          setCurrentSport(sp.id, { remember: true });
          onSelect(sp.id);
        }}
        accessibilityRole="menuitem"
        accessibilityState={{ selected: on, disabled: !sp.built }}
        style={[
          IOS ? [s.mi, inSheet && s.miSheet, { borderBottomColor: v.sheet.hairline }] : s.miAndroid,
          !IOS && on && { backgroundColor: mix(v.brand, v.card, v.isDark ? 0.26 : 0.42) },
          !sp.built && s.soon,
        ]}
      >
        <View style={[IOS ? s.tile : s.tileAndroid, { backgroundColor: tile }]}>
          <SportIcon sport={sp.id} size={20} color={iconColor} />
        </View>
        <View style={s.tx}>
          <Text numberOfLines={1} style={[IOS ? s.name : s.nameAndroid, { color: v.t1 }]}>
            {t(`sports.${sp.nameKey}`)}
          </Text>
          {sp.subKey && (
            <Text numberOfLines={1} style={[IOS ? s.sub : s.subAndroid, { color: !IOS && on ? v.t2 : v.t3 }]}>
              {t(`sports.${sp.subKey}`)}
            </Text>
          )}
        </View>
        {!!st?.text && (
          <Text numberOfLines={1} style={[s.rt, { color: st.live ? v.live : IOS ? v.t3 : v.t2 }]}>
            {st.text}
          </Text>
        )}
        {on && <CheckIcon size={18} color={IOS ? v.emerald : v.t1} />}
      </Pressable>
    );
      })}
    </>
  );
}

/** «Elegir qué deportes aparecen aquí», al pie del menú y de la hoja. */
export function SportFoot({ onPress, inSheet }: { onPress: () => void; inSheet?: boolean }) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <Pressable onPress={onPress} style={[IOS ? s.foot : s.footAndroid, inSheet && s.footSheet]} accessibilityRole="button">
      <Text style={[s.footText, !IOS && s.footTextAndroid, { color: v.accent }]}>{t('sports.choose')}</Text>
    </Pressable>
  );
}

interface SportMenuProps {
  visible: boolean;
  current: SportId;
  onSelect: (sport: SportId) => void;
  onChoose: () => void;
  onClose: () => void;
}

export function SportMenu({ visible, current, onSelect, onChoose, onClose }: SportMenuProps) {
  const v = useV2();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  // En el prototipo el menú nace 3 puntos antes de la raya del encabezado.
  const top = insets.top + SPORT_HEADER_HEIGHT - 2;
  const rows = <SportRows current={current} onSelect={onSelect} />;
  const foot = <SportFoot onPress={onChoose} />;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: IOS ? v.scrim : 'rgba(0,0,0,0.32)' }]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('sports.closeMenu')}
      />
      <View style={[s.pos, { top }]} pointerEvents="box-none">
        {IOS ? (
          <Glass variant="sheet" radius={26}>
            <View style={s.clip}>
              {rows}
              {foot}
            </View>
          </Glass>
        ) : (
          <View
            style={[
              s.menuAndroid,
              {
                backgroundColor: v.isDark ? v.card : '#f4f4f4',
                boxShadow: '0px 2px 6px rgba(0,0,0,0.3), 0px 10px 28px rgba(0,0,0,0.28)',
              },
            ]}
          >
            {rows}
            {foot}
          </View>
        )}
      </View>
    </Modal>
  );
}

/** Mezcla dos colores #rrggbb: `ratio` del primero sobre el segundo. */
function mix(a: string, b: string, ratio: number): string {
  const p = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  const c = x.map((n, i) => Math.round(n * ratio + y[i] * (1 - ratio)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

const s = StyleSheet.create({
  pos: { position: 'absolute', left: 12, right: 12 },
  clip: { borderRadius: 26, overflow: 'hidden' },
  mi: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
  },
  miSheet: { paddingHorizontal: 2 },
  soon: { opacity: 0.6 },
  tile: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tx: { flex: 1, minWidth: 0 },
  name: { fontSize: 14.5, fontWeight: '700', lineHeight: lh(14.5) },
  sub: { fontSize: 11.5, lineHeight: lh(11.5) },
  rt: { fontSize: 11.5, fontWeight: '700', lineHeight: lh(11.5) },
  foot: { paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center' },
  footSheet: { paddingBottom: 0 },
  footText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), textAlign: 'center' },

  // Android · Material 3
  menuAndroid: { borderRadius: 16, padding: 8 },
  miAndroid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: 56,
    borderRadius: 16,
  },
  tileAndroid: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  nameAndroid: { fontSize: 15.5, fontWeight: '600', lineHeight: lh(15.5) },
  subAndroid: { fontSize: 12.5, lineHeight: lh(12.5) },
  footAndroid: { paddingTop: 14, paddingBottom: 12, paddingHorizontal: 14, alignItems: 'center' },
  footTextAndroid: { fontWeight: '600', letterSpacing: 0.1 },
});
