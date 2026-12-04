// Perfil de un piloto de Fórmula 1 (prototipo, app.js `driver()`): arriba
// «Fórmula 1 · Piloto» (abre el campeonato) y compartir; su cara sobre el color
// de su equipo, país, número y escudería; Seguir y Modo Rival; la franja con su
// lugar, puntos, victorias y podios. Pestañas Resumen (cifras de la temporada,
// carrera por carrera, contra su compañero y el siguiente Gran Premio),
// Resultados (cada Gran Premio) y Trayectoria (ficha, carrera y equipos).
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Blk, Kv, Note } from '../../../ui/v2/Blk';
import { DOWNLOAD_URL } from '../../../config/site';
import { haptics } from '../../../utils/haptics';
import { FollowBtn, H2, Legend, Pc, SLabel, Tiles } from '../../bk/profiles/parts';
import { F1Shell } from './Shell';
import { CHIP, Dv, More, PosChip, Sides2, Strip, TLogo, Tile, Top, VsRow, mix } from './parts';
import {
  born, cdText, country, flagOf, h2h, mate, nextGp, ord, place, range, teamColor, teamName,
  useF1Nav, useF1Season, useNow, usePrep, type Prep,
} from './data';
import { useF1Follow, useF1Rival } from './follow';
import { F1RivalSheet } from './F1RivalSheet';

type Tab = 'resumen' | 'res' | 'tray';

export function F1DriverScreen({ route }: { route: { params: { driverId: string } } }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useF1Nav();
  const id = String(route.params.driverId);
  const doc = useF1Season();
  const p = usePrep(doc);
  const [tab, setTab] = useState<Tab>('resumen');
  const [rvSheet, setRvSheet] = useState(false);
  const follow = useF1Follow('d', id);
  const rival = useF1Rival('d', id);

  const dr = doc?.drivers[id];
  const e = doc?.table.d.find(x => x.id === id);
  const tid = e?.t ?? dr?.t ?? null;
  const x = doc?.stats.d[id];
  const color = doc ? teamColor(doc, tid) : '#64748b';

  const top = (
    <Top
      title={t('f1p.driverTitle')}
      onBack={nav.back}
      onTitle={nav.champ}
      titleLabel={t('f1p.openF1')}
      backLabel={t('f1p.back')}
      shareLabel={t('f1p.share')}
      onShare={dr ? async () => {
        haptics.light();
        const message = t('f1p.shareDriver', { name: dr.n, team: doc ? teamName(doc, tid) : '', url: DOWNLOAD_URL });
        try { await Share.share({ message }); } catch { /* se cerró la hoja */ }
      } : undefined}
    />
  );

  if (!doc || !p || !dr) {
    return (
      <F1Shell top={top} head={null} tabs={null} tab={tab} onTab={setTab}>
        {doc === undefined ? <ActivityIndicator color={v.t3} style={{ marginTop: 24 }} /> : <Note>{t('f1p.noData')}</Note>}
      </F1Shell>
    );
  }

  const face = <Dv img={dr.img} text={dr.a} color={color} size={88} border={2.5} />;
  const head = (
    <View style={s.phero}>
      {face}
      <H2 size="big">{dr.n}</H2>
      <View style={s.aff}>
        <Text style={[s.affSpan, { color: v.t3 }]}>{`${flagOf(dr.cc)} ${country(dr.cc, t)}`}</Text>
        {dr.num != null && <Text style={[s.cnm, { color: mix(color, 0.7, v.t1) }]}>{`#${dr.num}`}</Text>}
        {!!tid && (
          <Pressable onPress={() => nav.team(tid)} accessibilityRole="button" style={s.affBtn}>
            <TLogo logo={doc.teams[tid]?.logo} color={color} name={teamName(doc, tid)} size={18} box={18} />
            <Text style={[s.affBtnText, { color: v.accent }]}>{teamName(doc, tid)}</Text>
          </Pressable>
        )}
      </View>
      <View style={s.rvrow}>
        <FollowBtn label={follow.on ? t('f1p.following') : t('f1p.follow')} on={follow.on} onPress={follow.toggle} />
        <FollowBtn
          rival
          label={rival.on ? t('f1p.rivalOn') : t('f1p.rival.btn')}
          on={rival.on}
          onPress={rival.on ? rival.toggle : () => setRvSheet(true)}
        />
      </View>
      <Strip
        items={[
          { value: e ? ord(e.pos, t) : '—', label: t('f1p.strip.champ') },
          { value: String(e?.pts ?? 0), label: t('f1p.strip.pts') },
          { value: String(x?.wins ?? 0), label: t('f1p.strip.wins') },
          { value: String(x?.pods ?? 0), label: t('f1p.strip.pods') },
        ]}
      />
    </View>
  );

  const tabs = [
    { key: 'resumen' as Tab, label: t('f1p.tab.resumen') },
    { key: 'res' as Tab, label: t('f1p.tab.res') },
    { key: 'tray' as Tab, label: t('f1p.tab.tray') },
  ];

  return (
    <F1Shell
      top={top}
      head={head}
      tabs={tabs}
      tab={tab}
      onTab={setTab}
      overlay={(
        <F1RivalSheet
          visible={rvSheet}
          kind="d"
          name={dr.n}
          icon={<Dv img={dr.img} text={dr.a} color={color} size={38} />}
          following={follow.on}
          onClose={() => setRvSheet(false)}
          onActivate={() => { setRvSheet(false); if (!rival.on) rival.toggle(); }}
        />
      )}
    >
      {tab === 'resumen' ? <Resumen p={p} id={id} tid={tid} />
        : tab === 'res' ? <Resultados p={p} id={id} />
          : <Trayectoria p={p} id={id} />}
    </F1Shell>
  );
}

// ── Resumen ─────────────────────────────────────────────────────────────────

function Resumen({ p, id, tid }: { p: Prep; id: string; tid: string | null }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useF1Nav();
  const { doc } = p;
  const months = t('dates.monthsShort', { returnObjects: true }) as unknown as string[];
  const x = doc.stats.d[id] ?? { wins: 0, pods: 0, poles: 0, fl: 0, dnf: 0, races: 0, best: 99, gs: 0, gn: 0, fs: 0, fn: 0 };
  const avg = (sum: number, n: number) => (n ? (sum / n).toFixed(1) : '—');
  const gs = p.rounds.filter(g => p.race[g.id]);
  const mt = mate(p, id);
  const nowSlow = useNow();
  const nx = nextGp(doc, nowSlow);
  const near = !!nx && nx.at - nowSlow < 86_400_000;
  const now = useNow(near);
  const color = teamColor(doc, tid);
  const face = (d: string, size: number) => <Dv img={doc.drivers[d]?.img} text={doc.drivers[d]?.a ?? '?'} color={color} size={size} />;

  return (
    <>
      <SLabel>{t('f1p.seasonY', { y: doc.season })}</SLabel>
      <Tiles cols={4}>
        <Tile c4 value={x.wins} label={t('f1p.st.wins')} />
        <Tile c4 value={x.pods} label={t('f1p.st.pods')} />
        <Tile c4 value={x.poles} label={t('f1p.st.poles')} />
        <Tile c4 value={x.fl} label={t('f1p.st.fl')} />
        <Tile c4 value={x.best < 99 ? ord(x.best, t) : '—'} label={t('f1p.st.best')} />
        <Tile c4 value={avg(x.gs, x.gn)} label={t('f1p.st.grid')} />
        <Tile c4 value={avg(x.fs, x.fn)} label={t('f1p.st.finish')} />
        <Tile c4 value={x.dnf} label={t('f1p.st.dnf')} />
      </Tiles>
      <Blk title={t('f1p.byRace')}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.rbrWrap} contentContainerStyle={s.rbr}>
          {gs.map(g => {
            const r = p.race[g.id].find(z => z.d === id);
            return (
              <Pressable key={g.id} onPress={() => nav.gp(g.id, 'race')} accessibilityRole="button" style={s.rbrBtn}>
                <Text allowFontScaling={false} style={s.rbrFlag}>{g.fl}</Text>
                <PosChip p={r ? r.p : null} out={!!r?.o} />
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ marginTop: 10 }}>
          <Legend
            items={[
              { color: CHIP.w, label: t('f1p.lg.win') },
              { color: CHIP.p, label: t('f1p.lg.pod') },
              { color: CHIP.s, label: t('f1p.lg.pts') },
              { color: CHIP.x, label: t('f1p.lg.dnf') },
            ]}
          />
        </View>
      </Blk>
      {!!mt && (() => {
        const h = h2h(p, id, mt);
        const me = doc.table.d.find(z => z.id === id);
        const other = doc.table.d.find(z => z.id === mt);
        return (
          <Blk title={t('f1p.vsMate')}>
            <Sides2
              a={{ node: face(id, 24), name: doc.drivers[id]?.s ?? '' }}
              b={{ node: face(mt, 24), name: doc.drivers[mt]?.s ?? '' }}
            />
            <VsRow a={h.q[0]} label={t('f1p.vs.q')} b={h.q[1]} />
            <VsRow a={h.r[0]} label={t('f1p.vs.race')} b={h.r[1]} />
            <VsRow a={me?.pts ?? 0} label={t('f1p.vs.pts')} b={other?.pts ?? 0} />
            <More label={t('f1p.seeDriver', { name: doc.drivers[mt]?.n ?? '' })} onPress={() => nav.driver(mt)} />
          </Blk>
        );
      })()}
      {!!nx && (
        <>
          <SLabel>{t('f1p.nextGp')}</SLabel>
          <Pc>
            <Pressable onPress={() => nav.gp(nx.g.id)} accessibilityRole="button" style={s.ogp}>
              <Text allowFontScaling={false} style={s.ogpF}>{nx.g.fl}</Text>
              <View style={s.ogpTx}>
                <Text numberOfLines={1} style={[s.ogpB, { color: v.t1 }]}>{nx.g.n}</Text>
                <Text numberOfLines={1} style={[s.ogpSmall, { color: v.t3 }]}>{`${t('f1p.roundN', { n: nx.g.r ?? '' })} · ${range(nx.g, months)}`}</Text>
              </View>
              <View style={s.ogpRt}>
                <Text allowFontScaling={false} style={[s.cd, { color: v.emerald }]}>{cdText(nx.at - now, t)}</Text>
                <Text allowFontScaling={false} style={[s.chv, { color: v.t3 }]}>›</Text>
              </View>
            </Pressable>
          </Pc>
        </>
      )}
    </>
  );
}

// ── Resultados ──────────────────────────────────────────────────────────────

function Resultados({ p, id }: { p: Prep; id: string }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useF1Nav();
  const gs = p.rounds.filter(g => p.race[g.id] || p.spr[g.id] || p.q[g.id]).reverse();
  return (
    <Pc>
      {gs.map((g, i) => {
        const race = p.race[g.id];
        const r = race?.find(z => z.d === id);
        const qr = p.q[g.id]?.find(z => z.d === id);
        const pts = p.byD[id]?.[g.id] ?? 0;
        const main = r ? (r.o ? (r.o === 'DNS' ? t('f1p.dns') : t('f1p.retired')) : ord(r.p, t)) : race ? t('f1p.didNotRace') : '—';
        const small = `${qr ? t('f1p.qualified', { pos: ord(qr.p, t) }) : t('f1p.notQualified')}${r && r.g ? ` · ${t('f1p.started', { pos: ord(r.g, t) })}` : ''}`;
        return (
          <Pressable
            key={g.id}
            onPress={() => nav.gp(g.id, 'race')}
            accessibilityRole="button"
            style={[s.rr, i > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }]}
          >
            <Text allowFontScaling={false} style={s.f2}>{g.fl}</Text>
            <View style={s.tx}>
              <Text numberOfLines={1} style={[s.rrB, { color: v.t1 }]}>{g.n}</Text>
              <Text numberOfLines={1} style={[s.rrSmall, { color: v.t3 }]}>{small}</Text>
            </View>
            <View style={s.tm2}>
              <Text style={[s.tm2B, { color: v.t1 }]}>{main}</Text>
              {!!r?.o && r.o !== 'DNS' && <Text style={[s.tm2Small, { color: v.t3 }]}>{t('f1p.lap', { n: r.l })}</Text>}
            </View>
            <Text allowFontScaling={false} style={[s.pp, { color: v.emerald }]}>{pts ? `+${pts}` : ''}</Text>
          </Pressable>
        );
      })}
    </Pc>
  );
}

// ── Trayectoria ─────────────────────────────────────────────────────────────

function Trayectoria({ p, id }: { p: Prep; id: string }) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const nav = useF1Nav();
  const now = useNow();
  const months = t('dates.monthsShort', { returnObjects: true }) as unknown as string[];
  const dr = p.doc.drivers[id];
  const pf = dr?.pf;
  if (!dr || !pf) return <Note strong={t('f1p.noSheetStrong')}>{t('f1p.noSheet')}</Note>;
  const groups: { tid: string; nm: string; from: number; to: number }[] = [];
  pf.teams.forEach(({ y, t: tid, n }) => {
    const l = groups[groups.length - 1];
    if (l && l.tid === tid && l.from === y + 1) l.from = y; else groups.push({ tid, nm: n, from: y, to: y });
  });
  const kvs: { label: string; value: React.ReactNode }[] = [];
  if (pf.born) kvs.push({ label: t('f1p.tr.born'), value: born(pf.born, now, months, t) });
  if (pf.place) kvs.push({ label: t('f1p.tr.place'), value: place(pf.place, t) });
  kvs.push({ label: t('f1p.tr.country'), value: `${flagOf(dr.cc)} ${country(dr.cc, t)}` });
  if (dr.num != null) kvs.push({ label: t('f1p.tr.number'), value: `#${dr.num}` });
  const car: { label: string; value: string }[] = [
    { label: t('f1p.tr.points'), value: Number(pf.pts).toLocaleString(i18n.language === 'es' ? 'es-MX' : i18n.language) },
  ];
  if (pf.best.p) car.push({ label: t('f1p.tr.best'), value: `${ord(pf.best.p, t)}${pf.best.n ? ` · ${t('f1p.times', { count: pf.best.n })}` : ''}` });
  if (pf.grid) car.push({ label: t('f1p.tr.grid'), value: ord(pf.grid, t) });
  return (
    <>
      <Blk title={t('f1p.tr.sheet')}>
        {kvs.map((k, i) => <Kv key={k.label} label={k.label} value={k.value} first={i === 0} last={i === kvs.length - 1} />)}
      </Blk>
      <Tiles cols={3}>
        <Tile value={pf.gp} label={t('f1p.tr.gps')} />
        <Tile value={pf.wc} label={t('f1p.tr.titles', { count: pf.wc })} />
        <Tile value={pf.pod} label={t('f1p.tr.pods')} />
      </Tiles>
      <Blk title={t('f1p.tr.career')}>
        {car.map((k, i) => <Kv key={k.label} label={k.label} value={k.value} first={i === 0} last={i === car.length - 1} />)}
      </Blk>
      <Blk title={t('f1p.tr.teams')}>
        {groups.map((gr, i) => (
          <Kv
            key={`${gr.tid}${gr.from}`}
            first={i === 0}
            last={i === groups.length - 1}
            label={gr.from === gr.to ? String(gr.to) : `${gr.from}–${gr.to}`}
            value={p.doc.teams[gr.tid] ? (
              <Pressable onPress={() => nav.team(gr.tid)} accessibilityRole="button">
                <Text style={[s.lk2, { color: v.accent }]}>{gr.nm}</Text>
              </Pressable>
            ) : gr.nm}
          />
        ))}
      </Blk>
      <Note strong={t('f1p.aboutStrong')}>{t('f1p.aboutDriver')}</Note>
    </>
  );
}

const s = StyleSheet.create({
  phero: { alignItems: 'center', gap: 6, paddingTop: 4, paddingHorizontal: 16, paddingBottom: 16 },
  aff: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 10 },
  affSpan: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  cnm: { fontSize: 14, fontWeight: '800', lineHeight: lh(14), fontVariant: ['tabular-nums'] },
  affBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  affBtnText: { fontSize: 14, fontWeight: '600', lineHeight: lh(14) },
  rvrow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },

  rbrWrap: { marginHorizontal: -4 },
  rbr: { gap: 6, paddingHorizontal: 4 },
  rbrBtn: { alignItems: 'center', gap: 4 },
  rbrFlag: { fontSize: 14, lineHeight: lh(14) },

  ogp: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  ogpF: { fontSize: 26, lineHeight: 26 },
  ogpTx: { flex: 1, minWidth: 0 },
  ogpB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  ogpSmall: { fontSize: 11, lineHeight: lh(11) },
  ogpRt: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cd: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), letterSpacing: 0.78, marginTop: 2, fontVariant: ['tabular-nums'] },
  chv: { fontSize: 18, fontWeight: '700', lineHeight: 18 },

  rr: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 9, paddingHorizontal: 12 },
  f2: { width: 24, fontSize: 20, lineHeight: 20, textAlign: 'center' },
  tx: { flex: 1, minWidth: 0 },
  rrB: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  rrSmall: { fontSize: 11, lineHeight: lh(11) },
  tm2: { alignItems: 'flex-end' },
  tm2B: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), textAlign: 'right' },
  tm2Small: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5), textAlign: 'right' },
  pp: { width: 26, fontSize: 12, fontWeight: '800', lineHeight: lh(12), textAlign: 'right', fontVariant: ['tabular-nums'] },
  lk2: { fontSize: 13, fontWeight: '600', lineHeight: lh(13), textAlign: 'right' },
});
