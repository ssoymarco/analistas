// El cuadro de eliminatorias dentro de la pestaña Tabla. El prototipo todavía no
// lo dibuja («llega en el siguiente paso»), así que se conserva tal como estaba
// en la versión anterior (src/screens/matchDetail/TablaTab.tsx): el cuadro de las
// copas y, en las ligas con liguilla, el cuadro oficial o el proyectado con la
// tabla de hoy, con su tarjeta para compartir.
import React, { useMemo, useRef } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { useThemeColors } from '../../../theme/useTheme';
import { CupBracketView } from '../../../components/CupBracketView';
import { SkeletonLeagueDetail } from '../../../components/Skeleton';
import { getLeagueDisplayName } from '../../../config/leagues';
import type { CupRound, CupTie } from '../../../services/football/rounds';
import type { LeagueStanding, Match } from '../../../data/types';

let ViewShot: any = null;
let Sharing: any = null;
try { ViewShot = require('react-native-view-shot').default; } catch {}
try { Sharing = require('expo-sharing'); } catch {}

// El símbolo de compartir (flecha hacia arriba sobre una bandeja), dibujado como antes.
function ShareIcon({ color, size = 18 }: { color: string; size?: number }) {
  const z = size;
  const w = Math.max(1.8, z * 0.1);
  const aw = z * 0.28;
  return (
    <View style={{ width: z, height: z }}>
      <View style={{ position: 'absolute', top: z * 0.06, left: z / 2 - w / 2, width: w, height: z * 0.58, backgroundColor: color, borderRadius: w }} />
      <View style={{ position: 'absolute', top: z * 0.06 + aw * 0.28, left: z / 2 - aw - w * 0.2, width: aw, height: w, backgroundColor: color, borderRadius: w, transform: [{ rotate: '-45deg' }] }} />
      <View style={{ position: 'absolute', top: z * 0.06 + aw * 0.28, right: z / 2 - aw - w * 0.2, width: aw, height: w, backgroundColor: color, borderRadius: w, transform: [{ rotate: '45deg' }] }} />
      <View style={{ position: 'absolute', bottom: z * 0.07, left: z * 0.1, right: z * 0.1, height: w, backgroundColor: color, borderRadius: w }} />
    </View>
  );
}

/** El cuadro de una copa: ocupa todo el ancho de la pantalla, como antes. */
export function CupBracket({ match, rounds, seasonStr, onPressTie }: { match: Match; rounds: CupRound[]; seasonStr: string; onPressTie: (tie: CupTie) => void }) {
  return (
    <View style={s.full}>
      <CupBracketView rounds={rounds} leagueName={getLeagueDisplayName(match.leagueId, match.league)} seasonStr={seasonStr} onPressTie={onPressTie} />
    </View>
  );
}

/** Cruces de liguilla «si hoy acabara la liga»: 1 v 8, 2 v 7, 3 v 6, 4 v 5 y lo que sigue. */
function useProjectedRounds(standings: LeagueStanding[], homeId: string, awayId: string): CupRound[] {
  const { t } = useTranslation();
  return useMemo<CupRound[]>(() => {
    if (standings.length < 8) return [];
    const top8 = standings.slice(0, 8);
    const abbr = (name: string) => {
      if (name.length <= 12) return name;
      const first = name.split(' ')[0];
      return first.length >= 3 ? first : name.slice(0, 12) + '…';
    };
    const makeQfTie = (homeRow: LeagueStanding, awayRow: LeagueStanding, idx: number): CupTie => ({
      id: `projected-qf-${idx}`,
      homeTeam: homeRow.team,
      awayTeam: awayRow.team,
      legs: [],
      aggregate: null,
      winner: null,
      isCurrentMatch:
        homeRow.team.id === homeId || awayRow.team.id === homeId ||
        homeRow.team.id === awayId || awayRow.team.id === awayId,
      isFinished: false,
    });
    const makeNextTie = (feedA: CupTie, feedB: CupTie, key: string): CupTie => ({
      id: `projected-${key}`,
      homeTeam: { id: `tbd-${key}-h`, name: t('cup.winner', { teams: `${abbr(feedA.homeTeam.name)} vs ${abbr(feedA.awayTeam.name)}` }), shortName: 'TBD', logo: '⚽' },
      awayTeam: { id: `tbd-${key}-a`, name: t('cup.winner', { teams: `${abbr(feedB.homeTeam.name)} vs ${abbr(feedB.awayTeam.name)}` }), shortName: 'TBD', logo: '⚽' },
      legs: [],
      aggregate: null,
      winner: null,
      isCurrentMatch: false,
      isFinished: false,
    });
    const qfTies = [makeQfTie(top8[0], top8[7], 0), makeQfTie(top8[1], top8[6], 1), makeQfTie(top8[2], top8[5], 2), makeQfTie(top8[3], top8[4], 3)];
    const sfTies = [makeNextTie(qfTies[0], qfTies[3], 'sf0'), makeNextTie(qfTies[1], qfTies[2], 'sf1')];
    const finalTies = [makeNextTie(sfTies[0], sfTies[1], 'final')];
    return [
      { id: -99999, name: t('cup.quarterfinals'), sortOrder: 1, isCurrent: false, isFinished: false, ties: qfTies },
      { id: -99998, name: t('cup.semifinals'), sortOrder: 2, isCurrent: false, isFinished: false, ties: sfTies },
      { id: -99997, name: t('cup.final'), sortOrder: 3, isCurrent: false, isFinished: false, ties: finalTies },
    ];
  }, [standings, t, homeId, awayId]);
}

// Un equipo «por definir» (lugar en la tabla o «TBC») delata que el cuadro oficial aún no está.
const PLACEHOLDER_RE = /lugar$|place$|sıra$|posto$|Platz\s+\d|^Por definir|^To be|^A definir|^Belirsiz|^Da definire/i;

/** El cuadro de una liga con liguilla: el oficial cuando todos los equipos son reales; si no, el proyectado. */
export function PlayoffsBracket({
  match, rounds, loading, standings, seasonStr,
}: {
  match: Match;
  rounds: CupRound[];
  loading: boolean;
  /** La tabla al momento (con el partido en juego ya contado). */
  standings: LeagueStanding[];
  seasonStr: string;
}) {
  const c = useThemeColors();
  const { t } = useTranslation();
  const ref = useRef<any>(null);
  const projectedRounds = useProjectedRounds(standings, match.homeTeam.id, match.awayTeam.id);
  const leagueName = getLeagueDisplayName(match.leagueId, match.league);

  if (loading) return <View style={s.full}><SkeletonLeagueDetail /></View>;

  const official = rounds.length > 0 && rounds[0].ties.every(tie => !PLACEHOLDER_RE.test(tie.homeTeam.name) && !PLACEHOLDER_RE.test(tie.awayTeam.name));
  const share = async () => {
    if (!ViewShot || !Sharing || !ref.current) return;
    try {
      const uri = await ref.current.capture();
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t('common.share') });
    } catch (e) {
      console.warn('Bracket share failed', e);
    }
  };

  const content = (
    <View style={{ backgroundColor: c.bg }}>
      {!official && (
        <View style={[s.projectedBanner, { backgroundColor: 'rgba(139,92,246,0.10)', borderColor: 'rgba(139,92,246,0.25)' }]}>
          <Text style={[s.projectedTitle, { color: '#a78bfa' }]}>🔮 {t('cup.projectedBracket')} · {leagueName}</Text>
          <Text style={[s.projectedSub, { color: '#7c6fad' }]}>{t('cup.basedOnTable')}</Text>
        </View>
      )}
      <CupBracketView rounds={official ? rounds : projectedRounds} leagueName={leagueName} seasonStr={seasonStr} />
    </View>
  );

  return (
    <View style={s.full}>
      {ViewShot ? <ViewShot ref={ref} options={{ format: 'png', quality: 0.95 }}>{content}</ViewShot> : content}
      {ViewShot && Sharing && (
        <View style={[s.shareCard, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={s.shareCardHeader}>
            <View style={[s.shareCardIconWrap, { backgroundColor: 'rgba(0,224,150,0.12)' }]}><ShareIcon color={c.accent} size={18} /></View>
            <Text style={[s.shareCardTitle, { color: c.textPrimary }]}>{t('cup.shareCardTitle')}</Text>
          </View>
          <Text style={[s.shareCardDesc, { color: c.textSecondary }]}>{t('cup.shareCardDesc')}</Text>
          <TouchableOpacity style={[s.shareCardBtn, { backgroundColor: c.accent }]} onPress={share} activeOpacity={0.82}>
            <ShareIcon color="#000" size={15} />
            <Text style={s.shareCardBtnText}>{t('common.share').toUpperCase()}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  full: { marginHorizontal: -16 },
  projectedBanner: { marginHorizontal: 16, marginTop: 10, marginBottom: 2, borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, gap: 2 },
  projectedTitle: { fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  projectedSub: { fontSize: 11, fontWeight: '500' },
  shareCard: { marginHorizontal: 16, marginTop: 16, marginBottom: 12, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16, gap: 10 },
  shareCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  shareCardIconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  shareCardTitle: { fontSize: 15, fontWeight: '800', flex: 1 },
  shareCardDesc: { fontSize: 13, lineHeight: 19, fontWeight: '400' },
  shareCardBtn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 12, paddingVertical: 13, marginTop: 2 },
  shareCardBtnText: { fontSize: 14, fontWeight: '800', color: '#000', letterSpacing: 0.8 },
});
