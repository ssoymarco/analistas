// Ficha del entrenador: la hoja que se abre al tocar a un técnico en las alineaciones del partido
// y en el resumen del equipo.
import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import { Text } from '../../../ui/Text';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { useThemeColors } from '../../../theme/useTheme';
import { useDarkMode } from '../../../contexts/DarkModeContext';
import type { MatchLineup } from '../../../data/types';
import { getCoachProfile, type CoachProfile } from '../../../services/football/teams';
import { translateCountry } from '../../../i18n/countries';
import { translateNationalTeam } from '../../../utils/nationalTeams';
import { isImageUri } from '../../../utils/imageUri';

const computeAge = (dob?: string): number | null => {
  if (!dob) return null;
  const birth = new Date(dob);
  if (isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
};


// CoachAvatar — photo if available, otherwise colored initials
const CoachAvatar: React.FC<{
  name: string;
  imageUrl?: string;
  size: number;
  color: string;
}> = ({ name, imageUrl, size, color }) => {
  if (imageUrl) {
    return <Image source={{ uri: imageUrl }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" />;
  }
  return (
    <View style={{
      width: size, height: size, borderRadius: size / 2,
      backgroundColor: color, alignItems: 'center', justifyContent: 'center',
    }}>
      <Text style={{ fontSize: size * 0.36, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.5 }}>
        {coachInitials(name)}
      </Text>
    </View>
  );
};

// ── Coach helpers ─────────────────────────────────────────────────────────────
const coachInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export interface CoachModalData {
  lineup: MatchLineup;
  teamName: string;
  teamLogo: string;
  teamColor: string;
}

export const CoachDetailModal: React.FC<{
  data: CoachModalData | null;
  visible: boolean;
  onClose: () => void;
}> = ({ data, visible, onClose }) => {
  const c   = useThemeColors();
  const { t } = useTranslation();
  const { isDark } = useDarkMode();
  const [profile, setProfile] = useState<CoachProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Fetch career profile when modal opens
  useEffect(() => {
    if (!visible || !data?.lineup.coachId) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    setLoadingProfile(true);
    getCoachProfile(data.lineup.coachId)
      .then(p => { if (!cancelled) setProfile(p); })
      .finally(() => { if (!cancelled) setLoadingProfile(false); });
    return () => { cancelled = true; };
  }, [visible, data?.lineup.coachId]);

  if (!data) return null;
  const { lineup, teamName, teamLogo, teamColor } = data;
  const overlayBg = isDark ? 'rgba(0,0,0,0.75)' : 'rgba(0,0,0,0.55)';
  const sheetBg   = isDark ? '#1c1c1e' : '#f2f2f7';
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[cdm.overlay, { backgroundColor: overlayBg }]} onPress={onClose} />
      <ScrollView
        style={[cdm.sheet, { backgroundColor: sheetBg }]}
        contentContainerStyle={cdm.sheetContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Handle */}
        <View style={[cdm.handle, { backgroundColor: c.border }]} />

        {/* Coach photo + name */}
        <View style={cdm.heroRow}>
          <View style={[cdm.photoWrap, { borderColor: teamColor + '60', backgroundColor: c.surface }]}>
            <CoachAvatar name={lineup.coach} imageUrl={lineup.coachImageUrl} size={86} color={teamColor} />
          </View>
          <View style={cdm.heroInfo}>
            <Text style={[cdm.coachName, { color: c.textPrimary }]} numberOfLines={2}>
              {lineup.coach || 'DT'}
            </Text>
            {lineup.coachNationality ? (
              <View style={cdm.flagRow}>
                {lineup.coachNationalityFlag ? (
                  <Image source={{ uri: lineup.coachNationalityFlag }} style={cdm.flagImg} contentFit="cover" />
                ) : null}
                <Text style={[cdm.coachNat, { color: c.textSecondary }]}>
                  {translateCountry(lineup.coachNationalityCode, lineup.coachNationality)}
                </Text>
              </View>
            ) : null}
            {/* Team badge */}
            <View style={cdm.teamRow}>
              {isImageUri(teamLogo) ? (
                <Image source={{ uri: teamLogo }} style={cdm.teamLogo} contentFit="contain" />
              ) : null}
              <Text style={[cdm.teamName, { color: c.textTertiary }]} numberOfLines={1}>
                {teamName}
              </Text>
            </View>
          </View>
        </View>

        {/* Divider */}
        <View style={[cdm.divider, { backgroundColor: c.border }]} />

        {/* Title */}
        <Text style={[cdm.sectionTitle, { color: c.textTertiary }]}>
          {t('matchInfo.coachDetail').toUpperCase()}
        </Text>

        {/* Info rows */}
        <View style={[cdm.infoCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <View style={cdm.infoRow}>
            <Text style={[cdm.infoLabel, { color: c.textTertiary }]}>{t('matchInfo.nationality')}</Text>
            <View style={cdm.infoValueRow}>
              {lineup.coachNationalityFlag ? (
                <Image source={{ uri: lineup.coachNationalityFlag }} style={cdm.flagImgSmall} contentFit="cover" />
              ) : null}
              <Text style={[cdm.infoValue, { color: c.textPrimary }]}>
                {lineup.coachNationality
                  ? translateCountry(lineup.coachNationalityCode, lineup.coachNationality)
                  : '—'}
              </Text>
            </View>
          </View>
          {computeAge(lineup.coachDateOfBirth) !== null ? (
            <View style={[cdm.infoRow, { borderTopWidth: 1, borderTopColor: c.border }]}>
              <Text style={[cdm.infoLabel, { color: c.textTertiary }]}>Edad</Text>
              <Text style={[cdm.infoValue, { color: c.textPrimary }]}>
                {computeAge(lineup.coachDateOfBirth)} años
              </Text>
            </View>
          ) : null}
          <View style={[cdm.infoRow, { borderTopWidth: 1, borderTopColor: c.border }]}>
            <Text style={[cdm.infoLabel, { color: c.textTertiary }]}>Equipo</Text>
            <Text style={[cdm.infoValue, { color: c.textPrimary }]}>{teamName}</Text>
          </View>
          <View style={[cdm.infoRow, { borderTopWidth: 1, borderTopColor: c.border }]}>
            <Text style={[cdm.infoLabel, { color: c.textTertiary }]}>Formación</Text>
            <Text style={[cdm.infoValue, { color: c.textPrimary }]}>{lineup.formation || '—'}</Text>
          </View>
        </View>

        {/* ── Personal info ───────────────────────────────────────────────── */}
        {profile && (profile.height || profile.weight || profile.dateOfBirth) ? (
          <>
            <Text style={[cdm.sectionTitle, { color: c.textTertiary }]}>
              DATOS PERSONALES
            </Text>
            <View style={[cdm.infoCard, { backgroundColor: c.card, borderColor: c.border }]}>
              {computeAge(profile.dateOfBirth) !== null ? (
                <View style={cdm.infoRow}>
                  <Text style={[cdm.infoLabel, { color: c.textTertiary }]}>Edad</Text>
                  <Text style={[cdm.infoValue, { color: c.textPrimary }]}>{computeAge(profile.dateOfBirth)} años</Text>
                </View>
              ) : null}
              {profile.height ? (
                <View style={[cdm.infoRow, { borderTopWidth: 1, borderTopColor: c.border }]}>
                  <Text style={[cdm.infoLabel, { color: c.textTertiary }]}>Altura</Text>
                  <Text style={[cdm.infoValue, { color: c.textPrimary }]}>{(profile.height / 100).toFixed(2)} m</Text>
                </View>
              ) : null}
              {profile.weight ? (
                <View style={[cdm.infoRow, { borderTopWidth: 1, borderTopColor: c.border }]}>
                  <Text style={[cdm.infoLabel, { color: c.textTertiary }]}>Peso</Text>
                  <Text style={[cdm.infoValue, { color: c.textPrimary }]}>{profile.weight} kg</Text>
                </View>
              ) : null}
            </View>
          </>
        ) : null}

        {/* ── Career stats card ───────────────────────────────────────────── */}
        {profile && profile.stats.matchesPlayed > 0 ? (
          <>
            <Text style={[cdm.sectionTitle, { color: c.textTertiary }]}>
              ESTADÍSTICAS DE CARRERA
            </Text>
            <View style={[cdm.statsCard, { backgroundColor: c.card, borderColor: c.border }]}>
              {/* Win rate big circle */}
              <View style={cdm.winRateRow}>
                <View style={[cdm.winRateCircle, { borderColor: teamColor }]}>
                  <Text style={[cdm.winRateNum, { color: teamColor }]}>{profile.stats.winRate}</Text>
                  <Text style={[cdm.winRatePct, { color: teamColor }]}>%</Text>
                </View>
                <View style={cdm.winRateMeta}>
                  <Text style={[cdm.winRateLabel, { color: c.textSecondary }]}>Tasa de victoria</Text>
                  <Text style={[cdm.winRateSub, { color: c.textTertiary }]}>
                    {profile.stats.wins} V · {profile.stats.draws} E · {profile.stats.losses} D
                  </Text>
                </View>
              </View>
              {/* Stat boxes */}
              <View style={cdm.statBoxRow}>
                <View style={[cdm.statBox, { backgroundColor: c.surface }]}>
                  <Text style={[cdm.statBoxNum, { color: c.textPrimary }]}>{profile.stats.matchesPlayed}</Text>
                  <Text style={[cdm.statBoxLabel, { color: c.textTertiary }]}>Partidos</Text>
                </View>
                <View style={[cdm.statBox, { backgroundColor: c.surface }]}>
                  <Text style={[cdm.statBoxNum, { color: c.textPrimary }]}>{profile.stats.teamGoals}</Text>
                  <Text style={[cdm.statBoxLabel, { color: c.textTertiary }]}>Goles marcados</Text>
                </View>
                <View style={[cdm.statBox, { backgroundColor: c.surface }]}>
                  <Text style={[cdm.statBoxNum, { color: c.textPrimary }]}>{profile.teams.length}</Text>
                  <Text style={[cdm.statBoxLabel, { color: c.textTertiary }]}>Equipos</Text>
                </View>
              </View>
            </View>
          </>
        ) : null}

        {/* ── Career teams chips with dates ───────────────────────────────── */}
        {profile && profile.teams.length > 0 ? (
          <>
            <Text style={[cdm.sectionTitle, { color: c.textTertiary }]}>
              EQUIPOS DIRIGIDOS
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={cdm.teamsScroll}
            >
              {profile.teams.map(team => {
                const startYear = team.start ? team.start.slice(0, 4) : null;
                const endYear = team.end ? team.end.slice(0, 4) : null;
                const period = startYear
                  ? `${startYear}–${team.active ? 'hoy' : (endYear ?? '?')}`
                  : null;
                return (
                  <View key={team.id} style={[cdm.teamChip, { backgroundColor: c.card, borderColor: team.active ? teamColor + '60' : c.border }]}>
                    {team.logo ? (
                      <Image source={{ uri: team.logo }} style={cdm.teamChipLogo} contentFit="contain" />
                    ) : (
                      <Text style={{ fontSize: 16 }}>⚽</Text>
                    )}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[cdm.teamChipName, { color: c.textPrimary }]} numberOfLines={1}>
                        {translateNationalTeam(team.name)}
                      </Text>
                      {period ? (
                        <Text style={[cdm.teamChipPeriod, { color: team.active ? teamColor : c.textTertiary }]}>{period}</Text>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </>
        ) : loadingProfile ? (
          <Text style={[cdm.loadingText, { color: c.textTertiary }]}>Cargando carrera…</Text>
        ) : null}

        {/* ── Season-by-season history ────────────────────────────────────── */}
        {profile && profile.seasonHistory.length > 0 ? (
          <>
            <Text style={[cdm.sectionTitle, { color: c.textTertiary }]}>
              HISTORIAL POR TEMPORADA
            </Text>
            <View style={[cdm.historyTable, { backgroundColor: c.card, borderColor: c.border }]}>
              {/* Header */}
              <View style={[cdm.historyHeader, { borderBottomColor: c.border }]}>
                <Text style={[cdm.historyHeaderTeam, { color: c.textTertiary }]}>Equipo</Text>
                <Text style={[cdm.historyHeaderStat, { color: c.textTertiary }]}>PJ</Text>
                <Text style={[cdm.historyHeaderStat, { color: c.textTertiary }]}>V</Text>
                <Text style={[cdm.historyHeaderStat, { color: c.textTertiary }]}>E</Text>
                <Text style={[cdm.historyHeaderStat, { color: c.textTertiary }]}>D</Text>
                <Text style={[cdm.historyHeaderStat, { color: c.textTertiary }]}>%V</Text>
                <Text style={[cdm.historyHeaderStat, { color: c.textTertiary }]}>G/PJ</Text>
              </View>
              {profile.seasonHistory.map((s, i) => (
                <View key={`${s.seasonId}-${s.teamId}`} style={[cdm.historyRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                  <View style={cdm.historyTeamCell}>
                    {s.teamLogo ? (
                      <Image source={{ uri: s.teamLogo }} style={cdm.historyTeamLogo} contentFit="contain" />
                    ) : null}
                    <Text style={[cdm.historyTeamName, { color: c.textPrimary }]} numberOfLines={1}>
                      {translateNationalTeam(s.teamName)}
                    </Text>
                  </View>
                  <Text style={[cdm.historyStatVal, { color: c.textPrimary }]}>{s.matchesPlayed}</Text>
                  <Text style={[cdm.historyStatVal, { color: '#10b981' }]}>{s.wins}</Text>
                  <Text style={[cdm.historyStatVal, { color: c.textSecondary }]}>{s.draws}</Text>
                  <Text style={[cdm.historyStatVal, { color: '#ef4444' }]}>{s.losses}</Text>
                  <Text style={[cdm.historyStatVal, { color: teamColor }]}>{s.winRate}%</Text>
                  <Text style={[cdm.historyStatVal, { color: c.textSecondary }]}>{s.goalsPerMatch > 0 ? s.goalsPerMatch : '—'}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {/* Close button */}
        <TouchableOpacity
          style={[cdm.closeBtn, { backgroundColor: c.surface, borderColor: c.border }]}
          onPress={onClose}
          activeOpacity={0.7}
        >
          <Text style={[cdm.closeBtnText, { color: c.textPrimary }]}>{t('common.close')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </Modal>
  );
};

const cdm = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    maxHeight: '85%',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
  },
  sheetContent: { paddingHorizontal: 20, paddingBottom: 36, paddingTop: 12 },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 20 },
  photoWrap: {
    width: 90, height: 90, borderRadius: 45,
    borderWidth: 2, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center',
  },
  photo: { width: 90, height: 90 },
  heroInfo: { flex: 1, gap: 4 },
  coachName: { fontSize: 22, fontWeight: '800', lineHeight: 26 },
  coachNat: { fontSize: 14, fontWeight: '500' },
  flagRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flagImg: { width: 18, height: 14, borderRadius: 2 },
  flagImgSmall: { width: 16, height: 12, borderRadius: 2 },
  infoValueRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, justifyContent: 'flex-end', marginLeft: 16 },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  teamLogo: { width: 20, height: 20 },
  teamName: { fontSize: 13, fontWeight: '500' },
  divider: { height: 1, marginBottom: 16 },
  sectionTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: 10 },
  infoCard: { borderRadius: 14, borderWidth: 1, marginBottom: 20, overflow: 'hidden' },
  infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14 },
  infoLabel: { fontSize: 14, fontWeight: '500' },
  infoValue: { fontSize: 14, fontWeight: '700', textAlign: 'right', flex: 1, marginLeft: 16 },
  closeBtn: { borderRadius: 14, borderWidth: 1, paddingVertical: 14, alignItems: 'center' },
  closeBtnText: { fontSize: 15, fontWeight: '700' },
  // Career stats card
  statsCard: { borderRadius: 14, borderWidth: 1, marginBottom: 20, padding: 16, gap: 14 },
  winRateRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  winRateCircle: {
    width: 76, height: 76, borderRadius: 38,
    borderWidth: 3, alignItems: 'center', justifyContent: 'center',
    flexDirection: 'row',
  },
  winRateNum: { fontSize: 28, fontWeight: '900' },
  winRatePct: { fontSize: 16, fontWeight: '700', marginTop: 2 },
  winRateMeta: { flex: 1, gap: 2 },
  winRateLabel: { fontSize: 15, fontWeight: '700' },
  winRateSub: { fontSize: 13, fontWeight: '500' },
  statBoxRow: { flexDirection: 'row', gap: 8 },
  statBox: { flex: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center', gap: 2 },
  statBoxNum: { fontSize: 18, fontWeight: '900' },
  statBoxLabel: { fontSize: 11, fontWeight: '500', letterSpacing: 0.3 },
  // Teams chips
  teamsScroll: { gap: 8, paddingBottom: 6, paddingRight: 8 },
  teamChip: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: 12, borderWidth: 1,
    maxWidth: 200,
  },
  teamChipLogo: { width: 22, height: 22 },
  teamChipName: { fontSize: 13, fontWeight: '600' },
  teamChipPeriod: { fontSize: 11, fontWeight: '500', marginTop: 2 },
  // Season history table
  historyTable: { borderRadius: 14, borderWidth: 1, marginBottom: 24, overflow: 'hidden' },
  historyHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1 },
  historyHeaderTeam: { flex: 1, fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  historyHeaderStat: { width: 34, fontSize: 10, fontWeight: '700', letterSpacing: 0.4, textAlign: 'right' },
  historyRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10 },
  historyTeamCell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  historyTeamLogo: { width: 20, height: 20, flexShrink: 0 },
  historyTeamName: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  historyStatVal: { width: 34, fontSize: 12, fontWeight: '700', textAlign: 'right' },
  loadingText: { fontSize: 13, textAlign: 'center', paddingVertical: 16, fontStyle: 'italic' },
});
