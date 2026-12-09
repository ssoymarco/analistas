// Perfil de jugador (v2) · Estadísticas: por competencia o toda la temporada,
// en totales o cada 90 minutos. Copia de `player()` en docs/prototipos/f1/fbp.js.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { Blk } from '../../../../ui/Blk';
import { Chips, RingStat, Seg2, StatBar, Tiles } from '../parts';
import { f1, pc, totals } from '../model';
import type { PlayerPaneProps } from '../types';

export function EstadisticasPane({ profile: p, color }: PlayerPaneProps) {
  const { t } = useTranslation();
  const v = useV2();
  const [filter, setFilter] = useState<string>('all');
  const [mode, setMode] = useState<'tot' | 'p90'>('tot');
  const cf = filter !== 'all' && p.rows.some(r => r.leagueId === filter) ? filter : 'all';
  const s = totals(p.rows, cf, p.log);
  const gk = p.pos === 'G';
  const p90 = mode === 'p90';
  /** La cifra tal cual, o lo que sale cada 90 minutos. */
  const f = (x: number) => (p90 ? (s.min ? f1((x * 90) / s.min) : '—') : String(x));
  const bar = (label: string, x: number, max: number) => (
    <StatBar key={label} label={label} value={f(x)} pct={max ? Math.min(100, (100 * x) / max) : 0} color={color} />
  );
  const of = (a: number, b: number) => t('px.of', { a, b });

  return (
    <>
      <Chips
        options={[{ key: 'all', label: t('px.allSeason') }, ...p.rows.map(r => ({ key: r.leagueId, label: r.league }))]}
        value={cf}
        onChange={setFilter}
      />
      <Seg2
        options={[{ key: 'tot', label: t('px.totals') }, { key: 'p90', label: t('px.per90') }]}
        value={mode}
        onChange={setMode}
      />
      <Tiles
        cols={4}
        style={{ marginTop: 10 }}
        items={[
          { value: String(s.ap), label: t('px.matchesLabel') },
          { value: `${s.min}'`, label: t('px.minutes') },
          { value: gk ? f(s.sv) : f(s.g), label: gk ? t('px.saves') : t('px.goals') },
          { value: s.rt ? f1(s.rt) : '—', label: t('px.rating') },
        ]}
      />

      {gk ? (
        <Blk title={t('px.gkTitle')}>
          {bar(t('px.savesBar'), s.sv, s.sv + s.gc)}
          {bar(t('px.conceded'), s.gc, s.sv + s.gc)}
          <View style={st.rings}>
            <RingStat label={t('px.shotsStopped')} sub={t('px.ofOnTarget', { a: s.sv, b: s.sv + s.gc })} pct={pc(s.sv, s.sv + s.gc)} color={color} />
            <RingStat label={t('px.passesCompleted')} sub={t('px.nPasses', { count: s.pa })} pct={pc(Math.round((s.pa * (s.acc || 0)) / 100), s.pa)} color={color} />
          </View>
        </Blk>
      ) : (
        <>
          <Blk title={t('px.attack')}>
            {bar(t('px.goalsBar'), s.g, Math.max(s.sh, 1))}
            {bar(t('px.shots'), s.sh, Math.max(s.sh, 1))}
            {bar(t('px.shotsOn'), s.so, Math.max(s.sh, 1))}
            {bar(t('px.assists'), s.a, Math.max(s.kp, 1))}
            {bar(t('px.keyPasses'), s.kp, Math.max(s.kp, 1))}
            <View style={st.rings}>
              <RingStat label={t('px.shotsOn')} sub={of(s.so, s.sh)} pct={pc(s.so, s.sh)} color={color} />
              <RingStat label={t('px.dribbles')} sub={of(s.ds, s.da)} pct={pc(s.ds, s.da)} color={color} />
            </View>
            {s.ps + s.pm > 0 && <Text style={[st.cap, { color: v.t3 }]}>{t('px.penalties', { a: s.ps, b: s.ps + s.pm })}</Text>}
          </Blk>
          <Blk title={t('px.passing')}>
            {bar(t('px.passes'), s.pa, Math.max(s.pa, 1))}
            <View style={st.rings}>
              <RingStat label={t('px.passAccuracy')} sub={t('px.nPasses', { count: s.pa })} pct={pc(s.acc || 0, 100)} color={color} />
              <RingStat label={t('px.duelsWon')} sub={of(s.dw, s.du)} pct={pc(s.dw, s.du)} color={color} />
            </View>
          </Blk>
          <Blk title={t('px.defense')}>
            {bar(t('px.tackles'), s.tk, Math.max(s.tk + s.ic, 1))}
            {bar(t('px.interceptions'), s.ic, Math.max(s.tk + s.ic, 1))}
            {bar(t('px.foulsDrawn'), s.fd, Math.max(s.fd + s.fc, 1))}
            {bar(t('px.foulsCommitted'), s.fc, Math.max(s.fd + s.fc, 1))}
            <View style={st.cards}>
              <View style={st.card}>
                <View style={[st.cardIcon, { backgroundColor: '#facc15' }]} />
                <Text style={[st.cardText, { color: v.t1 }]}>{t('px.yellows', { count: s.yc })}</Text>
              </View>
              <View style={st.card}>
                <View style={[st.cardIcon, { backgroundColor: v.live }]} />
                <Text style={[st.cardText, { color: v.t1 }]}>{t('px.reds', { count: s.rc })}</Text>
              </View>
            </View>
          </Blk>
        </>
      )}
    </>
  );
}

const st = StyleSheet.create({
  rings: { flexDirection: 'row', gap: 10, marginTop: 12 },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
  cards: { flexDirection: 'row', gap: 16, marginTop: 10 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardIcon: { width: 9, height: 12, borderRadius: 2 },
  cardText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
});
