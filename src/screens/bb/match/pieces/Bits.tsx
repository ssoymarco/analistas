// Piezas chicas del juego de béisbol con las medidas del prototipo (bb.css):
// el escudo (o las siglas en el color del equipo cuando el proveedor no trae logo
// útil, `.bbi`), la fila de equipos con su color (`sidesH`), la nota de la entrada
// que lo movió (`.bbkey`), la leyenda, «quién mandó en el marcador» (`.nfctl`),
// carreras-hits-errores (`rheBlock`), la serie juego por juego (`serieBlock`, `.bbsg`),
// Información, la nota «Sin alineaciones», los renglones del historial (`h2row`) y
// de un juego del equipo (`gameRow`), y el lugar en la liga (`rkTag`).
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Kv, Note } from '../../../../ui/v2/Blk';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import { lh, useV2 } from '../../../../theme/v2';
import { CmpRows, type CmpItem } from '../../../bk/match/pieces/Rows';
import { Cap } from '../../../nfl/match/pieces/Bits';
import type { BbPaneProps } from '../ctx';
import {
  LG_NAME, T, f2, fin, gameNo, kindLabel, open, serie, stageOf, won, rkTier,
  type BG, type BbT, type Season,
} from '../model';

/** Escudo; sin logo útil, las siglas en un círculo del color del equipo. */
export function Crest({ team, size }: { team: BbT; size: number }) {
  if (team.noLogo || !team.logo) {
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: team.c, alignItems: 'center', justifyContent: 'center' }}>
        <Text allowFontScaling={false} style={{ color: '#ffffff', fontSize: Math.max(5.5, size * 0.31), fontWeight: '800', letterSpacing: -0.2, lineHeight: size * 0.4 }}>{team.a}</Text>
      </View>
    );
  }
  return <TeamLogo logo={team.logo} size={size} />;
}

/** Visitante a la izquierda y local a la derecha con el cuadrito de su color (`sidesH`). */
export function TeamSides({ S, g, colL, colR, style }: { S: Season; g: BG; colL: string; colR: string; style?: StyleProp<ViewStyle> }) {
  const v = useV2();
  const A = T(S, g.a), H = T(S, g.h);
  const name = [s.sideName, { color: v.t1 }];
  return (
    <View style={[s.sides, style]}>
      <View style={s.side}>
        <View style={[s.dot, { backgroundColor: colL }]} />
        <Crest team={A} size={18} />
        <Text numberOfLines={1} style={name}>{A.s}</Text>
      </View>
      <View style={[s.side, { justifyContent: 'flex-end' }]}>
        <Text numberOfLines={1} style={name}>{H.s}</Text>
        <Crest team={H} size={18} />
        <View style={[s.dot, { backgroundColor: colR }]} />
      </View>
    </View>
  );
}

/** Recuadro con rótulo en mayúsculas (`.bbkey`). */
export function KeyBox({ title, children }: { title: string; children: React.ReactNode }) {
  const v = useV2();
  return (
    <View style={[s.key, { backgroundColor: v.surface }]}>
      <Text style={[s.keyB, { color: v.t3 }]}>{title}</Text>
      <Text style={[s.keyT, { color: v.t2 }]}>{children}</Text>
    </View>
  );
}

/** Leyenda de las gráficas (`.lg.nflg`). */
export function Legend({ items }: { items: { color: string; label: string; dot?: boolean }[] }) {
  const v = useV2();
  return (
    <View style={s.lg}>
      {items.map((x, i) => (
        <View key={i} style={s.lgItem}>
          <View style={[s.lgI, { backgroundColor: x.color }, x.dot && { borderRadius: 4 }]} />
          <Text style={[s.lgT, { color: v.t3 }]}>{x.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** «Quién mandó en el marcador» / «Quién apretó más» (`.nfctl`): la barra repartida y cada parte con su cifra. */
export function Ctl({ title, parts }: { title: string; parts: { n: number; color: string; label: string; value: string }[] }) {
  const v = useV2();
  return (
    <View style={[s.ctl, { borderTopColor: v.border2 }]}>
      <Text style={[s.h4, { color: v.t3 }]}>{title}</Text>
      <View style={s.seg}>
        {parts.filter(c => c.n > 0).map((c, k) => <View key={k} style={[s.segI, { flex: c.n, backgroundColor: c.color }]} />)}
      </View>
      <View style={s.keys}>
        {parts.map((c, k) => (
          <View key={k} style={s.keyRow}>
            <View style={[s.keyI, { backgroundColor: c.color }]} />
            <Text style={[s.keyTx, { color: v.t2 }]}>{c.label}</Text>
            <Text style={[s.keyVal, { color: v.t1 }]}>{c.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Carreras, hits, errores y carreras por cada hit (`rheBlock`). */
export function RheBlock({ S, G, colL, colR }: Pick<BbPaneProps, 'S' | 'G' | 'colL' | 'colR'>) {
  const { t } = useTranslation();
  if (G.aH == null || G.hH == null) return <Note strong={t('bbm.noRheStrong')}>{t('bbm.noRheBody')}</Note>;
  const rph = (r: number, h: number) => (h ? r / h : 0);
  const rows: CmpItem[] = [
    { key: 'r', label: t('bbm.runs'), av: String(G.as), bv: String(G.hs), an: G.as, bn: G.hs },
    { key: 'h', label: t('bbm.hits'), av: String(G.aH), bv: String(G.hH), an: G.aH, bn: G.hH },
    { key: 'e', label: t('bbm.errors'), av: String(G.aE ?? 0), bv: String(G.hE ?? 0), an: G.aE ?? 0, bn: G.hE ?? 0, lowWins: true },
    { key: 'rph', label: t('bbm.runsPerHit'), av: f2(rph(G.as, G.aH)), bv: f2(rph(G.hs, G.hH)), an: rph(G.as, G.aH), bn: rph(G.hs, G.hH) },
  ];
  return (
    <Blk title={t('bbm.rheTitle')}>
      <TeamSides S={S} g={G} colL={colL} colR={colR} />
      <CmpRows rows={rows} colL={colL} colR={colR} />
    </Blk>
  );
}

/** Una casilla de la serie (`chip`): «J1 · 3 dic», el marcador y quién ganó (o la hora). */
function Chip({ S, x, n, cur, w, sm, dateShort, timeOf, openGame }: {
  S: Season; x: BG; n: number; cur: string | null; w: string; sm?: boolean;
  dateShort: (ts: number) => string; timeOf: (ts: number) => string; openGame: (id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const on = x.id === cur;
  const lab = `${t('bbm.gShort', { n: n + 1 })} · ${dateShort(x.ts)}`;
  const f = x.st === 'final';
  const can = f || open(x);
  const big = f ? `${x.as}–${x.hs}` : x.st === 'sched' ? timeOf(x.ts) : x.st === 'live' ? '●' : '—';
  const sub = f ? T(S, won(x)).a : t(`bbm.chip.${x.st}`);
  return (
    <Pressable
      disabled={!can || on}
      onPress={() => openGame(x.id)}
      accessibilityRole="button"
      style={[s.chip, sm && s.chipSm, { backgroundColor: v.surface, borderColor: on ? v.t1 : 'transparent' }]}
    >
      <Text numberOfLines={1} style={[s.chipS, { color: v.t3 }]}>{lab}</Text>
      <Text numberOfLines={1} style={[s.chipB, sm && { fontSize: 12 }, { color: f ? v.t1 : v.t3 }, !f && { fontSize: 12 }]}>{big}</Text>
      <Text numberOfLines={1} style={[s.chipI, { color: f && won(x) === w ? v.emerald : v.t3 }]}>{sub}</Text>
    </Pressable>
  );
}

export function SerieChips({ S, list, cur, w, sm, dateShort, timeOf, openGame }: {
  S: Season; list: BG[]; cur: string | null; w: string; sm?: boolean;
  dateShort: (ts: number) => string; timeOf: (ts: number) => string; openGame: (id: string) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sg} style={sm ? { marginTop: 10 } : undefined}>
      {list.map((x, n) => <Chip key={x.id} S={S} x={x} n={n} cur={cur} w={w} sm={sm} dateShort={dateShort} timeOf={timeOf} openGame={openGame} />)}
    </ScrollView>
  );
}

/** La serie completa, juego por juego (`serieBlock`). */
export function SerieBlock({ S, g, dateShort, timeOf, openGame }: Pick<BbPaneProps, 'S' | 'g' | 'dateShort' | 'timeOf' | 'openGame'>) {
  const { t } = useTranslation();
  const sr = serie(S, g);
  if (!sr || sr.show.length < 2) return null;
  const hi = Math.max(sr.wa, sr.wb), lo = Math.min(sr.wa, sr.wb);
  const nm = (x: string) => T(S, x).s;
  const head = sr.over
    ? (sr.win
      ? (sr.inc ? t('bbm.serH.advanced', { team: nm(sr.win) })
        : sr.post ? t('bbm.serH.won', { team: nm(sr.win), hi, lo })
          : lo === 0 && sr.gs.length >= 3 ? t('bbm.serH.swept', { team: nm(sr.win), hi, lo }) : t('bbm.serH.won', { team: nm(sr.win), hi, lo }))
      : t('bbm.serH.split', { hi, lo }))
    : sr.lead ? t('bbm.ser.up', { team: nm(sr.lead), hi, lo }) : t('bbm.ser.score', { hi, lo });
  return (
    <Blk title={`${sr.post ? kindLabel(sr.kind, t) : t('bbm.theSeries')} · ${head}`}>
      <SerieChips S={S} list={sr.show} cur={g.id} w={sr.win || sr.lead} dateShort={dateShort} timeOf={timeOf} openGame={openGame} />
      {sr.post && !sr.over && <Cap style={s.capTop}>{t('bbm.bestOf', { best: sr.best, need: Math.ceil(sr.best / 2 + 0.1) })}</Cap>}
      {sr.inc && <Cap style={s.capTop}>{t('bbm.missing', { count: sr.miss, team: nm(sr.win) })}</Cap>}
    </Blk>
  );
}

/** Información: sede, inicio y competencia. */
export function InfoBlk({ S, g, startText }: Pick<BbPaneProps, 'S' | 'g' | 'startText'>) {
  const { t } = useTranslation();
  const h = T(S, g.h);
  const ven = [h.ven, h.city].filter(Boolean).join(' · ');
  const sr = serie(S, g);
  const comp = `${LG_NAME[g.lg]} · ${stageOf(S, g, t)}${sr && sr.post ? ` · ${t('bbm.gameN', { n: gameNo(S, g) })}` : ''}`;
  return (
    <Blk title={t('bbm.info')}>
      {!!ven && <Kv first label={t('bbm.venue')} value={ven} />}
      <Kv first={!ven} label={t('bbm.start')} value={startText(g.ts)} />
      <Kv last label={t('bbm.competition')} value={comp} />
    </Blk>
  );
}

export function NoLine({ pre }: { pre?: boolean }) {
  const { t } = useTranslation();
  return <Note strong={t(pre ? 'bbm.noPitchersStrong' : 'bbm.noLineStrong')}>{t(pre ? 'bbm.noPitchersBody' : 'bbm.noLineBody')}</Note>;
}

/** Un enfrentamiento (`h2row`): fecha, visitante arriba y local abajo, el ganador en negritas. */
export function H2Row({ S, ts, a, h, as, hs, id, cur, first, dateLong, openGame, teamOf }: {
  S: Season; ts: number; a: string; h: string; as: number; hs: number; id?: string; cur?: boolean; first?: boolean;
  dateLong: (ts: number) => string; openGame: (id: string) => void; teamOf?: (id: string) => BbT;
}) {
  const v = useV2();
  const hw = hs > as;
  const tm = teamOf ?? ((x: string) => T(S, x));
  const line = (tid: string, sc: number, w: boolean) => (
    <View style={s.h2ln}>
      <Crest team={tm(tid)} size={18} />
      <Text numberOfLines={1} style={[s.h2name, { color: w ? v.t1 : v.t3, fontWeight: w ? '700' : '400' }]}>{tm(tid).s}</Text>
      <Text style={[s.h2score, { color: w ? v.t1 : v.t3, fontWeight: w ? '800' : '600' }]}>{sc}</Text>
    </View>
  );
  const body = (
    <>
      <Text style={[s.h2dd, { color: cur ? v.t1 : v.t3 }, cur && { fontWeight: '800' }]}>{dateLong(ts)}</Text>
      <View style={s.h2mm}>
        {line(a, as, !hw)}
        {line(h, hs, hw)}
      </View>
    </>
  );
  const style = [s.h2, !first && { borderTopWidth: 1, borderTopColor: v.border2 }];
  return id ? <Pressable onPress={() => openGame(id)} accessibilityRole="button" style={style}>{body}</Pressable> : <View style={style}>{body}</View>;
}

/** Un juego del equipo (`gameRow`): fecha, rival («vs» en casa, «en» de visita), marcador y G / P. */
export function TeamGameRow({ S, g, t: tid, first, dateShort, timeOf, openGame }: {
  S: Season; g: BG; t: string; first?: boolean; dateShort: (ts: number) => string; timeOf: (ts: number) => string; openGame: (id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const f = fin(g), home = g.h === tid, opp = home ? g.a : g.h, can = f || open(g);
  const r = f ? (won(g) === tid ? 'g' : 'p') : '';
  const score = f ? `${home ? g.hs : g.as}–${home ? g.as : g.hs}` : g.st === 'sched' ? timeOf(g.ts) : g.st === 'live' ? '●' : t(`bbm.short.${g.st}`);
  const body = (
    <>
      <Text style={[s.grDd, { color: v.t3 }]}>{dateShort(g.ts)}</Text>
      <View style={s.grMm}>
        <Crest team={T(S, opp)} size={18} />
        <Text numberOfLines={1} style={[s.grName, { color: v.t1 }]}>{t(home ? 'bbm.vs' : 'bbm.at', { team: T(S, opp).s })}</Text>
      </View>
      <Text style={[s.grSc, f ? { color: v.t1 } : { color: v.t3, fontWeight: '600', fontSize: 12 }]}>{score}</Text>
      <View style={[s.res, r === 'g' ? { backgroundColor: v.emeraldDim } : r === 'p' ? { backgroundColor: v.liveDim } : null]}>
        {!!r && <Text style={[s.resT, { color: r === 'g' ? v.emerald : v.live }]}>{t(r === 'g' ? 'bbm.wShort' : 'bbm.lShort')}</Text>}
      </View>
      <Text style={[s.chv, { color: v.t3 }]}>{can ? '›' : ''}</Text>
    </>
  );
  const style = [s.gr, !first && { borderTopWidth: 1, borderTopColor: v.border2 }];
  return can ? <Pressable onPress={() => openGame(g.id)} accessibilityRole="button" style={style}>{body}</Pressable> : <View style={style}>{body}</View>;
}

/** Lugar en la liga junto a una cifra (`rkTag`): verde el tercio alto, rojo el bajo. */
export function RkTag({ n, tot, ord }: { n: number; tot: number; ord: (n: number) => string }) {
  const v = useV2();
  const tier = rkTier(n, tot);
  return <Text style={[s.rk, { color: tier === 'hi' ? v.emerald : tier === 'lo' ? v.live : v.t3 }]}>{ord(n)}</Text>;
}

const s = StyleSheet.create({
  sides: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 2 },
  sideName: { fontSize: 12, fontWeight: '700', lineHeight: lh(12), flexShrink: 1 },
  key: { marginTop: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12 },
  keyB: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), letterSpacing: 0.7, textTransform: 'uppercase', marginBottom: 3 },
  keyT: { fontSize: 12.5, lineHeight: 17.5, fontWeight: '500' },
  lg: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 12, marginTop: 8 },
  lgItem: { flexDirection: 'row', alignItems: 'center' },
  lgI: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },
  lgT: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  ctl: { marginTop: 14, paddingTop: 12, borderTopWidth: 1 },
  h4: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), letterSpacing: 0.7, textTransform: 'uppercase', marginBottom: 8 },
  seg: { flexDirection: 'row', gap: 2, height: 8 },
  segI: { borderRadius: 4, minWidth: 3 },
  keys: { gap: 5, marginTop: 9 },
  keyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  keyI: { width: 8, height: 8, borderRadius: 2 },
  keyTx: { flex: 1, fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
  keyVal: { fontSize: 12.5, fontWeight: '800', lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
  sg: { flexGrow: 1, gap: 6 },
  chip: { flexGrow: 1, minWidth: 54, alignItems: 'center', gap: 2, paddingVertical: 7, paddingHorizontal: 4, borderRadius: 10, borderWidth: 1.5 },
  chipSm: { minWidth: 46, paddingVertical: 5, paddingHorizontal: 3 },
  chipS: { fontSize: 9, fontWeight: '700', lineHeight: lh(9) },
  chipB: { fontSize: 13.5, fontWeight: '800', lineHeight: lh(13.5), fontVariant: ['tabular-nums'] },
  chipI: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },
  capTop: { marginTop: 8 },
  h2: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  h2dd: { width: 74, fontSize: 11, fontWeight: '600', lineHeight: 13.75, fontVariant: ['tabular-nums'] },
  h2mm: { flex: 1, minWidth: 0, gap: 3 },
  h2ln: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  h2name: { flex: 1, fontSize: 13, lineHeight: lh(13) },
  h2score: { fontSize: 13, lineHeight: lh(13), fontVariant: ['tabular-nums'], marginLeft: 'auto' },
  gr: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14 },
  grDd: { width: 44, fontSize: 11, fontWeight: '600', lineHeight: lh(11), fontVariant: ['tabular-nums'] },
  grMm: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7 },
  grName: { flexShrink: 1, fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  grSc: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  res: { width: 20, height: 20, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  resT: { fontSize: 10, fontWeight: '800', lineHeight: lh(10) },
  chv: { width: 8, fontSize: 18, lineHeight: 18 },
  rk: { fontSize: 10, fontWeight: '700', lineHeight: lh(10) },
});
