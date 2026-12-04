// Perfil de jugador (v2) · Resumen: su calificación partido a partido, su
// temporada por competencia, su papel en el equipo y sus datos. Copia de
// `player()` en docs/prototipos/f1/fbp.js.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Blk, Kv, Note } from '../../../ui/v2/Blk';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { RatingChip } from '../../match/alin/RatingChip';
import { Ring, StCol, Tiles, Track } from '../parts';
import { RatingChart } from '../RatingChart';
import { f1, pc, totals } from '../model';
import type { PlayerPaneProps } from '../types';

const LEGEND = [
  { tone: 'a', mark: '8+', key: 'legendTop' },
  { tone: 'b', mark: '7', key: 'legendGood' },
  { tone: 'c', mark: '6', key: 'legendFair' },
  { tone: 'd', mark: '5', key: 'legendPoor' },
] as const;

export function ResumenPane({ profile: p, color, openMatch }: PlayerPaneProps) {
  const { t, i18n } = useTranslation();
  const v = useV2();
  const gk = p.pos === 'G';
  const all = totals(p.rows, 'all', p.log);
  const per = all.min ? 90 / all.min : 0;
  const share = pc(all.st, all.ap);
  const maxMin = Math.max(1, ...p.rows.map(r => r.min));
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  const born = p.birthDate && /^\d{4}-\d{2}-\d{2}/.test(p.birthDate)
    ? `${Number(p.birthDate.slice(8, 10))} ${months[Number(p.birthDate.slice(5, 7)) - 1]} ${p.birthDate.slice(0, 4)}`
    : null;
  const height = p.heightCm ? (p.heightCm / 100).toFixed(2).replace('.', i18n.language.startsWith('en') ? '.' : ',') : null;

  const data: { label: string; value: React.ReactNode }[] = [];
  const text = (x: string) => x;
  data.push({ label: t('px.fullName'), value: text(p.fullName) });
  if (p.age) {
    data.push({
      label: t('px.age'),
      value: (
        <View style={s.kvRow}>
          <Text style={[s.kvValue, { color: v.t1 }]}>{t('px.years', { count: p.age })}</Text>
          {!!born && <Text style={[s.kvSmall, { color: v.t3 }]}>{born}</Text>}
        </View>
      ),
    });
  }
  if (p.country) data.push({ label: t('px.country'), value: text(p.country) });
  if (p.birthPlace) data.push({ label: t('px.bornIn'), value: text(p.birthPlace) });
  if (height) data.push({ label: t('px.height'), value: `${height} m` });
  if (p.weightKg) data.push({ label: t('px.weight'), value: `${p.weightKg} kg` });
  if (p.pos) data.push({ label: t('px.position'), value: t(`px.pos.${p.pos}`) });
  if (p.number != null) data.push({ label: t('px.number'), value: String(p.number) });

  return (
    <>
      {p.log.length >= 3 && (
        <Blk title={t('px.ratingTitle')}>
          <RatingChart log={p.log} onPress={openMatch} />
          <View style={s.legend}>
            {LEGEND.map(l => (
              <View key={l.key} style={s.legendItem}>
                <RatingChip label={l.mark} tone={l.tone} size="legend" />
                <Text style={[s.legendText, { color: v.t3 }]}>{t(`mx.alin.${l.key}`)}</Text>
              </View>
            ))}
          </View>
          <Text style={[s.cap, { color: v.t3 }]}>{t('px.ratingCap', { count: Math.min(24, p.log.length), team: p.team?.name ?? '' })}</Text>
        </Blk>
      )}

      <Blk title={t('px.season')}>
        {p.rows.length ? (
          p.rows.map((r, i) => {
            const rt = totals(p.rows, r.leagueId, p.log).rt;
            return (
              <View key={r.leagueId} style={[s.cp, i === 0 ? { paddingTop: 0 } : { borderTopWidth: 1, borderTopColor: v.border2 }, i === p.rows.length - 1 && { paddingBottom: 0 }]}>
                <TeamLogo logo={r.leagueLogo} size={24} />
                <View style={s.cpTx}>
                  <Text numberOfLines={1} style={[s.cpName, { color: v.t1 }]}>{r.league}</Text>
                  <Text numberOfLines={1} style={[s.cpSmall, { color: v.t3 }]}>{`${t('px.matches', { count: r.ap })} · ${r.min}'`}</Text>
                  <Track pct={(100 * r.min) / maxMin} color={color} height={5} style={{ marginTop: 2 }} />
                </View>
                <StCol value={gk ? r.sv : r.g} label={gk ? t('px.savesShort') : t('px.goals')} />
                <StCol value={gk ? r.gc : r.a} label={gk ? t('px.concededShort') : t('px.assistsShort')} />
                <StCol label={t('px.ratingShort')}>
                  {rt ? <RatingChip value={rt} /> : <Text allowFontScaling={false} style={[s.dash, { color: v.t1 }]}>—</Text>}
                </StCol>
              </View>
            );
          })
        ) : (
          <Note>{t('px.noMinutes')}</Note>
        )}
      </Blk>

      {all.ap > 0 && (
        <Blk title={t('px.role')}>
          <View style={s.rl}>
            <Ring pct={share} color={color} size={58} />
            <View style={s.rlTx}>
              <Text style={[s.rlTitle, { color: v.t1 }]}>{t('px.starter', { st: all.st, ap: all.ap })}</Text>
              <Text style={[s.rlSmall, { color: v.t2 }]}>
                {`${all.in ? `${t('px.cameOn', { count: all.in })} ` : ''}${t('px.minPerMatch', { count: Math.round(all.min / all.ap) })}`}
              </Text>
            </View>
          </View>
          {!gk && (
            <Tiles
              cols={3}
              style={{ marginTop: 10 }}
              items={[
                { value: f1((all.g + all.a) * per), label: t('px.tileGA') },
                { value: all.g ? `${Math.round(all.min / all.g)}'` : '—', label: t('px.tileMinGoal') },
                { value: f1(all.kp * per), label: t('px.tileKey') },
              ]}
            />
          )}
        </Blk>
      )}

      <Blk title={t('px.data')}>
        {data.map((d, i) => (
          <Kv key={d.label} label={d.label} value={d.value} first={i === 0} last={i === data.length - 1} />
        ))}
      </Blk>
    </>
  );
}

const s = StyleSheet.create({
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { fontSize: 10.5, fontWeight: '600', lineHeight: 19 },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
  cp: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  cpTx: { flex: 1, minWidth: 0, gap: 2 },
  cpName: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  cpSmall: { fontSize: 10.5, lineHeight: lh(10.5) },
  dash: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5) },
  rl: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rlTx: { flex: 1, minWidth: 0, gap: 2 },
  rlTitle: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  rlSmall: { fontSize: 12, lineHeight: 16.2 },
  kvValue: { fontSize: 13, fontWeight: '600', lineHeight: lh(13), flexShrink: 1, textAlign: 'right' },
  kvSmall: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), marginLeft: 7 },
  kvRow: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1 },
});
