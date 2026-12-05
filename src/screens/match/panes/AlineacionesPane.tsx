// Pestaña Alineaciones del partido, copiada del prototipo (`paneAlin` y `alinOf` de `fb.js`).
//
// De arriba abajo: la tarjeta de la cancha (encabezado del local, la cancha con la foto de cada
// jugador y lo que hizo, encabezado del visitante), la leyenda, «Compartir alineación», los
// entrenadores, la banca (quién entró, cuándo y por quién) y, terminado el partido, «Sin
// actividad». Antes del partido, si no hay confirmada: la probable (la última de cada equipo).
// Sin formación van en lista. Las calificaciones, solo al terminar.
import React, { useState } from 'react';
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
import { IdleGrid, LineHeader, NoneRow, PlayerRow, TeamSeg, usePos } from '../alin/Bench';
import { Coaches } from '../alin/Coaches';
import { XiCard, type PitchOpts } from '../alin/Pitch';
import { Legend } from '../alin/Marks';
import { ShareSheet, canShareLineup } from '../alin/ShareSheet';
import { LINE_GROUPS, hasNoGrid, pitchColor, shortPlayerName } from '../alin/logic';
import { usePlayerMatchSheet } from '../../player/sheet/usePlayerMatchSheet';

export function AlineacionesPane({ match, detail, phase }: MatchPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const pos = usePos();
  const navigation = useNavigation<any>();
  const [benchSide, setBenchSide] = useState<'home' | 'away'>('home');
  const [coach, setCoach] = useState<CoachModalData | null>(null);
  const [coachOpen, setCoachOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const { sheet: playerSheet, openLineup: openPlayer } = usePlayerMatchSheet(match, detail);

  const goProfile = (p: LineupPlayer, isHomeP: boolean) => {
    const playerId = parseInt(p.id, 10);
    if (!playerId) return;
    const team = isHomeP ? match.homeTeam : match.awayTeam;
    navigation.push('PlayerDetail', { playerId, playerName: p.name || p.shortName, playerImage: p.imageUrl, teamName: team.name, teamLogo: team.logo, jerseyNumber: p.number });
  };

  if (!detail) return null;

  const home = match.homeTeam;
  const away = match.awayTeam;
  const days = t('dates.daysShort', { returnObjects: true }) as string[];
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  const dShort = (sec: number) => { const d = new Date(sec * 1000); return `${(days[d.getDay()] ?? '').toLowerCase()} ${d.getDate()} ${months[d.getMonth()]}`; };

  const lineups: [MatchLineup, MatchLineup] = [detail.homeLineup, detail.awayLineup];
  const f = phase !== 'pre';
  const ft = phase === 'final';
  const has = lineups.every(l => (l?.starters?.length ?? 0) > 0);
  const prob = has && !f && lineups.some(l => l.isExpected);
  const cuando = t('mx.alin.whenConfirmed');
  const absences = <Absences home={home} away={away} missing={detail.missingPlayers} />;
  const noGrid = has && hasNoGrid(lineups);
  const opts: PitchOpts = prob
    ? { plain: true, prob: true, when: [dShort(lineups[0].probableFrom ?? 0), dShort(lineups[1].probableFrom ?? 0)] }
    : { plain: !f, noRt: !ft };
  const share = canShareLineup() && has ? (
    <>
      <Pressable onPress={() => setShareOpen(true)} accessibilityRole="button" style={[s.cta, { backgroundColor: v.surface }]}>
        <ShareIcon size={16} color={v.t1} />
        <Text style={[s.ctaText, { color: v.t1 }]}>{t('lineup.shareLineup')}</Text>
      </Pressable>
      <ShareSheet
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        match={match}
        lineups={lineups}
        opts={opts}
        noGrid={noGrid}
        date={dShort(match.timestamp ?? Date.parse(match.date) / 1000)}
      />
    </>
  ) : null;

  if (!has) {
    if (f) return <Note strong={t('mx.alin.noneStrong')}>{t('mx.alin.noneBody')}</Note>;
    return (
      <>
        <Note strong={t('mx.alin.pendingStrong')}>{cuando}</Note>
        {absences}
      </>
    );
  }

  // La probable: la última alineación de cada equipo; tocar a uno abre su perfil desde su hoja.
  if (prob) {
    return (
      <>
        <View style={[s.pb, { backgroundColor: v.card }]}>
          <View style={s.h3}>
            <BlkTitle>{t('mx.alin.probable')}</BlkTitle>
            <View style={[s.prob, { backgroundColor: v.surface }]}>
              <Text style={[s.probText, { color: v.t2 }]}>{t('mx.alin.unconfirmed')}</Text>
            </View>
          </View>
          <View style={s.edge}><XiCard home={home} away={away} lineups={lineups} opts={opts} onPlayer={goProfile} /></View>
          <Text style={[s.cap, { color: v.t3 }]}>{`${t('mx.alin.probableCap')} ${cuando}`}</Text>
          {share}
        </View>
        {absences}
        {playerSheet}
      </>
    );
  }

  const openCoach = (isHome: boolean) => {
    const team = isHome ? home : away;
    setCoach({ lineup: lineups[isHome ? 0 : 1], teamName: team.name, teamLogo: team.logo, teamColor: pitchColor(team, isHome) });
    setCoachOpen(true);
  };
  const coaches = (
    <Blk title={t('mx.alin.coaches')}>
      <Coaches home={home} away={away} lineups={lineups} onPress={openCoach} />
    </Blk>
  );

  const side = benchSide === 'away' ? 1 : 0;
  const l = lineups[side];
  const isHome = side === 0;
  const tn = (side ? away : home).name;
  const press = (p: LineupPlayer) => () => openPlayer(p, isHome);
  const seg = <TeamSeg home={home} away={away} value={benchSide} onChange={setBenchSide} />;
  const came = l.bench.filter(p => p.subInMinute != null).sort((a, b) => (a.subInMinute ?? 0) - (b.subInMinute ?? 0));
  const rest = l.bench.filter(p => p.subInMinute == null);
  const inSub = (p: LineupPlayer) => (
    <Text>
      <Text style={{ fontWeight: '800', color: v.emerald }}>▲ {p.subInMinute}'</Text>
      {p.replacedName ? ` ${t('mx.alin.inFor', { name: shortPlayerName(p.replacedName) })}` : ''}
    </Text>
  );
  const idle = rest.length ? <IdleGrid players={rest} onPress={p => openPlayer(p, isHome)} /> : null;
  const bench = !f ? (
    <Blk title={t('mx.alin.bench')}>
      {seg}
      <View style={s.rows}>
        {l.bench.length
          ? l.bench.map((p, i) => <PlayerRow key={`${p.id}-${i}`} player={p} strong sub={pos(p.positionShort)} first={i === 0} onPress={press(p)} />)
          : <NoneRow>{t('mx.alin.noBench')}</NoneRow>}
      </View>
    </Blk>
  ) : (
    <>
      <Blk title={t('mx.alin.bench')}>
        {seg}
        <View style={s.rows}>
          {came.length
            ? came.map((p, i) => (
                <PlayerRow key={`${p.id}-${i}`} player={p} strong sub={inSub(p)} marks rating={ft ? p.rating : undefined} first={i === 0} onPress={press(p)} />
              ))
            : <NoneRow>{t(ft ? 'mx.alin.noSubsFt' : 'mx.alin.noSubsLive', { team: tn })}</NoneRow>}
        </View>
        {!ft && idle && (
          <>
            <LineHeader>{t('mx.alin.onBench')}</LineHeader>
            {idle}
          </>
        )}
      </Blk>
      {ft && (
        <Blk title={t('mx.alin.idle')}>
          {idle ?? <NoneRow>{t('mx.alin.allCame')}</NoneRow>}
          <Text style={[s.cap, { color: v.t3 }]}>{t('mx.alin.idleCap', { team: tn })}</Text>
        </Blk>
      )}
    </>
  );
  const hasRt = ft && lineups.some(x => [...x.starters, ...x.bench].some(p => p.rating));
  const legend = f ? <Legend ratings={hasRt} /> : null;
  const coachModal = coach ? <CoachDetailModal data={coach} visible={coachOpen} onClose={() => setCoachOpen(false)} /> : null;

  // Sin formación no hay dónde poner a cada uno: van en lista.
  if (noGrid) {
    const known = LINE_GROUPS.map(g => g.code as string);
    const groups = [
      ...LINE_GROUPS.map(g => ({ title: t(`mx.alin.${g.key}`), list: l.starters.filter(p => p.positionShort === g.code) })),
      { title: '', list: l.starters.filter(p => !known.includes(p.positionShort)) },
    ].filter(g => g.list.length);
    return (
      <>
        <Blk title={t(f ? 'mx.alin.starters' : 'mx.alin.lineupOut')}>
          {seg}
          <View style={s.rows}>
            {groups.map((g, gi) => (
              <React.Fragment key={gi}>
                {!!g.title && <LineHeader>{g.title}</LineHeader>}
                {g.list.map((p, i) => (
                  <PlayerRow
                    key={`${p.id}-${i}`}
                    player={p}
                    strong
                    sub={f && p.substituteMinute != null ? <Text style={{ fontWeight: '800', color: v.live }}>▼ {p.substituteMinute}'</Text> : undefined}
                    marks={f}
                    rating={ft ? p.rating : undefined}
                    first={i === 0}
                    onPress={press(p)}
                  />
                ))}
              </React.Fragment>
            ))}
          </View>
          {legend}
          <Text style={[s.cap, { color: v.t3 }]}>{t('mx.alin.noGridCap')}</Text>
        </Blk>
        {coaches}
        {bench}
        {!f && absences}
        {coachModal}
        {playerSheet}
      </>
    );
  }

  return (
    <>
      {!f && <Note strong={t('mx.alin.confirmedStrong')}>{t('mx.alin.confirmedBody')}</Note>}
      <View style={[s.pb, { backgroundColor: v.card }]}>
        <View style={s.h3}>
          <BlkTitle>{t(ft ? 'mx.alin.played' : f ? 'mx.alin.playing' : 'mx.alin.lineupOut')}</BlkTitle>
        </View>
        <View style={s.edge}><XiCard home={home} away={away} lineups={lineups} opts={opts} onPlayer={openPlayer} /></View>
        {legend}
        {share}
      </View>
      {coaches}
      {bench}
      {!f && absences}
      {coachModal}
      {playerSheet}
    </>
  );
}

const s = StyleSheet.create({
  // `.blk.fbpb`: la tarjeta de la cancha va de orilla a orilla del bloque (margin 0 -10px).
  pb: { paddingVertical: 14, paddingHorizontal: 10, borderRadius: 14, overflow: 'hidden' },
  h3: { flexDirection: 'row', alignItems: 'center', height: lh(11), paddingLeft: 4, marginBottom: 10 },
  prob: { marginLeft: 8, paddingVertical: 2, paddingHorizontal: 8, borderRadius: 10 },
  probText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.2, lineHeight: lh(10) },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8, paddingHorizontal: 2 },
  rows: { marginTop: 8 },
  edge: { marginHorizontal: -10 },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, marginTop: 14, borderRadius: 12 },
  ctaText: { fontSize: 14.5, fontWeight: '700', lineHeight: lh(14.5) },
});
