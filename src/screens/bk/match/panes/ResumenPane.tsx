// Pestaña Resumen / En vivo del partido de básquetbol (`paneResumen` del
// prototipo): la ventaja al cierre de cada cuarto; al terminar, las figuras de
// cada equipo y de dónde vinieron los puntos; en vivo, la nota de que las
// cifras llegan al final; y el bloque Información.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Sides } from '../../../../ui/v2/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import { scoreFont } from '../../../../theme/fonts';
import type { BkPlayerLine, BkTeamRef } from '../../../../services/basketball/types';
import type { BkPaneProps } from '../ctx';
import { boxOf, startersOf } from '../model';
import { InfoBlk, LiveNote, NoBox } from '../pieces/Bits';
import { MarginChart } from '../pieces/MarginChart';

export const asTeam = (t: BkTeamRef) => ({ id: t.id, name: t.shortName || t.name, shortName: t.shortName, logo: t.logo });

/** Grises de las barras: en las paletas de la v2 el prototipo los pasa a neutros (#475569 → #5c5c5c, #94a3b8 → #a3a3a3). */
const GRAY2 = '#5c5c5c';
const GRAY1 = '#a3a3a3';

export function ResumenPane(p: BkPaneProps) {
  const { t } = useTranslation();
  const { view, detail } = p;
  const left = boxOf(detail, 'away');
  const right = boxOf(detail, 'home');
  const hasBox = left.length > 0 && right.length > 0;
  return (
    <>
      <Blk title={t('bkm.marginTitle')}>
        <MarginChart view={view} colL={p.colL} colR={p.colR} />
      </Blk>
      {view.status === 'final' && hasBox ? (
        <>
          <Blk title={t('bkm.figures')}>
            <Sides home={asTeam(view.L)} away={asTeam(view.R)} />
            <Figures left={left} right={right} onPlayer={p.openPlayer} />
          </Blk>
          <Blk title={t('bkm.pointsFrom')}>
            <PointMix
              rows={[
                { team: view.L, players: left, starters: startersOf(detail, 'away').length > 0 },
                { team: view.R, players: right, starters: startersOf(detail, 'home').length > 0 },
              ]}
            />
          </Blk>
        </>
      ) : view.status === 'live' ? (
        <LiveNote />
      ) : (
        <NoBox startTs={view.game.timestamp} />
      )}
      <InfoBlk view={view} comp={p.comp} dateLong={p.dateLong} timeOf={p.timeOf} />
    </>
  );
}

/** Mejor de cada equipo en puntos, rebotes y asistencias (`figures()`). */
function Figures({ left, right, onPlayer }: { left: BkPlayerLine[]; right: BkPlayerLine[]; onPlayer: (id: string) => void }) {
  const v = useV2();
  const { t } = useTranslation();
  const top = (list: BkPlayerLine[], f: 'pts' | 'reb' | 'ast') => [...list].sort((a, b) => b[f] - a[f])[0];
  const cats: ['pts' | 'reb' | 'ast', string][] = [['pts', t('bkm.points')], ['reb', t('bkm.rebounds')], ['ast', t('bkm.assistsShort')]];
  return (
    <>
      {cats.map(([f, label], i) => {
        const a = top(left, f);
        const b = top(right, f);
        const side = (x: BkPlayerLine, best: boolean, r?: boolean) => (
          <Pressable onPress={() => onPlayer(x.id)} accessibilityRole="button" style={[s.p, r && s.pr]}>
            <Text style={[scoreFont(20, '800'), s.val, { color: best ? v.emerald : v.t1 }]}>{x[f]}</Text>
            <Text numberOfLines={1} style={[s.nm, { color: v.t2 }, r && { textAlign: 'right' }]}>{x.name}</Text>
          </Pressable>
        );
        return (
          <View key={f} style={[s.ldr, i === 0 ? { paddingTop: 0 } : { borderTopWidth: 1, borderTopColor: v.border2 }]}>
            {side(a, a[f] >= b[f])}
            <Text style={[s.k, { color: v.t3 }]}>{label}</Text>
            {side(b, b[f] >= a[f], true)}
          </View>
        );
      })}
    </>
  );
}

/** Puntos de dos, de tres y de tiro libre de cada equipo, y los de la banca (`pointMix()`). */
function PointMix({ rows }: { rows: { team: BkTeamRef; players: BkPlayerLine[]; starters: boolean }[] }) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <View style={s.mix}>
      {rows.map(({ team, players, starters }) => {
        const sum = (f: (p: BkPlayerLine) => number) => players.reduce((a, p) => a + f(p), 0);
        const tp = sum(p => p.tpm);
        const ft = sum(p => p.ftm);
        const pts = sum(p => p.pts);
        const two = pts - 3 * tp - ft;
        const bench = sum(p => (p.starter ? 0 : p.pts));
        const seg = (n: number, bg: string, color: string) => (
          <View style={[s.seg, { flex: n, backgroundColor: bg }]}>
            <Text style={[s.segText, { color }]}>{n}</Text>
          </View>
        );
        return (
          <View key={team.id} style={s.row}>
            <View style={s.hd}>
              <Text style={[s.hdText, { color: v.t1 }]}>{team.shortName || team.name}</Text>
              <Text style={[s.hdText, { color: v.t3, fontWeight: '600' }]}>{starters ? t('bkm.benchPts', { n: bench }) : ''}</Text>
            </View>
            <View style={s.bar}>
              {seg(two, GRAY2, '#fff')}
              {seg(3 * tp, v.accent, v.bg)}
              {seg(ft, GRAY1, '#0f1117')}
            </View>
          </View>
        );
      })}
      <View style={s.lg}>
        {([[GRAY2, t('bkm.twos')], [v.accent, t('bkm.threes')], [GRAY1, t('bkm.freeThrows')]] as const).map(([c, l]) => (
          <View key={l} style={s.lgItem}>
            <View style={[s.lgDot, { backgroundColor: c }]} />
            <Text style={[s.lgText, { color: v.t3 }]}>{l}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  ldr: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9 },
  p: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  pr: { flexDirection: 'row-reverse' },
  val: { lineHeight: 29 },
  nm: { flexShrink: 1, fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
  k: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), letterSpacing: 0.6, textTransform: 'uppercase' },
  mix: { gap: 12 },
  row: { gap: 5 },
  hd: { flexDirection: 'row', justifyContent: 'space-between' },
  hdText: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  bar: { flexDirection: 'row', height: 22, borderRadius: 6, overflow: 'hidden', gap: 2 },
  seg: { minWidth: 20, alignItems: 'center', justifyContent: 'center' },
  segText: { fontSize: 10.5, fontWeight: '700', lineHeight: lh(10.5), fontVariant: ['tabular-nums'] },
  lg: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  lgItem: { flexDirection: 'row', alignItems: 'center' },
  lgDot: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },
  lgText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
});
