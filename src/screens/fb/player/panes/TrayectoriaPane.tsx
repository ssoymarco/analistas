// Perfil de jugador (v2) · Trayectoria: temporadas anteriores, su carrera,
// títulos y lesiones. Copia de `player()` en docs/prototipos/f1/fbp.js; cada
// bloque aparece solo si la app tiene ese dato.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { Blk, Kv, Note } from '../../../../ui/Blk';
import { RatingChip } from '../../match/alin/RatingChip';
import { StCol, Track } from '../parts';
import type { PlayerPaneProps } from '../types';

export function TrayectoriaPane({ profile: p, color }: PlayerPaneProps) {
  const { t } = useTranslation();
  const v = useV2();
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  const maxAp = Math.max(1, ...p.hist.map(h => h.ap));
  const wins = p.trophies.reduce((n, x) => n + x.count, 0);
  if (!p.hist.length && !p.career.length && !wins && !p.absences.length) {
    return <Note strong={t('px.noCareer')}>{t('px.noCareerBody')}</Note>;
  }
  return (
    <>
      {p.hist.length > 0 && (
        <Blk title={t('px.pastSeasons')}>
          {p.hist.map((h, i) => (
            <View key={`${h.label}-${h.team}`} style={[s.hs, i === 0 ? { paddingTop: 0 } : { borderTopWidth: 1, borderTopColor: v.border2 }]}>
              {/* Columna de 52 como el prototipo; la cifra puede pasarse un poco sin partirse. */}
              <View style={s.hsYearBox}>
                <Text allowFontScaling={false} style={[s.hsYear, { color: v.t2 }]}>{h.label}</Text>
              </View>
              <View style={s.hsTx}>
                <Text numberOfLines={1} style={[s.name, { color: v.t1 }]}>{h.team}</Text>
                <Track pct={(100 * h.ap) / maxAp} color={color} height={5} style={{ marginTop: 2 }} />
              </View>
              <StCol value={h.ap} label={t('px.playedShort')} />
              <StCol value={h.g} label={t('px.goals')} />
              <StCol value={h.a} label={t('px.assistsShort')} />
              <StCol label={t('px.ratingShort')}>
                {h.rt ? <RatingChip value={h.rt} /> : <Text allowFontScaling={false} style={[s.dash, { color: v.t1 }]}>—</Text>}
              </StCol>
            </View>
          ))}
        </Blk>
      )}

      {p.career.length > 0 && (
        <Blk title={t('px.career')}>
          <View style={s.tl}>
            {p.career.map((c, i) => {
              const last = i === p.career.length - 1;
              return (
                <View key={`${c.year}-${c.team}`} style={[s.tlRow, { borderLeftColor: last ? 'transparent' : v.border }, last && { paddingBottom: 0 }]}>
                  <View style={[s.tlDot, { backgroundColor: color, boxShadow: `0px 0px 0px 3px ${v.card}` }]} />
                  <Text allowFontScaling={false} style={[s.tlYear, { color: v.t2 }]}>{c.year}</Text>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[s.name, { color: v.t1 }]}>{c.team}</Text>
                    <Text style={[s.tlSmall, { color: v.t3 }]}>{c.detail}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </Blk>
      )}

      {wins > 0 && (
        <Blk title={t('px.trophies', { count: wins })}>
          <View style={s.tr}>
            {[...p.trophies].sort((x, y) => y.count - x.count).map(x => {
              const ys = x.seasons.filter(Boolean);
              return (
                <View key={x.name} style={s.trRow}>
                  <LinearGradient colors={['#ffd24a', '#f5a301']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.trBadge}>
                    <Text allowFontScaling={false} style={s.trCount}>{x.count}</Text>
                  </LinearGradient>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[s.name, { color: v.t1 }]}>{x.name}</Text>
                    <Text numberOfLines={1} style={[s.trSmall, { color: v.t3 }]}>{`${ys.slice(0, 6).join(' · ')}${ys.length > 6 ? '…' : ''}`}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </Blk>
      )}

      {p.absences.length > 0 && (
        <Blk title={t('px.absences')}>
          {p.absences.slice(0, 6).map((x, i, list) => (
            <Kv
              key={`${x.type}-${x.from}-${i}`}
              label={x.type}
              first={i === 0}
              last={i === list.length - 1}
              value={
                <View style={s.kvRow}>
                  <Text style={[s.kvValue, { color: v.t1 }]}>
                    {x.from ? `${Number(x.from.slice(8, 10))} ${months[Number(x.from.slice(5, 7)) - 1]} ${x.from.slice(0, 4)}` : ''}
                  </Text>
                  {x.days != null && <Text style={[s.kvSmall, { color: v.t3 }]}>{t('px.days', { count: x.days })}</Text>}
                </View>
              }
            />
          ))}
        </Blk>
      )}
    </>
  );
}

const s = StyleSheet.create({
  hs: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  hsYearBox: { width: 52, overflow: 'visible' },
  hsYear: { width: 64, fontSize: 12, fontWeight: '800', lineHeight: lh(12), fontVariant: ['tabular-nums'] },
  hsTx: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  dash: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5) },
  tl: { paddingLeft: 4 },
  tlRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingBottom: 14, paddingLeft: 16, borderLeftWidth: 2 },
  tlDot: { position: 'absolute', left: -6, top: 3, width: 10, height: 10, borderRadius: 5 },
  tlYear: { width: 36, fontSize: 12, fontWeight: '800', lineHeight: lh(12), fontVariant: ['tabular-nums'] },
  tlSmall: { fontSize: 11, lineHeight: lh(11) },
  tr: { gap: 8 },
  trRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  trBadge: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  trCount: { fontSize: 15, fontWeight: '800', color: '#241800' },
  trSmall: { fontSize: 10.5, lineHeight: lh(10.5) },
  kvRow: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1 },
  kvValue: { fontSize: 13, fontWeight: '600', lineHeight: lh(13), textAlign: 'right' },
  kvSmall: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), marginLeft: 7 },
});
