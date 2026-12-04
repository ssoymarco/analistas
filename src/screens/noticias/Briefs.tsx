// «Resultados destacados» de Noticias (prototipo: `briefs` en ap.js y
// `FB.briefs` en fb.js; estilos `.apbs` / `.apb` en ap.css).
// Partidos de fútbol terminados en las últimas 44 horas, ordenados por interés:
// equipo que sigues, liga que sigues, penales, goleada, muchos goles, expulsión
// y las ligas grandes. Se muestran hasta 6 y solo si hay al menos 2.
// Los partidos salen de lo que la app ya escucha en Firestore (el día de hoy y
// el de ayer, ligas principales): no se pide nada nuevo al proveedor.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import { lh, useV2 } from '../../theme/v2';
import { TeamLogo } from '../../ui/v2/TeamLogo';
import { useFavorites } from '../../contexts/FavoritesContext';
import { subscribeFixturesByDate } from '../../services/football/matches';
import { getLeagueDisplayName } from '../../config/leagues';
import { translateNationalTeam } from '../../utils/nationalTeams';
import type { Match } from '../../data/types';
import { SectionHead } from './Parts';

const TOP_LEAGUES = new Set(['140', '39', '262', '135', '13']);
const WINDOW_S = 44 * 3600;

function localDay(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Los partidos de hoy y de ayer (ligas principales), en vivo desde Firestore. */
function useRecentMatches(): Match[] {
  const [today, setToday] = useState<Match[]>([]);
  const [yesterday, setYesterday] = useState<Match[]>([]);
  useEffect(() => {
    const a = subscribeFixturesByDate(localDay(0), setToday, () => {});
    const b = subscribeFixturesByDate(localDay(-1), setYesterday, () => {});
    return () => { a(); b(); };
  }, []);
  return useMemo(() => {
    const seen = new Set<string>();
    return [...today, ...yesterday].filter(m => (seen.has(m.id) ? false : (seen.add(m.id), true)));
  }, [today, yesterday]);
}

const hasPens = (m: Match) => m.homePenScore != null && m.awayPenScore != null;

/** 0 ganó el local, 1 la visita, -1 empate. */
function winner(m: Match): number {
  if (m.homeScore !== m.awayScore) return m.homeScore > m.awayScore ? 0 : 1;
  if (hasPens(m) && m.homePenScore !== m.awayPenScore) return (m.homePenScore ?? 0) > (m.awayPenScore ?? 0) ? 0 : 1;
  return -1;
}

export function useBriefs(max = 6): Match[] {
  const matches = useRecentMatches();
  const { isFollowingTeam, isFollowingLeague } = useFavorites();
  return useMemo(() => {
    const now = Date.now() / 1000;
    const pts = (m: Match) => {
      const a = m.homeScore, b = m.awayScore;
      return (isFollowingTeam(m.homeTeam.id) || isFollowingTeam(m.awayTeam.id) ? 6 : 0)
        + (isFollowingLeague(String(m.leagueId)) ? 2 : 0)
        + (hasPens(m) ? 3 : 0)
        + (Math.abs(a - b) >= 3 ? 2 : 0)
        + (a + b >= 5 ? 2 : 0)
        + ((m.homeRedCards ?? 0) + (m.awayRedCards ?? 0) > 0 ? 1 : 0)
        + (TOP_LEAGUES.has(String(m.leagueId)) ? 2 : 0);
    };
    return matches
      .filter(m => m.status === 'finished' && m.timestamp != null && now - m.timestamp < WINDOW_S)
      .map(m => ({ m, p: pts(m) }))
      .sort((x, y) => y.p - x.p || (y.m.timestamp ?? 0) - (x.m.timestamp ?? 0))
      .slice(0, max)
      .map(x => x.m);
  }, [matches, isFollowingTeam, isFollowingLeague, max]);
}

function Side({ logo, name, score, won }: { logo: string; name: string; score: number; won: boolean }) {
  const v = useV2();
  return (
    <View style={s.t}>
      <TeamLogo logo={logo} size={20} />
      <Text numberOfLines={1} style={[s.tn, { color: won ? v.t1 : v.t2 }, won && { fontWeight: '700' }]}>{name}</Text>
      <Text style={[s.ts, { color: won ? v.t1 : v.t2 }, won && { fontWeight: '800' }]}>{score}</Text>
    </View>
  );
}

export function Briefs({ matches, onPress }: { matches: Match[]; onPress: (m: Match) => void }) {
  const v = useV2();
  const { t } = useTranslation();
  if (matches.length < 2) return null;
  return (
    <>
      <SectionHead title={t('nwx.briefs')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.apbs}>
        {matches.map(m => {
          const w = winner(m);
          const pen = hasPens(m) ? ` · ${t('nwx.pen', { score: `${m.homePenScore}-${m.awayPenScore}` })}` : '';
          return (
            <Pressable
              key={m.id}
              onPress={() => onPress(m)}
              accessibilityRole="button"
              style={({ pressed }) => [s.apb, { backgroundColor: v.card }, pressed && { opacity: 0.7 }]}
            >
              <Text numberOfLines={1} style={[s.lg, { color: v.t3 }]}>
                {`${getLeagueDisplayName(m.leagueId, m.league)} · ${t('nwx.final')}${pen}`}
              </Text>
              <Side logo={m.homeTeam.logo} name={translateNationalTeam(m.homeTeam.name)} score={m.homeScore} won={w === 0} />
              <Side logo={m.awayTeam.logo} name={translateNationalTeam(m.awayTeam.name)} score={m.awayScore} won={w === 1} />
            </Pressable>
          );
        })}
      </ScrollView>
    </>
  );
}

const s = StyleSheet.create({
  apbs: { gap: 10, paddingHorizontal: 16 },
  apb: { width: 204, borderRadius: 14, padding: 12, gap: 7 },
  lg: { fontSize: 10, fontWeight: '800', lineHeight: lh(10), letterSpacing: 0.6, textTransform: 'uppercase' },
  t: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tn: { flex: 1, minWidth: 0, fontSize: 13.5, lineHeight: lh(13.5) },
  ts: { fontSize: 16, fontWeight: '700', lineHeight: lh(16), fontVariant: ['tabular-nums'] },
});
