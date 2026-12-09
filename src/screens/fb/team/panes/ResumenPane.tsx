// Pestaña Resumen del perfil de equipo, copiada del prototipo (`team()` en
// docs/prototipos/f1/fbp.js): lo último y lo que sigue, su camino en la tabla,
// cómo va en su liga, el entrenador y la información del club.
//
// «Sus figuras» y «Altas y bajas» del prototipo no se dibujan: la app no
// guarda las cifras de temporada de cada jugador ni los traspasos del equipo.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { Blk, Kv } from '../../../../ui/Blk';
import { MatchCard } from '../../../../components/MatchCard';
import { CoachDetailModal } from '../../match/CoachDetailModal';
import { getLeagueDisplayName } from '../../../../config/leagues';
import { isImageUri } from '../../../../utils/imageUri';
import type { Match } from '../../../../data/types';
import type { PartidosStackParamList } from '../../../../navigation/AppNavigator';
import type { RecentMatch } from '../../../../hooks/useTeamDetail';
import { EvoChart } from '../EvoChart';
import { useLeagueFixtures } from '../hooks';
import { balanceOf, compKey, evolution, isLive, isNext } from '../logic';
import { Legend, TSeg, Tiles } from '../parts';
import type { TeamPaneProps } from '../types';

type Where = 't' | 'h' | 'a';

export function ResumenPane({ teamId, data, color, leagueName }: TeamPaneProps) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<PartidosStackParamList>>();
  const { info } = data;
  const [where, setWhere] = useState<Where>('t');
  const [coachOpen, setCoachOpen] = useState(false);

  // ── Lo último y lo que sigue ───────────────────────────────────────────────
  const live = data.recentMatches.filter(isLive);
  const past = data.recentMatches.filter(m => m.isFinished);
  const next = data.recentMatches.filter(isNext);
  const cards: { label: string; m: RecentMatch }[] = [
    ...live.map(m => ({ label: t('tx.resumen.live'), m })),
    ...past.slice(-1).map(m => ({ label: t('tx.resumen.last'), m })),
    ...next.slice(0, 1).map(m => ({ label: t('tx.resumen.next'), m })),
  ].filter(c => !!c.m.match);
  const openMatch = (match: Match) => navigation.push('MatchDetail', { match });

  // ── Su camino en la tabla ──────────────────────────────────────────────────
  const fixtures = useLeagueFixtures(data.standings.length ? info.currentSeasonId : null);
  const evo = useMemo(() => evolution(fixtures, String(teamId)), [fixtures, teamId]);

  // ── Así va en su liga: sus partidos de liga ya jugados ─────────────────────
  const balance = useMemo(
    () => balanceOf(data.recentMatches.filter(m => !!info.leagueId && compKey(m) === String(info.leagueId))),
    [data.recentMatches, info.leagueId],
  );
  const b = balance[where === 'h' ? 0 : where === 'a' ? 1 : 2];

  const facts = [
    info.founded ? { label: t('tx.resumen.founded'), value: String(info.founded) } : null,
    info.venueName ? { label: t('tx.resumen.stadium'), value: info.venueName } : null,
    info.city ? { label: t('tx.resumen.city'), value: info.city } : null,
    info.venueCapacity ? { label: t('tx.resumen.capacity'), value: t('tx.resumen.people', { n: info.venueCapacity.toLocaleString(i18n.language.startsWith('es') ? 'es-MX' : i18n.language) }) } : null,
  ].filter((x): x is { label: string; value: string } => !!x);

  return (
    <>
      {cards.length > 0 && (
        <Blk title={live.length ? t('tx.resumen.nowLastNext') : t('tx.resumen.lastNext')}>
          {cards.map((c, i) => (
            <View key={c.m.id} style={[s.it, i > 0 && [s.itNext, { borderTopColor: v.border2 }]]}>
              <Text numberOfLines={1} style={[s.itLabel, { color: v.t3 }]}>
                {`${c.label} · ${getLeagueDisplayName(c.m.match!.leagueId, c.m.league)}`}
              </Text>
              {/* La tarjeta de la lista de partidos, sin su margen de los lados (no se sale del bloque). */}
              <View style={s.cardClip}>
                <View style={s.card}>
                  <MatchCard match={c.m.match!} onPress={openMatch} last />
                </View>
              </View>
            </View>
          ))}
        </Blk>
      )}

      {!!evo && evo.rounds.length >= 3 && (
        <Blk title={t('tx.resumen.path')}>
          <EvoChart evo={evo} color={color} />
        </Blk>
      )}

      {balance[2].pj > 0 && (
        <Blk title={t('tx.resumen.howGoing', { league: leagueName })}>
          <TSeg
            options={[
              { key: 't' as Where, label: t('tx.resumen.all') },
              { key: 'h' as Where, label: t('tx.resumen.home') },
              { key: 'a' as Where, label: t('tx.resumen.away') },
            ]}
            value={where}
            onChange={setWhere}
          />
          <View style={s.wdl}>
            {([['G', b.w, '#12905a'], ['E', b.d, '#737373'], ['P', b.l, '#dc2626']] as const).map(([k, n, bg]) => (
              <View key={k} style={[s.wdlPart, { flex: n, backgroundColor: bg }]}>
                {n > 0 && <Text allowFontScaling={false} numberOfLines={1} style={s.wdlText}>{n}</Text>}
              </View>
            ))}
          </View>
          <Legend
            items={[
              { color: v.emerald, label: t('tx.resumen.won') },
              { color: v.t3, label: t('tx.resumen.drawn') },
              { color: v.live, label: t('tx.resumen.lost') },
            ]}
          />
          <Tiles
            style={{ marginTop: 10 }}
            items={[
              { value: b.pj, label: t('tx.resumen.played') },
              { value: b.gf, label: t('tx.resumen.gf') },
              { value: b.ga, label: t('tx.resumen.ga') },
              { value: b.cs, label: t('tx.resumen.cs') },
            ]}
          />
        </Blk>
      )}

      {!!info.coach && (
        <Blk title={t('tx.resumen.coach')}>
          <Pressable
            onPress={info.coachId ? () => setCoachOpen(true) : undefined}
            disabled={!info.coachId}
            accessibilityRole="button"
            style={[s.coach, { backgroundColor: v.surface }]}
          >
            {isImageUri(info.coachImage) ? (
              <Image source={{ uri: info.coachImage }} style={[s.coachPic, { backgroundColor: v.elev }]} contentFit="cover" />
            ) : (
              <View style={[s.coachPic, s.coachNoPic, { backgroundColor: v.elev }]}>
                <Text allowFontScaling={false} style={[s.coachDt, { color: v.t3 }]}>{t('tx.resumen.coachInitials')}</Text>
              </View>
            )}
            <View style={s.coachTx}>
              <Text style={[s.coachSmall, { color: v.t3 }]}>{t('tx.resumen.fromBench')}</Text>
              <Text numberOfLines={1} style={[s.coachName, { color: v.t1 }]}>{info.coach}</Text>
            </View>
            {!!info.coachId && <Text allowFontScaling={false} style={[s.chv, { color: v.t3 }]}>›</Text>}
          </Pressable>
        </Blk>
      )}

      {facts.length > 0 && (
        <Blk title={t('tx.resumen.info')}>
          {facts.map((f, i) => (
            <Kv key={f.label} label={f.label} value={f.value} first={i === 0} last={i === facts.length - 1} />
          ))}
        </Blk>
      )}

      {!!info.coachId && (
        <CoachDetailModal
          visible={coachOpen}
          onClose={() => setCoachOpen(false)}
          data={{
            lineup: {
              formation: '',
              starters: [],
              bench: [],
              coach: info.coach,
              coachNationality: '',
              coachImageUrl: info.coachImage || undefined,
              coachId: info.coachId,
            },
            teamName: info.name,
            teamLogo: info.logo,
            teamColor: color,
          }}
        />
      )}
    </>
  );
}

const s = StyleSheet.create({
  it: { gap: 4 },
  itNext: { marginTop: 8, paddingTop: 8, borderTopWidth: 1 },
  itLabel: { fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.63, textTransform: 'uppercase' },
  cardClip: { marginHorizontal: -14, overflow: 'hidden' },
  card: { marginHorizontal: -2 },

  wdl: { flexDirection: 'row', gap: 2, height: 26, borderRadius: 8, overflow: 'hidden', marginTop: 12, marginBottom: 8 },
  wdlPart: { alignItems: 'center', justifyContent: 'center', minWidth: 0 },
  wdlText: { fontSize: 11.5, fontWeight: '800', lineHeight: lh(11.5), color: '#fff' },

  coach: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 8, paddingRight: 8, paddingLeft: 9, borderRadius: 12 },
  coachPic: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden' },
  coachNoPic: { alignItems: 'center', justifyContent: 'center' },
  coachDt: { fontSize: 11, fontWeight: '800', lineHeight: lh(11) },
  coachTx: { flex: 1, minWidth: 0 },
  coachSmall: { fontSize: 10, fontWeight: '700', letterSpacing: 0.2, lineHeight: lh(10) },
  coachName: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },
  chv: { fontSize: 18, lineHeight: 18 },
});
