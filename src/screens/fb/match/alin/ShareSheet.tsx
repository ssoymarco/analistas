// Hoja «Compartir alineación» (`sh-` de `fb.js`, estilos `.fbshp`, `.fbshh`, `.fbsbar`, `.fbshb`):
// la vista previa de la imagen (liga y fecha, la tarjeta de la cancha y la barra de Analistas,
// sin publicidad) y dos botones: «Guardar en Fotos» y «Compartir».
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Note } from '../../../../ui/Blk';
import { TeamLogo } from '../../../../ui/TeamLogo';
import { ShareIcon } from '../../../../ui/icons';
import { lh, useV2 } from '../../../../theme/v2';
import { Sheet } from '../../../perfil/parts';
import type { Match, MatchLineup } from '../../../../data/types';
import { XiCard, type PitchOpts } from './Pitch';

// Módulos nativos: ya vienen en la app; si faltaran, la hoja no ofrece el botón.
let ViewShot: any = null;
let Sharing: any = null;
let MediaLibrary: any = null;
try { ViewShot = require('react-native-view-shot').default; } catch {}
try { Sharing = require('expo-sharing'); } catch {}
try { MediaLibrary = require('expo-media-library'); } catch {}

export const canShareLineup = () => !!(ViewShot && Sharing);

/** Ancho de la imagen y su escala en la vista previa (`width:372px; zoom:.52`). */
const W = 372;
const Z = 0.52;
/** Alto aproximado de la tarjeta mientras se mide. */
const H0 = 640;

export function ShareSheet({ visible, onClose, match, lineups, opts, noGrid, date }: {
  visible: boolean;
  onClose: () => void;
  match: Match;
  lineups: [MatchLineup, MatchLineup];
  opts: PitchOpts;
  noGrid: boolean;
  /** «sáb 5 dic». */
  date: string;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const shot = useRef<any>(null);
  const [h, setH] = useState(0);
  const [msg, setMsg] = useState('');

  const capture = async (): Promise<string | null> => {
    try { return await shot.current?.capture(); } catch { return null; }
  };
  const save = async () => {
    if (!MediaLibrary) return;
    const uri = await capture();
    if (!uri) { setMsg(t('mx.alin.imageFailed')); return; }
    try {
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (!perm.granted) { setMsg(t('mx.alin.saveDenied')); return; }
      await MediaLibrary.saveToLibraryAsync(uri);
      setMsg(t('mx.alin.saved'));
    } catch {
      setMsg(t('mx.alin.saveDenied'));
    }
  };
  const share = async () => {
    const uri = await capture();
    if (!uri) { setMsg(t('mx.alin.imageFailed')); return; }
    if (!(await Sharing.isAvailableAsync())) return;
    await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('lineup.shareLineup') }).catch(() => {});
  };

  const card = (
    <View collapsable={false} style={[s.in, { backgroundColor: v.card }]} onLayout={e => setH(e.nativeEvent.layout.height)}>
      <View style={s.hh}>
        <TeamLogo logo={match.leagueLogo} size={20} />
        <Text numberOfLines={1} style={[s.hhText, { color: v.t1 }]}>{`${match.league} · ${date}`}</Text>
        {opts.prob && (
          <View style={[s.prob, { backgroundColor: v.surface }]}>
            <Text style={[s.probText, { color: v.t2 }]}>{t('mx.alin.probablePill')}</Text>
          </View>
        )}
      </View>
      {noGrid ? (
        <View style={{ padding: 10 }}><Note>{t('mx.alin.shareNoGrid')}</Note></View>
      ) : (
        <XiCard home={match.homeTeam} away={match.awayTeam} lineups={lineups} opts={opts} />
      )}
      <View style={s.bar}>
        <Text allowFontScaling={false} style={s.barB}>ANALISTAS</Text>
        <Text allowFontScaling={false} style={s.barS}>analistasapp.com</Text>
      </View>
    </View>
  );

  return (
    <Sheet visible={visible} onClose={() => { setMsg(''); onClose(); }} title={t('lineup.shareLineup')}>
      <View style={[s.shp, { backgroundColor: v.surface }]}>
        {/* La tarjeta va suelta (absoluta) y a escala desde su esquina: así toma su alto propio aunque la
            caja de la vista previa todavía no lo conozca (antes dependía de ese alto y quedaba vacía). */}
        <View style={{ width: W * Z, height: (h || H0) * Z }} pointerEvents="none">
          <View style={[s.scaled, { transformOrigin: 'top left', transform: [{ scale: Z }] }]}>
            {ViewShot ? <ViewShot ref={shot} options={{ format: 'png', quality: 1, result: 'tmpfile' }}>{card}</ViewShot> : card}
          </View>
        </View>
      </View>
      <View style={s.shb}>
        <Pressable onPress={save} disabled={!MediaLibrary} accessibilityRole="button" style={[s.cta, { backgroundColor: v.brand }]}>
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={v.onBrand} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M12 4v11M8 11l4 4 4-4M5 19h14" />
          </Svg>
          <Text style={[s.ctaText, { color: v.onBrand }]}>{t('mx.alin.saveToPhotos')}</Text>
        </Pressable>
        <Pressable onPress={share} accessibilityRole="button" style={[s.cta, { backgroundColor: v.surface }]}>
          <ShareIcon size={16} color={v.t1} />
          <Text style={[s.ctaText, { color: v.t1 }]}>{t('mx.alin.share')}</Text>
        </Pressable>
      </View>
      <Text style={[s.cap, { color: v.t3 }]}>{msg || t('mx.alin.noAds')}</Text>
    </Sheet>
  );
}

const s = StyleSheet.create({
  shp: { alignItems: 'center', paddingVertical: 12, borderRadius: 14 },
  scaled: { position: 'absolute', top: 0, left: 0, width: W },
  in: { width: W, borderRadius: 16, overflow: 'hidden', boxShadow: '0px 6px 24px rgba(0,0,0,0.18)' },
  hh: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11, paddingHorizontal: 12 },
  hhText: { flex: 1, fontSize: 13, fontWeight: '800', lineHeight: lh(13) },
  prob: { paddingVertical: 2, paddingHorizontal: 8, borderRadius: 10 },
  probText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.2, lineHeight: lh(10) },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 14, backgroundColor: '#111827' },
  barB: { color: '#fff', fontSize: 15, fontWeight: '900', letterSpacing: 1.2, lineHeight: 18 },
  barS: { color: 'rgba(255,255,255,0.8)', fontSize: 11.5, fontWeight: '700', lineHeight: 14 },
  shb: { flexDirection: 'row', gap: 8, marginTop: 12 },
  cta: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, padding: 12, borderRadius: 12 },
  ctaText: { fontSize: 13, fontWeight: '800', lineHeight: lh(13) },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8, textAlign: 'center' },
});
