// Plantilla del equipo (pestaña «Plantilla» de `team()`): el organigrama para el
// próximo partido (`rosterCards()` con el partido sin jugar: titulares y
// suplentes por su uso en los últimos cinco partidos, su promedio y su línea de
// temporada, el reporte de lesiones de la semana y la lista de lesionados) y el
// plantel completo por grupo con edad, experiencia y número.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { scoreFont } from '../../../theme/fonts';
import { Cap, Pc, Pch, SLine } from '../../bk/profiles/parts';
import { Hc } from '../../bk/profiles/cards';
import type { NflPlayerSeasonDoc, NflRosterPlayer, NflTeamDoc } from '../../../services/nfl/types';
import { Dpt, Face } from './parts';
import { GOF, GRPS, OFFG, POS_KEYS, depthFor, lineupFor, type Grp, type InjOf, type InjRow } from './model';
import { useNflNav } from './util';

const GROUP_LIMIT: Partial<Record<Grp, number>> = { WR: 6, DL: 6, LB: 6 };

/** Nombre de la posición («Mariscal de campo»); si no tiene, la sigla. */
export function usePosName() {
  const { t } = useTranslation();
  return (pos: string | null | undefined) => (pos && POS_KEYS.includes(pos) ? t(`nflp.pos.${pos}`) : pos ?? '');
}

/** Etiqueta y motivo de una entrada del reporte (`injAll()`). */
export function useInjText() {
  const { t } = useTranslation();
  const bodyText = (x: InjRow) => x.body.map(b => (b === '@coach' ? t('nflp.inj.coach') : t(`nflp.body.${b}`, { defaultValue: b }))).join(' · ');
  return (x: InjRow): { label: string; why: string } => {
    const label = ['inactive', 'il', 'suspended', 'out', 'doubtful', 'questionable', 'inDoubt'].includes(x.label) ? t(`nflp.inj.${x.label}`) : x.label;
    if (x.label === 'inDoubt') return { label, why: `${bodyText(x)} · ${t('nflp.inj.missed', { n: x.missed })}` };
    if (x.kind === 'inact') return { label, why: bodyText(x) };
    if (x.label === 'suspended') return { label, why: x.until ? t('nflp.inj.until', { n: x.until }) : '' };
    const body = bodyText(x);
    return { label, why: body + (x.ret ? `${body ? ' · ' : ''}${t('nflp.inj.returns', { n: x.ret })}` : '') };
  };
}

/** Promedio por partido de una cifra de temporada (`per()`). */
const per = (ss: Record<string, number> | undefined, f: string) => (ss?.gp ? Math.round(((ss[f] || 0) / ss.gp) * 10) / 10 : 0);

export function Organigrama({ team, inj, docs, color }: {
  team: NflTeamDoc | null;
  inj: InjOf;
  docs: Map<string, NflPlayerSeasonDoc>;
  /** Color del equipo (`--c`): la barrita de cada renglón. */
  color: string;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useNflNav();
  const posName = usePosName();
  const injText = useInjText();
  const roster = new Map((team?.roster ?? []).map(p => [p.id, p]));
  const pos = (id: string) => roster.get(id)?.position ?? docs.get(id)?.position ?? null;
  const name = (id: string) => roster.get(id)?.name ?? docs.get(id)?.name ?? '?';
  const L = lineupFor(depthFor(team, inj), inj, pos);
  const d = L.d;
  const ssOf = (id: string) => docs.get(id)?.totals;

  const seasonMain = (id: string): [number | null, string] => {
    const k = GOF[pos(id) ?? ''], ss = ssOf(id);
    return k === 'QB' ? [Math.round(per(ss, 'py')), 'yd'] : k === 'RB' ? [Math.round(per(ss, 'ry')), 'yd'] : k === 'WR' || k === 'TE' ? [Math.round(per(ss, 'cy')), 'yd']
      : k === 'K' || k === 'P' ? [null, ''] : [per(ss, 'tk'), t('nflp.roster.tkUnit')];
  };
  const seasonLine = (id: string) => {
    const ss = ssOf(id);
    if (!ss) return t('nflp.roster.noStats');
    const k = GOF[pos(id) ?? ''], o: string[] = [];
    const n = (f: string, key: string) => (ss[f] ? t(`nflp.roster.${key}`, { count: ss[f] }) : '');
    const big = (x: number | undefined) => (x || 0).toLocaleString('en-US');
    if (k === 'QB') o.push(t('nflp.roster.cmpOf', { a: ss.pc || 0, b: ss.pa || 0 }), `${big(ss.py)} yd`, `${ss.ptd || 0} TD`, `${ss.pin || 0} INT`);
    else if (k === 'RB') o.push(n('rn', 'carries'), `${ss.ry || 0} yd`, `${(ss.rtd || 0) + (ss.ctd || 0)} TD`, ss.cr ? t('nflp.roster.receptions', { count: ss.cr }) : '');
    else if (k === 'WR' || k === 'TE') o.push(t('nflp.roster.receptions', { count: ss.cr || 0 }), `${ss.cy || 0} yd`, `${ss.ctd || 0} TD`);
    else if (k === 'K') o.push(t('nflp.roster.fgLine', { a: ss.fgm || 0, b: ss.fga || 0 }), t('nflp.roster.xpLine', { a: ss.xpm || 0, b: ss.xpa || 0 }));
    else if (k === 'P') o.push(t('nflp.roster.punts', { count: ss.pn || 0 }), ss.pn ? t('nflp.roster.puntAvg', { x: ((ss.pyd || 0) / ss.pn).toFixed(1) }) : '');
    else o.push(t('nflp.roster.tackles', { count: ss.tk || 0 }), n('sk', 'sacks'), n('it', 'ints'), n('pd', 'pds'));
    return `${o.filter(Boolean).join(' · ')} · ${t('nflp.gamesN', { count: ss.gp || 0 })}`;
  };

  const row = (id: string, k: Grp, i: number, mx: number) => {
    const [val, unit] = seasonMain(id);
    const p = roster.get(id);
    const doubt = L.doubt.get(id);
    return (
      <Pressable key={id} onPress={() => nav.player(id)} accessibilityRole="button" style={[s.nfr, { borderTopColor: v.border2 }]}>
        <Face name={name(id)} photo={p?.photo} size={38} />
        <View style={s.tx}>
          <View style={s.nameRow}>
            <Text style={[s.txB, { color: v.t1 }]}>{name(id)}</Text>
            {i < L.n[k] ? <Dpt label={t('nflp.roster.starter')} kind="on" /> : <Dpt label={`${Math.floor(i / L.n[k]) + 1}.º`} />}
            {!!doubt && <Dpt label={injText(doubt).label} kind="q" />}
          </View>
          <Text numberOfLines={1} style={[s.txSmall, { color: v.t3 }]}>{`${p?.number != null ? `#${p.number} · ` : ''}${pos(id) ?? ''}`}</Text>
          <Text style={[s.em, { color: v.t2 }]}>{seasonLine(id)}</Text>
          {mx > 0 && val != null && (
            <View style={[s.mt, { backgroundColor: v.surface }]}>
              <View style={[s.mtI, { width: `${Math.max(3, (val / mx) * 100)}%`, backgroundColor: color }]} />
            </View>
          )}
        </View>
        {val != null && (
          <Text allowFontScaling={false} style={[s.v, { color: v.t1 }]}>
            {String(val)}
            <Text style={[s.vI, { color: v.t3 }]}>{` ${unit}`}</Text>
          </Text>
        )}
      </Pressable>
    );
  };
  const group = (k: Grp) => {
    const l = d[k].slice(0, GROUP_LIMIT[k] ?? 4);
    if (!l.length) return null;
    const mx = Math.max(...l.map(id => seasonMain(id)[0] || 0), 1);
    return (
      <React.Fragment key={k}>
        <GroupHead label={t(`nflp.grp.${k}`)} />
        {l.map((id, i) => row(id, k, i, mx))}
      </React.Fragment>
    );
  };
  const unit = (ks: Grp[]) => GRPS.filter(k => ks.includes(k)).map(group);
  const subOf = (id: string, fallback?: string) => {
    const p = roster.get(id);
    const x = [posName(p?.position), p?.number != null ? `#${p.number}` : ''].filter(Boolean).join(' · ');
    return x || fallback || '—';
  };
  const outRow = (x: InjRow) => {
    const { label, why } = injText(x);
    const txt = x.kind === 'inact' || !why ? why || label : x.kind === 'il' && x.label === 'il' ? why : `${label} · ${why}`;
    const kind = x.inj === false ? 'dec' : x.kind === 'q' ? 'dbt' : null;
    return (
      <Pressable key={x.pid} onPress={() => nav.player(x.pid)} accessibilityRole="button" style={[s.nfr, { borderTopColor: v.border2 }]}>
        <Face name={roster.get(x.pid)?.name ?? x.name} photo={roster.get(x.pid)?.photo} size={38} dim />
        <View style={s.tx}>
          <Text style={[s.txB, { color: v.t1 }]}>{roster.get(x.pid)?.name ?? x.name}</Text>
          <Text numberOfLines={1} style={[s.txSmall, { color: v.t3 }]}>{subOf(x.pid)}</Text>
        </View>
        <View
          style={[
            s.rsn,
            { backgroundColor: kind === 'dec' ? v.surface : kind === 'dbt' ? 'rgba(245,158,11,0.14)' : v.liveDim },
          ]}
        >
          <Text style={[s.rsnText, { color: kind === 'dec' ? v.t3 : kind === 'dbt' ? v.amber : v.live }]}>{txt}</Text>
        </View>
      </Pressable>
    );
  };
  const rep = [...inj.out, ...inj.q];
  const sec = (title: string, sub: string, body: React.ReactNode) => (
    <Pc>
      <Pch up title={title} right={sub} />
      {body}
    </Pc>
  );
  return (
    <>
      {sec(t('nflp.roster.offense'), t('nflp.roster.offenseSub'), unit(OFFG))}
      {sec(t('nflp.roster.defense'), t('nflp.roster.defenseSub'), unit(['DL', 'LB', 'CB', 'S']))}
      {sec(t('nflp.roster.special'), '', unit(['K', 'P']))}
      {sec(
        t('nflp.roster.report', { n: inj.wk ?? '' }),
        rep.length ? t('nflp.roster.inReport', { n: rep.length }) : '',
        rep.length ? rep.map(outRow) : <Text style={[s.nfe0, { color: v.t3 }]}>{t('nflp.roster.noneOut')}</Text>,
      )}
      {inj.il.length > 0 && sec(t('nflp.roster.il'), t('nflp.roster.players', { count: inj.il.length }), inj.il.map(outRow))}
      <Cap>{`${t('nflp.roster.cap')} ${t('nflp.roster.capNext')}`}</Cap>
    </>
  );
}

/** Rótulo de grupo dentro de una tarjeta (`.nfgh`). */
export function GroupHead({ label }: { label: string }) {
  const v = useV2();
  return (
    <View style={[s.nfgh, { backgroundColor: v.surface, borderTopColor: v.border2 }]}>
      <Text style={[s.nfghText, { color: v.t3 }]}>{label}</Text>
    </View>
  );
}

const GN = ['Offense', 'Defense', 'Special Teams', 'Injured Reserve Or O', 'Practice Squad'] as const;

/** «Plantel completo»: los grupos del proveedor con edad, años en la liga y número. */
export function FullRoster({ roster }: { roster: NflRosterPlayer[] }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useNflNav();
  const posName = usePosName();
  const all = roster.filter(p => p.group);
  return (
    <>
      <SLine>{t('nflp.roster.fullLine', { n: all.length })}</SLine>
      {GN.map((g, gi) => {
        const l = all.filter(p => p.group === g).sort((a, b) => (a.position || '').localeCompare(b.position || '') || (a.number ?? 99) - (b.number ?? 99));
        if (!l.length) return null;
        return (
          <Pc key={g}>
            <Pch pos title={t(`nflp.roster.gn${gi}`)} right={String(l.length)}>
              <Hc>{t('nflp.roster.age')}</Hc>
              <Hc>{t('nflp.roster.exp')}</Hc>
              <Hc>#</Hc>
            </Pch>
            {l.map(p => (
              <Pressable key={p.id} onPress={() => nav.player(p.id)} accessibilityRole="button" style={[s.prow, { borderTopColor: v.border2 }]}>
                <Face name={p.name} photo={p.photo} size={34} />
                <View style={s.tx}>
                  <Text numberOfLines={1} style={[s.prowB, { color: v.t1 }]}>{p.name}</Text>
                  <Text numberOfLines={1} style={[s.txSmall, { color: v.t3 }]}>{posName(p.position)}</Text>
                </View>
                <Text allowFontScaling={false} style={[s.c, { color: v.t2 }]}>{p.age ?? '—'}</Text>
                <Text allowFontScaling={false} style={[s.c, { color: v.t2 }]}>{p.experience == null ? t('nflp.roster.rookie') : p.experience}</Text>
                <Text allowFontScaling={false} style={[s.c, { color: v.t1, fontWeight: '800' }]}>{p.number ?? '—'}</Text>
              </Pressable>
            ))}
          </Pc>
        );
      })}
      <Cap>{t('nflp.roster.olCap')}</Cap>
    </>
  );
}

const s = StyleSheet.create({
  nfr: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 14, borderTopWidth: 1 },
  tx: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  txB: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  txSmall: { fontSize: 11, lineHeight: lh(11) },
  em: { fontSize: 11.5, fontWeight: '500', lineHeight: 11.5 * 1.35, marginTop: 2 },
  mt: { height: 4, borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  mtI: { height: '100%', borderRadius: 2 },
  v: { ...scoreFont(17, '800'), lineHeight: lh(17), minWidth: 44, textAlign: 'right' },
  vI: { fontFamily: undefined, fontSize: 9.5, fontWeight: '700' },
  nfgh: { paddingTop: 7, paddingBottom: 6, paddingHorizontal: 14, borderTopWidth: 1 },
  nfghText: { fontSize: 10, fontWeight: '700', lineHeight: lh(10), letterSpacing: 0.7, textTransform: 'uppercase' },
  rsn: { borderRadius: 8, paddingVertical: 3, paddingHorizontal: 8, maxWidth: '56%' },
  rsnText: { fontSize: 10.5, fontWeight: '700', lineHeight: 10.5 * 1.25, textAlign: 'right' },
  nfe0: { fontSize: 12, lineHeight: lh(12), paddingVertical: 10, paddingHorizontal: 14 },
  prow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, paddingHorizontal: 14, borderTopWidth: 1 },
  prowB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  c: { width: 34, textAlign: 'right', fontSize: 12.5, lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
});
