// Tabla de béisbol (`standRows()`, `paneTabla()` y `paneTablaV()` de bb.js).
// MLB: Liga Americana, Liga Nacional o las seis divisiones; en una liga, los tres
// campeones de división (1–3) y los tres comodines (4–6), con «JD» contra el
// último comodín. LMB: Zona Norte y Zona Sur, seis de cada una a la
// postemporada. LMP: «Puntos» (lo que decide: los ocho primeros a los playoffs) y
// cada vuelta con los puntos que da cada lugar, en cursiva mientras se juega.
// La tabla la calcula el servidor con los juegos (bb_standings); la usan el
// perfil de liga y la pestaña Tabla del perfil de equipo (`highlight`).
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Note } from '../../../ui/Blk';
import { TSeg } from '../../fb/team/parts';
import { SubH } from '../../fb/match/tabla/Parts';
import { Cap, DashLine, Legend } from '../../bk/profiles/parts';
import type { BbLeagueKey, BbSeasonIndex } from '../../../services/baseball/read';
import type { BbStandingRow, BbStandingsDoc } from '../../../services/baseball/types';
import { BbCrest } from '../Crest';
import { bbPct3, bbPts } from '../model';
import {
  BB_CONFS, BB_DIVS, LMP_PTS, bbConfGroup, bbDivGroup, bbRegOver, bbTeamOf, gbTxt, lmpTables, type BbConf,
} from './league';
import { useBbDates } from './util';

const ROW_H = 39;
const HEAD_H = 31;

/** Una celda: texto y cómo se ve (`up`/`dn` en verde o rojo; `pt` en negritas; `pv` en cursiva gris). */
export interface BbCell {
  t: string;
  tone?: 'up' | 'dn' | 'pt' | 'pv' | 'ptpv';
}

export interface BbTRow {
  teamId: string;
  code: string;
  short: string;
  logo?: string;
  noLogo?: boolean;
  color?: string;
  cells: BbCell[];
}

// Ancho de cada columna como lo da `table-layout:auto`: el texto más ancho más 10 px de relleno.
const CH: Record<string, number> = { '.': 3.6, '+': 7.3, '-': 4.3, '½': 9.4, '—': 12.5, ' ': 3.4 };
const textW = (s: string) => [...s].reduce((a, c) => a + (CH[c] ?? (/\d/.test(c) ? 7.25 : 8.4)), 0);
const headW = (s: string) => [...s].reduce((a, c) => a + (c === '%' ? 8.8 : c === '.' ? 2.8 : 6.2), 0);

export function BbStandTable({ head, rows, highlight = [], zone = () => null, cut = -1, onPressTeam }: {
  /** Encabezados de las columnas de cifras (después de # y Equipo). */
  head: string[];
  rows: BbTRow[];
  highlight?: string[];
  zone?: (n: number) => 'z1' | 'z2' | null;
  /** Lugar (desde 0) debajo del cual va la raya de corte; -1 sin raya. */
  cut?: number;
  onPressTeam: (id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const widths = head.map((h, i) => Math.ceil(Math.max(headW(h), ...rows.map(r => textW(r.cells[i]?.t ?? '')))) + 10);
  const color = (c: BbCell) => (c.tone === 'up' ? v.emerald : c.tone === 'dn' ? v.live : c.tone === 'pt' ? v.t1 : c.tone === 'pv' ? v.t3 : c.tone === 'ptpv' ? v.t2 : v.t2);
  return (
    <View style={[st.card, { backgroundColor: v.card }]}>
      <View style={[st.row, st.head, { borderBottomColor: v.border }]}>
        <View style={[st.cell, st.c1]}><Text style={[st.th, { color: v.t3 }]}>#</Text></View>
        <View style={[st.cell, { flex: 1, paddingHorizontal: 5 }]}><Text style={[st.th, { color: v.t3 }]}>{t('bb.col.team')}</Text></View>
        {head.map((h, i) => (
          <View key={i} style={[st.cell, st.right, { width: widths[i], paddingHorizontal: 5 }]}>
            <Text numberOfLines={1} style={[st.th, { color: v.t3 }]}>{h}</Text>
          </View>
        ))}
      </View>
      {rows.map((r, n) => {
        const me = highlight.includes(r.teamId), last = n === rows.length - 1, isCut = n === cut;
        const z = zone(n);
        return (
          <Pressable
            key={r.teamId}
            onPress={() => onPressTeam(r.teamId)}
            accessibilityRole="button"
            accessibilityLabel={r.short}
            style={[st.row, { height: ROW_H }, !last && !isCut && { borderBottomWidth: 1, borderBottomColor: v.border2 }, me && { backgroundColor: v.emeraldDim }]}
          >
            <View style={[st.cell, st.c1]}>
              {!!z && <View style={[st.zone, { backgroundColor: z === 'z1' ? v.emerald : v.accent }]} />}
              <Text style={[st.td, { color: v.t3, fontWeight: '700' }]}>{n + 1}</Text>
            </View>
            <View style={[st.cell, st.tn, { flex: 1, minWidth: 0, paddingHorizontal: 5 }]}>
              <BbCrest team={r} size={20} />
              <Text numberOfLines={1} style={[st.td, { color: v.t1, fontWeight: me ? '800' : '600', flexShrink: 1 }]}>{r.short}</Text>
            </View>
            {r.cells.map((c, i) => (
              <View key={i} style={[st.cell, st.right, { width: widths[i], paddingHorizontal: 5 }]}>
                <Text
                  numberOfLines={1}
                  style={[
                    st.td, { color: color(c) },
                    (c.tone === 'up' || c.tone === 'dn') && { fontWeight: '700' },
                    (c.tone === 'pt' || c.tone === 'ptpv') && { fontWeight: '800' },
                    (c.tone === 'pv' || c.tone === 'ptpv') && { fontStyle: 'italic' },
                  ]}
                >
                  {c.t}
                </Text>
              </View>
            ))}
            {isCut && <DashLine color={v.t3} />}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Renglón de la tabla con el escudo y el apodo de esa temporada. */
function trow(k: BbLeagueKey, ix: BbSeasonIndex | null | undefined, r: BbStandingRow, cells: BbCell[]): BbTRow {
  const tm = bbTeamOf(k, ix, r.teamId);
  return { teamId: r.teamId, code: tm.code, short: tm.short, logo: tm.logo, noLogo: tm.noLogo, color: tm.color, cells };
}

const difCell = (r: BbStandingRow): BbCell => {
  const df = r.runsFor - r.runsAgainst;
  return { t: `${df > 0 ? '+' : ''}${df}`, tone: df >= 0 ? 'up' : 'dn' };
};
const stkCell = (s: string, t: (k: string) => string): BbCell => (s ? { t: `${t(`bb.streak.${s[0] === 'G' ? 'G' : 'P'}`)}${s.slice(1)}`, tone: s[0] === 'G' ? 'up' : 'dn' } : { t: '—' });

type Seg = BbConf | 'div';

/** La pestaña Tabla: MLB y LMB (`paneTabla`) o LMP (`paneTablaV`). */
export function BbTablaPane({ k, st, ix, highlight = [], onPressTeam }: {
  k: BbLeagueKey;
  st: BbStandingsDoc | null;
  ix: BbSeasonIndex | null;
  highlight?: string[];
  onPressTeam: (id: string) => void;
}) {
  if (k === 'lmp') return <LmpPane st={st} ix={ix} highlight={highlight} onPressTeam={onPressTeam} />;
  return <ConfPane k={k} st={st} ix={ix} highlight={highlight} onPressTeam={onPressTeam} />;
}

function ConfPane({ k, st, ix, highlight, onPressTeam }: {
  k: 'mlb' | 'lmb'; st: BbStandingsDoc | null; ix: BbSeasonIndex | null; highlight: string[]; onPressTeam: (id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const confs = BB_CONFS[k];
  const confOf = (id: string) => {
    const g = bbTeamOf(k, ix, id).group;
    return (confs.find(c => g === c || g.startsWith(`${c} `)) ?? null);
  };
  const mine = highlight.length ? confOf(highlight[highlight.length - 1]) : null;
  const [seg, setSeg] = useState<Seg>(mine ?? confs[0]);
  const over = bbRegOver(ix, st);
  const season = st?.seasonLabel ?? ix?.seasonLabel ?? '';
  const head = [t('bb.col.w'), t('bb.col.l'), '%', t('bb.col.gb'), t('bb.col.dif'), t('bb.col.stk')];
  const cells = (r: BbStandingRow): BbCell[] => [
    { t: String(r.won) }, { t: String(r.lost) }, { t: bbPct3(r.won, r.lost) },
    { t: `${r.gb < 0 ? '+' : ''}${gbTxt(r.gb)}` }, difCell(r), stkCell(r.streak, t),
  ];
  const opts = [...confs.map(c => ({ key: c as Seg, label: t(`bb.conf.${c}`) })), ...(k === 'mlb' ? [{ key: 'div' as Seg, label: t('bb.table.divisions') }] : [])];
  let body: React.ReactNode;
  if (seg === 'div') {
    const order = confs.flatMap(cf => BB_DIVS.map(d => [cf, d] as const))
      .map(([cf, d]) => ({ cf, d, g: bbDivGroup(st, cf, d) }))
      .sort((x, y) => Number(!!y.g?.rows.some(r => highlight.includes(r.teamId))) - Number(!!x.g?.rows.some(r => highlight.includes(r.teamId))));
    body = order.map(({ cf, d, g }) => (g ? (
      <React.Fragment key={`${cf}${d}`}>
        <SubH>{`${t(`bb.conf.${cf}`)} · ${t(`bb.div.${d}`)}`}</SubH>
        <BbStandTable head={head} rows={g.rows.map(r => trow(k, ix, r, cells(r)))} highlight={highlight} onPressTeam={onPressTeam} />
      </React.Fragment>
    ) : null));
  } else {
    const g = bbConfGroup(st, k, seg);
    const rows = g?.rows ?? [];
    body = (
      <>
        <BbStandTable
          head={head}
          rows={rows.map(r => trow(k, ix, r, cells(r)))}
          highlight={highlight}
          zone={n => (k === 'mlb' ? (n < 3 ? 'z1' : n < 6 ? 'z2' : null) : n < 6 ? 'z1' : null)}
          cut={rows.length > 6 ? 5 : -1}
          onPressTeam={onPressTeam}
        />
        <Legend
          items={k === 'mlb'
            ? [{ color: v.emerald, label: t('bb.table.legendDiv') }, { color: v.accent, label: t('bb.table.legendWc') }]
            : [{ color: v.emerald, label: t(over ? 'bb.table.legendLmbOver' : 'bb.table.legendLmb') }]}
        />
      </>
    );
  }
  return (
    <>
      <TSeg<Seg> options={opts} value={seg} onChange={setSeg} />
      {body}
      <Cap>
        {`${t(over ? 'bb.table.capOver' : 'bb.table.cap', { season })} ${t(k === 'mlb' && seg !== 'div' ? 'bb.table.capGbWc' : 'bb.table.capGb')}`}
      </Cap>
    </>
  );
}

type VSeg = 'pts' | 'v1' | 'v2';

function LmpPane({ st, ix, highlight, onPressTeam }: {
  st: BbStandingsDoc | null; ix: BbSeasonIndex | null; highlight: string[]; onPressTeam: (id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const { date } = useBbDates();
  const [seg, setSeg] = useState<VSeg>('pts');
  const G = lmpTables(st, ix);
  const over = bbRegOver(ix, st);
  const sl = st?.seasonLabel ?? ix?.seasonLabel ?? '';
  if (!G.v1.started) {
    return (
      <Note strong={t('bb.table.notYet', { season: sl })}>
        {`${G.v1.first ? `${t('bb.table.startsOn', { day: date(G.v1.first) })} ` : ''}${t('bb.table.lmpHow')}`}
      </Note>
    );
  }
  const seg3 = (
    <TSeg<VSeg>
      options={[{ key: 'pts', label: t('bb.table.points') }, { key: 'v1', label: t('bb.table.v1') }, { key: 'v2', label: t('bb.table.v2') }]}
      value={seg}
      onChange={setSeg}
    />
  );
  if (seg === 'pts') {
    return (
      <>
        {seg3}
        <BbStandTable
          head={[t('bb.col.w'), t('bb.col.l'), '%', t('bb.col.p1'), t('bb.col.p2'), t('bb.col.pts')]}
          rows={G.points.map(r => trow('lmp', ix, r, [
            { t: String(r.won) }, { t: String(r.lost) }, { t: bbPct3(r.won, r.lost) },
            { t: bbPts(r.points1) }, { t: bbPts(r.points2), tone: G.v2.over ? undefined : 'pv' }, { t: bbPts(r.points ?? 0), tone: 'pt' },
          ]))}
          highlight={highlight}
          zone={n => (n < 8 ? 'z1' : null)}
          cut={G.points.length > 8 ? 7 : -1}
          onPressTeam={onPressTeam}
        />
        <Legend items={[{ color: v.emerald, label: t(over ? 'bb.table.legendLmpOver' : 'bb.table.legendLmp') }]} />
        <Cap>
          {`${t(over ? 'bb.table.lmpCapOver' : 'bb.table.lmpCap', { season: sl })}${G.v2.started && !G.v2.over ? ` ${t('bb.table.lmpCapIfToday')}` : ''}`}
        </Cap>
      </>
    );
  }
  const V = seg === 'v1' ? G.v1 : G.v2;
  if (!V.started) {
    return (
      <>
        {seg3}
        <Note strong={t(V.v === 0 ? 'bb.table.half1NotYet' : 'bb.table.half2NotYet')}>
          {V.first ? t('bb.table.startsOn', { day: date(V.first) }) : undefined}
        </Note>
      </>
    );
  }
  const vname = t(V.v === 0 ? 'bb.half1' : 'bb.half2');
  return (
    <>
      {seg3}
      <BbStandTable
        head={[t('bb.col.w'), t('bb.col.l'), '%', t('bb.col.gb'), t('bb.col.dif'), t('bb.col.pts')]}
        rows={V.rows.map((r, n) => trow('lmp', ix, r, [
          { t: String(r.won) }, { t: String(r.lost) }, { t: bbPct3(r.won, r.lost) },
          { t: gbTxt(n ? r.gb : 0) }, difCell(r), { t: bbPts(r.points ?? LMP_PTS[n]), tone: V.over ? 'pt' : 'ptpv' },
        ]))}
        highlight={highlight}
        onPressTeam={onPressTeam}
      />
      <Cap>
        {`${V.last
          ? t(V.over ? 'bb.table.halfCapOver' : 'bb.table.halfCap', { half: vname, day: date(V.last) })
          : `${vname}.`} ${t(V.over ? 'bb.table.halfPtsOver' : 'bb.table.halfPts')} ${t('bb.table.capGb')}`}
      </Cap>
    </>
  );
}

const st = StyleSheet.create({
  card: { borderRadius: 14, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center' },
  head: { height: HEAD_H, borderBottomWidth: 1 },
  cell: { justifyContent: 'center', alignSelf: 'stretch' },
  c1: { width: 28.9, paddingLeft: 8 },
  right: { alignItems: 'flex-end' },
  tn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 7, overflow: 'hidden' },
  th: { fontSize: 10, fontWeight: '700', lineHeight: lh(10) },
  td: { fontSize: 12.5, lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
  zone: { position: 'absolute', left: 0, top: 4, bottom: 4, width: 3, borderTopRightRadius: 3, borderBottomRightRadius: 3 },
});
