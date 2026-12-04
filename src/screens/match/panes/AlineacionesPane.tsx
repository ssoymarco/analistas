// Pestaña Alineaciones del partido, copiada del prototipo (`paneAlin` de `fb.js`).
//
// Con alineaciones: la cancha con los dos equipos («Así jugaron» al terminar,
// «Así juegan» en vivo, «Así salen» antes de empezar), los entrenadores, el
// botón de compartir y la banca. Sin formación van en lista. Antes del partido
// se suman las bajas; si aún no hay alineación, una nota lo dice.
import React, { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { Blk, BlkTitle, Note } from '../../../ui/v2/Blk';
import { ShareIcon } from '../../../ui/v2/icons';
import { lh, useV2 } from '../../../theme/v2';
import { CoachDetailModal, type CoachModalData } from '../../matchDetail/AlineacionTab';
import type { LineupPlayer, MatchLineup } from '../../../data/types';
import type { MatchPaneProps } from '../types';
import { Absences } from '../alin/Absences';
import { LineHeader, NoneRow, PlayerRow, TeamSeg } from '../alin/Bench';
import { Coaches } from '../alin/Coaches';
import { Pitch } from '../alin/Pitch';
import { RatingChip } from '../alin/RatingChip';
import { ShareBanner } from '../alin/ShareBanner';
import { LINE_GROUPS, enteredAt, hasNoGrid, pitchColor } from '../alin/logic';
import { usePlayerMatchSheet } from '../../player/sheet/usePlayerMatchSheet';

// Compartir la alineación como imagen: los módulos son opcionales (si faltan, no hay botón).
let ViewShot: any = null;
let Sharing: any = null;
try { ViewShot = require('react-native-view-shot').default; } catch {}
try { Sharing = require('expo-sharing'); } catch {}

const LEGEND = [
  { tone: 'a', mark: '8+', key: 'legendTop' },
  { tone: 'b', mark: '7', key: 'legendGood' },
  { tone: 'c', mark: '6', key: 'legendFair' },
  { tone: 'd', mark: '5', key: 'legendPoor' },
] as const;

export function AlineacionesPane({ match, detail, phase }: MatchPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const [benchSide, setBenchSide] = useState<'home' | 'away'>('home');
  const [coach, setCoach] = useState<CoachModalData | null>(null);
  const [coachOpen, setCoachOpen] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const shotRef = useRef<any>(null);

  const home = match.homeTeam;
  const away = match.awayTeam;

  // Alineación probable: lleva a su perfil. La oficial abre la hoja «En este partido».
  const { sheet: playerSheet, openLineup: openPlayer } = usePlayerMatchSheet(match, detail);
  const goProfile = useCallback((p: LineupPlayer, isHome: boolean) => {
    const playerId = parseInt(p.id, 10);
    if (!playerId) return;
    const team = isHome ? home : away;
    navigation.push('PlayerDetail', {
      playerId,
      playerName: p.name || p.shortName,
      playerImage: p.imageUrl,
      teamName: team.name,
      teamLogo: team.logo,
      jerseyNumber: p.number,
    });
  }, [navigation, home, away]);

  const share = useCallback(async () => {
    if (!ViewShot || !Sharing || !shotRef.current) return;
    try {
      // La imagen lleva arriba y abajo la barra de Analistas; se espera a que se pinte antes de capturar.
      setCapturing(true);
      await new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      const uri: string = await shotRef.current.capture();
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('lineup.shareLineup') });
      }
    } catch {
      // Sin imagen no hay nada que compartir.
    } finally {
      setCapturing(false);
    }
  }, [t]);

  if (!detail) return null;

  const lineups: [MatchLineup, MatchLineup] = [detail.homeLineup, detail.awayLineup];
  const started = phase !== 'pre';
  const finished = phase === 'final';
  const hasLineups = lineups.every(l => (l?.starters?.length ?? 0) > 0);
  const whenConfirmed = t('mx.alin.whenConfirmed');
  const absences = <Absences home={home} away={away} missing={detail.missingPlayers} />;

  if (!hasLineups) {
    if (started) return <Note strong={t('mx.alin.noneStrong')}>{t('mx.alin.noneBody')}</Note>;
    return (
      <>
        <Note strong={t('mx.alin.pendingStrong')}>{whenConfirmed}</Note>
        {absences}
      </>
    );
  }

  const openCoach = (isHome: boolean) => {
    const team = isHome ? home : away;
    setCoach({ lineup: lineups[isHome ? 0 : 1], teamName: team.name, teamLogo: team.logo, teamColor: pitchColor(team, isHome) });
    setCoachOpen(true);
  };
  const coachModal = coach ? <CoachDetailModal data={coach} visible={coachOpen} onClose={() => setCoachOpen(false)} /> : null;

  // Aún no es la oficial: la cancha sola, con su aviso.
  if (!started && lineups.some(l => l.isExpected)) {
    return (
      <>
        <View style={[s.pitchBlk, { backgroundColor: v.card }]}>
          <View style={s.h3}>
            <BlkTitle>{t('mx.alin.probable')}</BlkTitle>
            <View style={[s.prob, { backgroundColor: v.surface }]}>
              <Text style={[s.probText, { color: v.t2 }]}>{t('mx.alin.unconfirmed')}</Text>
            </View>
          </View>
          <Pitch home={home} away={away} lineups={lineups} plain onPlayer={goProfile} />
          <Text style={[s.cap, { color: v.t3 }]}>{whenConfirmed}</Text>
        </View>
        {absences}
      </>
    );
  }

  const side = benchSide === 'away' ? 1 : 0;
  const lineup = lineups[side];
  const sideTeam = side ? away : home;
  const isHome = side === 0;
  const cameIn = enteredAt(detail.events ?? [], side ? 'away' : 'home');
  const seg = <TeamSeg home={home} away={away} value={benchSide} onChange={setBenchSide} />;
  const press = (p: LineupPlayer) => () => openPlayer(p, isHome);
  const bench = (
    <View style={s.rows}>
      {lineup.bench.length ? (
        lineup.bench.map((p, i) => {
          const min = cameIn.get(p.name);
          return (
            <PlayerRow
              key={`${p.id}-${i}`}
              number={p.number}
              name={p.name}
              strong={min != null}
              inMinute={min}
              rating={finished ? p.rating : undefined}
              first={i === 0}
              onPress={press(p)}
            />
          );
        })
      ) : (
        <NoneRow>{t('mx.alin.noBench')}</NoneRow>
      )}
    </View>
  );

  // Sin formación no hay dónde poner a cada uno: van en lista.
  if (hasNoGrid(lineups)) {
    const known = LINE_GROUPS.map(g => g.code as string);
    const groups = [
      ...LINE_GROUPS.map(g => ({ title: t(`mx.alin.${g.key}`), list: lineup.starters.filter(p => p.positionShort === g.code) })),
      { title: '', list: lineup.starters.filter(p => !known.includes(p.positionShort)) },
    ].filter(g => g.list.length);
    return (
      <>
        <Blk title={t(started ? 'mx.alin.starters' : 'mx.alin.lineupOut')}>
          {seg}
          <View style={s.rows}>
            {groups.map((g, gi) => (
              <React.Fragment key={gi}>
                {!!g.title && <LineHeader>{g.title}</LineHeader>}
                {g.list.map((p, i) => (
                  <PlayerRow
                    key={`${p.id}-${i}`}
                    number={p.number}
                    name={p.name}
                    strong
                    outMinute={started ? p.substituteMinute : undefined}
                    rating={finished ? p.rating : undefined}
                    first={i === 0 && (!!g.title || gi === 0)}
                    onPress={press(p)}
                  />
                ))}
              </React.Fragment>
            ))}
          </View>
          <Text style={[s.cap, { color: v.t3 }]}>{t('mx.alin.noGridCap')}</Text>
        </Blk>
        <Blk title={t('mx.alin.benchOf', { team: sideTeam.name })}>{bench}</Blk>
        <Blk title={t('mx.alin.coaches')}>
          <Coaches home={home} away={away} lineups={lineups} onPress={openCoach} inBlock />
        </Blk>
        {!started && absences}
        {coachModal}
        {playerSheet}
      </>
    );
  }

  const pitch = (
    <View collapsable={false} style={capturing && s.shot}>
      {capturing && <ShareBanner />}
      <Pitch home={home} away={away} lineups={lineups} plain={!started} noRatings={!finished} onPlayer={openPlayer} />
      {capturing && <ShareBanner />}
    </View>
  );
  const canShare = !!(ViewShot && Sharing);

  return (
    <>
      {!started && <Note strong={t('mx.alin.confirmedStrong')}>{t('mx.alin.confirmedBody')}</Note>}
      <View style={[s.pitchBlk, { backgroundColor: v.card }]}>
        <View style={s.h3}>
          <BlkTitle>{t(finished ? 'mx.alin.played' : started ? 'mx.alin.playing' : 'mx.alin.lineupOut')}</BlkTitle>
        </View>
        {canShare ? (
          <ViewShot ref={shotRef} options={{ format: 'png', quality: 1.0 }}>{pitch}</ViewShot>
        ) : pitch}
        {finished && (
          <View style={s.legend}>
            {LEGEND.map(l => (
              <View key={l.key} style={s.legendItem}>
                <RatingChip label={l.mark} tone={l.tone} size="legend" style={s.legendChip} />
                <Text style={[s.legendText, { color: v.t3 }]}>{t(`mx.alin.${l.key}`)}</Text>
              </View>
            ))}
          </View>
        )}
        <Coaches home={home} away={away} lineups={lineups} onPress={openCoach} />
        {canShare && (
          <Pressable onPress={share} accessibilityRole="button" style={[s.cta, { backgroundColor: v.surface }]}>
            <ShareIcon size={16} color={v.t1} />
            <Text style={[s.ctaText, { color: v.t1 }]}>{t('lineup.shareLineup')}</Text>
          </Pressable>
        )}
      </View>
      <Blk title={t('mx.alin.bench')}>
        {seg}
        {bench}
      </Blk>
      {!started && absences}
      {coachModal}
      {playerSheet}
    </>
  );
}

const s = StyleSheet.create({
  pitchBlk: { paddingVertical: 14, paddingHorizontal: 10, borderRadius: 14 },
  h3: { flexDirection: 'row', alignItems: 'center', height: lh(11), paddingLeft: 4, marginBottom: 10 },
  prob: { marginLeft: 8, paddingVertical: 2, paddingHorizontal: 8, borderRadius: 10 },
  probText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.2, lineHeight: lh(10) },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
  rows: { marginTop: 8 },
  shot: { borderRadius: 12, overflow: 'hidden' },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 10 },
  // Como en el prototipo: el recuadro se apoya abajo del renglón y el rótulo queda arriba.
  legendItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 5, height: 19 },
  legendChip: { marginTop: 4 },
  legendText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  // En el prototipo su margen de 12 se funde con el de 10 de los entrenadores: quedan 12 entre ambos.
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, marginTop: 2, borderRadius: 12 },
  ctaText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
});
