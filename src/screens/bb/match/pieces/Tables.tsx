// Tablas de béisbol (bb.js): la clasificación (`standRows()`, `.st-t.nft`), la
// pestaña Tabla del juego y del equipo (`paneTabla()`; en la LMP `paneTablaV()`,
// con los puntos de las dos vueltas y cada vuelta con los puntos que reparte) y
// el mapa de calor de carreras por entrada (`innGrid()`, `.bbhg`).
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Text } from '../../../../ui/Text';
import { Note } from '../../../../ui/v2/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import { TSeg } from '../../../bk/match/pieces/TSeg';
import { mixColor } from '../../../match/resumen/calc';
import {
  CONFS, DIVS, PTS, T, VN, byPct, f1, fpt, gb, gbTxt, general, pct3, regOver, seeds, stand, teamsOf,
  type Season, type Stand,
} from '../model';
import { Crest } from './Bits';
import { BbTablaPane } from '../../profiles/table';
import { useLoad } from '../../../nfl/profiles/util';
import { getBbSeasonIndex, getBbStandings, type BbLeagueKey } from '../../../../services/baseball/read';

/** Ancho de una cifra a 12.5 px (números tabulares de Geist). */
const charW = (c: string, bold: boolean) =>
  (/[0-9]/.test(c) ? 7.5 : c === '.' ? 3 : c === '+' ? 8.5 : c === '-' || c === '−' ? 5 : c === '½' ? 9 : c === '—' ? 10 : 8) * (bold ? 1.03 : 1);
const textW = (s: string, bold = false) => [...s].reduce((n, c) => n + charW(c, bold), 0);
const headW = (s: string) => s.length * 6.1;

type Tone = 'up' | 'dn' | 'pt' | 'pv' | 'ptv' | undefined;
interface Cell { tx: string; tone?: Tone }
interface Row { t: string; cells: Cell[]; zone?: 'e' | 'a' | null; cut?: boolean }

/** `.st-t.nft`: lugar, equipo y columnas; la fila de los equipos del juego resaltada. */
export function BbStandTable({ S, head, rows, hi, onTeam }: { S: Season; head: string[]; rows: Row[]; hi: string[]; onTeam: (id: string) => void }) {
  const v = useV2();
  const { t } = useTranslation();
  const widths = head.map((h, i) => Math.ceil(Math.max(headW(h), ...rows.map(r => textW(r.cells[i]?.tx ?? '', !!r.cells[i]?.tone))) + 10));
  const posW = Math.ceil(Math.max(headW('#'), ...rows.map((_, n) => textW(String(n + 1), true))) + 13);
  return (
    <View style={[s.st, { backgroundColor: v.card }]}>
      <View style={[s.tr, { borderBottomColor: v.border }]}>
        <Text style={[s.th, { width: posW, paddingLeft: 8, color: v.t3, textAlign: 'center' }]}>#</Text>
        <Text style={[s.th, s.c2, { color: v.t3, textAlign: 'left' }]}>{t('bbm.colTeam')}</Text>
        {head.map((h, i) => <Text key={i} numberOfLines={1} style={[s.th, { width: widths[i], color: v.t3 }]}>{h}</Text>)}
      </View>
      {rows.map((r, n) => {
        const me = hi.includes(r.t);
        const tm = T(S, r.t);
        const last = n === rows.length - 1;
        return (
          <Pressable
            key={r.t}
            onPress={() => onTeam(r.t)}
            accessibilityRole="button"
            style={[
              s.tr,
              r.cut ? { borderBottomWidth: 1.5, borderStyle: 'dashed', borderBottomColor: v.t3 } : { borderBottomColor: v.border2 },
              last && !r.cut && { borderBottomWidth: 0 },
              me && { backgroundColor: v.emeraldDim },
            ]}
          >
            <View style={[s.c1, { width: posW }]}>
              {!!r.zone && <View style={[s.zone, { backgroundColor: r.zone === 'e' ? v.emerald : v.accent }]} />}
              <Text style={[s.td, s.pos, { color: v.t3 }]}>{n + 1}</Text>
            </View>
            <View style={[s.c2, s.tn]}>
              <Crest team={tm} size={20} />
              <Text numberOfLines={1} style={[s.tnText, { color: v.t1, fontWeight: me ? '800' : '600' }]}>{tm.s}</Text>
            </View>
            {r.cells.map((c, i) => (
              <Text
                key={i}
                numberOfLines={1}
                style={[
                  s.td,
                  { width: widths[i], color: v.t2 },
                  c.tone === 'up' && { color: v.emerald, fontWeight: '700' },
                  c.tone === 'dn' && { color: v.live, fontWeight: '700' },
                  c.tone === 'pt' && { color: v.t1, fontWeight: '800' },
                  c.tone === 'pv' && { color: v.t3, fontStyle: 'italic' },
                  c.tone === 'ptv' && { color: v.t2, fontWeight: '800', fontStyle: 'italic' },
                ]}
              >
                {c.tx}
              </Text>
            ))}
          </Pressable>
        );
      })}
    </View>
  );
}

const stkCell = (st: string, t: TFunction): Cell => (st ? { tx: `${t(st[0] === 'G' ? 'bbm.res.g' : 'bbm.res.p')}${st.slice(1)}`, tone: st[0] === 'G' ? 'up' : 'dn' } : { tx: '—' });
const difCell = (s: Stand): Cell => { const d = s.rf - s.ra; return { tx: `${d > 0 ? '+' : ''}${d}`, tone: d >= 0 ? 'up' : 'dn' }; };

/** `standRows()`: G, P, %, JD, DIF y racha. */
function standRows(list: Stand[], t: TFunction, o: { champs?: number; cut?: number; ref?: (s: Stand, n: number) => Stand }): Row[] {
  return list.map((s, n) => {
    const ref = o.ref ? o.ref(s, n) : list[0], d = ref === s ? 0 : gb(s, ref);
    return {
      t: s.t,
      zone: o.champs ? (n < o.champs ? 'e' : o.cut && n < o.cut ? 'a' : null) : null,
      cut: !!o.cut && n === o.cut - 1,
      cells: [{ tx: String(s.w) }, { tx: String(s.l) }, { tx: pct3(s.w, s.l) }, { tx: `${d < 0 ? '+' : ''}${gbTxt(d)}` }, difCell(s), stkCell(s.stk, t)],
    };
  });
}

function LegendRow({ items }: { items: { color: string; label: string }[] }) {
  const v = useV2();
  return (
    <View style={s.lg}>
      {items.map((x, i) => (
        <View key={i} style={s.lgItem}>
          <View style={[s.lgDot, { backgroundColor: x.color }]} />
          <Text style={[s.lgText, { color: v.t3 }]}>{x.label}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Pestaña Tabla (`paneTabla(k, hi, c)`): MLB por liga (siembra: campeones de división 1–3 y
 * comodines 4–6) o por divisiones; LMB por zona (los seis primeros); LMP con puntos y vueltas.
 */
/**
 * La pestaña Tabla del juego y del equipo. Una sola fuente para las tres pantallas: la
 * tabla que arma el servidor (bb_standings), la misma del perfil de liga (`BbTablaPane`).
 * Solo mientras llega o si el servidor aún no la tiene, se calcula aquí con los juegos.
 */
export function BbTabla(props: { S: Season; hi: string[]; onTeam: (id: string) => void; dateShort: (ts: number) => string }) {
  const { S, hi, onTeam } = props;
  const k = S.lg as BbLeagueKey;
  const data = useLoad(
    () => Promise.all([getBbStandings(S.leagueId, S.season), getBbSeasonIndex(S.leagueId, S.season)]),
    [S.leagueId, S.season],
  );
  const [st, ix] = data.data ?? [null, null];
  if (st && ix && (k === 'mlb' || k === 'lmb' || k === 'lmp')) {
    return <BbTablaPane k={k} st={st} ix={ix} highlight={hi} onPressTeam={onTeam} />;
  }
  return <BbTablaLocal {...props} />;
}

function BbTablaLocal({ S, hi, onTeam, dateShort }: { S: Season; hi: string[]; onTeam: (id: string) => void; dateShort: (ts: number) => string }) {
  const v = useV2();
  const { t } = useTranslation();
  const [cur, setCur] = useState<string | null>(null);
  const cap = (x: string) => <Text style={[s.cap, { color: v.t3 }]}>{x}</Text>;
  const head = [t('bbm.colW'), t('bbm.colL'), '%', t('bbm.colGb'), t('bbm.colDiff'), t('bbm.colStreak')];
  const over = regOver(S);

  if (S.lg === 'lmp') {
    const G = general(S), sel = cur === 'v1' || cur === 'v2' ? cur : 'pts';
    const V = sel === 'v1' ? G.v1 : G.v2;
    const seg = (
      <TSeg
        options={[{ key: 'pts', label: t('bbm.points') }, { key: 'v1', label: t('bbm.half1Short') }, { key: 'v2', label: t('bbm.half2Short') }]}
        value={sel}
        onChange={setCur}
      />
    );
    if (!G.v1.started) {
      return (
        <>
          {seg}
          <Note strong={t('bbm.lmpNotStartedStrong', { season: S.label })}>
            {G.v1.first ? `${t('bbm.startsOn', { date: dateShort(G.v1.first.ts) })} ` : ''}{t('bbm.lmpNotStartedBody')}
          </Note>
        </>
      );
    }
    if (sel === 'pts') {
      const rows: Row[] = G.l.map((x, n) => ({
        t: x.t, zone: n < 8 ? 'e' : null, cut: n === 7,
        cells: [{ tx: String(x.w) }, { tx: String(x.l) }, { tx: pct3(x.w, x.l) }, { tx: fpt(x.p1) }, { tx: fpt(x.p2), tone: G.v2.over ? undefined : 'pv' }, { tx: fpt(x.pts), tone: 'pt' }],
      }));
      return (
        <>
          {seg}
          <BbStandTable S={S} head={[t('bbm.colW'), t('bbm.colL'), '%', t('bbm.colH1'), t('bbm.colH2'), t('bbm.colPts')]} rows={rows} hi={hi} onTeam={onTeam} />
          <LegendRow items={[{ color: v.emerald, label: t(over ? 'bbm.lmpQualified' : 'bbm.lmpQualifyToday') }]} />
          {cap(`${t(over ? 'bbm.lmpPtsCap' : 'bbm.lmpPtsCapToday', { season: S.label })}${G.v2.started && !G.v2.over ? ` ${t('bbm.lmpPtsCapV2')}` : ''}`)}
        </>
      );
    }
    if (!V.started) {
      return (
        <>
          {seg}
          <Note strong={t('bbm.halfNotStarted', { half: VN(V.v, t).toLowerCase() })}>{V.first ? t('bbm.startsOn', { date: dateShort(V.first.ts) }) : ''}</Note>
        </>
      );
    }
    const rows: Row[] = V.rows.map((x, n) => {
      const d = n ? gb(x, V.rows[0]) : 0;
      return { t: x.t, cells: [{ tx: String(x.w) }, { tx: String(x.l) }, { tx: pct3(x.w, x.l) }, { tx: gbTxt(d) }, difCell(x), { tx: fpt(PTS[n]), tone: V.over ? 'pt' : 'ptv' }] };
    });
    const dd = V.last ? dateShort(V.last.ts) : '';
    return (
      <>
        {seg}
        <BbStandTable S={S} head={[t('bbm.colW'), t('bbm.colL'), '%', t('bbm.colGb'), t('bbm.colDiff'), t('bbm.colPts')]} rows={rows} hi={hi} onTeam={onTeam} />
        {cap(`${VN(V.v, t)}${V.over ? t('bbm.halfEnded', { date: dd }) : t('bbm.halfEnds', { date: dd })}. ${t(V.over ? 'bbm.halfCapOver' : 'bbm.halfCap')}`)}
      </>
    );
  }

  const st = stand(S), confs = CONFS[S.lg] ?? [];
  const mine = hi.length ? T(S, hi[hi.length - 1]).conf : confs[0];
  const sel = cur ?? (mine || confs[0]);
  const opts = [...confs.map(x => ({ key: x, label: t(`bbm.conf.${x}`) })), ...(S.lg === 'mlb' ? [{ key: 'div', label: t('bbm.divisions') }] : [])];
  let body: React.ReactNode;
  if (sel === 'div') {
    const has = (cf: string, d: string) => hi.some(x => T(S, x).conf === cf && T(S, x).div === d);
    const order = confs.flatMap(cf => DIVS.map(d => [cf, d] as const))
      .map((x, i) => ({ x, i, h: has(x[0], x[1]) ? 1 : 0 }))
      .sort((a, b) => b.h - a.h || a.i - b.i)
      .map(o => o.x);
    body = order.map(([cf, d]) => (
      <React.Fragment key={`${cf}${d}`}>
        <Text style={[s.subh, { color: v.t3 }]}>{`${t(`bbm.conf.${cf}`)} · ${t(`bbm.div.${d}`)}`}</Text>
        <BbStandTable S={S} head={head} rows={standRows(teamsOf(S).filter(x => T(S, x).conf === cf && T(S, x).div === d).map(x => st[x]).sort(byPct), t, {})} hi={hi} onTeam={onTeam} />
      </React.Fragment>
    ));
  } else {
    const sd = seeds(S, sel), cutS = sd.order[sd.cut - 1];
    body = (
      <>
        <BbStandTable
          S={S}
          head={head}
          rows={standRows(sd.order, t, { champs: sd.champs, cut: sd.cut, ref: S.lg === 'mlb' ? (x, n) => (n < sd.champs ? x : cutS) : undefined })}
          hi={hi}
          onTeam={onTeam}
        />
        <LegendRow
          items={S.lg === 'mlb'
            ? [{ color: v.emerald, label: t('bbm.zoneDiv') }, { color: v.accent, label: t('bbm.zoneWild') }]
            : [{ color: v.emerald, label: t(over ? 'bbm.lmbQualified' : 'bbm.lmbQualifyToday') }]}
        />
      </>
    );
  }
  return (
    <>
      <TSeg options={opts} value={sel} onChange={setCur} />
      {body}
      {cap(`${t(over ? 'bbm.tableCap' : 'bbm.tableCapToday', { season: S.label })} ${t(S.lg === 'mlb' && sel !== 'div' ? 'bbm.tableCapGbWild' : 'bbm.tableCapGb')}`)}
    </>
  );
}

/** Carreras por entrada como mapa de calor (`innGrid`): más intenso, más carreras. */
export function InnGrid({ rows, per }: { rows: { label: React.ReactNode; arr: number[]; n: number; color: string }[]; per?: boolean }) {
  const v = useV2();
  const mx = Math.max(...rows.flatMap(r => r.arr.slice(0, 9).map(x => x / (per ? r.n || 1 : 1))), 0.0001);
  return (
    <View style={s.hg}>
      <View style={s.hgRow}>
        <View style={s.hgLab} />
        {Array.from({ length: 9 }, (_, i) => <Text key={i} style={[s.hgH, { color: v.t3 }]}>{i + 1}</Text>)}
      </View>
      {rows.map((r, k) => (
        <View key={k} style={s.hgRow}>
          <View style={s.hgLab}>{typeof r.label === 'string' ? <Text numberOfLines={1} style={[s.hgLabT, { color: v.t2 }]}>{r.label}</Text> : r.label}</View>
          {r.arr.slice(0, 9).map((x, i) => {
            const val = x / (per ? r.n || 1 : 1);
            const o = Math.round((0.12 + (0.88 * val) / mx) * 100);
            return (
              <View key={i} style={[s.hgCell, { backgroundColor: mixColor(r.color, o, v.surface) }]}>
                <Text style={[s.hgCellT, { color: v.t1 }]}>{per ? f1(val).replace(/^0/, '') : x}</Text>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** La fila de diferencia bajo el mapa de calor del equipo (`.bbhg.df`). */
export function InnDiff({ label, dif }: { label: string; dif: number[] }) {
  const v = useV2();
  const hi = Math.max(...dif), lo = Math.min(...dif);
  return (
    <View style={[s.hgRow, { marginTop: 4 }]}>
      <View style={s.hgLab}><Text numberOfLines={1} style={[s.hgLabT, { color: v.t3, fontWeight: '600' }]}>{label}</Text></View>
      {dif.map((x, i) => (
        <Text key={i} style={[s.hgDf, { color: x === hi ? v.emerald : x === lo ? v.live : v.t2 }]}>{`${x > 0 ? '+' : ''}${x}`}</Text>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  st: { borderRadius: 14, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  c1: { alignSelf: 'stretch', justifyContent: 'center' },
  c2: { flex: 1, minWidth: 0 },
  th: { paddingTop: 9, paddingHorizontal: 5, paddingBottom: 7, fontSize: 10, fontWeight: '700', lineHeight: lh(10), textAlign: 'right' },
  td: { paddingVertical: 9, paddingHorizontal: 5, fontSize: 12.5, lineHeight: lh(12.5), textAlign: 'right', fontVariant: ['tabular-nums'] },
  pos: { textAlign: 'center', fontWeight: '700', paddingLeft: 8 },
  zone: { position: 'absolute', left: 0, top: 4, bottom: 4, width: 3, borderTopRightRadius: 3, borderBottomRightRadius: 3 },
  tn: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 5, paddingVertical: 9 },
  tnText: { fontSize: 12.5, lineHeight: lh(12.5), flexShrink: 1 },
  cap: { fontSize: 11, lineHeight: lh(11), marginTop: -4 },
  subh: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.77, textTransform: 'uppercase', marginTop: 6, marginHorizontal: 2, marginBottom: -4 },
  lg: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  lgItem: { flexDirection: 'row', alignItems: 'center' },
  lgDot: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },
  lgText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  hg: { gap: 4 },
  hgRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  hgLab: { width: 64, flexDirection: 'row', alignItems: 'center', gap: 5 },
  hgLabT: { fontSize: 11.5, fontWeight: '700', lineHeight: lh(11.5) },
  hgH: { flex: 1, fontSize: 10, fontWeight: '700', lineHeight: lh(10), textAlign: 'center' },
  hgCell: { flex: 1, paddingVertical: 7, borderRadius: 6, alignItems: 'center' },
  hgCellT: { fontSize: 11.5, fontWeight: '800', lineHeight: lh(11.5), fontVariant: ['tabular-nums'] },
  hgDf: { flex: 1, fontSize: 11, fontWeight: '700', lineHeight: lh(11), paddingVertical: 3, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
