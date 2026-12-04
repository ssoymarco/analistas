// Pestaña Alineaciones del partido de la NFL (`paneAlin` del prototipo): el
// campo con la ofensiva de uno contra la defensiva del otro y, debajo, el
// organigrama de cada equipo por unidad (ofensiva, defensiva y equipos
// especiales) con quién no jugó o está en el reporte de lesiones.
//
// Antes del partido las cifras son promedios de la temporada; jugado (o en
// vivo), son las de este partido. El organigrama sale del uso real de los
// últimos cinco partidos (lo arma el servidor); no es el oficial.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import type { NflTeamRef } from '../../../../services/nfl/types';
import { TSeg } from '../../../bk/match/pieces/TSeg';
import type { NflPaneProps } from '../ctx';
import {
  depthOf,
  everyone,
  GOF,
  GRPS,
  injOf,
  lineupOf,
  OFFG,
  statOf,
  type Grp,
  type InjRow,
  type Lineup,
} from '../model';
import { useNflPlayerSeasons } from '../useNflGame';
import { Cap, Dpt, Face, GroupHead, Pc, Reason } from '../pieces/Bits';
import { Field, SegSm, spread, type FieldDot } from '../pieces/Field';
import { useInjText } from '../pieces/injText';
import { perOf, seasonMain, useLines, type Season } from '../pieces/lines';
import { subOf } from './ResumenPane';

type Side = 'L' | 'R';
const RET_GROUPS = ['kickReturns', 'puntReturns'] as const;

export function AlinPane(p: NflPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const injText = useInjText();
  const lines = useLines();
  const { view, teams, box } = p;
  const g = view.game;
  const fin = p.played && !!p.detail;
  const [attSide, setAtt] = useState<Side>('L');
  const [listSide, setList] = useState<Side>('L');

  const pos = (id: string) => p.info(id).position;
  const data = useMemo(() => {
    const o: Record<string, { inj: ReturnType<typeof injOf>; L: Lineup }> = {};
    for (const team of [view.L, view.R]) {
      const inj = injOf(teams?.injuries[team.id], g, fin);
      const d = depthOf(teams?.teams[team.id], inj, fin ? box : null, team.id, pos);
      o[team.id] = { inj, L: lineupOf(d, inj, pos) };
    }
    return o;
  }, [teams, g, fin, box, view.L, view.R, p.info]); // eslint-disable-line react-hooks/exhaustive-deps

  // Antes del partido: la temporada de los que se ven (campo y organigrama).
  const limit = (k: Grp) => (fin ? 99 : k === 'WR' || k === 'DL' || k === 'LB' ? 6 : 4);
  const seasonIds = useMemo(
    () => (fin ? [] : [view.L.id, view.R.id].flatMap(id => GRPS.flatMap(k => data[id].L.d[k].slice(0, limit(k))))),
    [fin, data, view.L.id, view.R.id], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const seasons = useNflPlayerSeasons(seasonIds, g.season, !fin && !!teams);
  const ss = (id: string): Season => seasons?.get(id)?.totals;

  if (!teams) return null;

  // ── Campo ──
  const att = attSide === 'R' ? view.R : view.L;
  const dfn = attSide === 'R' ? view.L : view.R;
  const O = data[att.id].L;
  const Dn = data[dfn.id].L;
  const val = (tid: string, pid: string, grp: Parameters<typeof statOf>[2], f: string) => statOf(box, tid, grp, pid)?.[f] || 0;
  const tkl = (id: string) => (fin ? val(dfn.id, id, 'defensive', 'tk') : perOf(ss(id), 'tk'));
  const ydv = (id: string, grp: 'passing' | 'rushing' | 'receiving', f: string) =>
    fin ? val(att.id, id, grp, 'yds') : Math.round(perOf(ss(id), f));
  const defList = [...Dn.dl, ...Dn.lb, ...Dn.cb, ...Dn.s];
  const dmx = Math.max(...defList.map(tkl), 0);
  const dots: FieldDot[] = [];
  const dd = (ids: string[], xs: number[], y: number) =>
    ids.forEach((id, k) => dots.push({ id, x: xs[k], y, value: tkl(id), mx: tkl(id) === dmx, role: pos(id) ?? '', doubt: Dn.doubt.has(id), att: false }));
  dd(Dn.s, spread(Dn.s.length, 36, 64), 5.5);
  dd(Dn.cb, spread(Dn.cb.length, 10, 90), 14.5);
  dd(Dn.lb, spread(Dn.lb.length, Dn.lb.length > 3 ? 20 : 28, Dn.lb.length > 3 ? 80 : 72), 24.5);
  dd(Dn.dl, spread(Dn.dl.length, 20, 80), 39);
  const oy = ([[O.wr[0], 10, 56], [O.wr[1], 91, 63], [O.wr[2], 25, 63], [O.te, 76, 56]] as [string | undefined, number, number][])
    .filter((o): o is [string, number, number] => !!o[0]);
  const omx = Math.max(...oy.map(o => ydv(o[0], 'receiving', 'cy')), 0);
  for (const [id, x, y] of oy) {
    const val2 = ydv(id, 'receiving', 'cy');
    dots.push({ id, x, y, value: val2, mx: val2 === omx, role: pos(id) || 'WR', doubt: O.doubt.has(id), att: true });
  }
  if (O.qb) dots.push({ id: O.qb, x: 50, y: 69, value: ydv(O.qb, 'passing', 'py'), mx: true, role: 'QB', doubt: O.doubt.has(O.qb), att: true });
  if (O.rb) dots.push({ id: O.rb, x: 50, y: 83.5, value: ydv(O.rb, 'rushing', 'ry'), mx: true, role: pos(O.rb) || 'RB', doubt: O.doubt.has(O.rb), att: true });
  const rawOf = (team: NflTeamRef) => (team.id === view.L.id ? p.rawL : p.rawR);

  // ── Organigrama ──
  const team = listSide === 'R' ? view.R : view.L;
  const tid = team.id;
  const { L, inj } = data[tid];
  const d = L.d;
  const col = tid === view.L.id ? p.colL : p.colR;

  const gameMain = (pid: string, k: Grp): [number | null, 'yd' | 'tkl' | ''] => {
    if (OFFG.includes(k)) {
      const pass = statOf(box, tid, 'passing', pid)?.yds || 0;
      const run = (statOf(box, tid, 'rushing', pid)?.yds || 0) + (statOf(box, tid, 'receiving', pid)?.yds || 0);
      return [Math.max(pass, run), 'yd'];
    }
    if (k === 'K' || k === 'P') return [null, ''];
    return [statOf(box, tid, 'defensive', pid)?.tk || 0, 'tkl'];
  };
  const main = (pid: string, k: Grp) => (fin ? gameMain(pid, k) : seasonMain(ss(pid), pos(pid)));
  const unitText = (u: 'yd' | 'tkl' | '') => (u === 'tkl' ? t('nflm.tklUnit') : u);

  const nameRow = (pid: string, tags: React.ReactNode, sub: string, em: string, meter: number | null, value: React.ReactNode, first: boolean, dim?: boolean) => {
    const info = p.info(pid);
    return (
      <Pressable
        key={pid}
        onPress={() => p.openPlayer(pid)}
        accessibilityRole="button"
        style={[s.nfr, first ? { borderTopWidth: 0 } : { borderTopColor: v.border2 }]}
      >
        <Face info={info} dim={dim} />
        <View style={s.tx}>
          <View style={s.nameLine}>
            <Text style={[s.name, { color: v.t1 }]}>{info.name}</Text>
            {tags}
          </View>
          <Text numberOfLines={1} style={[s.sub, { color: v.t3 }]}>{sub}</Text>
          {!!em && <Text style={[s.em, { color: v.t2 }]}>{em}</Text>}
          {meter != null && (
            <View style={[s.mt, { backgroundColor: v.surface }]}>
              <View style={{ width: `${meter}%`, height: '100%', borderRadius: 2, backgroundColor: col }} />
            </View>
          )}
        </View>
        {value}
      </Pressable>
    );
  };

  const row = (pid: string, k: Grp, i: number, mx: number, first: boolean) => {
    const [val3, u] = main(pid, k);
    const info = p.info(pid);
    const ls = fin
      ? lines.game(box, tid, pid).map(l => l.text).slice(0, 2).join(' · ') || t('nflm.noGameStats')
      : lines.season(ss(pid), info.position);
    const doubt = L.doubt.get(pid);
    const tags = (
      <>
        {i < L.n[k] ? <Dpt kind="on" label={t('nflm.starter')} /> : <Dpt label={t('nflm.ord', { n: Math.floor(i / L.n[k]) + 1 })} />}
        {!!doubt && <Dpt kind="q" label={injText(doubt).label} />}
      </>
    );
    const sub = `${info.number != null ? `#${info.number} · ` : ''}${info.position ?? ''}`;
    const value = val3 != null ? (
      <Text style={[s.v, { color: v.t1 }]}>
        {val3}
        <Text style={[s.vUnit, { color: v.t3 }]}> {unitText(u)}</Text>
      </Text>
    ) : null;
    return nameRow(pid, tags, sub, ls, mx && val3 != null ? Math.max(3, (val3 / mx) * 100) : null, value, first);
  };

  const group = (k: Grp) => {
    const l = d[k].slice(0, limit(k));
    if (!l.length) return null;
    const mx = Math.max(...l.map(id => main(id, k)[0] || 0), 1);
    return (
      <React.Fragment key={k}>
        <GroupHead label={t(`nflm.grp.${k}`)} />
        {l.map((id, i) => row(id, k, i, mx, i === 0))}
      </React.Fragment>
    );
  };
  const unit = (ks: Grp[]) => GRPS.filter(x => ks.includes(x)).map(group).filter(Boolean);

  const listed = new Set(GRPS.flatMap(k => d[k]));
  const ret = fin ? everyone(box, tid).filter(id => RET_GROUPS.some(grp => statOf(box, tid, grp, id))) : [];
  const other = fin ? everyone(box, tid).filter(id => !listed.has(id) && !ret.includes(id)) : [];
  const stRow = (pid: string, first: boolean) => {
    const ls = lines.game(box, tid, pid);
    const sp = ls.filter(l => l.k === 'kickReturns' || l.k === 'puntReturns');
    return nameRow(pid, null, subOf(p.info(pid), t), (sp.length ? sp : ls).map(l => l.text).join(' · '), null, null, first);
  };
  const outRow = (x: InjRow, first: boolean) => {
    const { label, why } = injText(x);
    const text = x.kind === 'inact' || !why ? why || label : x.label === 'il' ? why : `${label} · ${why}`;
    const info = p.info(x.pid);
    return (
      <Pressable
        key={x.pid}
        onPress={() => p.openPlayer(x.pid)}
        accessibilityRole="button"
        style={[s.nfr, first ? { borderTopWidth: 0 } : { borderTopColor: v.border2 }]}
      >
        <Face info={info} dim />
        <View style={s.tx}>
          <Text style={[s.name, { color: v.t1 }]}>{info.name}</Text>
          <Text numberOfLines={1} style={[s.sub, { color: v.t3 }]}>{subOf(info, t) || '—'}</Text>
        </View>
        <Reason text={text} kind={x.inj === false ? 'dec' : x.kind === 'q' ? 'dbt' : undefined} />
      </Pressable>
    );
  };

  const off = unit(OFFG);
  const def = unit(['DL', 'LB', 'CB', 'S']);
  const st = [
    ...unit(['K', 'P']),
    ret.length ? (
      <React.Fragment key="ret">
        <GroupHead label={t('nflm.returners')} />
        {ret.map((id, i) => stRow(id, i === 0))}
      </React.Fragment>
    ) : null,
    other.length ? (
      <React.Fragment key="other">
        <GroupHead label={t('nflm.alsoPlayed')} />
        {other.map((id, i) => stRow(id, i === 0))}
      </React.Fragment>
    ) : null,
  ].filter(Boolean);
  const rep = [...inj.out, ...inj.q];

  const fieldTitle = `${fin ? '' : `${t('nflm.probable')} · `}${t('nflm.offVsDef', { off: att.shortName, def: dfn.shortName })}`;
  const fieldCap = `${t(fin ? 'nflm.fieldCapFinal' : 'nflm.fieldCapPre')} ${t('nflm.fieldCapOl')}`;

  return (
    <>
      <Field
        title={fieldTitle}
        caption={fieldCap}
        seg={
          <SegSm
            options={[
              { key: 'L' as const, label: t('nflm.attacks', { team: view.L.shortName }), logo: view.L.logo },
              { key: 'R' as const, label: t('nflm.attacks', { team: view.R.shortName }), logo: view.R.logo },
            ]}
            value={attSide}
            onChange={setAtt}
          />
        }
        att={att}
        def={dfn}
        colAtt={rawOf(att)}
        colDef={rawOf(dfn)}
        dots={dots}
        info={p.info}
        onPlayer={p.openPlayer}
      />
      <TSeg
        options={[
          { key: 'L' as const, label: view.L.shortName, logo: view.L.logo },
          { key: 'R' as const, label: view.R.shortName, logo: view.R.logo },
        ]}
        value={listSide}
        onChange={setList}
      />
      {off.length > 0 && <Pc title={t('nflm.offense')} sub={t(fin ? 'nflm.ydGame' : 'nflm.ydPerGame')}>{off}</Pc>}
      {def.length > 0 && <Pc title={t('nflm.defense')} sub={t(fin ? 'nflm.tklGame' : 'nflm.tklPerGame')}>{def}</Pc>}
      {st.length > 0 && <Pc title={t('nflm.specialTeams')}>{st}</Pc>}
      {fin ? (
        inj.inact.length > 0 && (
          <Pc title={t('nflm.didNotPlay')} sub={t('nflm.inactiveN', { count: inj.inact.length })}>
            {inj.inact.map((x, i) => outRow(x, i === 0))}
          </Pc>
        )
      ) : (
        <Pc title={t('nflm.injuryReport', { n: inj.wk ?? '' })} sub={rep.length ? t('nflm.inReport', { n: rep.length }) : ''}>
          {rep.length ? rep.map((x, i) => outRow(x, i === 0)) : <Text style={[s.nfe0, { color: v.t3 }]}>{t('nflm.noReport')}</Text>}
        </Pc>
      )}
      {inj.il.length > 0 && (
        <Pc title={t('nflm.ilTitle')} sub={t('nflm.playersN', { count: inj.il.length })}>
          {inj.il.map((x, i) => outRow(x, i === 0))}
        </Pc>
      )}
      <Cap>
        {`${t('nflm.depthCap')}${fin ? (inj.inact.length ? '' : ` ${t('nflm.depthCapNoInact')}`) : ` ${t('nflm.depthCapPre')}`}`}
      </Cap>
    </>
  );
}

const s = StyleSheet.create({
  nfr: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 14, borderTopWidth: 1 },
  tx: { flex: 1, minWidth: 0 },
  nameLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  name: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  sub: { fontSize: 11, lineHeight: lh(11) },
  em: { fontSize: 11.5, fontWeight: '500', lineHeight: 11.5 * 1.35, marginTop: 2 },
  mt: { height: 4, borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  v: { fontSize: 17, fontWeight: '800', lineHeight: lh(17), minWidth: 44, textAlign: 'right', fontVariant: ['tabular-nums'] },
  vUnit: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },
  nfe0: { fontSize: 12, lineHeight: lh(12), paddingVertical: 10, paddingHorizontal: 14 },
});
