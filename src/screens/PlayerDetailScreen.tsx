// ── Player Detail Screen ──────────────────────────────────────────────────────
// Player page: header (photo, club, country, follow, key facts) and four tabs —
// Resumen · Partidos · Estadísticas · Carrera. Design approved by the owner on
// the CR7 mock-up (1-dic-2026). Everything shown comes from `fb_players/{id}`
// and the stored match details (see hooks/usePlayerDetail); what the provider
// doesn't have (xG, shot maps, market value, contract, preferred foot) is left out.
import React, { useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Animated,
  TouchableOpacity,
  Dimensions,
  PanResponder,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useThemeColors } from '../theme/useTheme';
import type { ColorPalette } from '../theme/colors';
import { SkeletonPlayerDetail } from '../components/Skeleton';
import { useDarkMode } from '../contexts/DarkModeContext';
import { useFavorites } from '../contexts/FavoritesContext';
import { careerTeamSeasons, usePlayerCareer, usePlayerDetail, usePlayerExtras, usePlayerMatches } from '../hooks/usePlayerDetail';
import type { PlayerDetailData } from '../hooks/usePlayerDetail';
import type { PlayerMatch } from '../services/football/teams';
import {
  groupHonours, per90, reconcileSeason, stintTotals, stintTransfer, sumTotals, transferKind,
  type Honours, type MatchTally, type PlayerCompRow, type PlayerSeasonGroup, type PlayerStint,
  type PlayerTeamSeason, type PlayerTotals,
} from '../services/football/playerProfile';
import type { FbPlayerExtrasDoc } from '../../functions/src/shared/football/model';
import { displayTeam } from '../services/football/base';
import { getLeagueConfig, getLeagueDisplayFlag, getLeagueDisplayName, isFriendliesLeague } from '../config/leagues';
import type { PartidosStackParamList } from '../navigation/AppNavigator';
import { BackArrow, ShareIcon } from '../components/NavIcons';
import { isImageUri } from '../utils/imageUri';
import { roundDisplayName } from '../utils/roundLabel';
import { translateLeagueCountry, translateNationalTeam } from '../utils/nationalTeams';
import { translateAbsenceReason } from '../utils/absenceReasons';

const SCREEN_WIDTH = Dimensions.get('window').width;

type Props = NativeStackScreenProps<PartidosStackParamList, 'PlayerDetail'>;
type Nav = NativeStackNavigationProp<PartidosStackParamList>;
type Tab = 'resumen' | 'partidos' | 'estadisticas' | 'carrera';
const TAB_KEYS: Tab[] = ['resumen', 'partidos', 'estadisticas', 'carrera'];
type T = ReturnType<typeof useTranslation>['t'];

// ── Shared helpers ─────────────────────────────────────────────────────────────

function ratingColor(r: number): string {
  if (r >= 8.0) return '#10b981';
  if (r >= 7.0) return '#3b82f6';
  if (r >= 6.0) return '#f59e0b';
  return '#ef4444';
}

const RESULT_COLOR = { W: '#10b981', L: '#ef4444' } as const;

/** Competition name as the rest of the app shows it (curated, friendlies, trademarks). */
function compName(leagueId: string, providerName: string): string {
  return getLeagueDisplayName(leagueId, getLeagueConfig(leagueId)?.name ?? providerName);
}

function teamName(id: string | number, name: string): string {
  return translateNationalTeam(displayTeam(String(id), name).name);
}

function fmtInt(n: number, lang: string): string {
  try { return n.toLocaleString(lang); } catch { return String(n); }
}

/** League logo, or the curated emoji for trademark-sensitive competitions. */
const LeagueMark: React.FC<{ id: string; logo: string; size?: number }> = ({ id, logo, size = 22 }) => {
  const mark = getLeagueDisplayFlag(id, logo);
  return isImageUri(mark)
    ? <Image source={{ uri: mark }} style={{ width: size, height: size }} contentFit="contain" />
    : <Text style={{ fontSize: size * 0.8, width: size, textAlign: 'center' }}>{mark || '🏆'}</Text>;
};

const Crest: React.FC<{ uri: string; size?: number }> = ({ uri, size = 24 }) =>
  isImageUri(uri)
    ? <Image source={{ uri }} style={{ width: size, height: size }} contentFit="contain" />
    : <View style={{ width: size, height: size }} />;

const RatingPill: React.FC<{ value: number | null; c: ColorPalette }> = ({ value, c }) => (
  <View style={[ui.rating, { backgroundColor: value ? ratingColor(value) : c.surface }]}>
    <Text style={[ui.ratingText, !value && { color: c.textTertiary }]}>{value ? value.toFixed(1) : '–'}</Text>
  </View>
);

const Card: React.FC<{ c: ColorPalette; children: React.ReactNode; style?: object }> = ({ c, children, style }) => (
  <View style={[ui.card, { backgroundColor: c.card, borderColor: c.border }, style]}>{children}</View>
);

const CardTitle: React.FC<{ c: ColorPalette; title: string; right?: React.ReactNode }> = ({ c, title, right }) => (
  <View style={ui.cardTitleRow}>
    <Text style={[ui.cardTitle, { color: c.textPrimary }]}>{title}</Text>
    {right}
  </View>
);

const Chip: React.FC<{ c: ColorPalette; label: string; on?: boolean; onPress: () => void; icon?: React.ReactNode }> = ({ c, label, on, onPress, icon }) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.7}
    style={[ui.chip, { backgroundColor: on ? c.textPrimary : c.card, borderColor: on ? c.textPrimary : c.border }]}
  >
    {icon}
    <Text style={[ui.chipText, { color: on ? c.bg : c.textSecondary }]} numberOfLines={1}>{label}</Text>
  </TouchableOpacity>
);

const Segmented: React.FC<{ c: ColorPalette; options: [string, string]; value: 0 | 1; onChange: (v: 0 | 1) => void }> = ({ c, options, value, onChange }) => (
  <View style={[ui.seg, { backgroundColor: c.surface, borderColor: c.border }]}>
    {options.map((label, i) => {
      const on = value === i;
      return (
        <TouchableOpacity key={label} style={[ui.segBtn, on && { backgroundColor: c.surfaceElevated }]} onPress={() => onChange(i as 0 | 1)} activeOpacity={0.8}>
          <Text style={[ui.segText, { color: on ? c.textPrimary : c.textTertiary }]}>{label}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

/** Season chips + "Earlier ›" (opens Carrera). */
const SeasonChips: React.FC<{
  c: ColorPalette; t: T; seasons: PlayerSeasonGroup[]; season: number | null;
  onSeason: (s: number) => void; onEarlier: () => void;
}> = ({ c, t, seasons, season, onSeason, onEarlier }) => {
  if (seasons.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={ui.chipsScroll} contentContainerStyle={ui.chips}>
      {seasons.map(s => <Chip key={s.season} c={c} label={s.label} on={s.season === season} onPress={() => onSeason(s.season)} />)}
      <Chip c={c} label={`${t('player.earlierSeasons')} ›`} onPress={onEarlier} />
    </ScrollView>
  );
};

const CompChips: React.FC<{ c: ColorPalette; t: T; group: PlayerSeasonGroup; comp: string; onComp: (id: string) => void }> = ({ c, t, group, comp, onComp }) => {
  if (group.comps.length < 2) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={ui.chipsScroll} contentContainerStyle={ui.chips}>
      <Chip c={c} label={t('player.allShort')} on={comp === 'all'} onPress={() => onComp('all')} />
      {group.comps.map(r => (
        <Chip
          key={`${r.leagueId}-${r.teamId}`}
          c={c}
          label={compName(r.leagueId, r.league)}
          on={comp === r.leagueId}
          onPress={() => onComp(r.leagueId)}
          icon={<LeagueMark id={r.leagueId} logo={r.leagueLogo} size={16} />}
        />
      ))}
    </ScrollView>
  );
};

// ── Match row ─────────────────────────────────────────────────────────────────

function resultOf(pm: PlayerMatch): 'W' | 'D' | 'L' {
  const { match, line } = pm;
  const gf = line.side === 'home' ? match.homeScore : match.awayScore;
  const ga = line.side === 'home' ? match.awayScore : match.homeScore;
  if (gf === ga && match.homePenScore != null && match.awayPenScore != null) {
    const pf = line.side === 'home' ? match.homePenScore : match.awayPenScore;
    const pa = line.side === 'home' ? match.awayPenScore : match.homePenScore;
    return pf > pa ? 'W' : 'L';
  }
  return gf > ga ? 'W' : gf < ga ? 'L' : 'D';
}

const MatchRow: React.FC<{ pm: PlayerMatch; c: ColorPalette; t: T; first?: boolean; onPress: () => void }> = ({ pm, c, t, first, onPress }) => {
  const { match, line } = pm;
  const opp = line.side === 'home' ? match.awayTeam : match.homeTeam;
  const res = resultOf(pm);
  const resColor = res === 'D' ? c.textTertiary : RESULT_COLOR[res];
  const gf = line.side === 'home' ? match.homeScore : match.awayScore;
  const ga = line.side === 'home' ? match.awayScore : match.homeScore;
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  const day = match.date ? `${Number(match.date.slice(8, 10))} ${months[Number(match.date.slice(5, 7)) - 1] ?? ''}` : '';
  const round = roundDisplayName(match.roundLabel, t);
  const mins = !line.started
    ? t('player.subbedOn', { min: line.minutes })
    : line.minutes < 88 ? t('player.subbedOff', { min: line.minutes }) : '';
  const sub = [day, round, mins].filter(Boolean).join(' · ');
  return (
    <TouchableOpacity style={[ui.row, !first && { borderTopColor: c.border, borderTopWidth: 1 }]} onPress={onPress} activeOpacity={0.7}>
      <Crest uri={opp.logo} size={26} />
      <View style={ui.rowMain}>
        <Text style={[ui.rowTitle, { color: c.textPrimary }]} numberOfLines={1}>
          {line.side === 'away' ? `${t('player.atPrefix')} ` : ''}{teamName(opp.id, opp.name)}
        </Text>
        <View style={ui.rowSubLine}>
          <LeagueMark id={match.leagueId} logo={match.leagueLogo ?? ''} size={13} />
          <Text style={[ui.rowSub, { color: c.textTertiary }]} numberOfLines={1}>{sub}</Text>
        </View>
      </View>
      <View style={ui.icons}>
        {line.goals > 0 && <Text style={[ui.iconText, { color: c.textPrimary }]}>⚽{line.goals > 1 ? `×${line.goals}` : ''}</Text>}
        {line.assists > 0 && <Text style={[ui.iconText, { color: c.textSecondary }]}>A{line.assists > 1 ? `×${line.assists}` : ''}</Text>}
        {line.yellow > 0 && <View style={[ui.card8, { backgroundColor: '#facc15' }]} />}
        {line.red > 0 && <View style={[ui.card8, { backgroundColor: '#ef4444' }]} />}
      </View>
      <View style={[ui.result, { backgroundColor: resColor + '22' }]}>
        <Text style={[ui.resultText, { color: resColor }]}>{gf}-{ga}</Text>
      </View>
      <RatingPill value={line.rating} c={c} />
    </TouchableOpacity>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// TAB: Resumen
// ══════════════════════════════════════════════════════════════════════════════

const ResumenTab: React.FC<{
  data: PlayerDetailData; group: PlayerSeasonGroup | null; matches: PlayerMatch[]; matchesLoading: boolean;
  honours: Honours | null;
  onComp: (id: string) => void; onTab: (t: Tab) => void; onMatch: (pm: PlayerMatch) => void;
}> = ({ data, group, matches, matchesLoading, honours, onComp, onTab, onMatch }) => {
  const c = useThemeColors();
  const { t, i18n } = useTranslation();
  const tot = group?.total;
  const rated = matches.filter(m => m.line.rating).slice(0, 10).reverse();
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  const birth = data.birthDate && /^\d{4}-\d{2}-\d{2}/.test(data.birthDate)
    ? `${Number(data.birthDate.slice(8, 10))} ${months[Number(data.birthDate.slice(5, 7)) - 1] ?? ''} ${data.birthDate.slice(0, 4)}`
    : null;
  const personal = [
    birth && { label: t('player.birth'), value: birth },
    data.age && { label: t('player.age'), value: t('player.ageValue', { age: data.age }) },
    (data.birthPlace || data.birthCountry) && { label: t('player.birthPlace'), value: [data.birthPlace, data.birthCountry].filter(Boolean).join(', ') },
    data.nationality && { label: t('player.nationality'), value: `${data.nationalityFlag} ${data.nationality}` },
    data.heightCm && { label: t('player.height'), value: `${(data.heightCm / 100).toFixed(2)} m` },
    data.weightKg && { label: t('player.weight'), value: `${data.weightKg} kg` },
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <>
      {group && tot ? (
        <Card c={c}>
          <CardTitle c={c} title={t('player.season', { season: group.label })} right={<Text style={[ui.small, { color: c.textTertiary }]}>{t('player.allCompetitions')}</Text>} />
          <View style={ui.bigRow}>
            {[
              { v: String(tot.apps), l: t('player.appearances') },
              { v: String(tot.goals), l: t('player.goals') },
              { v: String(tot.assists), l: t('player.assists') },
              { v: tot.rating ? tot.rating.toFixed(1) : '–', l: t('player.rating'), color: tot.rating ? ratingColor(tot.rating) : undefined },
            ].map(s => (
              <View key={s.l} style={ui.bigCell}>
                <Text style={[ui.bigValue, { color: s.color ?? c.textPrimary }]}>{s.v}</Text>
                <Text style={[ui.bigLabel, { color: c.textTertiary }]} numberOfLines={1}>{s.l}</Text>
              </View>
            ))}
          </View>
          {tot.minutes > 0 && (
            <Text style={[ui.small, { color: c.textTertiary, textAlign: 'center', marginTop: 8 }]}>
              {t('player.minutesPlayed', { minutes: fmtInt(tot.minutes, i18n.language) })} · {t('player.startsCount', { count: tot.starts })}
            </Text>
          )}
          {group.club && group.national && (
            <View style={ui.split}>
              {[
                { logo: group.comps.find(r => !r.national)?.teamLogo ?? '', s: group.club },
                { logo: group.comps.find(r => r.national)?.teamLogo ?? '', s: group.national },
              ].map((x, i) => (
                <View key={i} style={[ui.splitCell, { backgroundColor: c.surface }]}>
                  <Crest uri={x.logo} size={18} />
                  <Text style={[ui.splitText, { color: c.textSecondary }]}>
                    <Text style={{ fontWeight: '800', color: c.textPrimary }}>{x.s.apps}</Text> {t('player.matchesShort')} · <Text style={{ fontWeight: '800', color: c.textPrimary }}>{x.s.goals}</Text> {t('player.goalsAbbr')}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </Card>
      ) : (
        <Card c={c}><Text style={[ui.empty, { color: c.textTertiary }]}>{t('player.noStats')}</Text></Card>
      )}

      {group && group.comps.length > 0 && (
        <Card c={c}>
          <CardTitle
            c={c}
            title={t('player.byCompetition')}
            right={
              <View style={ui.headCols}>
                <Text style={[ui.num, ui.headText, { color: c.textTertiary }]}>{t('player.matchesShort')}</Text>
                <Text style={[ui.num, ui.headText, { color: c.textTertiary }]}>{t('player.goalsAbbr')}</Text>
                <Text style={[ui.num, ui.headText, { color: c.textTertiary }]}>{t('player.assistsAbbr')}</Text>
                <Text style={[ui.headText, { color: c.textTertiary, width: 38, textAlign: 'center' }]}>{t('player.ratingShort')}</Text>
              </View>
            }
          />
          {group.comps.map((r, i) => (
            <TouchableOpacity
              key={`${r.leagueId}-${r.teamId}`}
              style={[ui.row, i > 0 && { borderTopColor: c.border, borderTopWidth: 1 }]}
              onPress={() => onComp(r.leagueId)}
              activeOpacity={0.7}
            >
              <LeagueMark id={r.leagueId} logo={r.leagueLogo} size={26} />
              <View style={ui.rowMain}>
                <Text style={[ui.rowTitle, { color: c.textPrimary }]} numberOfLines={2}>{compName(r.leagueId, r.league)}</Text>
                <Text style={[ui.rowSub, { color: c.textTertiary }]} numberOfLines={1}>{teamName(r.teamId, r.team)}</Text>
              </View>
              <Text style={[ui.num, { color: c.textPrimary }]}>{r.apps}</Text>
              <Text style={[ui.num, { color: c.textPrimary }]}>{r.goals}</Text>
              <Text style={[ui.num, { color: c.textPrimary }]}>{r.assists}</Text>
              <RatingPill value={r.rating ? Math.round(r.rating * 10) / 10 : null} c={c} />
            </TouchableOpacity>
          ))}
        </Card>
      )}

      {rated.length >= 3 && (
        <Card c={c}>
          <CardTitle c={c} title={t('player.matchRatings')} right={<Text style={[ui.small, { color: c.textTertiary }]}>{t('player.lastN', { count: rated.length })}</Text>} />
          <View style={ui.form}>
            {rated.map(pm => {
              const r = pm.line.rating as number;
              const opp = pm.line.side === 'home' ? pm.match.awayTeam : pm.match.homeTeam;
              return (
                <TouchableOpacity key={pm.match.id} style={ui.formCol} onPress={() => onMatch(pm)} activeOpacity={0.7}>
                  <Text style={[ui.formValue, { color: ratingColor(r) }]}>{r.toFixed(1)}</Text>
                  <View style={[ui.formBar, { height: Math.max(8, ((r - 4.5) / 5.5) * 64), backgroundColor: ratingColor(r) }]} />
                  <Crest uri={opp.logo} size={16} />
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>
      )}

      <Card c={c}>
        <CardTitle
          c={c}
          title={t('player.recentMatches')}
          right={matches.length > 5 ? (
            <TouchableOpacity onPress={() => onTab('partidos')} hitSlop={8}>
              <Text style={[ui.link, { color: c.accent }]}>{t('player.seeAllMatches', { count: matches.length })}</Text>
            </TouchableOpacity>
          ) : undefined}
        />
        {matchesLoading && matches.length === 0 ? (
          <ActivityIndicator color={c.accent} style={{ paddingVertical: 12 }} />
        ) : matches.length === 0 ? (
          <Text style={[ui.empty, { color: c.textTertiary }]}>{t('player.noStoredMatches')}</Text>
        ) : (
          matches.slice(0, 5).map((pm, i) => <MatchRow key={pm.match.id} pm={pm} c={c} t={t} first={i === 0} onPress={() => onMatch(pm)} />)
        )}
      </Card>

      {honours && honours.wins > 0 && (
        <Card c={c}>
          <CardTitle
            c={c}
            title={t('player.honours')}
            right={
              <TouchableOpacity onPress={() => onTab('carrera')} hitSlop={8}>
                <Text style={[ui.link, { color: c.accent }]}>{t('player.titlesCount', { count: honours.wins })} ›</Text>
              </TouchableOpacity>
            }
          />
          <View style={ui.trophyGrid}>
            {honours.groups.filter(g => g.won.length > 0).slice(0, 6).map(g => (
              <View key={`${g.name}|${g.country}`} style={[ui.trophyCell, { backgroundColor: c.surface }]}>
                <Text style={[ui.trophyCount, { color: c.textPrimary }]}>{g.won.length}</Text>
                <Text style={[ui.trophyName, { color: c.textSecondary }]} numberOfLines={2}>{g.name}</Text>
              </View>
            ))}
          </View>
        </Card>
      )}

      {personal.length > 0 && (
        <Card c={c}>
          <CardTitle c={c} title={t('player.personalData')} />
          <View style={ui.kv}>
            {personal.map(p => (
              <View key={p.label} style={[ui.kvCell, { backgroundColor: c.surface }]}>
                <Text style={[ui.kvLabel, { color: c.textTertiary }]}>{p.label}</Text>
                <Text style={[ui.kvValue, { color: c.textPrimary }]}>{p.value}</Text>
              </View>
            ))}
          </View>
        </Card>
      )}
    </>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// TAB: Partidos
// ══════════════════════════════════════════════════════════════════════════════

const PartidosTab: React.FC<{ matches: PlayerMatch[]; loading: boolean; filling: boolean; comp: string; onMatch: (pm: PlayerMatch) => void }> = ({ matches, loading, filling, comp, onMatch }) => {
  const c = useThemeColors();
  const { t } = useTranslation();
  const list = comp === 'all' ? matches : matches.filter(m => m.match.leagueId === comp);
  const monthsFull = t('dates.monthsFull', { returnObjects: true }) as string[];
  const groups: { key: string; items: PlayerMatch[] }[] = [];
  for (const pm of list) {
    const key = (pm.match.date ?? '').slice(0, 7);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(pm); else groups.push({ key, items: [pm] });
  }
  if ((loading || filling) && list.length === 0) return <ActivityIndicator color={c.accent} style={{ paddingVertical: 24 }} />;
  if (list.length === 0) return <Card c={c}><Text style={[ui.empty, { color: c.textTertiary }]}>{t('player.noStoredMatches')}</Text></Card>;
  const goals = list.reduce((a, m) => a + m.line.goals, 0);
  const assists = list.reduce((a, m) => a + m.line.assists, 0);
  return (
    <>
      <View style={ui.summaryRow}>
        <Text style={[ui.small, { color: c.textTertiary, flexShrink: 1 }]}>
          {t('player.matchesSummary', { matches: list.length, goals, assists })}
        </Text>
        {filling && (
          <View style={ui.fillingRow}>
            <ActivityIndicator size="small" color={c.textTertiary} />
            <Text style={[ui.small, { color: c.textTertiary }]}>{t('player.findingMatches')}</Text>
          </View>
        )}
      </View>
      {groups.map(g => (
        <View key={g.key} style={{ gap: 6 }}>
          <Text style={[ui.month, { color: c.textTertiary }]}>{monthsFull[Number(g.key.slice(5, 7)) - 1] ?? ''} {g.key.slice(0, 4)}</Text>
          <Card c={c} style={{ paddingVertical: 4 }}>
            {g.items.map((pm, i) => <MatchRow key={pm.match.id} pm={pm} c={c} t={t} first={i === 0} onPress={() => onMatch(pm)} />)}
          </Card>
        </View>
      ))}
    </>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// TAB: Estadísticas
// ══════════════════════════════════════════════════════════════════════════════

const EstadisticasTab: React.FC<{ group: PlayerSeasonGroup | null; comp: string; isGoalkeeper: boolean; perNinety: boolean; onPer90: (v: boolean) => void }> = ({ group, comp, isGoalkeeper, perNinety, onPer90 }) => {
  const c = useThemeColors();
  const { t, i18n } = useTranslation();
  if (!group) return <Card c={c}><Text style={[ui.empty, { color: c.textTertiary }]}>{t('player.noStats')}</Text></Card>;
  const rows: PlayerCompRow[] = comp === 'all' ? group.comps : group.comps.filter(r => r.leagueId === comp);
  const s: PlayerTotals = sumTotals(rows);
  const m = s.minutes;
  const canPer90 = m > 0;
  const p = perNinety && canPer90;
  const v = (x: number, digits = 2) => (p ? per90(x, m).toFixed(digits) : fmtInt(x, i18n.language));
  const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : '–');
  type Item = [string, string, string?] | false;
  const section = (title: string, items: Item[]) => {
    const shown = items.filter(Boolean) as [string, string, string?][];
    if (!shown.length) return null;
    return (
      <Card c={c}>
        <CardTitle c={c} title={title} />
        {shown.map(([label, value, note], i) => (
          <View key={label} style={[ui.stat, i > 0 && { borderTopColor: c.border, borderTopWidth: 1 }]}>
            <Text style={[ui.statLabel, { color: c.textSecondary }]}>{label}</Text>
            <Text style={[ui.statValue, { color: c.textPrimary }]}>
              {value}{note ? <Text style={[ui.statNote, { color: c.textTertiary }]}>  {note}</Text> : null}
            </Text>
          </View>
        ))}
      </Card>
    );
  };
  return (
    <>
      {canPer90 && <Segmented c={c} options={[t('player.total'), t('player.per90')]} value={p ? 1 : 0} onChange={x => onPer90(x === 1)} />}
      {section(t('player.general'), [
        [t('player.appearances'), String(s.apps), s.starts ? t('player.startsCount', { count: s.starts }) : undefined],
        s.minutes > 0 && [t('player.minutes'), `${fmtInt(s.minutes, i18n.language)}'`],
        !!s.rating && [t('player.rating'), (s.rating as number).toFixed(2)],
      ])}
      {isGoalkeeper && section(t('player.goalkeeper'), [
        [t('player.saves'), v(s.saves)],
        [t('player.goalsConceded'), v(s.conceded)],
      ])}
      {section(t('player.attack'), [
        [t('player.goals'), v(s.goals)],
        s.shots > 0 && [t('player.shots'), v(s.shots, 1)],
        s.shots > 0 && [t('player.shotsOnTargetLabel'), v(s.shotsOn, 1), pct(s.shotsOn, s.shots)],
        s.shots > 0 && [t('player.shotConversion'), pct(s.goals, s.shots)],
        (s.penScored + s.penMissed) > 0 && [t('player.penaltiesLabel'), t('player.penaltiesValue', { scored: s.penScored, total: s.penScored + s.penMissed })],
        s.goals > 0 && s.minutes > 0 && [t('player.minutesPerGoal'), `${Math.round(s.minutes / s.goals)}'`],
      ])}
      {section(t('player.creation'), [
        [t('player.assists'), v(s.assists)],
        s.keyPasses > 0 && [t('player.keyPassesLabel'), v(s.keyPasses)],
        s.passes > 0 && [t('player.passes'), v(s.passes, 1)],
        s.dribbles > 0 && [t('player.dribblesWon'), v(s.dribblesWon), `${t('player.ofAttempts', { count: p ? per90(s.dribbles, m).toFixed(2) : s.dribbles })} · ${pct(s.dribblesWon, s.dribbles)}`],
      ])}
      {section(t('player.duelsDefense'), [
        s.duels > 0 && [t('player.duelsWon'), v(s.duelsWon, 1), pct(s.duelsWon, s.duels)],
        s.foulsDrawn > 0 && [t('player.foulsDrawn'), v(s.foulsDrawn)],
        s.foulsCommitted > 0 && [t('player.foulsCommitted'), v(s.foulsCommitted)],
        s.tackles > 0 && [t('player.tackles'), v(s.tackles)],
        s.interceptions > 0 && [t('player.interceptions'), v(s.interceptions)],
        s.blocks > 0 && [t('player.blocks'), v(s.blocks)],
      ])}
      {section(t('player.discipline'), [
        [t('player.yellowCardsLong'), String(s.yellow)],
        [t('player.redCardsLong'), String(s.red)],
      ])}
    </>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// TAB: Carrera
// ══════════════════════════════════════════════════════════════════════════════

const seasonSpan = (s: number, split: boolean) => (split ? `${s}/${String(s + 1).slice(2)}` : String(s));

const INJURIES_SHOWN = 6;

const CarreraTab: React.FC<{
  data: PlayerDetailData; teamSeasons: PlayerTeamSeason[]; extras: FbPlayerExtrasDoc | null; honours: Honours | null;
  /** Every closed season is loaded: stint totals can be shown. */
  careerComplete: boolean; careerLoading: boolean;
  onTeam: (id: number, name: string, logo: string) => void;
}> = ({ data, teamSeasons, extras, honours, careerComplete, careerLoading, onTeam }) => {
  const c = useThemeColors();
  const { t } = useTranslation();
  const [mode, setMode] = useState<0 | 1>(0);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [withRunnerUps, setWithRunnerUps] = useState<0 | 1>(0);
  const [allInjuries, setAllInjuries] = useState(false);
  const hasNational = teamSeasons.some(r => r.national);
  const rows = teamSeasons.filter(r => (mode === 1) === r.national);
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  const fmtDate = (d: string | null) => (d && /^\d{4}-\d{2}-\d{2}/.test(d)
    ? `${Number(d.slice(8, 10))} ${months[Number(d.slice(5, 7)) - 1] ?? ''} ${d.slice(0, 4)}` : '');
  const feeLabel = (s: PlayerStint) => {
    const tr = extras ? stintTransfer(s, extras.transfers) : null;
    const kind = transferKind(tr?.type ?? null);
    if (!tr || !kind) return null;
    return kind === 'fee' ? tr.type : t(kind === 'loan' ? 'player.transferLoan' : 'player.transferFree');
  };
  const honourGroups = (honours?.groups ?? []).filter(g => g.won.length > 0 || (withRunnerUps === 1 && g.runnerUp.length > 0));
  const injuries = extras?.sidelined ?? [];
  const total = sumTotals(rows.map(r => r.total));
  const splitFor = (teamId: string) => teamSeasons.find(r => r.teamId === teamId)?.label.includes('/') ?? true;
  const clubs = data.stints.filter(s => !s.national);
  const national = data.stints.find(s => s.national);
  const range = (s: PlayerStint) => {
    const split = splitFor(s.teamId);
    const span = s.current
      ? `${seasonSpan(s.from, split)} – ${t('player.present')}`
      : s.from === s.to ? seasonSpan(s.from, split) : `${seasonSpan(s.from, split)} – ${seasonSpan(s.to, split)}`;
    if (!careerComplete) return span;
    const tot = stintTotals(s, teamSeasons);
    return tot.seasons ? `${span} · ${tot.apps} ${t('player.matchesShort')} · ${tot.goals} ${t('player.goalsAbbr')}` : span;
  };

  return (
    <>
      {data.stints.length > 0 && (
        <Card c={c}>
          <CardTitle c={c} title={t('player.trajectory')} />
          {clubs.map((s, i) => (
            <TouchableOpacity key={`${s.teamId}-${s.from}`} style={ui.tlRow} onPress={() => onTeam(Number(s.teamId), s.team, s.teamLogo)} activeOpacity={0.7}>
              <View style={ui.tlRail}>
                <View style={[ui.tlLine, { backgroundColor: c.border, top: i === 0 ? '50%' : 0, bottom: i === clubs.length - 1 ? '50%' : 0 }]} />
                <View style={[ui.tlLogo, { backgroundColor: c.card }]}><Crest uri={s.teamLogo} size={26} /></View>
              </View>
              <View style={ui.rowMain}>
                <Text style={[ui.rowTitle, { color: c.textPrimary }]} numberOfLines={1}>{teamName(s.teamId, s.team)}</Text>
                <Text style={[ui.rowSub, { color: c.textTertiary }]}>{range(s)}</Text>
              </View>
              {feeLabel(s) ? (
                <View style={[ui.fee, { backgroundColor: c.surface }]}>
                  <Text style={[ui.feeText, { color: c.textSecondary }]}>{feeLabel(s)}</Text>
                </View>
              ) : null}
            </TouchableOpacity>
          ))}
          {national && (
            <TouchableOpacity style={[ui.row, clubs.length > 0 && { borderTopColor: c.border, borderTopWidth: 1, marginTop: 4 }]} onPress={() => onTeam(Number(national.teamId), national.team, national.teamLogo)} activeOpacity={0.7}>
              <Crest uri={national.teamLogo} size={26} />
              <View style={ui.rowMain}>
                <Text style={[ui.rowTitle, { color: c.textPrimary }]}>{teamName(national.teamId, national.team)}</Text>
                <Text style={[ui.rowSub, { color: c.textTertiary }]}>{(() => {
                  const since = t('player.nationalSince', { year: national.from });
                  const tot = careerComplete ? stintTotals(national, teamSeasons) : null;
                  return tot?.seasons ? `${since} · ${tot.apps} ${t('player.matchesShort')} · ${tot.goals} ${t('player.goalsAbbr')}` : since;
                })()}</Text>
              </View>
            </TouchableOpacity>
          )}
        </Card>
      )}

      {teamSeasons.length > 0 && (
        <Card c={c}>
          <CardTitle
            c={c}
            title={t('player.seasonBySeason')}
            right={careerLoading ? (
              <View style={ui.fillingRow}>
                <ActivityIndicator size="small" color={c.textTertiary} />
                <Text style={[ui.small, { color: c.textTertiary }]}>{t('player.loadingSeasons')}</Text>
              </View>
            ) : undefined}
          />
          {hasNational && <Segmented c={c} options={[t('player.clubs'), t('player.nationalTeam')]} value={mode} onChange={setMode} />}
          <View style={[ui.row, { paddingVertical: 4, marginTop: hasNational ? 6 : 0 }]}>
            <Text style={[ui.headText, ui.rowMain, { color: c.textTertiary }]}>{t('player.seasonHeader')}</Text>
            <Text style={[ui.numW, ui.headText, { color: c.textTertiary }]}>{t('player.matchesShort')}</Text>
            <Text style={[ui.numW, ui.headText, { color: c.textTertiary }]}>{t('player.goalsAbbr')}</Text>
            <Text style={[ui.numW, ui.headText, { color: c.textTertiary }]}>{t('player.assistsAbbr')}</Text>
            <View style={{ width: 14 }} />
          </View>
          {rows.map(r => {
            const key = `${r.season}-${r.teamId}`;
            const isOpen = !!open[key];
            return (
              <View key={key}>
                <TouchableOpacity style={[ui.row, { borderTopColor: c.border, borderTopWidth: 1 }]} onPress={() => setOpen(o => ({ ...o, [key]: !o[key] }))} activeOpacity={0.7}>
                  <Crest uri={r.teamLogo} size={20} />
                  <View style={ui.rowMain}>
                    <Text style={[ui.rowTitle, { color: c.textPrimary }]}>{r.label}</Text>
                    <Text style={[ui.rowSub, { color: c.textTertiary }]} numberOfLines={1}>{teamName(r.teamId, r.team)}</Text>
                  </View>
                  <Text style={[ui.numW, { color: c.textPrimary }]}>{r.total.apps}</Text>
                  <Text style={[ui.numW, { color: c.textPrimary }]}>{r.total.goals}</Text>
                  <Text style={[ui.numW, { color: c.textPrimary }]}>{r.total.assists}</Text>
                  <Text style={[ui.chev, { color: c.textTertiary }]}>{isOpen ? '−' : '+'}</Text>
                </TouchableOpacity>
                {isOpen && r.comps.map(x => (
                  <View key={x.leagueId} style={[ui.row, ui.subRow]}>
                    <LeagueMark id={x.leagueId} logo={x.leagueLogo} size={16} />
                    <Text style={[ui.rowMain, ui.subRowText, { color: c.textSecondary }]} numberOfLines={1}>{compName(x.leagueId, x.league)}</Text>
                    <Text style={[ui.numW, ui.subRowNum, { color: c.textSecondary }]}>{x.apps}</Text>
                    <Text style={[ui.numW, ui.subRowNum, { color: c.textSecondary }]}>{x.goals}</Text>
                    <Text style={[ui.numW, ui.subRowNum, { color: c.textSecondary }]}>{x.assists}</Text>
                    <View style={{ width: 14 }} />
                  </View>
                ))}
              </View>
            );
          })}
          {rows.length > 1 && (
            <View style={[ui.row, { borderTopColor: c.border, borderTopWidth: 1 }]}>
              <View style={ui.rowMain}>
                <Text style={[ui.rowTitle, { color: c.textPrimary }]}>{t('player.total')}</Text>
                {mode === 0 && <Text style={[ui.rowSub, { color: c.textTertiary }]}>{t('player.officialTotalNote')}</Text>}
              </View>
              <Text style={[ui.numW, ui.totalNum, { color: c.textPrimary }]}>{total.apps}</Text>
              <Text style={[ui.numW, ui.totalNum, { color: c.textPrimary }]}>{total.goals}</Text>
              <Text style={[ui.numW, ui.totalNum, { color: c.textPrimary }]}>{total.assists}</Text>
              <View style={{ width: 14 }} />
            </View>
          )}
        </Card>
      )}

      {honours && (honours.wins > 0 || honours.runnerUps > 0) && (
        <Card c={c}>
          <CardTitle
            c={c}
            title={t('player.honours')}
            right={
              <Text style={[ui.small, { color: c.textTertiary }]}>
                {[t('player.titlesCount', { count: honours.wins }), honours.runnerUps ? t('player.runnerUpsCount', { count: honours.runnerUps }) : ''].filter(Boolean).join(' · ')}
              </Text>
            }
          />
          {honours.runnerUps > 0 && (
            <Segmented c={c} options={[t('player.titlesOnly'), t('player.withRunnerUps')]} value={withRunnerUps} onChange={setWithRunnerUps} />
          )}
          {honourGroups.map((g, i) => (
            <View key={`${g.name}|${g.country}`} style={[ui.honour, i > 0 && { borderTopColor: c.border, borderTopWidth: 1 }]}>
              <View style={ui.honourHead}>
                <Text style={[ui.rowTitle, { color: c.textPrimary, flex: 1 }]}>{g.name}</Text>
                {g.won.length > 0 && <Text style={[ui.honourCount, { color: c.textPrimary }]}>×{g.won.length}</Text>}
              </View>
              {g.won.length > 0 && <Text style={[ui.rowSub, { color: c.textTertiary }]}>{g.won.join(' · ')}</Text>}
              {withRunnerUps === 1 && g.runnerUp.length > 0 && (
                <Text style={[ui.rowSub, { color: c.textTertiary }]}>{t('player.runnerUpPrefix')}: {g.runnerUp.join(' · ')}</Text>
              )}
              {g.country ? <Text style={[ui.honourCountry, { color: c.textTertiary }]}>{translateLeagueCountry(g.country)}</Text> : null}
            </View>
          ))}
        </Card>
      )}

      {injuries.length > 0 && (
        <Card c={c}>
          <CardTitle c={c} title={t('player.injuries')} right={<Text style={[ui.small, { color: c.textTertiary }]}>{injuries.length}</Text>} />
          {(allInjuries ? injuries : injuries.slice(0, INJURIES_SHOWN)).map((inj, i) => {
            const days = inj.end ? Math.round((Date.parse(inj.end) - Date.parse(inj.start)) / 86_400_000) + 1 : null;
            return (
              <View key={`${inj.start}-${i}`} style={[ui.row, i > 0 && { borderTopColor: c.border, borderTopWidth: 1 }]}>
                <View style={ui.rowMain}>
                  <Text style={[ui.rowTitle, { color: c.textPrimary }]}>{translateAbsenceReason(inj.type) || inj.type}</Text>
                  <Text style={[ui.rowSub, { color: c.textTertiary }]}>
                    {fmtDate(inj.start)} – {inj.end ? fmtDate(inj.end) : t('player.ongoing')}
                  </Text>
                </View>
                {days != null && days > 0 && <Text style={[ui.small, { color: c.textSecondary }]}>{t('player.injuryDays', { count: days })}</Text>}
              </View>
            );
          })}
          {injuries.length > INJURIES_SHOWN && (
            <TouchableOpacity onPress={() => setAllInjuries(v => !v)} style={{ paddingTop: 8 }} hitSlop={8}>
              <Text style={[ui.link, { color: c.accent }]}>{allInjuries ? t('player.showLess') : t('player.showAll', { count: injuries.length })}</Text>
            </TouchableOpacity>
          )}
        </Card>
      )}

      {data.stints.length === 0 && teamSeasons.length === 0 && (
        <Card c={c}><Text style={[ui.empty, { color: c.textTertiary }]}>{t('player.noHistory')}</Text></Card>
      )}
    </>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════════════════

export const PlayerDetailScreen: React.FC<Props> = ({ route }) => {
  const { playerId, playerName, playerImage, teamName: paramTeam, teamLogo, jerseyNumber } = route.params;
  const c = useThemeColors();
  const { t, i18n } = useTranslation();
  const { isDark } = useDarkMode();
  const navigation = useNavigation<Nav>();
  const { isFollowingPlayer, toggleFollowPlayer } = useFavorites();
  const { data, loading } = usePlayerDetail(playerId, playerName, playerImage, paramTeam, teamLogo, jerseyNumber);
  const isFollowing = isFollowingPlayer(String(playerId));

  const [activeTab, setActiveTab] = useState<Tab>('resumen');
  const [pickedSeason, setPickedSeason] = useState<number | null>(null);
  const [comp, setComp] = useState('all');
  const [perNinety, setPerNinety] = useState(false);

  const extras = usePlayerExtras(playerId);
  const honours = useMemo(() => (extras ? groupHonours(extras.trophies) : null), [extras]);

  const seasons = data?.seasons ?? [];
  const rawGroup = seasons.find(s => s.season === pickedSeason) ?? seasons[0] ?? null;
  const season = rawGroup?.season ?? null;
  const teamIds = useMemo(() => [...new Set((rawGroup?.comps ?? []).map(r => r.teamId))].sort(), [rawGroup]);
  const { matches: storedMatches, loading: matchesLoading, filling } = usePlayerMatches(playerId, season, teamIds);
  const nationalIds = useMemo(() => {
    const ids = new Set((rawGroup?.comps ?? []).filter(r => r.national).map(r => r.teamId));
    if (data?.nationalTeam) ids.add(String(data.nationalTeam.id));
    return ids;
  }, [rawGroup, data?.nationalTeam]);
  // Same rule as the season totals: club friendlies (pre-season tours) don't count.
  const matches = useMemo(() => storedMatches.filter(({ match, line }) => {
    const team = line.side === 'home' ? match.homeTeam : match.awayTeam;
    return nationalIds.has(team.id) || !isFriendliesLeague(match.league);
  }), [storedMatches, nationalIds]);
  // The season block lags behind the provider's own match data: each
  // competition keeps the larger count (see reconcileSeason).
  const group = useMemo(() => {
    if (!rawGroup) return null;
    const tallies: MatchTally[] = matches.filter(m => m.match.season == null || m.match.season === rawGroup.season).map(({ match, line }) => {
      const team = line.side === 'home' ? match.homeTeam : match.awayTeam;
      return {
        leagueId: match.leagueId, league: match.league, leagueLogo: match.leagueLogo ?? '',
        teamId: team.id, team: team.name, teamLogo: team.logo, national: nationalIds.has(team.id),
        minutes: line.minutes, started: line.started, goals: line.goals, assists: line.assists, yellow: line.yellow, red: line.red,
      };
    });
    return reconcileSeason(rawGroup, tallies);
  }, [rawGroup, matches, nationalIds]);
  // Closed seasons are asked for only when the Carrera tab is opened.
  const { career, loading: careerLoading } = usePlayerCareer(playerId, activeTab === 'carrera');
  // Carrera shows the same numbers for the season whose matches are loaded.
  const teamSeasons = useMemo(() => {
    const list = data ? careerTeamSeasons(data, career) : [];
    if (!group) return list;
    return list.map(ts => {
      if (ts.season !== group.season) return ts;
      const comps = group.comps.filter(r => r.teamId === ts.teamId);
      return comps.length ? { ...ts, comps, total: sumTotals(comps) } : ts;
    });
  }, [data, career, group]);
  // A competition picked in another season may not exist in this one.
  const compInSeason = comp === 'all' || !!group?.comps.some(r => r.leagueId === comp) ? comp : 'all';

  const scrollRef = useRef<ScrollView>(null);
  const tabBarY = useRef(0);
  const scrollYValue = useRef(0);
  const goTab = (tab: Tab) => {
    setActiveTab(tab);
    // Keep the tab bar in place when switching from far down the page.
    if (scrollYValue.current > tabBarY.current) scrollRef.current?.scrollTo({ y: tabBarY.current, animated: false });
  };
  const openComp = (id: string) => { setComp(id); goTab('estadisticas'); };
  const openMatch = (pm: PlayerMatch) => navigation.push('MatchDetail', { match: pm.match });
  const openTeam = (id: number, name: string, logo: string) => { if (id > 0) navigation.push('TeamDetail', { teamId: id, teamName: name, teamLogo: logo }); };

  // ── Swipe between tabs ──
  // Same pattern as MatchDetail/LeagueDetail: only clearly horizontal gestures;
  // vertical scrolling passes through to the ScrollView.
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const tabSwipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderRelease: (_, g) => {
        const dir = g.dx <= -55 ? 1 : g.dx >= 55 ? -1 : 0;
        if (!dir) return;
        const next = TAB_KEYS.indexOf(activeTabRef.current) + dir;
        if (next >= 0 && next < TAB_KEYS.length) setActiveTab(TAB_KEYS[next]);
      },
    }),
  ).current;

  // ── Scroll animation (compact name in the top bar) ──
  const scrollY = useRef(new Animated.Value(0)).current;
  const compactOpacity = scrollY.interpolate({ inputRange: [80, 140], outputRange: [0, 1], extrapolate: 'clamp' });

  const hText = isDark ? '#fff' : '#111827';
  const hBtnBg = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.07)';

  const name = data?.name || playerName;
  const photo = data?.photo || playerImage || '';
  const club = data?.club ?? (paramTeam ? { id: 0, name: paramTeam, logo: teamLogo ?? '' } : null);
  const number = data?.number ?? (jerseyNumber || null);
  const facts = [
    data?.age && { v: String(data.age), l: t('player.yearsLabel') },
    data?.heightCm && { v: `${data.heightCm} cm`, l: t('player.heightLabel') },
    number && { v: String(number), l: t('player.numberLabel') },
    data?.position && { v: t(`player.posShort.${data.position}`), l: t('player.positionLabel') },
  ].filter(Boolean) as { v: string; l: string }[];

  const TABS: { key: Tab; label: string }[] = [
    { key: 'resumen', label: t('player.summaryTab') },
    { key: 'partidos', label: t('player.matchesTab') },
    { key: 'estadisticas', label: t('player.statsTab') },
    { key: 'carrera', label: t('player.careerTab') },
  ];
  const showSeasonChips = activeTab !== 'carrera';
  const pickSeason = (s: number) => { setPickedSeason(s); setComp('all'); };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* ── Top bar ── */}
      <View style={[ps.topBar, { backgroundColor: c.bg }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={[ps.navBtn, { backgroundColor: hBtnBg }]} activeOpacity={0.7}>
          <BackArrow color={hText} />
        </TouchableOpacity>
        <Animated.View style={[ps.compactCenter, { opacity: compactOpacity }]}>
          {isImageUri(photo) && <Image source={{ uri: photo }} style={ps.compactPhoto} contentFit="cover" />}
          <Text style={[ps.compactName, { color: hText }]} numberOfLines={1}>{name}</Text>
        </Animated.View>
        <TouchableOpacity style={[ps.navBtn, { backgroundColor: hBtnBg }]} activeOpacity={0.7}>
          <ShareIcon color={hText} size={16} />
        </TouchableOpacity>
      </View>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[1]}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
          useNativeDriver: false,
          listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => { scrollYValue.current = e.nativeEvent.contentOffset.y; },
        })}
        scrollEventThrottle={16}
      >
        {/* ── Hero ── */}
        <View style={ps.hero}>
          <View style={ps.heroRow}>
            <View style={[ps.photoWrap, { backgroundColor: c.card, borderColor: c.border }]}>
              {isImageUri(photo) ? <Image source={{ uri: photo }} style={ps.photo} contentFit="cover" /> : <Text style={{ fontSize: 36 }}>{data?.nationalityFlag ?? '👤'}</Text>}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[ps.name, { color: c.textPrimary }]} numberOfLines={2}>{name}</Text>
              <View style={ps.affRow}>
                {club ? (
                  <TouchableOpacity style={ps.aff} disabled={!club.id} onPress={() => openTeam(club.id, club.name, club.logo)} activeOpacity={0.7}>
                    <Crest uri={club.logo} size={18} />
                    <Text style={[ps.affText, { color: club.id ? c.accent : c.textSecondary }]} numberOfLines={1}>{club.name}</Text>
                  </TouchableOpacity>
                ) : null}
                {data?.nationality ? (
                  <TouchableOpacity
                    style={ps.aff}
                    disabled={!data.nationalTeam}
                    onPress={() => data.nationalTeam && openTeam(data.nationalTeam.id, data.nationalTeam.name, data.nationalTeam.logo)}
                    activeOpacity={0.7}
                  >
                    <Text style={{ fontSize: 14 }}>{data.nationalityFlag}</Text>
                    <Text style={[ps.affText, { color: data.nationalTeam ? c.accent : c.textSecondary }]} numberOfLines={1}>{data.nationality}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {data?.injured && (
                <View style={[ps.injured, { backgroundColor: c.liveDim }]}>
                  <Text style={[ps.injuredText, { color: c.live }]}>{t('player.injured')}</Text>
                </View>
              )}
            </View>
          </View>

          <TouchableOpacity
            style={[ps.follow, { borderColor: c.border }, isFollowing && { backgroundColor: c.accent, borderColor: c.accent }]}
            onPress={() => toggleFollowPlayer(String(playerId))}
            activeOpacity={0.8}
          >
            <Text style={[ps.followText, { color: isFollowing ? '#fff' : c.textPrimary }]}>{isFollowing ? t('player.following') : t('player.follow')}</Text>
          </TouchableOpacity>

          {facts.length > 0 && (
            <View style={[ps.facts, { backgroundColor: c.card, borderColor: c.border }]}>
              {facts.map((f, i) => (
                <View key={f.l} style={[ps.fact, i > 0 && { borderLeftColor: c.border, borderLeftWidth: 1 }]}>
                  <Text style={[ps.factValue, { color: c.textPrimary }]} numberOfLines={1}>{f.v}</Text>
                  <Text style={[ps.factLabel, { color: c.textTertiary }]} numberOfLines={1}>{f.l}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* ── Tab bar (sticky) ──
         * On iOS the sticky-header wrapper takes over the child's style (the
         * child gets flex:1), so the row lives on an inner View — with the
         * row on the sticky child itself the four tabs stacked vertically on
         * the phone (owner's iPhone, 1-dic-2026). */}
        <View
          style={[ps.tabBar, { backgroundColor: c.bg, borderBottomColor: c.border }]}
          onLayout={e => { tabBarY.current = e.nativeEvent.layout.y; }}
        >
          <View style={ps.tabRow}>
          {TABS.map(tab => {
            const active = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => goTab(tab.key)}
                style={[ps.tab, { width: SCREEN_WIDTH / TABS.length }, active && { borderBottomColor: c.accent }]}
                activeOpacity={0.7}
              >
                <Text style={[ps.tabText, { color: active ? c.accent : c.textTertiary }, active && { fontWeight: '700' }]} numberOfLines={1}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
          </View>
        </View>

        {/* ── Tab content ── */}
        {loading && !data ? (
          <SkeletonPlayerDetail />
        ) : !data ? (
          <View style={{ alignItems: 'center', paddingTop: 80, gap: 10 }}>
            <Text style={{ fontSize: 36 }}>👤</Text>
            <Text style={{ fontSize: 14, color: c.textSecondary }}>{t('player.unavailable')}</Text>
          </View>
        ) : (
          <View style={ps.content} {...tabSwipe.panHandlers}>
            {showSeasonChips && (
              <SeasonChips c={c} t={t} seasons={seasons} season={season} onSeason={pickSeason} onEarlier={() => goTab('carrera')} />
            )}
            {group && (activeTab === 'partidos' || activeTab === 'estadisticas') && (
              <CompChips c={c} t={t} group={group} comp={compInSeason} onComp={setComp} />
            )}
            {activeTab === 'resumen' && (
              <ResumenTab data={data} group={group} matches={matches} matchesLoading={matchesLoading} honours={honours} onComp={openComp} onTab={goTab} onMatch={openMatch} />
            )}
            {activeTab === 'partidos' && <PartidosTab matches={matches} loading={matchesLoading} filling={filling} comp={compInSeason} onMatch={openMatch} />}
            {activeTab === 'estadisticas' && (
              <EstadisticasTab group={group} comp={compInSeason} isGoalkeeper={data.position === 'goalkeeper'} perNinety={perNinety} onPer90={setPerNinety} />
            )}
            {activeTab === 'carrera' && (
              <CarreraTab
                data={data} teamSeasons={teamSeasons} extras={extras} honours={honours}
                careerComplete={!!career && career.pending === 0} careerLoading={careerLoading} onTeam={openTeam}
              />
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const ui = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: 1, padding: 14 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  cardTitle: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2, flexShrink: 1 },
  small: { fontSize: 12, fontWeight: '500' },
  link: { fontSize: 12.5, fontWeight: '700' },
  empty: { fontSize: 13, textAlign: 'center', paddingVertical: 14 },
  chipsScroll: { marginHorizontal: -16, flexGrow: 0 },
  chips: { paddingHorizontal: 16, gap: 6 },
  chip: { height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipText: { fontSize: 12.5, fontWeight: '600' },
  seg: { flexDirection: 'row', borderRadius: 10, borderWidth: 1, padding: 3 },
  segBtn: { flex: 1, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  segText: { fontSize: 13, fontWeight: '700' },
  bigRow: { flexDirection: 'row' },
  bigCell: { flex: 1, alignItems: 'center' },
  bigValue: { fontSize: 24, fontWeight: '900', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  bigLabel: { fontSize: 11, fontWeight: '600' },
  split: { flexDirection: 'row', gap: 8, marginTop: 12 },
  splitCell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10 },
  splitText: { fontSize: 12.5, flexShrink: 1 },
  headCols: { flexDirection: 'row', alignItems: 'center' },
  headText: { fontSize: 10.5, fontWeight: '700' },
  num: { width: 32, textAlign: 'center', fontSize: 13.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  /** Career totals reach four digits (1,064 matches). */
  numW: { width: 40, textAlign: 'center', fontSize: 13.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  totalNum: { fontSize: 12.5, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  rowMain: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 13.5, fontWeight: '700' },
  rowSubLine: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  rowSub: { fontSize: 11.5, fontWeight: '500', flexShrink: 1 },
  rating: { minWidth: 36, height: 22, paddingHorizontal: 5, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  ratingText: { color: '#fff', fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  icons: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconText: { fontSize: 11, fontWeight: '700' },
  card8: { width: 8, height: 11, borderRadius: 1.5 },
  result: { minWidth: 44, paddingVertical: 3, borderRadius: 6, alignItems: 'center' },
  resultText: { fontSize: 12.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  form: { flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 100, marginTop: 4 },
  formCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4, height: '100%' },
  formValue: { fontSize: 10.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  formBar: { width: '100%', borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  kv: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kvCell: { width: '47%', flexGrow: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12 },
  kvLabel: { fontSize: 11, fontWeight: '600' },
  kvValue: { fontSize: 14, fontWeight: '700', marginTop: 1 },
  stat: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9, gap: 10 },
  statLabel: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
  statValue: { fontSize: 14.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statNote: { fontSize: 12, fontWeight: '600' },
  month: { fontSize: 12, fontWeight: '700', marginTop: 4, marginLeft: 2 },
  tlRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  tlRail: { width: 28, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  tlLine: { position: 'absolute', width: 2, left: 13 },
  tlLogo: { borderRadius: 14, padding: 1 },
  chev: { width: 14, textAlign: 'center', fontSize: 16 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 2 },
  fillingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trophyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  trophyCell: { width: '31%', flexGrow: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center' },
  trophyCount: { fontSize: 20, fontWeight: '900' },
  trophyName: { fontSize: 11, fontWeight: '600', textAlign: 'center', lineHeight: 13 },
  fee: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  feeText: { fontSize: 11, fontWeight: '700' },
  honour: { paddingVertical: 9, gap: 2 },
  honourHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  honourCount: { fontSize: 14, fontWeight: '800' },
  honourCountry: { fontSize: 11, fontWeight: '500' },
  subRow: { paddingVertical: 5, paddingLeft: 30 },
  subRowText: { fontSize: 12.5, fontWeight: '600' },
  subRowNum: { fontSize: 12.5, fontWeight: '600' },
});

const ps = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 48, zIndex: 20 },
  navBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  compactCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 10 },
  compactPhoto: { width: 24, height: 24, borderRadius: 12 },
  compactName: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  hero: { paddingHorizontal: 16, paddingTop: 2, paddingBottom: 14 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  photoWrap: { width: 78, height: 78, borderRadius: 20, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  photo: { width: 78, height: 78 },
  name: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  affRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4, marginTop: 5 },
  aff: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%' },
  affText: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  injured: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, marginTop: 6 },
  injuredText: { fontSize: 11, fontWeight: '800' },
  follow: { marginTop: 12, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  followText: { fontSize: 13, fontWeight: '700' },
  facts: { flexDirection: 'row', marginTop: 14, borderRadius: 14, borderWidth: 1 },
  fact: { flex: 1, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 4 },
  factValue: { fontSize: 15, fontWeight: '800' },
  factLabel: { fontSize: 11, fontWeight: '600' },
  tabBar: { borderBottomWidth: 1 },
  tabRow: { flexDirection: 'row' },
  tab: { alignItems: 'center', paddingTop: 13, paddingBottom: 11, borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  tabText: { fontSize: 13.5, fontWeight: '600' },
  content: { paddingHorizontal: 16, paddingTop: 12, gap: 12 },
});
