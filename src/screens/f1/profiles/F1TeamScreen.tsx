// Perfil de una escudería de Fórmula 1 (prototipo, app.js `team()`): arriba
// «Fórmula 1 · Escudería» (abre el campeonato) y compartir; su escudo, nombre y
// sede; Seguir y Modo Rival; la franja con su lugar en constructores, puntos,
// victorias y podios. Pestañas Resumen (pilotos, de dónde salen sus puntos,
// cifras de la temporada y entre sus pilotos), Resultados (cada Gran Premio) y
// Datos (equipo, auto e historia).
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Blk, Kv, Note } from '../../../ui/v2/Blk';
import { DOWNLOAD_URL } from '../../../config/site';
import { haptics } from '../../../utils/haptics';
import { Cap, FollowBtn, H2, LBox, Pc, SLabel, Tiles } from '../../bk/profiles/parts';
import { F1Shell } from './Shell';
import { Dv, Sides2, Split, Strip, TLogo, Tile, TileDriver, Top, VsRow } from './parts';
import { h2h, ord, place, split, teamColor, useF1Nav, useF1Season, usePrep, type Prep } from './data';
import { useF1Follow, useF1Rival } from './follow';
import { F1RivalSheet } from './F1RivalSheet';

type Tab = 'resumen' | 'res' | 'datos';

export function F1TeamScreen({ route }: { route: { params: { teamId: string } } }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useF1Nav();
  const id = String(route.params.teamId);
  const doc = useF1Season();
  const p = usePrep(doc);
  const [tab, setTab] = useState<Tab>('resumen');
  const [rvSheet, setRvSheet] = useState(false);
  const follow = useF1Follow('t', id);
  const rival = useF1Rival('t', id);
  const tm = doc?.teams[id];
  const e = doc?.table.t.find(x => x.id === id);
  const x = doc?.stats.t[id];

  const top = (
    <Top
      title={t('f1p.teamTitle')}
      onBack={nav.back}
      onTitle={nav.champ}
      titleLabel={t('f1p.openF1')}
      backLabel={t('f1p.back')}
      shareLabel={t('f1p.share')}
      onShare={tm ? async () => {
        haptics.light();
        const message = t('f1p.shareTeam', { team: tm.n, url: DOWNLOAD_URL });
        try { await Share.share({ message }); } catch { /* se cerró la hoja */ }
      } : undefined}
    />
  );

  if (!doc || !p || !tm) {
    return (
      <F1Shell top={top} head={null} tabs={null} tab={tab} onTab={setTab}>
        {doc === undefined ? <ActivityIndicator color={v.t3} style={{ marginTop: 24 }} /> : <Note>{t('f1p.noData')}</Note>}
      </F1Shell>
    );
  }

  const head = (
    <View style={s.phero}>
      {tm.logo ? <LBox logo={tm.logo} xl /> : <TLogo color={tm.c} name={tm.n} />}
      <H2 size="big">{tm.n}</H2>
      <View style={s.aff}>
        <Text style={[s.affSpan, { color: v.t3 }]}>{place(tm.base, t)}</Text>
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
          { value: e ? ord(e.pos, t) : '—', label: t('f1p.strip.constructors') },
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
    { key: 'datos' as Tab, label: t('f1p.tab.datos') },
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
          kind="t"
          name={tm.n}
          icon={<TLogo logo={tm.logo} color={tm.c} name={tm.n} size={36} box={40} />}
          following={follow.on}
          onClose={() => setRvSheet(false)}
          onActivate={() => { setRvSheet(false); if (!rival.on) rival.toggle(); }}
        />
      )}
    >
      {tab === 'resumen' ? <Resumen p={p} id={id} />
        : tab === 'res' ? <Resultados p={p} id={id} />
          : <Datos p={p} id={id} />}
    </F1Shell>
  );
}

// ── Resumen ─────────────────────────────────────────────────────────────────

function Resumen({ p, id }: { p: Prep; id: string }) {
  const { t } = useTranslation();
  const nav = useF1Nav();
  const { doc } = p;
  const color = teamColor(doc, id);
  const ds = doc.table.d.filter(z => z.t === id);
  const x = doc.stats.t[id] ?? { wins: 0, pods: 0, poles: 0, fl: 0, one2: 0 };
  const sp = split(p, id);
  const face = (d: string, size: number) => <Dv img={doc.drivers[d]?.img} text={doc.drivers[d]?.a ?? '?'} color={color} size={size} />;
  return (
    <>
      <SLabel>{t('f1p.driversLabel')}</SLabel>
      <Tiles cols={2}>
        {ds.slice(0, 4).map(z => (
          <TileDriver
            key={z.id}
            face={face(z.id, 52)}
            name={doc.drivers[z.id]?.n ?? ''}
            sub={`${ord(z.pos, t)} · ${t('f1p.ptsN', { n: z.pts })}`}
            onPress={() => nav.driver(z.id)}
          />
        ))}
      </Tiles>
      <Blk title={t('f1p.splitTitle')}>
        {sp.length
          ? <Split wide color={color} parts={sp.map(z => z[1])} text={sp.map(z => `${doc.drivers[z[0]]?.s ?? ''} ${z[1]}`).join(' · ')} />
          : <Cap style={{ marginTop: 0 }}>{t('f1p.noPoints')}</Cap>}
      </Blk>
      <SLabel>{t('f1p.seasonY', { y: doc.season })}</SLabel>
      <Tiles cols={4}>
        <Tile c4 value={x.wins} label={t('f1p.st.wins')} />
        <Tile c4 value={x.pods} label={t('f1p.st.pods')} />
        <Tile c4 value={x.poles} label={t('f1p.st.poles')} />
        <Tile c4 value={x.one2 || 0} label={t('f1p.st.one2')} />
      </Tiles>
      {ds.length >= 2 && (() => {
        const a = ds[0].id, b = ds[1].id, h = h2h(p, a, b);
        return (
          <Blk title={t('f1p.vsDrivers')}>
            <Sides2
              a={{ node: face(a, 24), name: doc.drivers[a]?.s ?? '' }}
              b={{ node: face(b, 24), name: doc.drivers[b]?.s ?? '' }}
            />
            <VsRow a={h.q[0]} label={t('f1p.vs.q')} b={h.q[1]} />
            <VsRow a={h.r[0]} label={t('f1p.vs.race')} b={h.r[1]} />
            <VsRow a={ds[0].pts} label={t('f1p.vs.pts')} b={ds[1].pts} />
          </Blk>
        );
      })()}
    </>
  );
}

// ── Resultados ──────────────────────────────────────────────────────────────

function Resultados({ p, id }: { p: Prep; id: string }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useF1Nav();
  const gs = p.rounds.filter(g => p.race[g.id]).reverse();
  return (
    <Pc>
      {gs.map((g, i) => {
        const rs = p.race[g.id].filter(r => r.t === id);
        const pts = p.byT[id]?.[g.id] ?? 0;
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
              <Text numberOfLines={1} style={[s.rrSmall, { color: v.t3 }]}>
                {rs.map(r => `${p.doc.drivers[r.d]?.a ?? ''} ${r.o ? 'AB' : ord(r.p, t)}`).join(' · ')}
              </Text>
            </View>
            <Text allowFontScaling={false} style={[s.pp, { color: v.t1 }]}>{pts ? `+${pts}` : '0'}</Text>
          </Pressable>
        );
      })}
    </Pc>
  );
}

// ── Datos ───────────────────────────────────────────────────────────────────

function Datos({ p, id }: { p: Prep; id: string }) {
  const { t } = useTranslation();
  const tm = p.doc.teams[id];
  const team: { label: string; value: string }[] = [{ label: t('f1p.dt.full'), value: tm.full }];
  if (tm.base) team.push({ label: t('f1p.dt.base'), value: place(tm.base, t) });
  if (tm.dir) team.push({ label: t('f1p.dt.dir'), value: tm.dir });
  if (tm.tec) team.push({ label: t('f1p.dt.tec'), value: tm.tec });
  if (tm.pres) team.push({ label: t('f1p.dt.pres'), value: tm.pres });
  const car: { label: string; value: string }[] = [];
  if (tm.chassis) car.push({ label: t('f1p.dt.chassis'), value: tm.chassis });
  if (tm.engine) car.push({ label: t('f1p.dt.engine'), value: tm.engine });
  const hist: { label: string; value: string }[] = [];
  if (tm.first) hist.push({ label: t('f1p.dt.first'), value: String(tm.first) });
  if (tm.best.p) hist.push({ label: t('f1p.dt.best'), value: `${ord(tm.best.p, t)}${tm.best.n ? ` · ${t('f1p.times', { count: tm.best.n })}` : ''}` });
  return (
    <>
      <Blk title={t('f1p.dt.team')}>
        {team.map((k, i) => <Kv key={k.label} label={k.label} value={k.value} first={i === 0} last={i === team.length - 1} />)}
      </Blk>
      <Blk title={t('f1p.dt.car', { y: p.doc.season })}>
        {car.map((k, i) => <Kv key={k.label} label={k.label} value={k.value} first={i === 0} last={i === car.length - 1} />)}
      </Blk>
      <Tiles cols={3}>
        <Tile value={tm.wc || 0} label={t('f1p.dt.titles')} />
        <Tile value={tm.poles || 0} label={t('f1p.dt.poles')} />
        <Tile value={tm.fl || 0} label={t('f1p.dt.fl')} />
      </Tiles>
      <Blk title={t('f1p.dt.history')}>
        {hist.map((k, i) => <Kv key={k.label} label={k.label} value={k.value} first={i === 0} last={i === hist.length - 1} />)}
      </Blk>
      <Note strong={t('f1p.aboutStrong')}>{t('f1p.aboutTeam')}</Note>
    </>
  );
}

const s = StyleSheet.create({
  phero: { alignItems: 'center', gap: 6, paddingTop: 4, paddingHorizontal: 16, paddingBottom: 16 },
  aff: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 10 },
  affSpan: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  rvrow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },

  rr: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 9, paddingHorizontal: 12 },
  f2: { width: 24, fontSize: 20, lineHeight: 20, textAlign: 'center' },
  tx: { flex: 1, minWidth: 0 },
  rrB: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  rrSmall: { fontSize: 11, lineHeight: lh(11) },
  pp: { width: 34, fontSize: 12, fontWeight: '800', lineHeight: lh(12), textAlign: 'right', fontVariant: ['tabular-nums'] },
});
