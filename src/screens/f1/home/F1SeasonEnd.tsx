// Temporada terminada (`seasonEnd` del prototipo): lo que muestra el inicio de
// Motor entre la última carrera y la primera del año siguiente. Los campeones
// de pilotos y de constructores, el podio del campeonato, la temporada en
// números, los líderes, cómo les fue a los tuyos, para repasarla y «Lo que
// sigue» con la temporada siguiente.
import React from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import type { F1SeasonDoc } from '../../../services/f1/types';
import { doneRounds, isSprintWeekend, raceOf, rounds, seasonStats, stt, type Tbl } from './f1Model';
import { ord } from './f1Labels';
import { Chev, Dv, SLabel, TeamLogo, Tk, mix } from './F1Bits';
import { f1s } from './F1Blocks';

export function F1SeasonEnd({ sd, tb, now, follows, onDriver, onTeam, onChamp, onCalendar, onFollowAll }: {
  sd: F1SeasonDoc;
  tb: Tbl;
  now: number;
  follows: { all: boolean; drivers: string[]; teams: string[] };
  onDriver: (id: string) => void;
  onTeam: (id: string) => void;
  onChamp: (tab?: string) => void;
  onCalendar: () => void;
  onFollowAll: () => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const d = tb.d;
  const ch = d[0];
  const tc = tb.t[0];
  if (!ch || !tc) return null;
  const st = seasonStats(sd, now);
  const cs = st.d[ch.id] ?? { wins: 0, pods: 0 };
  const ts = st.t[tc.id] ?? { wins: 0, one2: 0 };
  const all = Object.values(st.d);
  const rs = rounds(sd);
  const last = rs[rs.length - 1];
  const lastRace = raceOf(last);
  const pend = !lastRace || stt(lastRace, now) !== 'done' || !sd.res[last.id]?.race?.length;
  const winners = new Set(all.filter(x => x.wins).map(x => x.id)).size;
  const ran = doneRounds(sd, now).length;
  const chmBg = mix('#f59e0b', 0.1, v.surface);
  const year = Number(sd.season);

  const pod = (n: number) => {
    const e = d[n];
    if (!e) return <View key={n} style={{ flex: n ? 1 : 1.15 }} />;
    return (
      <Pressable key={n} style={[s.p, { flex: n ? 1 : 1.15 }]} onPress={() => onDriver(e.id)} accessibilityRole="button">
        <Dv sd={sd} id={e.id} team={e.t} size={n ? 46 : 58} />
        <Text numberOfLines={1} style={[s.pb, { color: v.t1 }]}>{sd.drivers[e.id]?.s ?? '?'}</Text>
        <Text style={[s.ps, { color: v.t3 }]}>{t('f1h.end.pts', { n: e.pts })}</Text>
        <View style={[s.stp, n === 0 ? { height: 40, backgroundColor: mix('#f59e0b', 0.22, v.surface) } : { height: n === 1 ? 28 : 20, backgroundColor: v.surface }]}>
          <Text style={[s.stpT, { color: n === 0 ? '#d97706' : v.t3 }]}>{n + 1}</Text>
        </View>
      </Pressable>
    );
  };

  const tile = (b: number, l: string) => (
    <View key={l} style={[s.tile, { backgroundColor: v.surface, borderColor: v.border }]}>
      <Text style={[s.tileB, { color: v.t1 }]}>{b}</Text>
      <Text style={[s.tileS, { color: v.t3 }]}>{l}</Text>
    </View>
  );
  const leader = (f: 'wins' | 'pods' | 'poles' | 'fl', lab: string, ic: string) => {
    const r = all.filter(x => x[f]).sort((a, b) => b[f] - a[f]).slice(0, 3);
    if (!r.length) return null;
    return (
      <View key={f} style={[s.ldt, { backgroundColor: v.surface, borderColor: v.border }]}>
        <Text style={[s.ldtS, { color: v.t3 }]}>{`${ic} ${lab}`}</Text>
        {r.map((x, n) => (
          <Pressable key={x.id} onPress={() => onDriver(x.id)} accessibilityRole="button" style={s.ldr}>
            <Text style={[s.ldrEm, { color: v.t1 }]}>{x[f]}</Text>
            <Text numberOfLines={1} style={[s.ldrT, { color: n ? v.t2 : v.t1 }, !n && s.ldrFirst]}>{sd.drivers[x.id]?.s ?? '?'}</Text>
          </Pressable>
        ))}
      </View>
    );
  };
  const leaders = [leader('wins', t('f1h.end.wins'), '🏆'), leader('pods', t('f1h.end.pods'), '🥂'), leader('poles', t('f1h.end.poles'), '⏱️'), leader('fl', t('f1h.end.fl'), '⚡')].filter(Boolean);

  const mineD = follows.drivers.map(id => {
    const e = d.find(x => x.id === id);
    if (!e) return null;
    const x = st.d[id] ?? { wins: 0, pods: 0 };
    const extra = (x.wins ? ` · ${t(x.wins === 1 ? 'f1h.winsOne' : 'f1h.wins', { n: x.wins })}` : '') + (x.pods ? ` · ${t(x.pods === 1 ? 'f1h.podsOne' : 'f1h.pods', { n: x.pods })}` : '');
    return { k: `d${id}`, id, kind: 'd' as const, e, sub: `${sd.teams[e.t ?? '']?.n ?? '—'} · ${t('f1h.end.pts', { n: e.pts })}${extra}` };
  });
  const mineT = follows.teams.map(id => {
    const e = tb.t.find(x => x.id === id);
    return e ? { k: `t${id}`, id, kind: 't' as const, e, sub: t('f1h.end.pts', { n: e.pts }) } : null;
  });
  const mine = [...mineD, ...mineT].filter(Boolean) as Array<{ k: string; id: string; kind: 'd' | 't'; e: { pos: number; t?: string | null }; sub: string }>;

  return (
    <>
      <View style={[s.gpc, { backgroundColor: v.card, borderColor: v.border }]}>
        <View style={s.top}>
          <Text style={[s.topT, { color: v.t3 }]}>{t('f1h.end.season', { y: sd.season })}</Text>
          <View style={[s.bdg, { backgroundColor: v.surface }]}>
            <Text style={[s.bdgT, { color: v.t2 }]}>{t('f1h.end.over')}</Text>
          </View>
        </View>
        <Pressable style={[s.chm, { backgroundColor: chmBg }]} onPress={() => onDriver(ch.id)} accessibilityRole="button">
          <Dv sd={sd} id={ch.id} team={ch.t} size={76} ring={2.5} />
          <View style={s.chmTx}>
            <Text style={s.chmS}>{t('f1h.end.worldChamp')}</Text>
            <Text style={[s.chmB, { color: v.t1 }]}>{sd.drivers[ch.id]?.n ?? '?'}</Text>
            <Text style={[s.chmSp, { color: v.t3 }]}>{`${sd.teams[ch.t ?? '']?.n ?? '—'} · ${t('f1h.end.pts', { n: ch.pts })}`}</Text>
            <Text style={[s.chmSp, { color: v.t3 }]}>{t('f1h.end.chLine', { w: cs.wins, p: cs.pods })}</Text>
          </View>
        </Pressable>
        <Pressable style={[s.chm, { backgroundColor: chmBg }]} onPress={() => onTeam(tc.id)} accessibilityRole="button">
          <TeamLogo sd={sd} id={tc.id} box={76} size={56} style={{ height: 60 }} />
          <View style={s.chmTx}>
            <Text style={s.chmS}>{t('f1h.end.ctorChamp')}</Text>
            <Text style={[s.chmB, s.chmBT, { color: v.t1 }]}>{sd.teams[tc.id]?.n ?? '?'}</Text>
            <Text style={[s.chmSp, { color: v.t3 }]}>{t('f1h.end.tcLine', { pts: tc.pts, w: ts.wins, d: ts.one2 || 0 })}</Text>
          </View>
        </Pressable>
        {pend && <Text style={[s.flap, { color: v.t3 }]}>{t('f1h.end.pending', { n: last.n })}</Text>}
      </View>

      <View style={[f1s.blk, { backgroundColor: v.card }]}>
        <Text style={[f1s.h3, { color: v.t3 }]}>{t('f1h.end.podTitle')}</Text>
        <View style={s.pod}>{[pod(1), pod(0), pod(2)]}</View>
        <Pressable onPress={() => onChamp()} accessibilityRole="button" style={[s.more, { borderTopColor: v.border2 }]}>
          <Text style={[s.moreT, { color: v.accent }]}>{t('f1h.end.seeFinal')}</Text>
        </Pressable>
      </View>

      <SLabel>{t('f1h.end.numbers')}</SLabel>
      <View style={s.tiles}>
        {tile(ran, t('f1h.end.races'))}
        {tile(winners, t('f1h.end.winners'))}
        {tile(all.filter(x => x.pods).length, t('f1h.end.withPod'))}
        {tile(rs.filter(isSprintWeekend).length, t('f1h.end.sprints'))}
      </View>
      <View style={s.ldts}>{leaders}</View>

      {mine.length > 0 && (
        <>
          <SLabel top={14}>{t('f1h.end.yours')}</SLabel>
          <View style={[f1s.pc, { backgroundColor: v.card, borderColor: v.border }]}>
            {mine.map((x, i) => (
              <Pressable
                key={x.k}
                onPress={() => (x.kind === 'd' ? onDriver(x.id) : onTeam(x.id))}
                accessibilityRole="button"
                style={[s.my, i > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }]}
              >
                {x.kind === 'd' ? <Dv sd={sd} id={x.id} team={x.e.t} size={38} /> : <TeamLogo sd={sd} id={x.id} box={34} size={30} />}
                <View style={s.tx}>
                  <Text numberOfLines={1} style={[s.myB, { color: v.t1 }]}>{x.kind === 'd' ? sd.drivers[x.id]?.n : sd.teams[x.id]?.n}</Text>
                  <View style={s.smRow}>
                    {x.kind === 'd' && <Tk sd={sd} team={x.e.t} />}
                    <Text numberOfLines={1} style={[s.sm, { color: v.t3 }]}>{x.sub}</Text>
                  </View>
                </View>
                <View style={s.rs}>
                  <Text style={[s.rsB, { color: v.t1 }]}>{ord(x.e.pos, t)}</Text>
                  <Text style={[s.rsS, { color: v.t3 }]}>{t('f1h.end.final')}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </>
      )}

      <SLabel>{t('f1h.end.review')}</SLabel>
      <View style={[s.sec, { backgroundColor: v.card }]}>
        {[
          ['🗓️', t('f1h.end.allRaces', { n: ran }), t('f1h.end.allRacesSub'), onCalendar],
          ['📈', t('f1h.end.evo'), t('f1h.end.evoSub'), () => onChamp('evo')],
        ].map(([e, b, n, fn], i) => (
          <Pressable
            key={String(e)}
            onPress={fn as () => void}
            accessibilityRole="button"
            style={({ pressed }) => [s.mrw, i === 0 && { borderBottomWidth: 1, borderBottomColor: v.border }, pressed && { opacity: 0.7 }]}
          >
            <RNText style={s.mrwE}>{e as string}</RNText>
            <Text style={[s.mrwB, { color: v.t1 }]}>{b as string}</Text>
            <Text numberOfLines={1} style={[s.mrwN, { color: v.t3 }]}>{n as string}</Text>
            <Chev />
          </Pressable>
        ))}
      </View>

      <SLabel>{t('f1h.end.whatsNext')}</SLabel>
      <View style={[f1s.blk, { backgroundColor: v.card }]}>
        <Text style={[s.nxB, { color: v.t1 }]}>{t('f1h.end.nextSeason', { y: year + 1 })}</Text>
        <Text style={[s.nxT, { color: v.t3 }]}>
          {t('f1h.end.noCal') + (follows.all ? t('f1h.end.following') : t('f1h.end.notFollowing'))}
        </Text>
        {!follows.all && (
          <Pressable onPress={onFollowAll} accessibilityRole="button" style={[s.cta, { backgroundColor: v.brand }]}>
            <Text style={[s.ctaT, { color: v.onBrand }]}>{t('f1h.end.followF1')}</Text>
          </Pressable>
        )}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  gpc: { marginTop: 12, marginHorizontal: 16, marginBottom: 10, borderWidth: 1, borderRadius: 16, padding: 14 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  topT: { flexShrink: 1, fontSize: 10.5, fontWeight: '700', lineHeight: lh(10.5), letterSpacing: 0.735 },
  bdg: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8 },
  bdgT: { fontSize: 9.5, fontWeight: '800', lineHeight: lh(9.5), letterSpacing: 0.665 },
  chm: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12, padding: 12, borderRadius: 14 },
  chmTx: { flex: 1, minWidth: 0 },
  chmS: { fontSize: 10.5, fontWeight: '800', lineHeight: lh(10.5), letterSpacing: 0.525, textTransform: 'uppercase', color: '#d97706' },
  chmB: { fontSize: 19, fontWeight: '800', lineHeight: lh(19), letterSpacing: -0.38, marginVertical: 2 },
  chmBT: { fontSize: 17, lineHeight: lh(17), letterSpacing: -0.34 },
  chmSp: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  flap: { marginTop: 12, fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), textAlign: 'center' },
  // `.pod` lleva 14 arriba, que en el prototipo se juntan con los 10 del título.
  pod: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 4 },
  p: { alignItems: 'center', gap: 4, minWidth: 0 },
  pb: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5), maxWidth: '100%' },
  ps: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5), fontVariant: ['tabular-nums'] },
  stp: { alignSelf: 'stretch', borderTopLeftRadius: 8, borderTopRightRadius: 8, marginTop: 4, alignItems: 'center', justifyContent: 'center' },
  stpT: { fontSize: 15, fontWeight: '900', lineHeight: lh(15) },
  more: { marginTop: 10, paddingTop: 10, paddingHorizontal: 14, borderTopWidth: 1, alignItems: 'center' },
  moreT: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  tiles: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 10 },
  tile: { flex: 1, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 2, borderWidth: 1, borderRadius: 12 },
  tileB: { fontSize: 17, fontWeight: '900', lineHeight: lh(17), fontVariant: ['tabular-nums'] },
  tileS: { fontSize: 9.5, fontWeight: '600', lineHeight: lh(9.5) },
  ldts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginHorizontal: 16 },
  ldt: { width: '48.8%', flexGrow: 1, flexBasis: '45%', gap: 4, paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1, borderRadius: 12 },
  ldtS: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  ldr: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  ldrEm: { minWidth: 22, fontSize: 15, fontWeight: '900', lineHeight: lh(15), fontVariant: ['tabular-nums'] },
  ldrT: { flexShrink: 1, fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  ldrFirst: { fontWeight: '800' },
  my: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14 },
  tx: { flex: 1, minWidth: 0 },
  myB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  smRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sm: { flexShrink: 1, fontSize: 11, lineHeight: lh(11) },
  rs: { alignItems: 'flex-end', flexShrink: 0 },
  rsB: { fontSize: 17, fontWeight: '900', lineHeight: 18.7, fontVariant: ['tabular-nums'] },
  rsS: { fontSize: 10, fontWeight: '600', lineHeight: lh(10) },
  sec: { marginHorizontal: 16, marginBottom: 8, borderRadius: 12, overflow: 'hidden' },
  mrw: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, paddingHorizontal: 16 },
  mrwE: { fontSize: 17, lineHeight: lh(17) },
  mrwB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  mrwN: { flex: 1, fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  nxB: { fontSize: 15, fontWeight: '800', lineHeight: lh(15), marginBottom: 3 },
  nxT: { fontSize: 12.5, lineHeight: lh(12.5) },
  cta: { marginTop: 10, padding: 12, borderRadius: 12, alignItems: 'center' },
  ctaT: { fontSize: 14, fontWeight: '800', lineHeight: lh(14) },
});
