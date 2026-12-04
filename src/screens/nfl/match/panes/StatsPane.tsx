// Pestaña Estadísticas del partido de la NFL (`paneStats()` del prototipo): de
// dónde vinieron las yardas, oportunidades intento por intento, posesión,
// cómo terminaron sus series y las comparativas de ataque y de defensa.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, BlkTitle, Note } from '../../../../ui/v2/Blk';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import { nflLum } from '../../../../config/nflTeamColors';
import type { NflTeamGameStats, NflTeamRef } from '../../../../services/nfl/types';
import { mixColor } from '../../../match/resumen/calc';
import { VsRow } from '../../../bk/match/pieces/Bits';
import { CmpRows, type CmpItem } from '../../../bk/match/pieces/Rows';
import type { NflPaneProps } from '../ctx';
import { DRIVE_ORDER, dec1, drivesOf, dsum, mmss, pct, type DriveKey } from '../model';
import { Cap, Prob, TeamSides } from '../pieces/Bits';

/** Colores de cada final de serie (`.nfb i.td` …); los grises van neutros como en la v2 del prototipo. */
function driveColors(v: ReturnType<typeof useV2>): Record<DriveKey, { bg: string; fg: string; ring?: boolean }> {
  return {
    td: { bg: v.emerald, fg: v.bg },
    fg: { bg: v.accent, fg: v.bg },
    ms: { bg: v.amber, fg: v.bg },
    pu: { bg: '#a3a3a3', fg: '#0f1117' },
    to: { bg: v.live, fg: v.bg },
    dn: { bg: '#c084fc', fg: '#0f1117' },
    ot: { bg: v.border, fg: v.t2, ring: true },
  };
}

export function StatsPane(p: NflPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const { view, detail, box, tl, colL, colR, rawL, rawR } = p;
  const a = detail?.awayStats, b = detail?.homeStats;
  if (!a || !b) return <Note strong={t('nflm.noStatsStrong')}>{t('nflm.noStatsBody')}</Note>;
  const A = view.L, H = view.R;
  const head = <TeamSides L={A} R={H} dots={[colL, colR]} />;
  const DC = driveColors(v);

  const ymx = Math.max(a.yards, b.yards, 1);
  const yrow = (team: NflTeamRef, st: NflTeamGameStats, c: string, raw: string) => (
    <View style={s.nfy}>
      <View style={s.hd}>
        <View style={s.hdL}>
          <TeamLogo logo={team.logo} size={16} />
          <Text style={[s.hdName, { color: v.t1 }]}>{team.shortName}</Text>
        </View>
        <Text style={[s.hdB, { color: v.t1 }]}>{st.yards}<Text style={[s.hdSmall, { color: v.t3 }]}> {t('nflm.yardsWord')}</Text></Text>
      </View>
      <View style={[s.nfb, { width: `${(st.yards / ymx) * 100}%` }]}>
        <View style={[s.nfbI, { flex: Math.max(1, st.passYards), backgroundColor: c }]}>
          <Text numberOfLines={1} ellipsizeMode="clip" style={[s.nfbT, { color: nflLum(raw) > 0.6 ? '#111827' : '#fff' }]}>{t('nflm.passN', { n: st.passYards })}</Text>
        </View>
        <View style={[s.nfbI, { flex: Math.max(1, st.rushYards), backgroundColor: mixColor(c, 38, v.card) }]}>
          <Text numberOfLines={1} ellipsizeMode="clip" style={[s.nfbT, { color: v.t1 }]}>{t('nflm.rushN', { n: st.rushYards })}</Text>
        </View>
      </View>
    </View>
  );

  const pips = (m: number, n: number, left: boolean, c: string) => (
    <View style={[s.pips, left && { justifyContent: 'flex-end' }]}>
      {Array.from({ length: n }, (_, k) => (
        <View key={k} style={[s.pip, { backgroundColor: (left ? n - 1 - k : k) < m ? c : v.border }]} />
      ))}
    </View>
  );
  const opp = (label: string, ma: number, na: number, mb: number, nb: number) => {
    const ra = na ? ma / na : -1, rb = nb ? mb / nb : -1;
    return (
      <View key={label} style={s.oppR}>
        <View style={s.oppH}>
          <Text style={[s.oppB, ra >= rb ? { color: v.t1 } : s.dim, ra < rb && { color: v.t3 }]}>
            {t('nflm.xOfY', { x: ma, y: na })}{na ? <Text style={[s.oppS, { color: v.t3 }]}> {pct(ma, na)}%</Text> : null}
          </Text>
          <Text style={[s.oppL, { color: v.t2 }]}>{label}</Text>
          <Text style={[s.oppB, { textAlign: 'right' }, rb >= ra ? { color: v.t1 } : s.dim, rb < ra && { color: v.t3 }]}>
            {nb ? <Text style={[s.oppS, { color: v.t3 }]}>{pct(mb, nb)}% </Text> : null}{t('nflm.xOfY', { x: mb, y: nb })}
          </Text>
        </View>
        <View style={s.pp}>
          {pips(ma, na, true, colL)}
          {pips(mb, nb, false, colR)}
        </View>
      </View>
    );
  };

  const pa = a.possessionSec, pb = b.possessionSec;
  const dA = drivesOf(a, A.id, tl.ev, box), dB = drivesOf(b, H.id, tl.ev, box);
  const dr = (team: NflTeamRef, d: typeof dA) => (
    <View style={s.nfy}>
      <View style={s.hd}>
        <View style={s.hdL}>
          <TeamLogo logo={team.logo} size={16} />
          <Text style={[s.hdName, { color: v.t1 }]}>{team.shortName}</Text>
        </View>
        <Text style={[s.hdB, { color: v.t1 }]}>{d.n}<Text style={[s.hdSmall, { color: v.t3 }]}> {t('nflm.drivesWord')}</Text></Text>
      </View>
      <View style={[s.nfb, s.dr]}>
        {d.parts.map(([k, n]) => (
          <View key={k} style={[s.drI, { flex: n, backgroundColor: DC[k].bg }, DC[k].ring && { borderWidth: 1, borderColor: v.border }]}>
            <Text style={[s.drT, { color: DC[k].fg }]}>{n}</Text>
          </View>
        ))}
      </View>
    </View>
  );
  const seen = new Set([...dA.parts, ...dB.parts].map(x => x[0]));

  const sumA = (f: string) => dsum(box, A.id, f), sumB = (f: string) => dsum(box, H.id, f);
  const attack: CmpItem[] = [
    { key: 'fd', label: t('nflm.firstDowns'), av: String(a.firstDowns), bv: String(b.firstDowns), an: a.firstDowns, bn: b.firstDowns },
    {
      key: 'cmp', label: t('nflm.completions'), av: t('nflm.xOfY', { x: a.passCmp, y: a.passAtt }), bv: t('nflm.xOfY', { x: b.passCmp, y: b.passAtt }),
      an: a.passCmp / (a.passAtt || 1), bn: b.passCmp / (b.passAtt || 1), as: `${pct(a.passCmp, a.passAtt)}%`, bs: `${pct(b.passCmp, b.passAtt)}%`,
    },
    { key: 'ypp', label: t('nflm.yardsPerPass'), av: dec1(a.yardsPerPass), bv: dec1(b.yardsPerPass), an: a.yardsPerPass, bn: b.yardsPerPass },
    { key: 'ypr', label: t('nflm.yardsPerRush'), av: dec1(a.yardsPerRush), bv: dec1(b.yardsPerRush), an: a.yardsPerRush, bn: b.yardsPerRush },
    { key: 'skd', label: t('nflm.sacksTaken'), av: String(a.sacked), bv: String(b.sacked), an: a.sacked, bn: b.sacked, lowWins: true, as: `−${a.sackedYards} yd`, bs: `−${b.sackedYards} yd` },
    { key: 'to', label: t('nflm.turnovers'), av: String(a.turnovers), bv: String(b.turnovers), an: a.turnovers, bn: b.turnovers, lowWins: true },
  ];
  const defense: CmpItem[] = [
    { key: 'sk', label: t('nflm.sacks'), av: String(a.sacks), bv: String(b.sacks), an: a.sacks, bn: b.sacks },
    { key: 'qbh', label: t('nflm.qbHits'), av: String(sumA('qbh')), bv: String(sumB('qbh')), an: sumA('qbh'), bn: sumB('qbh') },
    { key: 'tfl', label: t('nflm.tfl'), av: String(sumA('tfl')), bv: String(sumB('tfl')), an: sumA('tfl'), bn: sumB('tfl') },
    { key: 'pd', label: t('nflm.passesDefended'), av: String(sumA('pd')), bv: String(sumB('pd')), an: sumA('pd'), bn: sumB('pd') },
    { key: 'int', label: t('nflm.interceptions'), av: String(a.interceptions), bv: String(b.interceptions), an: a.interceptions, bn: b.interceptions },
    { key: 'pen', label: t('nflm.penalties'), av: String(a.penalties), bv: String(b.penalties), an: a.penaltyYards, bn: b.penaltyYards, lowWins: true, as: `${a.penaltyYards} yd`, bs: `${b.penaltyYards} yd` },
  ];
  const fd = (st: NflTeamGameStats) => [
    t('nflm.fdPass', { n: st.firstDownsPassing }), t('nflm.fdRush', { n: st.firstDownsRushing }),
    st.firstDownsPenalty ? t('nflm.fdPen', { n: st.firstDownsPenalty }) : '',
  ].filter(Boolean).join(' · ');

  return (
    <>
      <Blk>
        {head}
        <BlkTitle style={s.h3}>{t('nflm.yardsTitle')}</BlkTitle>
        {yrow(A, a, colL, rawL)}
        {yrow(H, b, colR, rawR)}
        <VsRow label={t('nflm.yardsPerPlay')} left={dec1(a.yardsPerPlay)} right={dec1(b.yardsPerPlay)} />
        <VsRow label={t('nflm.plays')} left={String(a.plays)} right={String(b.plays)} />
      </Blk>

      <Blk title={t('nflm.chancesTitle')}>
        {head}
        <View style={s.cmp}>
          {opp(t('nflm.third'), a.thirdDownMade, a.thirdDownAtt, b.thirdDownMade, b.thirdDownAtt)}
          {opp(t('nflm.fourth'), a.fourthDownMade, a.fourthDownAtt, b.fourthDownMade, b.fourthDownAtt)}
          {opp(t('nflm.redZone'), a.redZoneMade, a.redZoneAtt, b.redZoneMade, b.redZoneAtt)}
        </View>
        <Cap>{t('nflm.chancesCap')}</Cap>
      </Blk>

      <Blk title={t('nflm.possTitle')}>
        <Prob
          a={mmss(pa)} b={mmss(pb)}
          aSub={`${A.shortName} · ${pct(pa, pa + pb)}%`} bSub={`${pct(pb, pa + pb)}% · ${H.shortName}`}
          fa={pa} fb={pb} colL={colL} colR={colR}
        />
      </Blk>

      <Blk title={t('nflm.drivesTitle')}>
        {dr(A, dA)}
        {dr(H, dB)}
        <View style={s.lg}>
          {DRIVE_ORDER.filter(k => seen.has(k)).map(k => (
            <View key={k} style={s.lgItem}>
              <View style={[s.lgI, { backgroundColor: DC[k].bg }, DC[k].ring && { borderWidth: 1, borderColor: v.border }]} />
              <Text style={[s.lgT, { color: v.t3 }]}>{t(`nflm.drive.${k}`)}</Text>
            </View>
          ))}
        </View>
        <Cap>{t('nflm.drivesCap')}</Cap>
      </Blk>

      <Blk title={t('nflm.attackTitle')}>
        {head}
        <CmpRows rows={attack} colL={colL} colR={colR} />
        <Cap>{t('nflm.fdCap', { a: A.shortName, fa: fd(a), b: H.shortName, fb: fd(b) })}</Cap>
      </Blk>

      <Blk title={t('nflm.defenseTitle')}>
        {head}
        <CmpRows rows={defense} colL={colL} colR={colR} />
      </Blk>
    </>
  );
}

const s = StyleSheet.create({
  h3: { marginBottom: 10 },
  nfy: { marginBottom: 12 },
  hd: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 },
  hdL: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hdName: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },
  hdB: { fontSize: 18, fontWeight: '800', lineHeight: lh(18), fontVariant: ['tabular-nums'] },
  hdSmall: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  nfb: { flexDirection: 'row', gap: 2, height: 28, minWidth: 150 },
  nfbI: { justifyContent: 'center', paddingHorizontal: 8, borderRadius: 4, overflow: 'hidden', minWidth: 0 },
  nfbT: { fontSize: 11, fontWeight: '700', lineHeight: lh(11) },
  dr: { minWidth: 0 },
  drI: { alignItems: 'center', justifyContent: 'center', borderRadius: 4, minWidth: 20 },
  drT: { fontSize: 12, fontWeight: '800', lineHeight: lh(12) },
  cmp: { gap: 14 },
  oppR: { gap: 5 },
  oppH: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  oppB: { flex: 1, fontSize: 14, fontWeight: '800', lineHeight: lh(14), fontVariant: ['tabular-nums'] },
  dim: { fontWeight: '600' },
  oppS: { fontSize: 11, fontWeight: '600' },
  oppL: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), textAlign: 'center' },
  pp: { flexDirection: 'row', gap: 10 },
  pips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  pip: { width: 10, height: 10, borderRadius: 5 },
  lg: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 12 },
  lgItem: { flexDirection: 'row', alignItems: 'center' },
  lgI: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },
  lgT: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
});
