// ── CupBracketView v3 — Stage-based vertical list with round pills ────────────
// Shows one stage at a time. Pills navigate between stages.
// Each stage shows its ties as full-width cards with scores and leg details.
// Works for any tournament size (from 4-team cups to 64-team qualifiers).
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Text } from '../ui/Text';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { useThemeColors } from '../theme/useTheme';
import type { CupRound, CupTie, CupLeg } from '../services/football/rounds';
import { translateTeamName } from '../utils/nationalTeams';
import { localizeCityName } from '../utils/cityI18n';
import { getDisplayVenueName, getDisplayVenueCity } from '../config/worldCupVenues';
import { isImageUri } from '../utils/imageUri';

// Shared flag: true while the user is dragging the horizontal round pills, so a
// parent tab-swipe PanResponder (LeagueDetailScreen) can yield and not steal the
// horizontal gesture. Same pattern as predictionsCarouselDragging in EnVivoTab.
export const bracketRoundPillsDragging = { current: false };

// ── Date helper: "2026-05-22" → "22/05" (DD/MM, Spanish format) ──────────────
const formatLegDate = (iso: string): string => {
  const parts = iso.split('-'); // ["2026", "05", "22"]
  if (parts.length < 3) return iso;
  return `${parts[2]}/${parts[1]}`;
};

/**
 * Render a friendly "11 jun" (day + localized 3-letter month) from an ISO
 * date string. Uses the device locale; falls back to the literal DD/MM
 * format if Intl is unavailable.
 */
const formatTieDate = (iso: string, lang: string): string => {
  const parts = iso.split('-');
  if (parts.length < 3) return iso;
  try {
    const d = new Date(`${iso}T00:00:00Z`);
    const monthShort = new Intl.DateTimeFormat(lang, { month: 'short', timeZone: 'UTC' })
      .format(d)
      .replace('.', '');
    return `${parseInt(parts[2], 10)} ${monthShort}`;
  } catch {
    return formatLegDate(iso);
  }
};

// ── Team Logo ─────────────────────────────────────────────────────────────────
const Logo: React.FC<{ uri: string; size?: number }> = ({ uri, size = 22 }) => {
  if (isImageUri(uri)) {
    return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: 3 }} contentFit="contain" />;
  }
  return <Text style={{ fontSize: size - 4 }}>{uri || '⚽'}</Text>;
};

// ── Stage status badge ────────────────────────────────────────────────────────
const StageBadge: React.FC<{ isCurrent: boolean; isFinished: boolean; tieCount: number }> = ({
  isCurrent, isFinished, tieCount,
}) => {
  const c = useThemeColors();
  const { t } = useTranslation();
  if (isCurrent) {
    return (
      <View style={[s.badge, { backgroundColor: 'rgba(0,224,150,0.12)' }]}>
        <View style={[s.badgeDot, { backgroundColor: '#00E096' }]} />
        <Text style={[s.badgeText, { color: '#00E096' }]}>{t('cup.inProgress', { count: tieCount })}</Text>
      </View>
    );
  }
  if (isFinished) {
    return (
      <View style={[s.badge, { backgroundColor: 'rgba(142,142,147,0.08)' }]}>
        <Text style={[s.badgeText, { color: '#8E8E93' }]}>{t('cup.finished', { count: tieCount })}</Text>
      </View>
    );
  }
  return (
    <View style={[s.badge, { backgroundColor: 'rgba(59,130,246,0.08)' }]}>
      <Text style={[s.badgeText, { color: '#3b82f6' }]}>{t('cup.next', { count: tieCount })}</Text>
    </View>
  );
};

// ── Leg detail row ────────────────────────────────────────────────────────────
const LegDetail: React.FC<{ leg: CupLeg; canonicalHomeId: string }> = ({ leg, canonicalHomeId }) => {
  const c = useThemeColors();
  const isReversed = leg.homeTeam.id !== canonicalHomeId;
  const played = leg.homeScore !== null && leg.awayScore !== null;
  const h = isReversed ? leg.awayScore : leg.homeScore;
  const a = isReversed ? leg.homeScore : leg.awayScore;

  return (
    <View style={s.legRow}>
      <View style={[s.legBullet, { backgroundColor: played ? '#00E096' : c.textTertiary }]} />
      <Text style={[s.legLabel, { color: c.textTertiary }]}>
        {leg.legLabel || formatLegDate(leg.date)}
      </Text>
      {played ? (
        <Text style={[s.legScore, { color: c.textSecondary }]}>{h}–{a}</Text>
      ) : (
        <Text style={[s.legScore, { color: c.textTertiary }]}>
          {formatLegDate(leg.date)}
        </Text>
      )}
    </View>
  );
};

// ── Tie Card (full-width) ─────────────────────────────────────────────────────
const TieCard: React.FC<{ tie: CupTie; onPress?: (tie: CupTie) => void }> = ({ tie, onPress }) => {
  const c = useThemeColors();
  const { t, i18n } = useTranslation();
  const currentLang = (i18n.language || 'es').slice(0, 2);
  const [expanded, setExpanded] = useState(tie.isCurrentMatch);
  const homeWon = tie.winner?.id === tie.homeTeam.id;
  const awayWon = tie.winner?.id === tie.awayTeam.id;
  const hasAgg = tie.aggregate !== null;
  const isTwoLeg = tie.legs.length > 1;
  const isInferred = tie.id.startsWith('inferred-');
  // A tie is "to be defined" ONLY when neither slot carries a meaningful label.
  // We compare against the localized "Por definir" text (not id '0') so slots
  // resolved to a bracket-path label — "Ganador Semifinal 1", "Ganador entre
  // X y Y", real teams — render as normal rows (with date/venue) instead of
  // collapsing to a single "Por definir". Both fallbackPlaceholderTeam and a
  // missing participant produce the toBeDefined text.
  const TBD_TEXT = t('cup.toBeDefined');
  const isTBD = tie.homeTeam.name === TBD_TEXT && tie.awayTeam.name === TBD_TEXT;

  const homeScore = hasAgg ? tie.aggregate!.home : tie.legs[0]?.homeScore;
  const awayScore = hasAgg ? tie.aggregate!.away : tie.legs[0]?.awayScore;
  const hasScore = homeScore !== null && homeScore !== undefined;
  // Penalty shootout result — populated by mapTie when the leg's scores[]
  // included a 'PENALTIES' row. Orient the shootout goals to the canonical
  // home/away perspective (two-leg ties may carry pens on a reversed leg) so
  // the "(4)" indicator sits next to the right team's score.
  const penLeg = tie.legs.find(
    l => typeof l.homePenScore === 'number' && typeof l.awayPenScore === 'number',
  );
  let homePen: number | null = null;
  let awayPen: number | null = null;
  if (penLeg) {
    const reversed = penLeg.homeTeam.id !== tie.homeTeam.id;
    homePen = reversed ? penLeg.awayPenScore! : penLeg.homePenScore!;
    awayPen = reversed ? penLeg.homePenScore! : penLeg.awayPenScore!;
  }

  if (isTBD) {
    return (
      <View style={[s.tieCard, { backgroundColor: c.surface, borderLeftColor: 'transparent' }]}>
        <Text style={{ color: c.textTertiary, fontSize: 13, fontStyle: 'italic', textAlign: 'center', paddingVertical: 8 }}>
          {t('cup.toBeDefined')}
        </Text>
      </View>
    );
  }

  const borderColor = tie.isCurrentMatch ? '#00E096' : isInferred ? 'rgba(59,130,246,0.3)' : 'transparent';
  const cardBg = isInferred ? c.surface : c.card;

  return (
    <TouchableOpacity
      style={[s.tieCard, { backgroundColor: cardBg, borderLeftColor: borderColor }]}
      activeOpacity={isTwoLeg || !!onPress ? 0.7 : 1}
      onPress={() => {
        if (isTwoLeg) setExpanded(e => !e);
        else onPress?.(tie);
      }}
    >
      {/* Inferred label */}
      {isInferred && (
        <Text style={[s.inferredLabel, { color: '#3b82f6' }]}>{`🔮 ${t('cup.projection')}`}</Text>
      )}
      {/* Aggregate label */}
      {hasAgg && isTwoLeg && (
        <Text style={[s.aggLabel, { color: c.textTertiary }]}>{t('cup.global')}</Text>
      )}

      {/* Home team row */}
      <View style={s.teamRow}>
        <Logo uri={tie.homeTeam.logo} />
        <Text
          style={[
            s.teamName,
            { color: awayWon ? c.textTertiary : c.textPrimary },
            homeWon && { fontWeight: '800' },
            awayWon && { textDecorationLine: 'line-through' },
          ]}
          numberOfLines={1}
        >
          {translateTeamName(tie.homeTeam.name)}
        </Text>
        <View style={s.scoreCell}>
          <Text style={[
            s.scoreNum,
            { color: homeWon ? '#00E096' : hasScore ? c.textPrimary : c.textTertiary },
            homeWon && { fontWeight: '900' },
          ]}>
            {hasScore ? homeScore : '–'}
          </Text>
          {homePen !== null && (
            <Text style={[s.penNum, { color: homeWon ? '#00E096' : c.textTertiary }]}>({homePen})</Text>
          )}
        </View>
      </View>

      {/* Away team row */}
      <View style={s.teamRow}>
        <Logo uri={tie.awayTeam.logo} />
        <Text
          style={[
            s.teamName,
            { color: homeWon ? c.textTertiary : c.textPrimary },
            awayWon && { fontWeight: '800' },
            homeWon && { textDecorationLine: 'line-through' },
          ]}
          numberOfLines={1}
        >
          {translateTeamName(tie.awayTeam.name)}
        </Text>
        <View style={s.scoreCell}>
          <Text style={[
            s.scoreNum,
            { color: awayWon ? '#00E096' : hasScore ? c.textPrimary : c.textTertiary },
            awayWon && { fontWeight: '900' },
          ]}>
            {hasScore ? awayScore : '–'}
          </Text>
          {awayPen !== null && (
            <Text style={[s.penNum, { color: awayWon ? '#00E096' : c.textTertiary }]}>({awayPen})</Text>
          )}
        </View>
      </View>

      {/* Date · venue · city — only when we have leg metadata (skip for
          inferred/projected ties where this would just say "Por definir") */}
      {!isInferred && tie.legs.length > 0 && (() => {
        const leg = tie.legs[0];
        const dateLabel = leg.date ? formatTieDate(leg.date, currentLang) : null;
        // World Cup 2026 venues get the FIFA-clean overlay (Estadio Ciudad de
        // México instead of Estadio Banorte, etc.). For other leagues we fall
        // back to the raw SportMonks name.
        const venueLabel = getDisplayVenueName(leg.venueId, leg.leagueId, leg.venueName);
        const cityRaw = getDisplayVenueCity(leg.venueId, leg.leagueId, leg.venueCity, leg.venueName);
        // City names also get the Spanish-localization pass ("New York" →
        // "Nueva York", "Munich" → "Múnich"). The WC overlay already gives
        // Spanish names for known venues so this is mostly a no-op for them.
        const cityLabel = cityRaw ? localizeCityName(cityRaw) : null;
        const segments: string[] = [];
        if (dateLabel) segments.push(dateLabel);
        if (venueLabel) segments.push(venueLabel);
        if (cityLabel && cityLabel !== venueLabel) segments.push(cityLabel);
        // Shootout result now lives inline next to each team's score
        // ("1 (4)"), so it's intentionally omitted from this meta line.
        if (segments.length === 0) return null;
        return (
          <Text
            style={[s.metaLine, { color: c.textTertiary }]}
            numberOfLines={2}
          >
            {segments.join(' · ')}
          </Text>
        );
      })()}

      {/* Expand hint for two-legged ties */}
      {isTwoLeg && hasScore && (
        <Text style={[s.expandHint, { color: c.textTertiary }]}>
          {expanded ? t('cup.hideDetails') : t('cup.showDetails')}
        </Text>
      )}

      {/* Expanded legs */}
      {expanded && isTwoLeg && (
        <View style={[s.legsContainer, { borderTopColor: c.border }]}>
          {tie.legs.map((leg, idx) => (
            <LegDetail key={idx} leg={leg} canonicalHomeId={tie.homeTeam.id} />
          ))}
        </View>
      )}
    </TouchableOpacity>
  );
};

// ── Round Pills ───────────────────────────────────────────────────────────────
const RoundPills: React.FC<{
  rounds: CupRound[];
  selectedIdx: number;
  onSelect: (idx: number) => void;
}> = ({ rounds, selectedIdx, onSelect }) => {
  const c = useThemeColors();
  const scrollRef = useRef<ScrollView>(null);

  // Auto-scroll pills to selected
  useEffect(() => {
    if (selectedIdx > 0) {
      setTimeout(() => {
        scrollRef.current?.scrollTo({ x: Math.max(0, selectedIdx * 130 - 60), animated: true });
      }, 100);
    }
  }, [selectedIdx]);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.pillsContent}
      onTouchStart={() => { bracketRoundPillsDragging.current = true; }}
      onTouchEnd={() => { bracketRoundPillsDragging.current = false; }}
      onTouchCancel={() => { bracketRoundPillsDragging.current = false; }}
    >
      {rounds.map((round, idx) => {
        const active = selectedIdx === idx;
        return (
          <TouchableOpacity
            key={`${round.id}-${idx}`}
            style={[s.pill, { backgroundColor: active ? c.accent : c.surface }]}
            onPress={() => onSelect(idx)}
            activeOpacity={0.7}
          >
            <Text
              style={[s.pillText, { color: active ? '#000' : c.textSecondary }]}
              numberOfLines={1}
            >
              {round.name}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════════════════

interface CupBracketViewProps {
  rounds: CupRound[];
  leagueName: string;
  seasonStr: string;
  onPressTie?: (tie: CupTie) => void;
}

export const CupBracketView: React.FC<CupBracketViewProps> = ({
  rounds,
  leagueName,
  seasonStr,
  onPressTie,
}) => {
  const c = useThemeColors();
  const { t } = useTranslation();

  // Find the round containing the current match, or the last current/unfinished round
  const currentRoundIdx = (() => {
    const matchIdx = rounds.findIndex(r => r.ties.some(t => t.isCurrentMatch));
    if (matchIdx >= 0) return matchIdx;
    const currentIdx = rounds.findIndex(r => r.isCurrent);
    if (currentIdx >= 0) return currentIdx;
    // Default to the last round with scores
    for (let i = rounds.length - 1; i >= 0; i--) {
      if (rounds[i].ties.some(t => t.aggregate !== null || t.legs.some(l => l.homeScore !== null))) {
        return i;
      }
    }
    return 0;
  })();

  const [selectedIdx, setSelectedIdx] = useState(currentRoundIdx);
  const selectedRound = rounds[selectedIdx];

  // ── Empty state ─────────────────────────────────────────────────────────────
  if (rounds.length === 0) {
    return (
      <View style={{ alignItems: 'center', paddingTop: 40, gap: 10 }}>
        <Text style={{ fontSize: 36 }}>🏆</Text>
        <Text style={{ fontSize: 15, fontWeight: '600', color: c.textSecondary }}>
          {t('cup.bracketUnavailable')}
        </Text>
      </View>
    );
  }

  return (
    <View style={s.container}>
      {/* Cup header */}
      <View style={s.cupHeader}>
        <Text style={{ fontSize: 24 }}>🏆</Text>
        <View style={{ flex: 1 }}>
          <Text style={[s.cupName, { color: c.textPrimary }]}>{leagueName}</Text>
          <Text style={[s.cupSeason, { color: c.textTertiary }]}>
            {seasonStr} · {t('cup.elimination')}
          </Text>
        </View>
      </View>

      {/* Round pills */}
      <RoundPills
        rounds={rounds}
        selectedIdx={selectedIdx}
        onSelect={setSelectedIdx}
      />

      {/* Stage header */}
      {selectedRound && (
        <View style={s.stageHeader}>
          <Text style={[s.stageName, { color: c.textPrimary }]}>{selectedRound.name}</Text>
          <StageBadge
            isCurrent={selectedRound.isCurrent}
            isFinished={selectedRound.isFinished}
            tieCount={selectedRound.ties.length}
          />
        </View>
      )}

      {/* Ties list */}
      {selectedRound?.ties.map((tie) => (
        <TieCard key={tie.id} tie={tie} onPress={onPressTie} />
      ))}

      {/* Navigation arrows */}
      <View style={s.navRow}>
        {selectedIdx > 0 && (
          <TouchableOpacity
            style={[s.navBtn, { backgroundColor: c.surface }]}
            onPress={() => setSelectedIdx(selectedIdx - 1)}
            activeOpacity={0.7}
          >
            <Text style={[s.navBtnText, { color: c.textSecondary }]}>
              ← {rounds[selectedIdx - 1]?.name}
            </Text>
          </TouchableOpacity>
        )}
        <View style={{ flex: 1 }} />
        {selectedIdx < rounds.length - 1 && (
          <TouchableOpacity
            style={[s.navBtn, { backgroundColor: c.surface }]}
            onPress={() => setSelectedIdx(selectedIdx + 1)}
            activeOpacity={0.7}
          >
            <Text style={[s.navBtnText, { color: c.textSecondary }]}>
              {rounds[selectedIdx + 1]?.name} →
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  container: { paddingTop: 8, paddingBottom: 20, gap: 10 },

  // Cup header
  cupHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 16, marginBottom: 2,
  },
  cupName: { fontSize: 17, fontWeight: '800' },
  cupSeason: { fontSize: 11, fontWeight: '500', marginTop: 1 },

  // Pills
  pillsContent: { paddingHorizontal: 16, gap: 8 },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  pillText: { fontSize: 12, fontWeight: '700' },

  // Stage header
  stageHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, marginTop: 4,
  },
  stageName: { fontSize: 16, fontWeight: '800' },

  // Badge
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20,
  },
  badgeDot: { width: 5, height: 5, borderRadius: 3 },
  badgeText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.3 },

  // Tie card
  tieCard: {
    marginHorizontal: 16,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderLeftWidth: 3,
    gap: 6,
  },
  aggLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  inferredLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.3, marginBottom: 2 },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  teamName: { flex: 1, fontSize: 14, fontWeight: '600' },
  scoreCell: { flexDirection: 'row', alignItems: 'baseline', gap: 3, justifyContent: 'flex-end' },
  scoreNum: { fontSize: 18, fontWeight: '800', minWidth: 24, textAlign: 'right' },
  penNum: { fontSize: 12, fontWeight: '700' },
  expandHint: { fontSize: 11, textAlign: 'center', marginTop: 4 },
  metaLine:   { fontSize: 11, marginTop: 6, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.06)' },

  // Expanded legs
  legsContainer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 8, paddingTop: 8, gap: 6,
  },
  legRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legBullet: { width: 6, height: 6, borderRadius: 3 },
  legLabel: { fontSize: 11, fontWeight: '600', flex: 1 },
  legScore: { fontSize: 13, fontWeight: '600' },

  // Navigation arrows
  navRow: {
    flexDirection: 'row', paddingHorizontal: 16, marginTop: 8, gap: 8,
  },
  navBtn: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
  },
  navBtnText: { fontSize: 12, fontWeight: '600' },
});
