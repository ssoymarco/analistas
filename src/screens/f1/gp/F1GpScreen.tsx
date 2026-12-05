// Pantalla de un Gran Premio de Fórmula 1 (v2), copia del prototipo (`gp()` de
// docs/prototipos/f1/app.js): barra de arriba con «Fórmula 1 · Ronda N de M»
// (abre el campeonato), el encabezado con bandera, nombre, circuito, fechas y
// estado; según el momento, el podio, o la siguiente sesión con su cuenta
// regresiva; y las pestañas Previa / Resumen, Sesiones, Circuito y Campeonato.
//
// Todo sale de Firestore (f1_season, f1_gp, f1_flow; ver docs/F1_SERVIDOR.md).
//
// · La campana del Gran Premio va entre el título y el botón de compartir
//   mientras no termina (abre «Avisos · Gran Premio de …», F1BellSheet); cada
//   sesión por correrse dice «Avisarme de esta sesión». El Modo Estadio no
//   aparece: el servidor de Motor todavía no retrasa avisos.
// · El prototipo aún no tiene la vista en vivo de una sesión: mientras corre,
//   la pestaña Sesiones muestra la misma tabla con los renglones que van
//   llegando y la pastilla con el punto rojo.
// · Seguir pilotos y escuderías se guarda en el teléfono con las claves
//   «f1:player:<id>» y «f1:team:<id>».
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { RoundButton } from '../../../ui/v2/RoundButton';
import { BackIcon, ShareIcon, SportIcon } from '../../../ui/v2/icons';
import { Note } from '../../../ui/v2/Blk';
import { SkeletonMatchDetail } from '../../../components/Skeleton';
import { useFavorites } from '../../../contexts/FavoritesContext';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { reportTabBarScroll, useTabBarSpace } from '../../../navigation/tabBar';
import { DOWNLOAD_URL } from '../../../config/site';
import { F1_TRACKS } from '../../../config/f1Tracks';
import { formatMatchTime } from '../../../utils/formatMatchTime';
import { haptics } from '../../../utils/haptics';
import type { F1SessionDoc, F1SessionKind } from '../../../services/f1/types';
import type { GpCtx, GpTabKey, SesSub } from './ctx';
import {
  bestOf, currentGpId, gapOf, gpState, lastDone, makeBook, nextSession, raceOf, rangeText, startOf, tableAt, type Book,
} from './model';
import { useF1Gp } from './useF1Gp';
import { Countdown, Dv } from './pieces/Atoms';
import { F1Sheet, PickBody } from './pieces/Sheet';
import { TrackLegend, TrackZoom } from './pieces/Track';
import { ResumenPane } from './panes/ResumenPane';
import { SesPane } from './panes/SesPane';
import { CircPane } from './panes/CircPane';
import { CampPane } from './panes/CampPane';
import { F1Bell, F1BellSheet } from '../home/F1BellSheet';
import { useF1Bells } from '../home/useF1Bells';
import { Toast, useToast } from '../../noticias/Parts';
import { useSwipeTabs } from '../../../ui/v2/useSwipeTabs';
import { LockPill, ModesRow } from '../../../ui/v2/LockPill';
import { useLockScreen } from '../../../services/lockScreen';
import { f1LockSession, f1LockSpec } from '../../../services/lockScreen/builders';

const pad = (n: number) => String(n).padStart(2, '0');
const DRV = 'f1:player:';
const TEAM = 'f1:team:';
const TABS: GpTabKey[] = ['resumen', 'ses', 'circ', 'camp'];

type Params = { gpId: string; tab?: string; ses?: string };

export function F1GpScreen({ route }: { route: { params: Params } }) {
  const gpId = String(route.params.gpId);
  const v = useV2();
  const { t } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const tabBarSpace = useTabBarSpace();
  const navigation = useNavigation<any>();
  const { followedSportKeys, toggleFollowSport, isFollowingSport } = useFavorites();
  const { gp, season, flow, loading } = useF1Gp(gpId);

  // ── Reloj: el estado de las sesiones cambia con la hora ──
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30e3);
    return () => clearInterval(id);
  }, []);

  // ── Fechas a la hora del teléfono ──
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  const days = t('dates.daysShort', { returnObjects: true }) as string[];
  const fmt = useMemo(() => ({
    DOW: (iso: string) => days[new Date(iso).getDay()].toUpperCase(),
    dowl: (iso: string) => days[new Date(iso).getDay()].toLowerCase(),
    dm: (iso: string) => { const d = new Date(iso); return `${d.getDate()} ${months[d.getMonth()]}`; },
    hm: (iso: string) => { const d = new Date(iso); return formatMatchTime(`${pad(d.getHours())}:${pad(d.getMinutes())}`, timeFormat); },
  }), [days, months, timeFormat]);
  const ord = useCallback((n: number) => t('f1g.ord', { n }), [t]);
  const orda = useCallback((n: number) => t('f1g.orda', { n }), [t]);

  // ── Pestañas y selecciones ──
  // El inicio abre una sesión con `tab` = su tipo (fp1, q, spr, race…): va a Sesiones con esa sesión.
  const SES_KINDS = ['fp1', 'fp2', 'fp3', 'sq', 'spr', 'q', 'race'];
  const p0 = route.params.tab;
  const p0Ses = p0 && SES_KINDS.includes(p0) ? p0 : '';
  const [tab, setTab] = useState<GpTabKey>(p0Ses ? 'ses' : TABS.includes(p0 as GpTabKey) ? (p0 as GpTabKey) : 'resumen');
  const [ses, setSes] = useState<F1SessionKind | ''>(((route.params.ses || p0Ses) as F1SessionKind) || '');
  const [sub, setSub] = useState<SesSub>('res');
  const [champ, setChamp] = useState<'d' | 't'>('d');
  const [sel, setSel] = useState<Set<string> | null>(null);
  const [pick, setPick] = useState(false);
  const [zoom, setZoom] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const headH = useRef(0);
  const scrollY = useRef(0);
  const toTabs = useCallback(() => {
    if (scrollY.current > headH.current) scrollRef.current?.scrollTo({ y: headH.current, animated: false });
  }, []);
  const goTab = useCallback((k: GpTabKey) => { haptics.selection(); setTab(k); toTabs(); }, [toTabs]);
  const swipe = useSwipeTabs(TABS, tab, goTab);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    reportTabBarScroll(e);
    scrollY.current = e.nativeEvent.contentOffset.y;
  }, []);

  // ── Lo que sigues ──
  const fd = useMemo(() => followedSportKeys.filter(k => k.startsWith(DRV)).map(k => k.slice(DRV.length)), [followedSportKeys]);
  const ft = useMemo(() => followedSportKeys.filter(k => k.startsWith(TEAM)).map(k => k.slice(TEAM.length)), [followedSportKeys]);
  const isFollowing = useCallback((kind: 'd' | 't', id: string) => isFollowingSport((kind === 'd' ? DRV : TEAM) + id), [isFollowingSport]);
  const toggle = useCallback((kind: 'd' | 't', id: string) => { haptics.selection(); toggleFollowSport((kind === 'd' ? DRV : TEAM) + id); }, [toggleFollowSport]);

  // ── Cuentas ──
  const book = useMemo<Book | null>(() => (season && gp ? makeBook(season, gp) : null), [season, gp]);
  const minute = Math.floor(now / 60e3);
  const table = useMemo(() => (season ? tableAt(season, now) : null), [season, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  const curId = useMemo(() => (season ? currentGpId(season, now) : null), [season, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  const race = gp ? raceOf(gp.s) : undefined;

  const flowSel = useMemo(() => {
    if (sel) return sel;
    const R = race?.R ?? [];
    return new Set([...R.slice(0, 3).map(r => r.d), ...fd.filter(id => R.some(r => r.d === id))]);
  }, [sel, race, fd]);

  // ── Acciones ──
  const openDriver = useCallback((id: string) => navigation.push('F1Driver', { driverId: id }), [navigation]);
  const openTeam = useCallback((id: string) => navigation.push('F1Team', { teamId: id }), [navigation]);
  const openChamp = useCallback(() => navigation.push('F1Champ', gp ? { season: gp.season } : undefined), [navigation, gp]);
  const [toast, showToast] = useToast();
  const bells = useF1Bells();
  const [bellOpen, setBellOpen] = useState(false);

  const share = useCallback(async () => {
    if (!gp || !book) return;
    haptics.light();
    const w = race?.R?.[0];
    const message = w && gp.s.every(x => x.st === 'done')
      ? t('f1g.shareDone', { gp: gp.full, name: book.driver(w.d).n, url: DOWNLOAD_URL })
      : t('f1g.shareNext', { gp: gp.full, when: rangeText(gp.s, months), url: DOWNLOAD_URL });
    try { await Share.share({ message }); } catch { /* se cerró la hoja */ }
  }, [gp, book, race, t, months]);

  // ── Pantalla de bloqueo de la siguiente carrera o sprint (`laRow('f1' + i, …)` del
  //    prototipo): encendida si sigues a cualquier piloto o escudería ──
  const lockSpec = useMemo(() => {
    if (!gp || !book || gp.x) return null;
    const ses = f1LockSession(gp, now);
    return ses ? f1LockSpec(gp, ses, book, { drivers: fd, teams: ft }, now, t) : null;
  }, [gp, book, fd, ft, minute, t]); // eslint-disable-line react-hooks/exhaustive-deps
  const lock = useLockScreen(lockSpec, fd.length > 0 || ft.length > 0);
  const onLock = useCallback(() => { lock.toggle().then(msg => { if (msg) showToast(msg); }).catch(() => {}); }, [lock, showToast]);

  const safeTop = (children: React.ReactNode) => (
    <SafeAreaView style={{ flex: 1, backgroundColor: v.bg }} edges={['top']}>
      <StatusBar style={v.isDark ? 'light' : 'dark'} />
      {children}
      <Toast message={toast} />
    </SafeAreaView>
  );
  const back = (
    <RoundButton size={36} onPress={() => navigation.goBack()} accessibilityLabel={t('f1g.back')}>
      {color => <BackIcon size={20} color={color} />}
    </RoundButton>
  );

  if (!gp || !season || !book || !table) {
    return safeTop(
      <>
        <View style={s.top}>{back}</View>
        <View style={s.pane}>
          {loading ? <SkeletonMatchDetail /> : <Note strong={t('f1g.notFoundB')}>{t('f1g.notFound')}</Note>}
        </View>
      </>,
    );
  }

  const isCurrent = gp.id === curId;
  const st = gpState(gp, isCurrent, now);
  const canc = st === 'canc';

  const c: GpCtx = {
    gp, season, flow: flow ?? null, book, now, st, isCurrent, table, fd, ft, t, ord, orda, ...fmt,
    ses, sub, setSes: k => { setSes(k); setSub('res'); }, setSub, champ, setChamp,
    flowSel,
    toggleFlow: id => setSel(prev => { const n = new Set(prev ?? flowSel); if (n.has(id)) n.delete(id); else n.add(id); return n; }),
    presetFlow: k => {
      const R = race?.R ?? [];
      setSel(new Set(k === 'pod' ? R.slice(0, 3).map(r => r.d) : k === 'top' ? R.slice(0, 5).map(r => r.d) : k === 'mine' ? fd.filter(id => R.some(r => r.d === id)) : []));
    },
    goTab,
    toast: showToast,
    openSession: k => navigation.push('F1Gp', { gpId: gp.id, tab: 'ses', ses: k }),
    openFullFlow: () => { setTab('ses'); setSes('race'); setSub('flow'); scrollRef.current?.scrollTo({ y: headH.current, animated: false }); },
    openDriver, openTeam, openChamp,
    openPick: () => setPick(true),
    openTrack: () => setZoom(true),
  };

  const tabs: Array<{ key: GpTabKey; label: string }> = [
    { key: 'resumen', label: st === 'done' ? t('f1g.tabSummary') : t('f1g.tabPreview') },
    { key: 'ses', label: t('f1g.tabSessions') },
    { key: 'circ', label: t('f1g.tabCircuit') },
    { key: 'camp', label: t('f1g.tabChamp') },
  ];
  const pane = tab === 'ses' ? <SesPane c={c} /> : tab === 'circ' ? <CircPane c={c} /> : tab === 'camp' ? <CampPane c={c} /> : <ResumenPane c={c} />;
  const track = F1_TRACKS[gp.cid];

  return safeTop(
    <>
      {/* ── Barra de arriba ── */}
      <View style={s.top}>
        {back}
        <Pressable style={s.ttl} onPress={openChamp} accessibilityRole="button" accessibilityLabel={t('f1g.openF1')}>
          <SportIcon sport="f1" size={15} color={v.t2} />
          <Text numberOfLines={1} style={[s.ttlText, { color: v.t2 }]}>
            {gp.r != null ? t('f1g.roundOf', { r: gp.r, n: season.rounds }) : t('f1g.f1')}
          </Text>
        </Pressable>
        {st !== 'done' && !canc
          ? <F1Bell top on={bells.gOn(gp)} onPress={() => setBellOpen(true)} label={t('av5.gpBell')} />
          : <View style={s.ib} />}
        <RoundButton size={36} onPress={share} accessibilityLabel={t('f1g.share')}>
          {color => <ShareIcon size={20} color={color} />}
        </RoundButton>
      </View>

      <ScrollView
        ref={scrollRef}
        stickyHeaderIndices={canc ? undefined : [1]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentContainerStyle={{ paddingBottom: tabBarSpace }}
      >
        {/* 0 · Encabezado */}
        <View onLayout={e => { headH.current = e.nativeEvent.layout.height; }}>
          {lock.show && st !== 'done' && !canc && (
            <ModesRow>
              <LockPill on={lock.on} onPress={onLock} />
            </ModesRow>
          )}
          <View style={s.gph}>
            <Text allowFontScaling={false} style={s.fl}>{gp.fl}</Text>
            <Text style={[s.h2, { color: v.t1 }]}>{gp.full}</Text>
            <Text style={[s.p, { color: v.t3 }]}>{gp.circ} · {rangeText(gp.s, months)}</Text>
            {!canc && <Badge c={c} />}
            {!canc && <Mid c={c} />}
          </View>
        </View>

        {canc ? (
          <View style={s.pane}><Note>{t('f1g.cancelled')}</Note></View>
        ) : (
          <View style={[s.gtabsWrap, { backgroundColor: v.bg, borderBottomColor: v.border }]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.gtabs} accessibilityRole="tablist">
              {tabs.map(x => {
                const on = x.key === tab;
                return (
                  <Pressable
                    key={x.key}
                    onPress={() => goTab(x.key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    style={[s.gt, { borderBottomColor: on ? v.brand : 'transparent' }]}
                  >
                    <Text style={[s.gtText, { color: on ? v.t1 : v.t3, fontWeight: on ? '800' : '600' }]}>{x.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {!canc && <View style={s.pane} {...swipe}>{pane}</View>}
      </ScrollView>

      <F1Sheet visible={pick} onClose={() => setPick(false)} title={t('f1g.pickTitle')} closeLabel={t('f1g.close')} scroll>
        <PickBody c={c} isFollowing={isFollowing} toggle={toggle} />
      </F1Sheet>
      {!!track && (
        <F1Sheet visible={zoom} onClose={() => setZoom(false)} title={gp.circ} closeLabel={t('f1g.close')}>
          <TrackZoom track={track} labels={{ zin: t('f1g.zoomIn'), zout: t('f1g.zoomOut'), reset: t('f1g.zoomReset') }} />
          <TrackLegend track={track} labels={{ s: n => t('f1g.sector', { n }), fin: t('f1g.finLine'), turn: t('f1g.turnNo') }} />
        </F1Sheet>
      )}
      <F1BellSheet gp={bellOpen ? gp : null} now={now} onClose={() => setBellOpen(false)} onToast={showToast} />
    </>,
  );
}

/** TERMINADO · EN VIVO · EN CURSO · ESTA SEMANA · PRÓXIMAMENTE. */
function Badge({ c }: { c: GpCtx }) {
  const v = useV2();
  const { st, t } = c;
  const [label, bg, col] = st === 'live' ? [t('f1g.bLive'), v.liveDim, v.live]
    : st === 'done' ? [t('f1g.bDone'), v.surface, v.t2]
      : st === 'on' ? [t('f1g.bOn'), v.emeraldDim, v.emerald]
        : c.isCurrent ? [t('f1g.bWeek'), v.emeraldDim, v.emerald] : [t('f1g.bSoon'), v.surface, v.t2];
  return (
    <View style={[s.bdg, { backgroundColor: bg }]}>
      <Text style={[s.bdgText, { color: col }]}>{label}</Text>
    </View>
  );
}

/** Lo que cambia según el momento: el podio, o lo que sigue y lo último (`gpMid`). */
function Mid({ c }: { c: GpCtx }) {
  const v = useV2();
  const { gp, st, now, t, book } = c;
  const race = raceOf(gp.s);
  if (st === 'done' && race?.R?.length) {
    const fl = race.fl;
    const f = fl ? (race.fast ?? []).find(x => x.d === fl.d) : undefined;
    return (
      <>
        <Podium c={c} race={race} />
        {!!fl && (
          <Text style={[s.flap, { color: v.t3 }]}>
            {t('f1g.fastLapIs')} <Text style={{ color: v.t2, fontWeight: '700' }}>{`${book.driver(fl.d).s} ${fl.time ?? ''}`}</Text>
            {f?.lap ? ` · ${t('f1g.lapAt', { lap: f.lap })}` : ''}
          </Text>
        )}
      </>
    );
  }
  const nx = nextSession(gp.s, now);
  if (!nx) return null;
  const ld = lastDone(gp.s, now);
  const first = ld ? (ld.k === 'q' || ld.k === 'sq' ? ld.Q?.[0] : ld.R?.[0]) : undefined;
  return (
    <>
      <View style={[s.nxt, { backgroundColor: v.surface }]}>
        <View style={{ flexShrink: 1 }}>
          <Text style={[s.nxtSmall, { color: v.emerald }]}>{t('f1g.nextTag')}</Text>
          <Text style={[s.nxtB, { color: v.t1 }]}>{t(`f1g.s_${nx.k}`)}</Text>
          <Text style={[s.nxtSpan, { color: v.t3 }]}>{`${c.dowl(nx.d)} ${c.dm(nx.d)} · ${c.hm(nx.d)}`}</Text>
        </View>
        <Countdown to={startOf(nx)} style={[s.nxtCd, { color: v.t1 }]} />
      </View>
      {!!ld && !!first && (
        <Text style={[s.flap, { color: v.t3 }]}>
          {t('f1g.lastIs')} <Text style={{ color: v.t2, fontWeight: '700' }}>{t(`f1g.s_${ld.k}`)}</Text>
          {` · ${t('f1g.firstIs', { name: book.driver(first.d).s, best: bestOf(ld) })}`}
        </Text>
      )}
    </>
  );
}

function Podium({ c, race }: { c: GpCtx; race: F1SessionDoc }) {
  const v = useV2();
  const { book, t } = c;
  const R = race.R ?? [];
  const lapWord = (one: boolean) => t(one ? 'f1g.lap1' : 'f1g.lapN');
  const P = (n: number) => {
    const r = R[n];
    if (!r) return <View style={{ flex: n ? 1 : 1.15 }} />;
    const dr = book.driver(r.d);
    const hs = [40, 28, 20][n];
    return (
      <Pressable key={n} onPress={() => c.openDriver(r.d)} accessibilityRole="button" style={[s.p1, { flex: n ? 1 : 1.15 }]}>
        <Dv driver={dr} color={book.color(r.t)} size={n ? 46 : 58} />
        <Text numberOfLines={1} style={[s.podB, { color: v.t1 }]}>{dr.s}</Text>
        <Text style={[s.podSmall, { color: v.t3 }]}>{n ? gapOf(R, r, lapWord) : (r.tm ?? '').replace(/\.\d+$/, '')}</Text>
        <View style={[s.stp, { height: hs, backgroundColor: n ? v.surface : mix22(v.surface) }]}>
          <Text style={[s.stpText, { color: n ? v.t3 : '#d97706' }]}>{n + 1}</Text>
        </View>
      </Pressable>
    );
  };
  return <View style={s.pod}>{P(1)}{P(0)}{P(2)}</View>;
}

/** `color-mix(in srgb, #f59e0b 22%, surface)`. */
function mix22(surface: string): string {
  const h = surface.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  const m = (a: number, x: number) => Math.round(a * 0.22 + x * 0.78);
  return `rgb(${m(245, r)},${m(158, g)},${m(11, b)})`;
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 8 },
  ttl: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minWidth: 0, height: 36 },
  ttlText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), flexShrink: 1 },
  ib: { width: 36, height: 36 },

  gph: { alignItems: 'center', paddingTop: 2, paddingHorizontal: 16, paddingBottom: 14 },
  fl: { fontSize: 34, lineHeight: 37.4 },
  h2: { fontSize: 21, fontWeight: '800', lineHeight: lh(21), letterSpacing: -0.42, marginTop: 4, marginBottom: 2, textAlign: 'center' },
  p: { fontSize: 12, fontWeight: '600', lineHeight: lh(12), marginBottom: 8, textAlign: 'center' },
  bdg: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8 },
  bdgText: { fontSize: 9.5, fontWeight: '800', lineHeight: lh(9.5), letterSpacing: 0.665 },

  pod: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 14 },
  p1: { alignItems: 'center', gap: 4, minWidth: 0 },
  podB: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5), maxWidth: '100%' },
  podSmall: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5), fontVariant: ['tabular-nums'] },
  stp: { alignSelf: 'stretch', borderTopLeftRadius: 8, borderTopRightRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  stpText: { fontSize: 15, fontWeight: '900', lineHeight: lh(15) },
  flap: { marginTop: 10, fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), textAlign: 'center' },

  nxt: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12 },
  nxtSmall: { fontSize: 9.5, fontWeight: '800', lineHeight: lh(9.5), letterSpacing: 0.76 },
  nxtB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14), marginTop: 1 },
  nxtSpan: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(14) },
  nxtCd: { fontSize: 17, fontWeight: '800', lineHeight: lh(17), letterSpacing: 1.02, fontVariant: ['tabular-nums'] },

  gtabsWrap: { borderBottomWidth: 1 },
  gtabs: { flexGrow: 1, gap: 2, paddingHorizontal: 10 },
  gt: { flexGrow: 1, alignItems: 'center', paddingTop: 11, paddingHorizontal: 8, paddingBottom: 10, borderBottomWidth: 2.5 },
  gtText: { fontSize: 13, lineHeight: lh(13) },
  pane: { gap: 12, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 30 },
});
