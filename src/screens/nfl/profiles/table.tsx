// Tabla de la NFL (`standRows()` y `paneTabla()` del módulo NFL): AFC, NFC o las
// ocho divisiones; en una conferencia, la siembra con sus zonas (campeones de
// división 1–4 y comodines 5–7) y, en el perfil de la liga, el cuadro «Si la
// temporada terminara hoy» (`.nfbr`).
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { TeamLogo } from '../../../ui/TeamLogo';
import { TSeg } from '../../fb/team/parts';
import { SubH } from '../../fb/match/tabla/Parts';
import { ordinal } from '../../../utils/ordinal';
import type { NflStandingRow, NflStandingsDoc } from '../../../services/nfl/types';
import { Cap, DashLine, H4, Legend, Pc } from '../../bk/profiles/parts';
import { RaceTag } from '../../bk/profiles/table';
import { CONFS, DIVS, divisionRows, gamesBack, gbKey, pct3, pctOf, recOf, seedsOf, type Conf } from './model';

const ROW_H = 39;
const HEAD_H = 31;

export interface NflStRow {
  teamId: string;
  logo: string;
  name: string;
  w: number; l: number; t: number;
  pct: number;
  dif: number;
  /** Racha «G7» / «P2» / «E1» o récord contra su división (temporada anterior). */
  last: string | null;
}

export const nflStRow = (r: NflStandingRow, last: 'streak' | 'div' = 'streak'): NflStRow => ({
  teamId: r.teamId, logo: r.team.logo, name: r.team.shortName || r.team.name,
  w: r.won, l: r.lost, t: r.ties, pct: pctOf(r), dif: r.pointsFor - r.pointsAgainst,
  last: last === 'div' ? r.divisionRecord : r.streak,
});

/** Columnas: # Equipo G P E % DIF Racha (anchos del prototipo, `table-layout:auto`). */
const COLS: ['w' | 'l' | 't' | 'pct' | 'dif' | 'last', number][] = [['w', 25], ['l', 25], ['t', 17.5], ['pct', 35], ['dif', 41], ['last', 40.6]];

export function NflStandTable({ rows, highlight = [], seeds, npo = 7, lastKind = 'streak', onPressTeam }: {
  rows: NflStRow[];
  highlight?: string[];
  /** Con zonas de siembra (una conferencia). */
  seeds?: boolean;
  /** Clasificados a la postemporada (7 desde 2020; 6 antes). */
  npo?: number;
  /** Última columna: racha, o récord contra su división (temporada anterior). */
  lastKind?: 'streak' | 'div';
  onPressTeam: (id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const h: Record<string, string> = {
    w: t('nflp.col.w'), l: t('nflp.col.l'), t: t('nflp.col.t'), pct: '%', dif: t('nflp.col.dif'), last: t(`nflp.col.${lastKind}`),
  };
  const streak = (s: string | null) => {
    if (!s) return <Text style={[st.td, { color: v.t2 }]}>—</Text>;
    const k = s[0];
    const color = k === 'G' ? v.emerald : k === 'P' ? v.live : v.t2;
    return <Text style={[st.td, { color, fontWeight: k === 'G' || k === 'P' ? '700' : '400' }]}>{t(`nflp.streak.${k}`, { defaultValue: k })}{s.slice(1)}</Text>;
  };
  return (
    <View style={[st.card, { backgroundColor: v.card }]}>
      <View style={[st.row, st.head, { borderBottomColor: v.border }]}>
        <View style={[st.cell, { width: 28.9, paddingLeft: 8 }]}><Text style={[st.th, { color: v.t3 }]}>#</Text></View>
        <View style={[st.cell, { flex: 1, paddingHorizontal: 5 }]}><Text style={[st.th, { color: v.t3 }]}>{t('nflp.col.team')}</Text></View>
        {COLS.map(([k, w]) => (
          <View key={k} style={[st.cell, st.right, { width: w, paddingHorizontal: 5 }]}>
            <Text numberOfLines={1} style={[st.th, { color: v.t3 }]}>{h[k]}</Text>
          </View>
        ))}
      </View>
      {rows.map((r, n) => {
        const me = highlight.includes(r.teamId), last = n === rows.length - 1, cut = !!seeds && n === npo - 1;
        const zone = seeds ? (n < 4 ? v.emerald : n < npo ? v.accent : null) : null;
        return (
          <Pressable
            key={r.teamId}
            onPress={() => onPressTeam(r.teamId)}
            accessibilityRole="button"
            style={[st.row, { height: ROW_H }, !last && !cut && { borderBottomWidth: 1, borderBottomColor: v.border2 }, me && { backgroundColor: v.emeraldDim }]}
          >
            <View style={[st.cell, { width: 28.9, paddingLeft: 8 }]}>
              {!!zone && <View style={[st.zone, { backgroundColor: zone }]} />}
              <Text style={[st.td, { color: v.t3, fontWeight: '700' }]}>{n + 1}</Text>
            </View>
            <View style={[st.cell, st.tn, { flex: 1, minWidth: 0, paddingHorizontal: 5 }]}>
              <TeamLogo logo={r.logo} size={20} />
              <Text numberOfLines={1} style={[st.td, { color: v.t1, fontWeight: me ? '800' : '600', flexShrink: 1 }]}>{r.name}</Text>
            </View>
            {COLS.map(([k, w]) => (
              <View key={k} style={[st.cell, st.right, { width: w, paddingHorizontal: 5 }]}>
                {k === 'last' ? (
                  lastKind === 'streak' ? streak(r.last) : <Text numberOfLines={1} style={[st.td, { color: v.t2 }]}>{r.last ?? '—'}</Text>
                ) : k === 'dif' ? (
                  <Text numberOfLines={1} style={[st.td, { color: r.dif >= 0 ? v.emerald : v.live, fontWeight: '700' }]}>{`${r.dif > 0 ? '+' : ''}${r.dif}`}</Text>
                ) : (
                  <Text numberOfLines={1} style={[st.td, { color: v.t2 }]}>{k === 'pct' ? pct3(r.pct) : String(r[k])}</Text>
                )}
              </View>
            ))}
            {cut && <DashLine color={v.t3} />}
          </Pressable>
        );
      })}
    </View>
  );
}

type Seg = Conf | 'div';

/** La pestaña Tabla (`paneTabla()`): del equipo (su conferencia primero) o de la liga (con el cuadro). */
export function NflTablaPane({ st, season, highlight, conf, bracket, past, onPressTeam }: {
  st: NflStandingsDoc;
  season: string;
  highlight: string[];
  conf: Conf;
  bracket?: boolean;
  /** Temporada anterior (`NFH.league()`): récord contra su división y los clasificados de ese año. */
  past?: { npo: number };
  onPressTeam: (id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const [seg, setSeg] = useState<Seg>(conf);
  const last = past ? 'div' : 'streak';
  const npo = past?.npo ?? 7;
  const order = [conf, conf === 'AFC' ? 'NFC' : 'AFC'].flatMap(cf => DIVS.map(d => [cf, d] as const))
    .sort((x, y) => Number(highlight.some(id => mine(id, y[0], y[1]))) - Number(highlight.some(id => mine(id, x[0], x[1]))));
  function mine(id: string, cf: string, d: string) {
    const r = st.rows.find(x => x.teamId === id);
    return !!r && r.conference === cf && r.division === d;
  }
  return (
    <>
      <TSeg<Seg>
        options={[{ key: 'AFC', label: 'AFC' }, { key: 'NFC', label: 'NFC' }, { key: 'div', label: t('nflp.table.divisions') }]}
        value={seg}
        onChange={setSeg}
      />
      {seg === 'div' ? (
        order.map(([cf, d]) => (
          <React.Fragment key={`${cf}${d}`}>
            <SubH>{`${cf} ${t(`nflp.div.${d}`)}`}</SubH>
            <NflStandTable rows={divisionRows(st, cf, d).map(r => nflStRow(r, last))} lastKind={last} highlight={highlight} onPressTeam={onPressTeam} />
          </React.Fragment>
        ))
      ) : (
        <>
          <NflStandTable seeds npo={npo} rows={seedsOf(st, seg).map(r => nflStRow(r, last))} lastKind={last} highlight={highlight} onPressTeam={onPressTeam} />
          <Legend items={[{ color: v.emerald, label: t('nflp.table.legendDiv', { n: 4 }) }, { color: v.accent, label: t('nflp.table.legendWc', { n: npo }) }]} />
          {bracket && <Bracket st={st} conf={seg} onPressTeam={onPressTeam} />}
        </>
      )}
      <Cap>{past ? t('nflp.past.tableCap', { season }) : t('nflp.table.cap', { season })}</Cap>
    </>
  );
}

/** «Si la temporada terminara hoy» (`.nfbr`): quién descansa, los comodines y los que están en la pelea. */
function Bracket({ st, conf, onPressTeam }: { st: NflStandingsDoc; conf: Conf; onPressTeam: (id: string) => void }) {
  const v = useV2();
  const { t } = useTranslation();
  const sd = seedsOf(st, conf);
  if (sd.length < 7) return null;
  // `after`: debajo de un cruce, cuyo margen de 6 se junta con el de 12 del título (como en el prototipo).
  const K = ({ children, first, after }: { children: string; first?: boolean; after?: boolean }) => (
    <Text style={[b.k, { color: v.t3 }, first && { marginTop: 0 }, after && { marginTop: 6 }]}>{children}</Text>
  );
  const tm = (n: number, grow = true) => {
    const r = sd[n - 1];
    return (
      <Pressable
        onPress={() => onPressTeam(r.teamId)}
        accessibilityRole="button"
        style={[b.bt, grow && { flex: 1 }, { backgroundColor: v.surface, borderColor: v.border }]}
      >
        <Text allowFontScaling={false} style={[b.btI, { color: v.t3 }]}>{n}</Text>
        <TeamLogo logo={r.team.logo} size={20} />
        <Text numberOfLines={1} style={[b.btB, { color: v.t1 }, !grow && { flexGrow: 0, flexShrink: 1, flexBasis: 'auto' }]}>{r.team.shortName || r.team.name}</Text>
        <Text allowFontScaling={false} style={[b.btSmall, { color: v.t3 }]}>{recOf(r)}</Text>
      </Pressable>
    );
  };
  const gbText = (x: number) => t(`nflp.race.short.${gbKey(x)}`, { x });
  return (
    <Pc pad>
      <H4>{t('nflp.table.ifToday', { conf })}</H4>
      <K first>{t('nflp.table.bye')}</K>
      <View style={{ flexDirection: 'row' }}>{tm(1, false)}</View>
      <K>{t('nflp.table.wildRound')}</K>
      {[[2, 7], [3, 6], [4, 5]].map(([a, c]) => (
        <View key={a} style={b.mu}>
          {tm(c)}
          <Text style={[b.muSpan, { color: v.t3 }]}>{t('nflp.at')}</Text>
          {tm(a)}
        </View>
      ))}
      <K after>{t('nflp.table.inTheHunt')}</K>
      {sd.slice(7, 10).map((r, k) => (
        <Pressable key={r.teamId} onPress={() => onPressTeam(r.teamId)} accessibilityRole="button" style={[b.rrow, { borderTopColor: v.border2 }]}>
          <Text style={[b.rp, { color: v.t3 }]}>{k + 8}</Text>
          <TeamLogo logo={r.team.logo} size={22} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={[b.rrowB, { color: v.t1 }]}>{r.team.shortName || r.team.name}</Text>
          </View>
          <RaceTag kind="out" label={gbText(gamesBack(r, sd[6]))} />
        </Pressable>
      ))}
    </Pc>
  );
}

/** «5.º sembrado» o «9.º de la AFC» (`raceLine()`). */
export function useRaceText() {
  const { t, i18n } = useTranslation();
  return (x: { kind: 'in' | 'pi' | 'out'; seed: number; gb: number; conf: Conf }) => ({
    tag: x.kind === 'out' ? t('nflp.race.ofConf', { n: ordinal(x.seed, i18n.language), conf: x.conf }) : t('nflp.race.seed', { n: ordinal(x.seed, i18n.language) }),
    text: x.kind === 'in' ? t('nflp.race.champ') : x.kind === 'pi' ? t('nflp.race.wild') : t(`nflp.race.back.${gbKey(x.gb)}`, { x: x.gb }),
  });
}

export { CONFS };

const st = StyleSheet.create({
  card: { borderRadius: 14, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center' },
  head: { height: HEAD_H, borderBottomWidth: 1 },
  cell: { justifyContent: 'center', alignSelf: 'stretch' },
  right: { alignItems: 'flex-end' },
  tn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 8, overflow: 'hidden' },
  th: { fontSize: 10, fontWeight: '700', lineHeight: lh(10) },
  td: { fontSize: 12.5, lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
  zone: { position: 'absolute', left: 0, top: 4, bottom: 4, width: 3, borderTopRightRadius: 3, borderBottomRightRadius: 3 },
});

const b = StyleSheet.create({
  k: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), letterSpacing: 0.7, textTransform: 'uppercase', marginTop: 12, marginBottom: 6 },
  bt: { flexDirection: 'row', alignItems: 'center', gap: 7, minWidth: 0, borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 9 },
  btI: { width: 12, fontSize: 10, fontWeight: '800', lineHeight: lh(10) },
  btB: { flex: 1, fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },
  btSmall: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  mu: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  muSpan: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },
  rrow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1 },
  rp: { width: 18, textAlign: 'center', fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },
  rrowB: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
});
