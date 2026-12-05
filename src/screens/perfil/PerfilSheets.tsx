// Hojas del Perfil (ap.js: `sheet()`): Idioma, Sobre Analistas, ¿Cerrar sesión?
// y Eliminar mi cuenta. Más las de Política de privacidad y Términos, que el
// prototipo deja como «abre la política» y la app ya tiene con su texto legal.
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text, TextInput } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { PrivacyPolicyBody } from '../../components/PrivacyPolicyBody';
import { TermsOfServiceBody } from '../../components/TermsOfServiceBody';
import { Cta, Sheet, SheetText, TickIcon } from './parts';

const IOS = Platform.OS === 'ios';

export const LANGS = [
  { id: 'es', flag: '🇲🇽', name: 'Español' },
  { id: 'en', flag: '🇺🇸', name: 'English' },
  { id: 'pt', flag: '🇧🇷', name: 'Português' },
  { id: 'fr', flag: '🇫🇷', name: 'Français' },
  { id: 'de', flag: '🇩🇪', name: 'Deutsch' },
  { id: 'it', flag: '🇮🇹', name: 'Italiano' },
  { id: 'tr', flag: '🇹🇷', name: 'Türkçe' },
];

export const LEGAL_PRIVACY_URL = 'https://somosanalistas.com/politica-privacidad/';
export const LEGAL_TERMS_URL = 'https://somosanalistas.com/terminos-y-condiciones/';

/** Redes de Analistas (cuentas que dio el dueño, 6-dic-2026). Facebook toma el lugar de X del prototipo. */
const SOCIAL = [
  { abbr: 'FB', name: 'Facebook', url: 'https://www.facebook.com/SomosAnalistas' },
  { abbr: 'IG', name: 'Instagram', url: 'https://www.instagram.com/somosanalistas' },
  { abbr: 'TT', name: 'TikTok', url: 'https://www.tiktok.com/@somosanalistas' },
  { abbr: 'YT', name: 'YouTube', url: 'https://youtube.com/analistas' },
];

// ── Idioma ────────────────────────────────────────────────────────────────────

export function LangSheet({ visible, onClose, current, onPick }: { visible: boolean; onClose: () => void; current: string; onPick: (id: string) => void }) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('pfx.language')}>
      <View accessibilityRole="radiogroup">
        {LANGS.map(l => {
          const on = l.id === current;
          return (
            <Pressable
              key={l.id}
              onPress={() => onPick(l.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [s.mi, { borderBottomColor: v.sheet.hairline }, pressed && { opacity: 0.7 }]}
            >
              <View style={[s.miE, { backgroundColor: on ? v.emeraldDim : IOS ? v.sheet.hairline : v.elev }]}>
                <Text style={s.miEmoji}>{l.flag}</Text>
              </View>
              <Text numberOfLines={1} style={[s.miB, { color: v.t1 }]}>{l.name}</Text>
              {on && <TickIcon size={18} color={v.emerald} width={3} />}
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

// ── Sobre Analistas ───────────────────────────────────────────────────────────

export function AboutSheet({ visible, onClose, version, site, onSite }: { visible: boolean; onClose: () => void; version: string; site: string; onSite: () => void }) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('pfx.about')}>
      <SheetText>{t('pfx.aboutBody')}</SheetText>
      {/* `.apso`: cuatro botones iguales, siglas grandes y el nombre debajo. */}
      <View style={s.so}>
        {SOCIAL.map(n => (
          <Pressable
            key={n.abbr}
            onPress={() => Linking.openURL(n.url).catch(() => {})}
            accessibilityRole="link"
            accessibilityLabel={t('pfx.openSocial', { name: n.name })}
            style={({ pressed }) => [s.soB, { backgroundColor: v.surface }, pressed && { opacity: 0.7 }]}
          >
            <Text allowFontScaling={false} style={[s.soA, { color: v.t1 }]}>{n.abbr}</Text>
            <Text allowFontScaling={false} numberOfLines={1} style={[s.soN, { color: v.t3 }]}>{n.name}</Text>
          </Pressable>
        ))}
      </View>
      <View style={[s.kvs, { borderTopColor: v.border2 }]}>
        <View style={[s.kv, { paddingTop: 0 }]}>
          <Text style={[s.kvT, { color: v.t3 }]}>{t('pfx.version')}</Text>
          <Text style={[s.kvT, s.kvB, { color: v.t1 }]}>{version}</Text>
        </View>
        <Pressable onPress={onSite} accessibilityRole="link" style={[s.kv, { paddingBottom: 0, borderTopWidth: 1, borderTopColor: v.border2 }]}>
          <Text style={[s.kvT, { color: v.t3 }]}>{t('pfx.site')}</Text>
          <Text style={[s.kvT, s.kvB, { color: v.t1 }]}>{site}</Text>
        </Pressable>
      </View>
      <Text style={[s.cap, { color: v.t3 }]}>{t('pfx.notAffiliated')}</Text>
    </Sheet>
  );
}

// ── ¿Cerrar sesión? ───────────────────────────────────────────────────────────

export function LogoutSheet({ visible, onClose, onConfirm }: { visible: boolean; onClose: () => void; onConfirm: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('pfx.outTitle')}>
      <SheetText>{t('pfx.outBody')}</SheetText>
      <Cta label={t('pfx.outYes')} onPress={onConfirm} />
      <Cta label={t('pfx.cancel')} kind="ghost" onPress={onClose} style={s.ghost} />
    </Sheet>
  );
}

// ── Eliminar mi cuenta ────────────────────────────────────────────────────────
// La nota del prototipo («para confirmar, en la app se pide escribir la palabra
// ELIMINAR») es aquí el campo donde se escribe; el botón rojo se enciende
// cuando la palabra está completa.

export function DeleteSheet({ visible, onClose, onConfirm, busy }: { visible: boolean; onClose: () => void; onConfirm: () => void; busy: boolean }) {
  const v = useV2();
  const { t } = useTranslation();
  const word = t('profile.deleteAccountConfirmWord');
  const [typed, setTyped] = useState('');
  useEffect(() => {
    if (visible) setTyped('');
  }, [visible]);
  const ok = typed.trim().toUpperCase() === word.toUpperCase();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('pfx.deleteAccount')}>
      <SheetText>
        <Text style={{ fontWeight: '700', color: v.t1 }}>{t('pfx.delStrong')}</Text> {t('pfx.delBody')}
      </SheetText>
      <TextInput
        value={typed}
        onChangeText={setTyped}
        placeholder={t('pfx.delType', { word })}
        placeholderTextColor={v.t3}
        autoCapitalize="characters"
        autoCorrect={false}
        editable={!busy}
        accessibilityLabel={t('pfx.delType', { word })}
        style={[s.note, { backgroundColor: v.surface, borderColor: v.border, color: v.t1 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
      />
      <Cta label={busy ? t('profile.deleteAccountInProgress') : t('pfx.deleteAccount')} kind="danger" onPress={onConfirm} disabled={!ok} busy={busy} />
      <Cta label={t('pfx.delKeep')} kind="ghost" onPress={onClose} style={s.ghost} />
    </Sheet>
  );
}

// ── Política de privacidad y Términos ─────────────────────────────────────────
// El texto legal de la app (el mismo de siempre), en una hoja que se desplaza.

export function LegalSheet({ kind, onClose }: { kind: 'privacy' | 'terms' | null; onClose: () => void }) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const [shown, setShown] = useState<'privacy' | 'terms'>('privacy');
  useEffect(() => {
    if (kind) setShown(kind);
  }, [kind]);
  const privacy = shown === 'privacy';
  return (
    <Sheet visible={!!kind} onClose={onClose} title={t(privacy ? 'pfx.privacy' : 'pfx.terms')} scroll>
      <Text style={[s.cap, { color: v.t3, marginTop: 0, marginBottom: 12 }]}>{t('profile.legalLastUpdated')}</Text>
      {i18n.language !== 'es' && (
        <View style={[s.legalNote, { backgroundColor: v.surface, borderColor: v.border }]}>
          <Text style={[s.legalNoteT, { color: v.t2 }]}>🇲🇽 {t('profile.legalSpanishNotice')}</Text>
        </View>
      )}
      {privacy ? <PrivacyPolicyBody /> : <TermsOfServiceBody />}
      <Pressable
        onPress={() => Linking.openURL(privacy ? LEGAL_PRIVACY_URL : LEGAL_TERMS_URL)}
        accessibilityRole="link"
        style={[s.legalLink, { borderTopColor: v.border2 }]}
      >
        <Text style={[s.legalLinkT, { color: v.accent }]}>{t('profile.legalViewFullOnline')}</Text>
      </Pressable>
    </Sheet>
  );
}

const s = StyleSheet.create({
  mi: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 2, borderBottomWidth: 1 },
  miE: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  miEmoji: { fontSize: 17, lineHeight: lh(17) },
  miB: { flex: 1, minWidth: 0, fontSize: 14.5, fontWeight: '700', lineHeight: lh(14.5) },

  so: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  soB: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 12 },
  soA: { fontSize: 15, fontWeight: '800', lineHeight: lh(15) },
  soN: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  kvs: { marginTop: 0, borderTopWidth: 1, paddingTop: 8 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
  kvT: { fontSize: 13, lineHeight: lh(13) },
  kvB: { fontWeight: '600', textAlign: 'right', flexShrink: 1 },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 6 },

  note: {
    position: 'relative',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 11,
    fontSize: 11.5,
    minHeight: 36.7,
  },
  ghost: { marginTop: 8 },

  legalNote: { borderRadius: 10, padding: 12, marginBottom: 16, borderWidth: 1 },
  legalNoteT: { fontSize: 12, lineHeight: 17 },
  legalLink: { marginTop: 12, paddingVertical: 12, borderTopWidth: 1 },
  legalLinkT: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
});
