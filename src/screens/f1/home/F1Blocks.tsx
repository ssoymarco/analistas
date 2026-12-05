// Bloques del inicio de Motor, iguales a los del prototipo: «Lo que está en
// juego» (`stakes`), el campeonato con Pilotos / Constructores (`champBlock`),
// «Tus pilotos y escuderías» (`mine`), «El año pasado aquí» (`lastYear`) y los
// otros Grandes Premios (`otherGP`).
import React from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import type { F1GpDoc, F1GpRow, F1SeasonDoc } from '../../../services/f1/types';
import {
  currentGP, gpState, lastDone, out, raceOf, rounds, rowsOf, split, startMs, stt,
  type F1Ses, type Tbl, type TblD, type TblT,
} from './f1Model';
import { gpRange, ord, sesShort } from './f1Labels';
import { Chev, Dv, SLabel, TeamLogo, Tk, alpha } from './F1Bits';
import { Countdown } from './F1Hero';

// ── Lo que está en juego ────────────────────────────────────────────────────

export function F1Stakes({ sd, tb }: { sd: F1SeasonDoc; tb: Tbl }) {
  const v = useV2();
  const { t } = useTranslation();
  if (!tb.left || tb.d.length < 2 || tb.t.length < 2) return null;
  const dn = (e: { id: string }) => sd.drivers[e.id]?.s ?? '?';
  const tn = (e: { id: string }) => sd.teams[e.id]?.n ?? '?';

  const part = <E extends TblD | TblT>(rows: E[], left: number, name: (e: E) => string, isD: boolean) => {
    const sp = split(rows, left);
    const row = (e: E, fight: boolean) => {
      const team = isD ? (e as TblD).t : e.id;
      return (
        <View key={e.id} style={s.fr}>
          <Text style={[s.frPs, { color: v.t3 }]}>{ord(e.pos, t)}</Text>
          <Tk sd={sd} team={team} />
          <Text numberOfLines={1} style={[s.frNm, { color: fight ? v.t1 : v.t2 }]}>
            {name(e)}
            {isD && <Text style={[s.frSm, { color: v.t3 }]}>{` \u2009${sd.teams[(e as TblD).t ?? '']?.n ?? '—'}`}</Text>}
          </Text>
          <Text style={[s.frPts, { color: fight ? v.t1 : v.t2 }]}>{e.pts}</Text>
          {fight ? (
            <Text style={[s.frDf, { color: v.t3 }]}>
              {e === sp.fight[0] ? t('f1h.stakes.pts') : e.pts === sp.fight[0].pts ? '=' : `−${sp.fight[0].pts - e.pts}`}
            </Text>
          ) : (
            <View style={[s.lkt, { backgroundColor: e.pos === 1 ? alpha('#f59e0b', 0.2) : v.surface }]}>
              <Text style={[s.lktT, { color: e.pos === 1 ? '#d97706' : v.t3 }]}>
                {t(e.pos === 1 ? 'f1h.stakes.champion' : 'f1h.stakes.secured')}
              </Text>
            </View>
          )}
        </View>
      );
    };
    const f = sp.fight;
    const label = !f.length ? '' : f[0].pos === 1 ? t('f1h.stakes.fightTitle')
      : f.length === 2 ? t('f1h.stakes.fightPos', { p: ord(f[0].pos, t) })
        : t('f1h.stakes.fightRange', { a: ord(f[0].pos, t), b: ord(f[f.length - 1].pos, t) });
    return (
      <>
        {sp.locked.map(e => row(e, false))}
        {!!f.length && <Text style={[s.k, s.fk, { color: v.emerald }]}>{label}</Text>}
        {f.map(e => row(e, true))}
      </>
    );
  };

  const d = tb.d;
  const tt = tb.t;
  const lead = d[0].pts - d[1].pts;
  const leadT = tt[0].pts - tt[1].pts;
  const dDone = lead > tb.left;
  const tDone = leadT > tb.leftT;
  const B = ({ children }: { children: string }) => <Text style={[s.pB, { color: v.t1 }]}>{children}</Text>;

  return (
    <View style={[s.blk, { backgroundColor: v.card }]}>
      <Text style={[s.h3, { color: v.t3 }]}>
        {t('f1h.stakes.title', { left: t(tb.races === 1 ? 'f1h.stakes.oneRace' : 'f1h.stakes.races', { n: tb.races }) })}
      </Text>
      <View style={s.stk}>
        <View style={s.it}>
          <Text style={[s.k, { color: v.t3 }]}>{t('f1h.drivers')}</Text>
          <Text style={[s.p, { color: v.t2 }]}>
            {dDone ? (
              <><B>{t('f1h.stakes.champD', { a: dn(d[0]) })}</B>{t('f1h.stakes.champDr', { lead, b: dn(d[1]), left: tb.left })}</>
            ) : (
              <><B>{t('f1h.stakes.openD')}</B>{t('f1h.stakes.openDr', { left: tb.left })}</>
            )}
          </Text>
          {part(d, tb.left, dn, true)}
        </View>
        <View style={[s.it, s.it2, { borderTopColor: v.border2 }]}>
          <Text style={[s.k, { color: v.t3 }]}>{t('f1h.constructors')}</Text>
          <Text style={[s.p, { color: v.t2 }]}>
            {tDone ? (
              <><B>{t('f1h.stakes.champT', { a: tn(tt[0]) })}</B>{t('f1h.stakes.champTr', { lead: leadT, left: tb.leftT })}</>
            ) : (
              <><B>{t('f1h.stakes.openT')}</B>{t('f1h.stakes.openTr', { left: tb.leftT })}</>
            )}
          </Text>
          {part(tt, tb.leftT, tn, false)}
        </View>
      </View>
    </View>
  );
}

// ── Campeonato ──────────────────────────────────────────────────────────────

/** Pilotos | Constructores (`.tseg`). */
export function F1Seg({ isD, onChange, labels }: { isD: boolean; onChange: (d: boolean) => void; labels: [string, string] }) {
  const v = useV2();
  return (
    <View style={[s.tseg, { backgroundColor: v.surface }]}>
      {[true, false].map(d => {
        const on = d === isD;
        return (
          <Pressable
            key={String(d)}
            onPress={() => onChange(d)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[s.tsegB, on && { backgroundColor: v.card }]}
          >
            <Text style={[s.tsegT, { color: on ? v.t1 : v.t3 }]}>{labels[d ? 0 : 1]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function F1ChampRows({ sd, tb, isD, rows, follows, onDriver, onTeam }: {
  sd: F1SeasonDoc;
  tb: Tbl;
  isD: boolean;
  rows: Array<TblD | TblT>;
  follows: { drivers: string[]; teams: string[] };
  onDriver: (id: string) => void;
  onTeam: (id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const all = isD ? tb.d : tb.t;
  const top = all[0];
  const left = isD ? tb.left : tb.leftT;
  const done = !!all[1] && top.pts - all[1].pts > left;
  return (
    <>
      {rows.map(e => {
        const me = isD ? follows.drivers.includes(e.id) : follows.teams.includes(e.id);
        const wins = e.wins;
        return (
          <Pressable
            key={e.id}
            onPress={() => (isD ? onDriver(e.id) : onTeam(e.id))}
            accessibilityRole="button"
            style={({ pressed }) => [s.chr, { borderTopColor: v.border2 }, me && { backgroundColor: v.emeraldDim }, pressed && { opacity: 0.7 }]}
          >
            <Text style={[s.chrPs, { color: e.pos === 1 ? '#f59e0b' : v.t3 }]}>{e.pos}</Text>
            {isD ? <Dv sd={sd} id={e.id} team={(e as TblD).t} size={44} /> : <TeamLogo sd={sd} id={e.id} box={30} size={28} />}
            <View style={s.tx}>
              <Text numberOfLines={1} style={[s.chrB, { color: v.t1 }]}>
                {(isD ? sd.drivers[e.id]?.n : sd.teams[e.id]?.n) ?? '?'}{e.pos === 1 && done ? ' 🏆' : ''}
              </Text>
              <View style={s.smRow}>
                {isD && <Tk sd={sd} team={(e as TblD).t} />}
                <Text numberOfLines={1} style={[s.sm, { color: v.t3 }]}>
                  {isD
                    ? `${sd.teams[(e as TblD).t ?? '']?.n ?? '—'}${wins ? ` · ${t(wins === 1 ? 'f1h.winsOne' : 'f1h.wins', { n: wins })}` : ''}`
                    : tb.d.filter(x => x.t === e.id).slice(0, 2).map(x => sd.drivers[x.id]?.s ?? '').join(' · ')}
                </Text>
              </View>
            </View>
            <Text style={[s.chrPts, { color: v.t1 }]}>{e.pts}</Text>
            <Text style={[s.chrDf, { color: v.t3 }]}>{e.pos === 1 ? '' : `−${top.pts - e.pts}`}</Text>
          </Pressable>
        );
      })}
    </>
  );
}

export function F1ChampHead() {
  const v = useV2();
  return (
    <View style={s.chh}>
      <Text style={[s.chhT, s.chh1, { color: v.t3 }]} />
      <Text style={[s.chhT, s.chh2, { color: v.t3 }]}>PTS</Text>
      <Text style={[s.chhT, s.chh3, { color: v.t3 }]}>DIF</Text>
    </View>
  );
}

export function F1ChampBlock({ sd, tb, isD, setD, follows, onDriver, onTeam, onMore }: {
  sd: F1SeasonDoc;
  tb: Tbl;
  isD: boolean;
  setD: (d: boolean) => void;
  follows: { drivers: string[]; teams: string[] };
  onDriver: (id: string) => void;
  onTeam: (id: string) => void;
  onMore: () => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  return (
    <View style={[s.pc, { backgroundColor: v.card, borderColor: v.border }]}>
      <View style={s.pcp}>
        <F1Seg isD={isD} onChange={setD} labels={[t('f1h.drivers'), t('f1h.constructors')]} />
      </View>
      <F1ChampHead />
      <F1ChampRows sd={sd} tb={tb} isD={isD} rows={(isD ? tb.d : tb.t).slice(0, 5)} follows={follows} onDriver={onDriver} onTeam={onTeam} />
      <More text={t('f1h.champ.more')} onPress={onMore} />
    </View>
  );
}

function More({ text, onPress }: { text: string; onPress: () => void }) {
  const v = useV2();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.more, { borderTopColor: v.border2 }, pressed && { opacity: 0.7 }]}>
      <Text style={[s.moreT, { color: v.accent }]}>{text}</Text>
    </Pressable>
  );
}

// ── Tus pilotos y escuderías ────────────────────────────────────────────────

export function F1Mine({ sd, tb, row, doc, now, follows, onDriver, onTeam, onPick, labelTop }: {
  sd: F1SeasonDoc;
  tb: Tbl;
  row: F1GpRow;
  doc: F1GpDoc | null | undefined;
  now: number;
  follows: { drivers: string[]; teams: string[] };
  onDriver: (id: string) => void;
  onTeam: (id: string) => void;
  onPick: () => void;
  /** Margen de la etiqueta: 6 debajo de las sesiones (que dejan 8), 4 debajo de un bloque. */
  labelTop?: number;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const g = { s: (doc?.s ?? row.s) as F1Ses[] };
  const ld = lastDone(g, now);
  const lab = ld ? sesShort(ld.k, t) : '';
  const ldRows = ld ? rowsOf(ld) : [];
  const none = !follows.drivers.length && !follows.teams.length;
  let first = true;
  const border = () => { const b = !first; first = false; return b ? { borderTopWidth: 1, borderTopColor: v.border2 } : null; };

  return (
    <>
      <SLabel top={labelTop}>{t('f1h.mine.title')}</SLabel>
      <View style={[s.pc, { backgroundColor: v.card, borderColor: v.border }]}>
        {none && (
          <View style={s.idle}>
            <Text style={[s.idleB, { color: v.t1 }]}>{t('f1h.mine.noneT')}</Text>
            <Text style={[s.idleT, { color: v.t3 }]}>{t('f1h.mine.noneB')}</Text>
          </View>
        )}
        {follows.drivers.filter(id => sd.drivers[id]).map(id => {
          const e = tb.d.find(x => x.id === id);
          const r = ldRows.find(x => x.d === id);
          return (
            <Pressable key={`d${id}`} onPress={() => onDriver(id)} accessibilityRole="button" style={[s.my, border()]}>
              <Dv sd={sd} id={id} team={e?.t ?? sd.drivers[id]?.t} size={44} />
              <View style={s.tx}>
                <Text numberOfLines={1} style={[s.myB, { color: v.t1 }]}>{sd.drivers[id].n}</Text>
                <View style={s.smRow}>
                  {e?.t != null && <Tk sd={sd} team={e.t} />}
                  <Text numberOfLines={1} style={[s.sm, { color: v.t3 }]}>
                    {e ? t('f1h.mine.champLine', { team: sd.teams[e.t ?? '']?.n ?? '—', pos: ord(e.pos, t), pts: e.pts }) : t('f1h.mine.champLine', { team: '—', pos: '—', pts: 0 })}
                  </Text>
                </View>
              </View>
              {ld && (
                <View style={s.rs}>
                  <Text style={[s.rsB, { color: v.t1 }]}>{r ? (out(r) ? (r.o === 'DNS' ? 'NS' : 'AB') : ord(r.p, t)) : '—'}</Text>
                  <Text style={[s.rsS, { color: v.t3 }]}>{lab}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
        {follows.teams.filter(id => sd.teams[id]).map(id => {
          const e = tb.t.find(x => x.id === id);
          const rs = ldRows.filter(x => x.t === id).map(x => (out(x) ? 'AB' : ord(x.p, t)));
          return (
            <Pressable key={`t${id}`} onPress={() => onTeam(id)} accessibilityRole="button" style={[s.my, border()]}>
              <TeamLogo sd={sd} id={id} box={34} size={30} />
              <View style={s.tx}>
                <Text numberOfLines={1} style={[s.myB, { color: v.t1 }]}>{sd.teams[id].n}</Text>
                <Text numberOfLines={1} style={[s.sm, { color: v.t3 }]}>
                  {t('f1h.mine.teamLine', { pos: e ? ord(e.pos, t) : '—', pts: e?.pts ?? 0 })}
                </Text>
              </View>
              {rs.length > 0 && (
                <View style={s.rs}>
                  <Text style={[s.rsB, { color: v.t1 }]}>{rs.join(t('f1h.and'))}</Text>
                  <Text style={[s.rsS, { color: v.t3 }]}>{lab}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
        <More text={t('f1h.mine.add')} onPress={onPick} />
      </View>
    </>
  );
}

// ── El año pasado aquí ─────────────────────────────────────────────────────

export function F1LastYear({ sd, doc }: { sd: F1SeasonDoc; doc: F1GpDoc | null | undefined }) {
  const v = useV2();
  const { t } = useTranslation();
  const p = doc?.prev;
  if (!p) return null;
  const rec = doc?.C?.rec;
  const name = (id: string) => sd.drivers[id]?.n ?? doc?.hd?.[id]?.n ?? '?';
  const kv = (l: string, b: string, last: boolean) => (
    <View key={l} style={[s.kv, last && { paddingBottom: 0 }]}>
      <Text style={[s.kvS, { color: v.t3 }]}>{l}</Text>
      <Text numberOfLines={1} style={[s.kvB, { color: v.t1 }]}>{b}</Text>
    </View>
  );
  const rows: Array<[string, string]> = p.pod.map((id, n) => [ord(n + 1, t), name(id)] as [string, string]);
  if (p.pole) rows.push([t('f1h.last.pole'), `${name(p.pole.d)} · ${p.pole.time ?? ''}`]);
  if (rec) rows.push([t('f1h.last.record'), `${rec.time} · ${rec.driver} (${rec.year})`]);
  return (
    <View style={[s.blk, { backgroundColor: v.card }]}>
      <Text style={[s.h3, { color: v.t3 }]}>{t('f1h.last.title', { y: p.y })}</Text>
      {rows.map(([l, b]) => kv(l, b, false))}
    </View>
  );
}

// ── Otros Grandes Premios ──────────────────────────────────────────────────

export function F1OtherGp({ sd, row, now, onGp }: { sd: F1SeasonDoc; row: F1GpRow; now: number; onGp: (id: string) => void }) {
  const v = useV2();
  const { t } = useTranslation();
  const rs = rounds(sd);
  const i = rs.findIndex(x => x.id === row.id);
  const cur = currentGP(sd, now);
  const st = gpState(sd, row, now);
  const card = (o: F1GpRow, lab: string) => {
    const race = raceOf(o);
    const w = race && o.win && stt(race, now) === 'done' ? o.win : null;
    return (
      <React.Fragment key={lab}>
        <SLabel>{lab}</SLabel>
        <View style={[s.pc, { backgroundColor: v.card, borderColor: v.border }]}>
          <Pressable onPress={() => onGp(o.id)} accessibilityRole="button" style={({ pressed }) => [s.ogp, pressed && { opacity: 0.7 }]}>
            <RNText style={s.ogpF}>{o.fl}</RNText>
            <View style={s.tx}>
              <Text numberOfLines={1} style={[s.myB, { color: v.t1 }]}>{o.n}</Text>
              <Text numberOfLines={1} style={[s.sm, { color: v.t3 }]}>{t('f1h.other.roundRange', { r: o.r, range: gpRange(o, t) })}</Text>
            </View>
            <View style={s.ogpRt}>
              {w ? (
                <>
                  <Dv sd={sd} id={w.d} team={w.t} size={28} />
                  <Text style={[s.ogpRtT, { color: v.t2 }]}>{t('f1h.other.won', { n: sd.drivers[w.d]?.s ?? '?' })}</Text>
                </>
              ) : (
                <Countdown to={startMs(o.s[0])} style={[s.ogpCd, { color: v.emerald }]} />
              )}
              <Chev />
            </View>
          </Pressable>
        </View>
      </React.Fragment>
    );
  };
  const out: React.ReactNode[] = [];
  if (st !== 'done' && i > 0) out.push(card(rs[i - 1], t('f1h.other.prev')));
  if (st === 'done' && rs[i + 1]) out.push(card(rs[i + 1], t('f1h.other.next')));
  if (row.id !== cur.id && Math.abs(rs.indexOf(cur) - i) > 1) out.push(card(cur, t('f1h.other.week')));
  return <>{out}</>;
}

export const f1s = StyleSheet.create({
  blk: { marginHorizontal: 16, marginBottom: 10, borderRadius: 14, padding: 14 },
  h3: { fontSize: 11, fontWeight: '700', lineHeight: lh(11), letterSpacing: 0.77, textTransform: 'uppercase', marginBottom: 10 },
  pc: { marginHorizontal: 16, marginBottom: 10, borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
});

const s = StyleSheet.create({
  ...f1s,
  stk: { gap: 12 },
  it: { gap: 8 },
  it2: { paddingTop: 12, borderTopWidth: 1 },
  k: { fontSize: 10, fontWeight: '800', lineHeight: lh(10), letterSpacing: 0.8, textTransform: 'uppercase' },
  fk: { marginTop: 4 },
  p: { fontSize: 13.5, lineHeight: 18.9 },
  pB: { fontWeight: '800' },
  fr: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  frPs: { width: 22, fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  frNm: { flex: 1, minWidth: 0, fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  frSm: { fontSize: 11, fontWeight: '600' },
  frPts: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  frDf: { width: 74, textAlign: 'right', fontSize: 12, fontWeight: '600', lineHeight: lh(12), fontVariant: ['tabular-nums'] },
  lkt: { minWidth: 74, paddingVertical: 2, paddingHorizontal: 6, borderRadius: 5, alignItems: 'center' },
  lktT: { fontSize: 8.5, fontWeight: '800', lineHeight: lh(8.5), letterSpacing: 0.51 },
  tseg: { flexDirection: 'row', padding: 3, borderRadius: 12, gap: 3 },
  tsegB: { flex: 1, alignItems: 'center', padding: 8, borderRadius: 9 },
  tsegT: { fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  pcp: { paddingTop: 12, paddingHorizontal: 14, paddingBottom: 10 },
  chh: { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingBottom: 6 },
  chhT: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5), letterSpacing: 0.475 },
  chh1: { flex: 1 },
  chh2: { minWidth: 38, textAlign: 'right' },
  chh3: { width: 40, textAlign: 'right' },
  chr: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 14, borderTopWidth: 1 },
  chrPs: { width: 16, textAlign: 'center', fontSize: 13, fontWeight: '800', lineHeight: lh(13) },
  tx: { flex: 1, minWidth: 0 },
  chrB: { fontSize: 15, fontWeight: '700', lineHeight: lh(15) },
  smRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sm: { flexShrink: 1, fontSize: 12, lineHeight: lh(12) },
  chrPts: { minWidth: 38, textAlign: 'right', fontSize: 15, fontWeight: '900', lineHeight: lh(15), fontVariant: ['tabular-nums'] },
  chrDf: { width: 40, textAlign: 'right', fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5), fontVariant: ['tabular-nums'] },
  more: { paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: 1, alignItems: 'center' },
  moreT: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  idle: { paddingVertical: 16, paddingHorizontal: 14, alignItems: 'center' },
  idleB: { fontSize: 14, fontWeight: '700', lineHeight: lh(12.5), marginBottom: 3, textAlign: 'center' },
  idleT: { fontSize: 12.5, lineHeight: lh(12.5), textAlign: 'center' },
  my: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14 },
  myB: { fontSize: 15, fontWeight: '700', lineHeight: lh(15) },
  rs: { alignItems: 'flex-end', flexShrink: 0 },
  rsB: { fontSize: 17, fontWeight: '900', lineHeight: 18.7, fontVariant: ['tabular-nums'] },
  rsS: { fontSize: 10, fontWeight: '600', lineHeight: lh(10) },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingBottom: 8 },
  kvS: { fontSize: 13, lineHeight: lh(13) },
  kvB: { flexShrink: 1, fontSize: 13, fontWeight: '600', lineHeight: lh(13), textAlign: 'right' },
  ogp: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  ogpF: { fontSize: 26, lineHeight: 26 },
  ogpRt: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ogpRtT: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  ogpCd: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), letterSpacing: 0.78, fontVariant: ['tabular-nums'], marginTop: 2 },
});
