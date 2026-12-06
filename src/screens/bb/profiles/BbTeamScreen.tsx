// Perfil de un equipo de béisbol (`team()` de bb.js): el escudo, la liga (abre su
// perfil) con la división, la zona o la temporada, «🏆 Campeón» si ganó la última
// serie, el selector de sus dos ligas para Charros («LMP · 2026-27 / LMB · 2026»),
// la franja (LMP: récord, tabla general y puntos; MLB y LMB: récord, lugar y racha),
// seguir y Modo Rival, y las pestañas Resumen, Juegos, Números y Tabla.
//
// Todo sale del índice de la temporada (bb_season_index), como el prototipo: las
// series, los números y el calendario se calculan con las pizarras. El lugar de la
// franja y la mini tabla «En la tabla» salen de la tabla del servidor (bb_standings),
// la misma de la pestaña Tabla y del perfil de liga; mientras llega o si el servidor
// aún no la tiene, se calculan aquí con los juegos.
// La temporada es la misma que muestra la pantalla de la liga (`bbCurrentSeason`).
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { fonts, scoreFont } from '../../../theme/fonts';
import { Blk, Note } from '../../../ui/v2/Blk';
import { TeamLogo } from '../../../ui/v2/TeamLogo';
import { PulseDot } from '../../../ui/v2/PulseDot';
import { useTimeFormat } from '../../../contexts/TimeFormatContext';
import { formatMatchTime } from '../../../utils/formatMatchTime';
import { ordinal } from '../../../utils/ordinal';
import { mixColor } from '../../match/resumen/calc';
import type { BbStackParams } from '../../../navigation/AppNavigator';
import { useBbTeamSeason } from '../../../services/baseball/game';
import { getBbStandings, type BbLeagueKey } from '../../../services/baseball/read';
import type { BbStandingsDoc } from '../../../services/baseball/types';
import { useLoad } from '../../nfl/profiles/util';
import {
  Cap, FollowBtn, FormDots, H2, Kv, Legend, Pc, Pch, Pcb, SLabel, Strip, Tile, Tiles, hbox,
} from '../../bk/profiles/parts';
import { More } from '../../bk/profiles/cards';
import { RaceLineRow } from '../../bk/profiles/table';
import { Shell } from '../../bk/profiles/Shell';
import { Loading } from '../../bk/profiles/BkTeamScreen';
import { BbLeagueLogo } from '../Crest';
import { useBbFollow, useBbRival } from '../follow';
import {
  LG_NAME, T, byPct, champ, f1, f2, fin, fpt, gb, gbTxt, general, inSeason, kindLabel, open, pct3, pg, placeOf, postOf,
  raceLine, rk, rkTier, seeds, serie, serieTxt, stageOf, stand, teamGames, teamX, teamsOf, vuelta, VN,
  type BG, type Season, type Stand, type TeamX,
} from '../match/model';
import { Crest, RkTag, SerieChips, TeamGameRow } from '../match/pieces/Bits';
import { BbTabla, InnDiff, InnGrid } from '../match/pieces/Tables';
import { Vs } from '../match/panes/PreviaPane';
import { BbRivalSheet } from './BbRivalSheet';

type Tab = 'resumen' | 'juegos' | 'nums' | 'tabla';
type Nav = NativeStackNavigationProp<BbStackParams>;

const hm = (ts: number) => { const d = new Date(ts * 1000); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const cap1 = (x: string) => (x ? x[0].toUpperCase() + x.slice(1) : x);

interface Ctx {
  S: Season; tid: string; nav: Nav; ord: (n: number) => string; innOrd: (n: number) => string;
  dateShort: (ts: number) => string; timeOf: (ts: number) => string; cardDate: (g: BG) => string;
  openGame: (id: string) => void; openTeam: (id: string) => void; goTable: () => void;
  /** La tabla del servidor, si ya llegó. */
  srv: BbStandingsDoc | null;
}

export function BbTeamScreen({ route }: { route: { params: { teamId: string } } }) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const { timeFormat } = useTimeFormat();
  const navigation = useNavigation<Nav>();
  const tid = String(route.params.teamId);
  const { season: S } = useBbTeamSeason(tid);
  const tm = S && S.teams[tid] && !S.teams[tid].as ? S.teams[tid] : null;
  const alt = tm?.alt ?? '';
  const { season: altS } = useBbTeamSeason(alt);
  const follow = useBbFollow('team', tid);
  const rival = useBbRival(tid);
  const [tab, setTab] = useState<Tab>('resumen');
  const [sheet, setSheet] = useState(false);
  const srv = useLoad(
    () => (S ? getBbStandings(S.leagueId, S.season) : Promise.resolve(null)),
    [S?.leagueId, S?.season],
  ).data ?? null;

  const lang = i18n.language;
  const months = t('dates.monthsShort', { returnObjects: true }) as string[];
  const days = t('dates.daysShort', { returnObjects: true }) as string[];
  const ord = (n: number) => ordinal(n, lang);
  const innOrd = (n: number) => (/^(es|pt|it)/.test(lang) ? `${n}.ª` : ordinal(n, lang));
  const dateShort = (ts: number) => { const d = new Date(ts * 1000); return `${d.getDate()} ${months[d.getMonth()]}`; };
  const timeOf = (ts: number) => formatMatchTime(hm(ts), timeFormat);
  const cardDate = (g: BG) => {
    const d = new Date(g.ts * 1000), dow = days[d.getDay()] ?? '';
    const y = d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : '';
    return `${lang.startsWith('es') ? dow.toLowerCase() : dow} ${dateShort(g.ts)}${y}${fin(g) ? '' : ` · ${timeOf(g.ts)}`}`;
  };

  if (S === undefined) return <Shell miniName="" hero={<Loading />} tabs={null} tab={tab} onTab={setTab}>{null}</Shell>;
  if (!S || !tm) return <Shell miniName="" hero={null} tabs={null} tab={tab} onTab={setTab}><Note>{t('bbt.noTeam')}</Note></Shell>;

  const k = S.lg as BbLeagueKey;
  const st = stand(S)[tid];
  if (k === 'lmp') general(S);
  const ch = champ(S);
  const c: Ctx = {
    S, tid, nav: navigation, ord, innOrd, dateShort, timeOf, cardDate,
    openGame: id => navigation.push('BbMatch', { gameId: id }),
    openTeam: id => { if (id !== tid) navigation.push('BbTeam', { teamId: id }); },
    goTable: () => setTab('tabla'),
    srv,
  };

  // Charros: sus dos ligas, primero la que se está jugando.
  const clubs = alt
    ? [tid, alt].map(id => ({ id, S: id === tid ? S : altS, ix: id === tid ? 0 : 1 }))
      .sort((a, b) => Number(!!b.S && inSeason(b.S)) - Number(!!a.S && inSeason(a.S)) || a.ix - b.ix)
    : [];
  const clubLabel = (x: { id: string; S: Season | null | undefined }) => {
    const lg = x.S?.lg ?? (x.id === tid ? S.lg : null);
    return lg ? `${LG_NAME[lg]} · ${x.S?.label ?? ''}`.replace(/ · $/, '') : '…';
  };

  const affTail = k === 'mlb' ? `${t(`bbm.conf.${tm.conf}`)} · ${t(`bbm.div.${tm.div}`)}` : k === 'lmp' ? t('bbt.season', { s: S.label }) : t(`bbm.conf.${tm.conf}`);
  const n = st?.n ?? 0;
  const strip = k === 'lmp'
    ? [
      { value: n ? `${st.w}-${st.l}` : '—', label: t('bbt.record') },
      { value: n ? ord(srvPlace(srv, S, tid) || placeOf(S, tid)) : '—', label: t('bbt.general') },
      { value: n ? fpt(st.pts) : '—', label: t('bbt.points') },
    ]
    : [
      { value: n ? `${st.w}-${st.l}` : '—', label: t('bbt.record') },
      { value: n ? ord(srvPlace(srv, S, tid) || placeOf(S, tid)) : '—', label: t(`bbt.confStrip.${tm.conf}`) },
      { value: st?.stk || '—', label: t('bbt.streak') },
    ];

  const hero = (
    <>
      <View style={[s.lbox, { backgroundColor: hbox(v) }]}>
        {tm.noLogo || !tm.logo ? <Crest team={tm} size={60} /> : <TeamLogo logo={tm.logo} size={62} />}
      </View>
      <H2 size="big">{tm.n}</H2>
      <View style={s.aff}>
        <Pressable onPress={() => navigation.push('BbLeague', { lg: k })} accessibilityRole="button" style={s.affBtn}>
          <BbLeagueLogo k={k} size={18} />
          <Text style={[s.affT, { color: v.accent }]}>{LG_NAME[k]}</Text>
        </Pressable>
        <Text style={[s.affT, { color: v.t3 }]}>{`· ${affTail}`}</Text>
      </View>
      {ch && ch.win === tid && (
        <View style={[s.bbch, { backgroundColor: mixColor('#f59e0b', 12, v.surface) }]}>
          <Text style={s.bbchT}>{t('bbt.champ', { s: S.label })}</Text>
        </View>
      )}
      {clubs.length > 0 && (
        <View style={[s.seg, { backgroundColor: v.surface }]} accessibilityRole="tablist" accessibilityLabel={t('bbt.twoLeagues')}>
          {clubs.map(x => {
            const on = x.id === tid;
            return (
              <Pressable
                key={x.id}
                onPress={() => { if (!on) navigation.replace('BbTeam', { teamId: x.id }); }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[s.segBtn, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}
              >
                <Text numberOfLines={1} style={[s.segT, { color: on ? v.t1 : v.t3 }]}>{clubLabel(x)}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <Strip items={strip} />
      <View style={s.rvrow}>
        <FollowBtn label={follow.on ? t('bbt.following') : t('bbt.follow')} on={follow.on} onPress={follow.toggle} />
        <FollowBtn rival label={rival.on ? t('bbt.rivalOn') : t('bbt.rivalOff')} on={rival.on} onPress={() => (rival.on ? rival.toggle() : setSheet(true))} />
      </View>
    </>
  );

  const tabs: { key: Tab; label: string }[] = [
    { key: 'resumen', label: t('bbt.tab.resumen') },
    { key: 'juegos', label: t('bbt.tab.juegos') },
    { key: 'nums', label: t('bbt.tab.nums') },
    { key: 'tabla', label: t('bbt.tab.tabla') },
  ];

  let pane: React.ReactNode;
  if (tab === 'resumen') pane = <Resumen c={c} st={st} />;
  else if (tab === 'juegos') pane = <Juegos c={c} />;
  else if (tab === 'nums') pane = <Numeros c={c} st={st} />;
  else pane = <BbTabla S={S} hi={[tid]} onTeam={c.openTeam} dateShort={dateShort} />;

  return (
    <Shell
      miniLogo={tm.noLogo ? undefined : tm.logo}
      miniName={tm.s}
      hero={hero}
      tabs={tabs}
      tab={tab}
      onTab={setTab}
      tabsAuto
      overlay={(
        <BbRivalSheet
          visible={sheet}
          onClose={() => setSheet(false)}
          onActivate={() => { setSheet(false); if (!rival.on) rival.toggle(); }}
          name={tm.s}
          team={tm}
          following={follow.on}
        />
      )}
    >
      {pane}
    </Shell>
  );
}

// ── Resumen ─────────────────────────────────────────────────────────────────

function MatchCard({ c, g }: { c: Ctx; g: BG }) {
  const v = useV2();
  const { t } = useTranslation();
  const { S } = c;
  const sx = serieTxt(S, g, t);
  const side = (id: string) => (
    <View style={s.mt}>
      <Crest team={T(S, id)} size={40} />
      <Text numberOfLines={1} style={[s.mtB, { color: v.t1 }]}>{T(S, id).s}</Text>
    </View>
  );
  return (
    <Pc onPress={() => c.openGame(g.id)} style={s.mcard}>
      <View style={s.mtop}>
        <View style={[s.chip, { backgroundColor: v.accentDim }]}><Text style={[s.chipT, { color: v.accent }]}>{stageOf(S, g, t)}</Text></View>
        <Text style={[s.mtopT, { color: v.t3 }]}>{c.cardDate(g)}</Text>
      </View>
      <View style={s.mrow2}>
        {side(g.a)}
        {fin(g) ? (
          <View style={s.msc}>
            <Text allowFontScaling={false} style={[s.mscB, { color: v.t1 }]}>{g.as}</Text>
            <Text allowFontScaling={false} style={[s.mscI, { color: v.t3 }]}>–</Text>
            <Text allowFontScaling={false} style={[s.mscB, { color: v.t1 }]}>{g.hs}</Text>
          </View>
        ) : g.st === 'live' ? (
          <View style={s.liveB}><PulseDot size={5} color={v.live} /><Text style={[s.liveT, { color: v.live }]}>{t('bbt.liveB')}</Text></View>
        ) : (
          <Text allowFontScaling={false} style={[s.vs, { color: v.t1 }]}>VS</Text>
        )}
        {side(g.h)}
      </View>
      {!!sx && <Text numberOfLines={1} style={[s.vn, { color: v.t3 }]}>{sx}</Text>}
    </Pc>
  );
}

function PoCard({ c }: { c: Ctx }) {
  const v = useV2();
  const { t } = useTranslation();
  const { S, tid } = c;
  const po = postOf(S, tid), ch = champ(S);
  if (!po.length) return null;
  return (
    <Pc>
      <Pch up title={t('bbt.post')} right={ch && ch.win === tid ? t('bbt.champShort') : undefined} />
      {po.map((sr, i) => {
        const op = sr.a === tid ? sr.b : sr.a, mw = sr.a === tid ? sr.wa : sr.wb, ow = sr.a === tid ? sr.wb : sr.wa, w = sr.win === tid;
        const res = sr.over ? (w ? (sr.inc ? 'advanced' : 'won') : sr.inc ? 'out' : 'lost') : 'ongoing';
        return (
          <View key={i} style={[s.bbsr, { borderTopColor: v.border2 }]}>
            <View style={s.bbsrTr}>
              <Crest team={T(S, op)} size={26} />
              <Text numberOfLines={1} style={[s.bbsrSpan, { color: w ? v.t1 : v.t3, fontWeight: w ? '800' : '600' }]}>{`${kindLabel(sr.kind, t)} · ${T(S, op).s}`}</Text>
              <Text style={[s.bbsrSmall, { color: w ? v.t1 : v.t3 }]}>{t(`bbt.po.${res}`)}</Text>
              <Text style={[s.bbsrB, { color: w ? v.t1 : v.t3 }]}>{sr.inc ? '' : `${mw}–${ow}`}</Text>
            </View>
            <SerieChips S={S} list={sr.show} cur={null} w={tid} sm dateShort={c.dateShort} timeOf={c.timeOf} openGame={c.openGame} />
          </View>
        );
      })}
    </Pc>
  );
}

const SW = 340, SH = 120, SL = 26, SR = 34, STp = 10, SBt = 16;
function SeasonLine({ x }: { x: TeamX }) {
  const v = useV2();
  const { t } = useTranslation();
  const [w, setW] = useState(0);
  const l = x.line;
  if (l.length < 5) return null;
  const mx = Math.max(4, ...l.map(Math.abs)), mid = STp + (SH - STp - SBt) / 2, amp = (SH - STp - SBt) / 2;
  const X = (i: number) => SL + ((SW - SL - SR) * i) / l.length, Y = (q: number) => mid - (q / mx) * amp;
  const pts = [[X(0), Y(0)], ...l.map((q, i) => [X(i + 1), Y(q)])];
  const line = pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${X(0)},${mid} ${line} ${X(l.length)},${mid}`;
  const end = l[l.length - 1], hiV = Math.max(...l), loV = Math.min(...l);
  const ax = { fontFamily: fonts.text, fontSize: 9.5, fill: v.t3 };
  const capTxt = `${t('bbt.lineCap')}${hiV > 0 ? t('bbt.lineHi', { n: hiV, g: l.indexOf(hiV) + 1 }) : ''}${loV < 0 ? t('bbt.lineLo', { n: -loV, g: l.indexOf(loV) + 1 }) : ''}`;
  return (
    <Blk title={t('bbt.lineTitle')}>
      <View onLayout={e => setW(e.nativeEvent.layout.width)}>
        {!!w && (
          <Svg width={w} height={(w * SH) / SW} viewBox={`0 0 ${SW} ${SH}`} accessibilityLabel={t('bbt.lineA11y')}>
            <Defs>
              <ClipPath id="bbsa"><Rect x={0} y={0} width={SW} height={mid} /></ClipPath>
              <ClipPath id="bbsb"><Rect x={0} y={mid} width={SW} height={SH - mid} /></ClipPath>
            </Defs>
            <SvgText x={SL - 5} y={Y(mx) + 3} textAnchor="end" {...ax}>{`+${mx}`}</SvgText>
            <SvgText x={SL - 5} y={Y(-mx) + 3} textAnchor="end" {...ax}>{`−${mx}`}</SvgText>
            <SvgText x={SL - 5} y={mid + 3} textAnchor="end" {...ax}>.500</SvgText>
            <Polygon points={area} fill={v.emerald} opacity={0.18} clipPath="url(#bbsa)" />
            <Polygon points={area} fill={v.live} opacity={0.18} clipPath="url(#bbsb)" />
            <Line x1={SL} x2={SW - SR} y1={mid} y2={mid} stroke={v.t3} strokeWidth={1} opacity={0.55} />
            <Polyline points={line} fill="none" stroke={v.emerald} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" clipPath="url(#bbsa)" />
            <Polyline points={line} fill="none" stroke={v.live} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" clipPath="url(#bbsb)" />
            <Circle cx={X(l.length)} cy={Y(end)} r={3.5} fill={end >= 0 ? v.emerald : v.live} />
            <SvgText x={X(l.length) + 6} y={Y(end) + 3.5} fontFamily={fonts.text} fontSize={10.5} fontWeight="800" fill={v.t1}>{`${end > 0 ? '+' : end < 0 ? '−' : ''}${Math.abs(end)}`}</SvgText>
            <SvgText x={SL} y={SH - 3} {...ax}>{t('bbt.gameN', { n: 1 })}</SvgText>
            <SvgText x={SW - SR} y={SH - 3} textAnchor="end" {...ax}>{t('bbt.gameN', { n: l.length })}</SvgText>
          </Svg>
        )}
      </View>
      <Cap>{capTxt}</Cap>
    </Blk>
  );
}

/**
 * El grupo de la tabla del servidor donde se lee al equipo: en la LMP, la de puntos; en la LMB, su zona; en la MLB,
 * su liga para el lugar (`place`) y su división para la mini tabla.
 */
function srvGroup(srv: BbStandingsDoc | null, S: Season, tid: string, place: boolean) {
  if (!srv || srv.leagueId !== S.leagueId || srv.season !== S.season) return null;
  const kinds = S.lg === 'lmp' ? ['points'] : S.lg === 'lmb' ? ['zone'] : place ? ['league'] : ['division'];
  return srv.groups.find(g => kinds.includes(g.kind) && g.rows.some(r => r.teamId === tid)) ?? null;
}

/** El lugar del equipo según el servidor (0 si no está). */
function srvPlace(srv: BbStandingsDoc | null, S: Season, tid: string): number {
  const g = srvGroup(srv, S, tid, true);
  return g ? g.rows.findIndex(r => r.teamId === tid) + 1 : 0;
}

/** Las filas de la mini tabla en el orden y con las cifras del servidor (null si no está o le falta un equipo). */
function srvMini(srv: BbStandingsDoc | null, S: Season, tid: string): Stand[] | null {
  const g = srvGroup(srv, S, tid, false);
  if (!g) return null;
  const local = stand(S);
  const rows: Stand[] = [];
  for (const r of g.rows) {
    const z = local[r.teamId];
    if (!z) return null;
    const pts = (r as { points?: number }).points;
    rows.push({ ...z, w: r.won, l: r.lost, ...(pts != null ? { pts } : {}) });
  }
  return rows;
}

/** La mini tabla de «En la tabla» (`table.mini`), con Pts en la LMP y JD en las demás. */
function MiniTable({ c, rows }: { c: Ctx; rows: Stand[] }) {
  const v = useV2();
  const { t } = useTranslation();
  const lmp = c.S.lg === 'lmp';
  const head = ['#', t('bbm.colTeam'), t('bbm.colW'), t('bbm.colL'), '%', lmp ? t('bbm.colPts') : t('bbm.colGb')];
  const W = [34, 0, 30, 30, 44, 46];
  const cell = (i: number, body: React.ReactNode, th?: boolean) => (
    <View key={i} style={[i === 1 ? s.mtn : { width: W[i] + (i === 5 ? 10 : 0) }, i === 0 && { paddingLeft: 14 }, i === 5 && { paddingRight: 14 }, { paddingHorizontal: i === 0 ? undefined : 4 }]}>
      {typeof body === 'string' ? <Text numberOfLines={1} style={[th ? s.mth : s.mtd, { color: th ? v.t3 : v.t2, textAlign: i <= 1 ? 'left' : 'right' }]}>{body}</Text> : body}
    </View>
  );
  return (
    <View>
      <View style={[s.mrow, { paddingVertical: 4 }]}>{head.map((h, i) => cell(i, h, true))}</View>
      {rows.map((z, i) => (
        <View key={z.t} style={[s.mrow, s.mrowTd, { borderTopColor: v.border2 }, z.t === c.tid && { backgroundColor: v.accentDim }]}>
          {cell(0, String(i + 1))}
          {cell(1, (
            <View style={s.mtnIn}>
              <Crest team={T(c.S, z.t)} size={T(c.S, z.t).noLogo ? 18 : 20} />
              <Text numberOfLines={1} style={[s.mtd, { color: v.t1, fontWeight: '600', flexShrink: 1 }]}>{T(c.S, z.t).s}</Text>
            </View>
          ))}
          {cell(2, String(z.w))}
          {cell(3, String(z.l))}
          {cell(4, pct3(z.w, z.l))}
          {cell(5, lmp ? <Text style={[s.mtd, { color: v.t1, fontWeight: '800', textAlign: 'right' }]}>{fpt(z.pts)}</Text> : gbTxt(gb(z, rows[0])))}
        </View>
      ))}
    </View>
  );
}

function Rkm({ label, value, n, tot, ord, first }: { label: string; value: string | number; n: number; tot: number; ord: (n: number) => string; first?: boolean }) {
  const v = useV2();
  const tier = rkTier(n, tot);
  return (
    <View style={[s.bar, first ? s.barFirst : { borderTopWidth: 1, borderTopColor: v.border2 }]}>
      <View style={s.barH}>
        <Text style={[s.barSpan, { color: v.t2 }]}>{label}</Text>
        <Text style={[s.barB, { color: v.t1 }]}>{String(value)}</Text>
        <RkTag n={n} tot={tot} ord={ord} />
      </View>
      <View style={[s.barT, { backgroundColor: v.surface }]}>
        <View style={[s.barI, { width: `${((tot + 1 - n) / tot) * 100}%`, backgroundColor: tier === 'hi' ? v.emerald : tier === 'lo' ? v.live : '#94a3b8' }]} />
      </View>
    </View>
  );
}

function WlBar({ label, r, first }: { label: string; r: [number, number]; first?: boolean }) {
  const v = useV2();
  const n = r[0] + r[1];
  return (
    <View style={[s.bar, first ? s.barFirst : { borderTopWidth: 1, borderTopColor: v.border2 }]}>
      <View style={[s.barH, { alignItems: 'baseline' }]}>
        <Text style={[s.barSpan, { color: v.t2 }]}>{label}</Text>
        <Text style={[s.barB, { color: v.t1 }]}>{`${r[0]}-${r[1]}`}</Text>
        <Text style={[s.barEm, { color: v.t3 }]}>{n ? pct3(r[0], r[1]) : '—'}</Text>
      </View>
      <View style={[s.barT, { backgroundColor: mixColor(v.live, 30, v.surface) }]}>
        <View style={[s.barI, { width: `${n ? (r[0] / n) * 100 : 0}%`, backgroundColor: v.emerald, borderTopRightRadius: 0, borderBottomRightRadius: 0 }]} />
      </View>
    </View>
  );
}

function Resumen({ c, st }: { c: Ctx; st: Stand | undefined }) {
  const v = useV2();
  const { t, i18n } = useTranslation();
  const { S, tid } = c;
  const tm = T(S, tid), k = S.lg, lmp = k === 'lmp', tot = teamsOf(S).length;
  const all = teamGames(S, tid), done = all.filter(fin), up = all.filter(open);
  const n = st?.n ?? 0;
  const x = n ? teamX(S, tid, null) : null;
  const body: React.ReactNode[] = [];
  if (n && st && x) {
    const sd = seeds(S, tm.conf);
    const mini = srvMini(c.srv, S, tid)
      ?? (k === 'mlb' ? teamsOf(S).filter(y => T(S, y).conf === tm.conf && T(S, y).div === tm.div).map(y => stand(S)[y]).sort(byPct) : sd.order);
    const dif = st.inF.map((q, i) => q - st.inA[i]), hi = Math.max(...dif), lo = Math.min(...dif);
    const l10 = st.res.slice(-10);
    const rl = raceLine(S, tid, t, c.ord);
    const r = (key: Parameters<typeof rk>[2]) => rk(S, tid, key);
    body.push(
      <Pc key="form">
        <Pch title={t('bbt.form')} right={t('bbt.formN', { w: l10.filter(q => q === 'g').length, l: l10.filter(q => q === 'p').length, n: l10.length })} />
        <Pcb><FormDots seq={l10.map(q => q === 'g')} n={10} labels={{ w: t('bbm.res.g'), l: t('bbm.res.p') }} /></Pcb>
      </Pc>,
      <SeasonLine key="line" x={x} />,
      <Pc key="table" onPress={c.goTable}>
        <Pch title={t('bbt.inTable')} em={k === 'mlb' ? `${t(`bbm.conf.${tm.conf}`)} · ${t(`bbm.div.${tm.div}`)}` : lmp ? t('bbt.lmpBoth') : t(`bbm.conf.${tm.conf}`)} />
        <MiniTable c={c} rows={mini} />
        <RaceLineRow kind={rl[0]} tag={rl[1]} text={rl[2]} />
        <More>{t('bbt.fullTable')}</More>
      </Pc>,
      <Pc key="inn">
        <Pch title={t('bbt.innTitle')} right={t('bbt.innSub')} />
        <Pcb>
          <InnGrid rows={[{ label: t('bbt.for'), arr: st.inF, n: st.n, color: v.emerald }, { label: t('bbt.against'), arr: st.inA, n: st.n, color: v.live }]} />
          <InnDiff label={t('bbt.diff')} dif={dif} />
          <Cap>{t('bbt.innCap', { b: c.innOrd(dif.indexOf(hi) + 1), w: c.innOrd(dif.indexOf(lo) + 1) })}</Cap>
        </Pcb>
      </Pc>,
      <Pc key="off">
        <Pch title={t('bbt.offense')} right={t('bbt.offenseSub', { n: tot })} />
        <Pcb>
          <Rkm first label={t('bbt.runs')} value={f1(pg(st, 'rf'))} n={r('rf')} tot={tot} ord={c.ord} />
          {st.hn > 0 && <Rkm label={t('bbt.hits')} value={f1(st.h / st.hn)} n={r('h')} tot={tot} ord={c.ord} />}
          {st.hn > 0 && <Rkm label={t('bbt.rph')} value={f2(st.rf / (st.h || 1))} n={r('rph')} tot={tot} ord={c.ord} />}
        </Pcb>
      </Pc>,
      <Pc key="pit">
        <Pch title={t('bbt.pitching')} right={t('bbt.pitchingSub', { n: tot })} />
        <Pcb style={{ paddingBottom: 0 }}>
          <Rkm first label={t('bbt.ra')} value={f1(pg(st, 'ra'))} n={r('ra')} tot={tot} ord={c.ord} />
          <Rkm label={t('bbt.sho')} value={st.sho} n={r('sho')} tot={tot} ord={c.ord} />
          {st.hn > 0 && <Rkm label={t('bbt.errors')} value={f2(st.e / st.hn)} n={r('e')} tot={tot} ord={c.ord} />}
          <Rkm label={t('bbt.dif')} value={`${st.rf - st.ra > 0 ? '+' : ''}${st.rf - st.ra}`} n={r('dif')} tot={tot} ord={c.ord} />
        </Pcb>
        <Cap style={{ paddingHorizontal: 14, paddingBottom: 12, marginTop: 0 }}>{t('bbt.rkCap', { n: tot, first: ordinal(1, i18n.language) })}</Cap>
      </Pc>,
      <Pc key="clutch">
        <Pch title={t('bbt.clutch')} />
        <Pcb>
          <WlBar first label={t('bbt.oneRun')} r={[st.r1w, st.r1l]} />
          <WlBar label={t('bbt.extras')} r={[st.xw, st.xl]} />
          <WlBar label={t('bbt.up7', { n: c.innOrd(7) })} r={x.a7.up} />
          <WlBar label={t('bbt.dn7', { n: c.innOrd(7) })} r={x.a7.dn} />
          <View style={{ marginTop: 12 }}>
            <Tiles cols={4}>
              <Tile c4 value={x.come} label={t('bbt.come')} />
              <Tile c4 value={x.blown} label={t('bbt.blown')} />
              <Tile c4 value={x.wo} label={t('bbt.wo')} />
              <Tile c4 value={x.wod} label={t('bbt.wod')} />
            </Tiles>
          </View>
          <Cap>{t('bbt.clutchCap', { n: c.innOrd(7) })}</Cap>
        </Pcb>
      </Pc>,
    );
  }
  const info: [string, string][] = [[t('bbt.league'), t(`bbt.lgFull.${k}`)]];
  if (k !== 'lmp') info.push([t(k === 'mlb' ? 'bbt.division' : 'bbt.zone'), k === 'mlb' ? `${t(`bbm.conf.${tm.conf}`)} · ${t(`bbm.div.${tm.div}`)}` : t(`bbm.conf.${tm.conf}`)]);
  if (tm.ven) info.push([t('bbt.venue'), tm.ven]);
  if (tm.city) info.push([t('bbt.city'), tm.city]);
  if (n && st) info.push([t('bbt.home'), `${st.hw}-${st.hl}`], [t('bbt.away'), `${st.aw}-${st.al}`]);
  return (
    <>
      {done.length > 0 && <><SLabel>{t('bbt.last')}</SLabel><MatchCard c={c} g={done[done.length - 1]} /></>}
      {up.length > 0 && <><SLabel>{t('bbt.next')}</SLabel><MatchCard c={c} g={up[0]} /></>}
      <PoCard c={c} />
      {body}
      <Pc>
        <Pch title={t('bbt.info')} />
        <Pcb>{info.map(([a, b], i) => <Kv key={a} first={i === 0} label={a} value={b} />)}</Pcb>
      </Pc>
    </>
  );
}

// ── Juegos ──────────────────────────────────────────────────────────────────

function Juegos({ c }: { c: Ctx }) {
  const v = useV2();
  const { t } = useTranslation();
  const { S, tid } = c;
  const mfull = t('dates.monthsFull', { returnObjects: true }) as string[];
  const all = teamGames(S, tid);
  const mOf = (g: BG) => new Date(g.ts * 1000).getMonth();
  const months = [...new Set(all.map(mOf))];
  const curM = new Date().getMonth();
  const def = months.includes(curM) && inSeason(S) ? curM : months[months.length - 1];
  const [sel, setSel] = useState<number | null>(null);
  const m = sel != null && months.includes(sel) ? sel : def;
  const x = teamX(S, tid, null);
  const list = useMemo(() => all.filter(g => mOf(g) === m), [all, m]);
  if (!months.length) return <Note>{t('bbt.noGames')}</Note>;
  const groups: { k: number; gs: BG[] }[] = [];
  for (const g of list) { const last = groups[groups.length - 1]; if (last && last.k === g.k && g.k >= 0) last.gs.push(g); else groups.push({ k: g.k, gs: [g] }); }
  const mon = x.mon[m] || [0, 0];
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.pills}>
        {months.map(y => {
          const on = y === m;
          return (
            <Pressable key={y} onPress={() => setSel(y)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={[s.pill, { backgroundColor: on ? v.brand : v.surface, borderColor: on ? v.brand : v.border }]}>
              <Text numberOfLines={1} style={[s.pillT, { color: on ? v.onBrand : v.t2 }]}>{cap1(mfull[y] ?? '')}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Pc>
        <Pch up title={cap1(mfull[m] ?? '')} right={mon[0] + mon[1] ? t('bbt.monRec', { w: mon[0], l: mon[1] }) : undefined} />
        {groups.map((gr, gi) => {
          const g0 = gr.gs[0], sr = serie(S, g0), op = g0.a === tid ? g0.h : g0.a, home = g0.h === tid;
          const mw = sr ? (sr.a === tid ? sr.wa : sr.wb) : 0, ow = sr ? (sr.a === tid ? sr.wb : sr.wa) : 0;
          const res = !sr || sr.gs.length < 2 ? '' : sr.over
            ? (sr.inc ? '' : t(mw > ow ? 'bbt.ser.won' : ow > mw ? 'bbt.ser.lost' : 'bbt.ser.split', { a: mw, b: ow }))
            : mw + ow ? t('bbt.ser.live', { a: mw, b: ow }) : '';
          const tone = sr && sr.over ? (mw > ow ? v.emerald : ow > mw ? v.live : v.t3) : v.t3;
          return (
            <React.Fragment key={gi}>
              <View style={[s.nfgh, { backgroundColor: v.surface, borderTopColor: v.border2 }]}>
                <Crest team={T(S, op)} size={18} />
                <Text numberOfLines={1} style={[s.nfghT, { color: v.t3 }]}>
                  {`${sr && sr.post ? `${kindLabel(sr.kind, t)} · ` : ''}${t(home ? 'bbm.vs' : 'bbm.at', { team: T(S, op).s })}`}
                </Text>
                {!!res && <View style={{ flex: 1 }} />}
                {!!res && <Text style={[s.nfghR, { color: tone }]}>{res}</Text>}
              </View>
              {gr.gs.map(g => <TeamGameRow key={g.id} S={S} g={g} t={tid} dateShort={c.dateShort} timeOf={c.timeOf} openGame={c.openGame} />)}
            </React.Fragment>
          );
        })}
      </Pc>
    </>
  );
}

// ── Números ─────────────────────────────────────────────────────────────────

function Stack({ r, h, lab, top }: { r: [number, number]; h: number; lab: string; top: string }) {
  const v = useV2();
  return (
    <View style={s.mo}>
      <Text numberOfLines={1} style={[s.moS, { color: v.t3 }]}>{top}</Text>
      <View style={[s.moSpan, { height: `${h}%` }]}>
        {r[1] > 0 && <View style={[s.moI, { flex: r[1], backgroundColor: v.border }]} />}
        {r[0] > 0 && <View style={[s.moI, { flex: r[0], backgroundColor: v.emerald }]} />}
      </View>
      <Text numberOfLines={1} style={[s.moB, { color: v.t2 }]}>{lab}</Text>
    </View>
  );
}

function OppRow({ c, o, r }: { c: Ctx; o: string; r: [number, number] }) {
  const v = useV2();
  return (
    <Pressable onPress={() => c.openTeam(o)} accessibilityRole="button" style={[s.lrow, { borderTopColor: v.border2 }]}>
      <View style={{ width: 44, height: 44, padding: 4 }}><Crest team={T(c.S, o)} size={36} /></View>
      <Text numberOfLines={1} style={[s.lrowB, { color: v.t1 }]}>{T(c.S, o).s}</Text>
      <Text style={[s.lrowV, { color: v.t1 }]}>{`${r[0]}-${r[1]}`}</Text>
    </Pressable>
  );
}

function Numeros({ c, st }: { c: Ctx; st: Stand | undefined }) {
  const v = useV2();
  const { t } = useTranslation();
  const { S, tid } = c;
  if (!st || !st.n) return <Note>{t('bbt.noReg')}</Note>;
  const tm = T(S, tid), k = S.lg, x = teamX(S, tid, null);
  const mes = t('dates.monthsShort', { returnObjects: true }) as string[];
  const py = Math.pow(st.rf, 1.83) / (Math.pow(st.rf, 1.83) + Math.pow(st.ra, 1.83) || 1), pw = Math.round(py * st.n), luck = st.w - pw;
  const hmx = Math.max(...x.hist.map(h => h[0] + h[1]), 1);
  const addR = (l: Array<[number, number]>) => l.reduce<[number, number]>((a, h) => [a[0] + h[0], a[1] + h[1]], [0, 0]);
  const four = addR(x.hist.slice(4)), three = addR(x.hist.slice(0, 4));
  const mons = Object.keys(x.mon).map(Number).sort((a, b) => a - b), mmx = Math.max(...mons.map(m => x.mon[m][0] + x.mon[m][1]), 1);
  // LMP: el mes de enero va después de diciembre.
  const monsOrd = k === 'lmp' ? [...mons.filter(m => m >= 6), ...mons.filter(m => m < 6)] : mons;
  const opps = Object.entries(x.opp).filter(o => o[1][0] + o[1][1] >= 3);
  const best = [...opps].sort((a, b) => b[1][0] / (b[1][0] + b[1][1]) - a[1][0] / (a[1][0] + a[1][1]) || b[1][0] - a[1][0]);
  const rivals = k === 'mlb' ? opps.filter(o => T(S, o[0]).div === tm.div && T(S, o[0]).conf === tm.conf) : [];
  const confName = t(`bbm.conf.${tm.conf}`);
  const otherConf = t(`bbm.conf.${tm.conf === 'Norte' ? 'Sur' : 'Norte'}`);
  const luckTxt = luck === 0 ? t('bbt.luckEven') : t(luck > 0 ? 'bbt.luckMore' : 'bbt.luckLess', { count: Math.abs(luck), rf: st.rf, ra: st.ra });
  const where: [string, [number, number]][] = [[t('bbt.home'), [st.hw, st.hl]], [t('bbt.away'), [st.aw, st.al]]];
  if (k === 'mlb') where.push([t('bbt.vsDiv'), x.vs.div], [t('bbt.restOf', { conf: confName }), x.vs.lg], [t('bbt.inter'), x.vs.il]);
  else if (k === 'lmp') [0, 1].forEach(q => { const z = vuelta(S, q).st[tid]; if (z && z.n) where.push([VN(q, t), [z.w, z.l]]); });
  else where.push([t('bbt.vsConf', { conf: confName }), x.vs.lg], [t('bbt.vsConf', { conf: otherConf }), x.vs.il]);
  where.push([t('bbt.first'), x.first], [t('bbt.nofirst'), x.nofirst]);
  return (
    <>
      <Tiles cols={2}>
        <Tile value={`${st.w}-${st.l}`} label={t('bbt.record')} />
        <Tile value={`${pw}-${st.n - pw}`} label={t('bbt.pyth')} />
        <Tile value={x.bw} label={t('bbt.bestStreak')} />
        <Tile value={x.bl} label={t('bbt.worstStreak')} />
      </Tiles>
      <Cap style={{ marginTop: -2, marginHorizontal: 2 }}>{luckTxt}</Cap>
      <Pc>
        <Pch title={t('bbt.series')} right={t('bbt.regular')} />
        <Pcb>
          <Tiles cols={3}>
            <Tile value={x.ser.w} label={t('bbt.serW')} />
            <Tile value={x.ser.l} label={t('bbt.serL')} />
            <Tile value={x.ser.s} label={t('bbt.serS')} />
          </Tiles>
          <View style={{ marginTop: 8 }}><Vs label={t('bbt.sweeps')} left={String(x.ser.sw)} right={String(x.ser.swd)} /></View>
        </Pcb>
      </Pc>
      <Blk title={t('bbt.monthly')}>
        <View style={s.moRow}>
          {monsOrd.map(m => { const r = x.mon[m]; return <Stack key={m} r={r} h={((r[0] + r[1]) / mmx) * 100} lab={mes[m] ?? ''} top={`${r[0]}-${r[1]}`} />; })}
        </View>
        <View style={{ marginTop: 8 }}><Legend items={[{ color: v.emerald, label: t('bbt.won') }, { color: v.border, label: t('bbt.lost') }]} /></View>
      </Blk>
      <Pc>
        <Pch title={t('bbt.where')} />
        <Pcb>{where.map(([l, r], i) => <WlBar key={l} first={i === 0} label={l} r={r} />)}</Pcb>
      </Pc>
      <Blk title={t('bbt.histTitle')}>
        <View style={[s.moRow, { gap: 4, height: 112 }]}>
          {x.hist.map((h, i) => <Stack key={i} r={h} h={((h[0] + h[1]) / hmx) * 100} lab={i === 10 ? '10+' : String(i)} top={h[0] + h[1] ? String(h[0] + h[1]) : ''} />)}
        </View>
        <View style={{ marginTop: 10 }}><Vs label={t('bbt.threeFour')} left={`${three[0]}-${three[1]}`} right={`${four[0]}-${four[1]}`} /></View>
        <Cap>{t('bbt.histCap')}</Cap>
      </Blk>
      {rivals.length > 0 && (
        <Pc>
          <Pch up title={t('bbt.divRivals')} />
          {[...rivals].sort((a, b) => b[1][0] - a[1][0]).map(([o, r]) => <OppRow key={o} c={c} o={o} r={r} />)}
        </Pc>
      )}
      {best.length > 4 && (
        <Pc>
          <Pch up title={t('bbt.bestWorst')} right={t('bbt.min3')} />
          <OppRow c={c} o={best[0][0]} r={best[0][1]} />
          <OppRow c={c} o={best[best.length - 1][0]} r={best[best.length - 1][1]} />
        </Pc>
      )}
    </>
  );
}

const s = StyleSheet.create({
  lbox: { width: 80, height: 80, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  aff: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', alignItems: 'center' },
  affBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  affT: { fontSize: 14, fontWeight: '600', lineHeight: lh(14) },
  bbch: { borderRadius: 20, paddingVertical: 5, paddingHorizontal: 14 },
  bbchT: { fontSize: 12, fontWeight: '800', lineHeight: lh(12), color: '#d97706' },
  seg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12, width: '100%', maxWidth: 290, marginTop: 10, marginBottom: 2 },
  segBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 9 },
  segT: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  rvrow: { flexDirection: 'row', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginTop: 2 },

  mcard: { padding: 12 },
  mtop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  mtopT: { fontSize: 11, lineHeight: lh(11) },
  chip: { borderRadius: 6, paddingVertical: 3, paddingHorizontal: 8, flexShrink: 1 },
  chipT: { fontSize: 10, fontWeight: '700', lineHeight: lh(10) },
  mrow2: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  mt: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6 },
  mtB: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  msc: { flexDirection: 'row', alignItems: 'center' },
  mscB: { ...scoreFont(28, '800'), lineHeight: 40.6 },
  mscI: { fontSize: 22, fontWeight: '300', lineHeight: lh(22), marginHorizontal: 6 },
  vs: { ...scoreFont(18, '800'), lineHeight: lh(18) },
  liveB: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  liveT: { fontSize: 9, fontWeight: '800', lineHeight: lh(9), letterSpacing: 0.72 },
  vn: { marginTop: 8, fontSize: 11, fontWeight: '600', lineHeight: lh(11), letterSpacing: 0.15, textAlign: 'center' },

  bbsr: { paddingTop: 10, paddingHorizontal: 14, paddingBottom: 12, borderTopWidth: 1 },
  bbsrTr: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 4 },
  bbsrSpan: { flex: 1, minWidth: 0, fontSize: 13.5, lineHeight: lh(13.5) },
  bbsrSmall: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  bbsrB: { minWidth: 22, textAlign: 'right', ...scoreFont(17, '800'), lineHeight: lh(17) },

  mrow: { flexDirection: 'row', alignItems: 'center' },
  mrowTd: { borderTopWidth: 1, paddingVertical: 8 },
  mtn: { flex: 1, minWidth: 0, paddingHorizontal: 4 },
  mtnIn: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mth: { fontSize: 9, fontWeight: '700', lineHeight: lh(9) },
  mtd: { fontSize: 12.5, lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },

  bar: { paddingVertical: 8 },
  barFirst: { paddingTop: 2 },
  barH: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  barSpan: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  barB: { fontSize: 14, fontWeight: '800', lineHeight: lh(14), fontVariant: ['tabular-nums'] },
  barEm: { width: 34, textAlign: 'right', fontSize: 11, fontWeight: '700', lineHeight: lh(11), fontVariant: ['tabular-nums'] },
  barT: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barI: { height: '100%', borderRadius: 3 },

  pills: { gap: 8, paddingBottom: 2 },
  pill: { borderWidth: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 14 },
  pillT: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  nfgh: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 7, paddingHorizontal: 14, paddingBottom: 6, borderTopWidth: 1 },
  nfghT: { flexShrink: 1, fontSize: 10, fontWeight: '700', lineHeight: lh(10), letterSpacing: 0.7, textTransform: 'uppercase' },
  nfghR: { fontSize: 10.5, fontWeight: '700', lineHeight: lh(10.5) },

  moRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-end', height: 132 },
  mo: { flex: 1, minWidth: 0, height: '100%', justifyContent: 'flex-end', alignItems: 'center', gap: 4 },
  moSpan: { width: '100%', minHeight: 3, gap: 2, flexShrink: 1 },
  moI: { borderRadius: 4, minHeight: 0 },
  moS: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5), fontVariant: ['tabular-nums'] },
  moB: { fontSize: 10.5, fontWeight: '700', lineHeight: lh(10.5) },

  lrow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 14, borderTopWidth: 1 },
  lrowB: { flex: 1, minWidth: 0, fontSize: 15, fontWeight: '700', lineHeight: lh(15) },
  lrowV: { minWidth: 56, paddingHorizontal: 6, textAlign: 'right', fontSize: 15, fontWeight: '800', lineHeight: lh(15), fontVariant: ['tabular-nums'] },
});
