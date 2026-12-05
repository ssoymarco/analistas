// Pestaña «Sesiones» del Gran Premio (`gpSes` del prototipo): una pastilla por
// sesión y la tabla que le toca.
//   Carrera: Resultado, Flujo (solo si hay datos vuelta por vuelta), Parrilla,
//   V. rápidas y Pits. Sprint: Resultado y Parrilla.
//   Clasificación: los tres tramos con los eliminados de cada uno.
//   Prácticas: mejor vuelta de cada piloto.
// Si la sesión aún no se corre, la fecha y la cuenta regresiva. En vivo, los
// renglones que van llegando con la misma tabla (el prototipo aún no tiene la
// vista en vivo).
import React, { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { Blk } from '../../../../ui/v2/Blk';
import type { F1ResultRow, F1SessionDoc } from '../../../../services/f1/types';
import { mixColor } from '../../../match/resumen/calc';
import type { GpCtx, SesSub } from '../ctx';
import { gapOf, lastDone, nextSession, out, ptsOf, rowsOf, startOf, stt } from '../model';
import { Card, Cap, Dv, Tk, Wait } from '../pieces/Atoms';
import { Flow } from '../pieces/Flow';
import { Switch } from '../../../avisos/parts';
import { useF1Bells } from '../../home/useF1Bells';

export function SesPane({ c }: { c: GpCtx }) {
  const v = useV2();
  const { gp, now, t } = c;
  const bells = useF1Bells();
  // Como el prototipo: al abrir, la tira de sesiones se recorre hasta la elegida.
  const pillsRef = useRef<ScrollView>(null);
  const pillsDone = useRef(false);
  const s0 = gp.s.find(x => x.k === c.ses) ?? lastDone(gp.s, now) ?? nextSession(gp.s, now) ?? gp.s[0];
  if (!s0) return null;
  const st = stt(s0, now);
  const rows = rowsOf(s0);
  const isRace = s0.k === 'race' || s0.k === 'spr';

  let body: React.ReactNode;
  if (!rows.length || st === 'sched') {
    const sched = st === 'sched';
    body = (
      <Wait
        big={st === 'live' ? '🔴' : sched ? '🕐' : '📭'}
        title={st === 'live' ? t('f1g.onTrack') : sched ? `${c.dowl(s0.d)} ${c.dm(s0.d)} · ${c.hm(s0.d)}` : t('f1g.noResults')}
        cdTo={sched ? startOf(s0) : undefined}
        body={sched ? t(s0.k === 'race' ? 'f1g.waitRace' : s0.k === 'q' || s0.k === 'sq' ? 'f1g.waitQ' : 'f1g.waitFp') : undefined}
      >
        {sched && (
          <View style={[s.swr, { borderTopColor: v.border2 }]}>
            <View style={s.swrTx}>
              <Text style={[s.swrB, { color: v.t1 }]}>{t('av5.sesWarn')}</Text>
              <Text style={[s.swrS, { color: v.t3 }]}>{t('av5.sesWarnDesc')}</Text>
            </View>
            <Switch on={bells.gset(gp).has(s0.k)} onPress={() => c.toast(bells.toggleSession(gp, s0.k))} label={t('av5.sesWarnA11y')} />
          </View>
        )}
      </Wait>
    );
  } else if (isRace) {
    const subs = ([
      ['res', t('f1g.subRes')], ['flow', t('f1g.subFlow')], ['grid', t('f1g.subGrid')], ['fast', t('f1g.subFast')], ['pits', t('f1g.subPits')],
    ] as Array<[SesSub, string]>).filter(([k]) => (s0.k === 'race' ? k !== 'flow' || !!c.flow : k === 'res' || k === 'grid'));
    const sub = subs.some(x => x[0] === c.sub) ? c.sub : 'res';
    body = (
      <>
        <View style={[s.tseg, { backgroundColor: v.surface }]} accessibilityRole="tablist">
          {subs.map(([k, l]) => {
            const on = k === sub;
            return (
              <Pressable
                key={k}
                onPress={() => c.setSub(k)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[s.tsegBtn, on && { backgroundColor: v.card, boxShadow: '0px 1px 3px rgba(0,0,0,0.14)' }]}
              >
                <Text numberOfLines={1} style={[s.tsegText, { color: on ? v.t1 : v.t3 }]}>{l}</Text>
              </Pressable>
            );
          })}
        </View>
        {sub === 'pits' ? <Pits c={c} s={s0} /> : sub === 'flow' && c.flow ? <Flow c={c} f={c.flow} race={s0} />
          : sub === 'grid' ? <Grid c={c} s={s0} /> : sub === 'fast' ? <Fast c={c} s={s0} /> : <Race c={c} s={s0} />}
      </>
    );
  } else if (s0.k === 'q' || s0.k === 'sq') body = <Quali c={c} s={s0} />;
  else body = <Practice c={c} s={s0} />;

  return (
    <>
      <ScrollView ref={pillsRef} horizontal showsHorizontalScrollIndicator={false} style={s.pills} contentContainerStyle={s.pillsIn}>
        {gp.s.map(x => {
          const on = x === s0;
          const live = stt(x, now) === 'live';
          return (
            <Pressable
              key={x.k}
              onPress={() => c.setSes(x.k)}
              onLayout={on ? e => {
                if (pillsDone.current) return;
                pillsDone.current = true;
                pillsRef.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 40), animated: false });
              } : undefined}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[s.pill, { backgroundColor: on ? v.brand : v.surface, borderColor: on ? v.brand : v.border }]}
            >
              <Text style={[s.pillText, { color: on ? v.onBrand : v.t2 }]}>{t(`f1g.ss_${x.k}`)}</Text>
              {live && (
                <View style={[s.pillB, { backgroundColor: on ? 'rgba(0,0,0,0.18)' : v.liveDim }]}>
                  <Text style={[s.pillBText, { color: on ? v.onBrand : v.live }]}>●</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
      <Text style={[s.sline, { color: v.t3 }]}>
        {t(`f1g.s_${s0.k}`)} · {c.dowl(s0.d)} {c.dm(s0.d)}, {c.hm(s0.d)}
        {st === 'done' && isRace && rows.length ? ` · ${t('f1g.laps', { n: s0.R?.[0]?.l ?? '' })}` : ''}
      </Text>
      {body}
    </>
  );
}

const isMe = (c: GpCtx, d: string, team: string | null) => c.fd.includes(d) || (!!team && c.ft.includes(team));

/** Nombre del piloto y, abajo, la rayita y la escudería con lo que siga. */
function DrvCell({ c, d, team, extra }: { c: GpCtx; d: string; team: string | null; extra?: React.ReactNode }) {
  const v = useV2();
  return (
    <View style={s.tx}>
      <Text numberOfLines={1} style={[s.txB, { color: v.t1 }]}>{c.book.driver(d).n}</Text>
      <View style={s.txSmall}>
        <Tk color={c.book.color(team)} />
        <Text numberOfLines={1} style={[s.txSmallText, { color: v.t3 }]}>
          {c.book.team(team)?.n ?? '—'}
          {extra}
        </Text>
      </View>
    </View>
  );
}

function Race({ c, s: x }: { c: GpCtx; s: F1SessionDoc }) {
  const v = useV2();
  const { t } = c;
  const R = x.R ?? [];
  const lapWord = (one: boolean) => t(one ? 'f1g.lap1' : 'f1g.lapN');
  return (
    <Card>
      {R.map((r, i) => {
        const o = out(r);
        const mv = !o && r.g ? r.g - r.p : 0;
        const p = ptsOf(x.k, r);
        return (
          <Pressable
            key={r.d}
            onPress={() => c.openDriver(r.d)}
            accessibilityRole="button"
            style={[s.rr, i > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }, isMe(c, r.d, r.t) && { backgroundColor: v.emeraldDim }]}
          >
            <Text style={[s.ps, { color: i < 3 ? '#d97706' : v.t2 }]}>{o ? '–' : r.p}</Text>
            <Dv driver={c.book.driver(r.d)} color={c.book.color(r.t)} size={40} />
            <DrvCell
              c={c}
              d={r.d}
              team={r.t}
              extra={
                <>
                  {` · ${t('f1g.started', { pos: r.g ? c.ord(r.g) : t('f1g.pitLane') })}`}
                  {!!mv && <Text style={[s.mv, { color: mv > 0 ? v.emerald : v.live }]}>{` ${mv > 0 ? '▲' : '▼'}${Math.abs(mv)}`}</Text>}
                </>
              }
            />
            <View style={s.tm2}>
              <Text style={[s.tm2B, { color: o ? v.t3 : v.t1 }]}>
                {o ? (r.o === 'DNF' ? t('f1g.dnf') : r.o === 'DNS' ? t('f1g.dns') : r.o) : gapOf(R, r, lapWord)}
              </Text>
              <Text style={[s.tm2Small, { color: v.t3 }]}>
                {o ? t('f1g.lapAt', { lap: r.l ?? 0 }) : r.pit != null ? t(r.pit === 1 ? 'f1g.stop1' : 'f1g.stopN', { n: r.pit }) : ''}
              </Text>
            </View>
            <Text style={[s.pp, { color: v.emerald }]}>{p ? `+${p}` : ''}</Text>
          </Pressable>
        );
      })}
    </Card>
  );
}

function Grid({ c, s: x }: { c: GpCtx; s: F1SessionDoc }) {
  const v = useV2();
  const { t, book } = c;
  const grid = x.grid ?? [];
  if (!grid.length) return <NoteBox strong={t('f1g.noGridB')} body={t('f1g.noGrid')} />;
  const pairs: Array<typeof grid> = [];
  for (let i = 0; i < grid.length; i += 2) pairs.push(grid.slice(i, i + 2));
  return (
    <Blk title={t('f1g.gridTitle')}>
      <View style={s.grd}>
        {pairs.map((pr, i) => (
          <View key={i} style={s.grdRow}>
            {pr.map(g => {
              const dr = book.driver(g.d);
              return (
                <Pressable
                  key={g.d}
                  onPress={() => c.openDriver(g.d)}
                  accessibilityRole="button"
                  style={[
                    s.gs,
                    { borderTopColor: book.color(g.t), backgroundColor: v.surface },
                    g.p % 2 === 0 && { transform: [{ translateY: 22 }] },
                    c.fd.includes(g.d) && { boxShadow: `inset 0px 0px 0px 1.5px ${v.emerald}` },
                  ]}
                >
                  <Text style={[s.gsN, { color: v.t3 }]}>{g.p}</Text>
                  <Dv driver={dr} color={book.color(g.t)} size={36} />
                  <View style={{ minWidth: 0, flexShrink: 1 }}>
                    <Text numberOfLines={1} style={[s.gsB, { color: v.t1 }]}>
                      {dr.a}
                      {dr.num != null && <Text style={[s.gsI, { color: v.t3 }]}>{`  ${dr.num}`}</Text>}
                    </Text>
                    <Text numberOfLines={1} style={[s.gsSmall, { color: v.t3 }]}>{g.tm || '—'}</Text>
                  </View>
                </Pressable>
              );
            })}
            {pr.length === 1 && <View style={{ flex: 1 }} />}
          </View>
        ))}
      </View>
      <Cap style={{ marginTop: 26 }}>{t('f1g.gridCap')}</Cap>
    </Blk>
  );
}

function Fast({ c, s: x }: { c: GpCtx; s: F1SessionDoc }) {
  const v = useV2();
  const { t } = c;
  const fast = x.fast ?? [];
  if (!fast.length) return <NoteBox strong={t('f1g.noFastB')} body={t('f1g.noFast')} />;
  return (
    <Card>
      {fast.map((f, i) => {
        const r = (x.R ?? []).find(y => y.d === f.d);
        const team = r?.t ?? c.book.driver(f.d).t;
        return (
          <Pressable
            key={f.d}
            onPress={() => c.openDriver(f.d)}
            accessibilityRole="button"
            style={[s.rr, i > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }, isMe(c, f.d, team) && { backgroundColor: v.emeraldDim }]}
          >
            <Text style={[s.ps, { color: i < 3 ? '#d97706' : v.t2 }]}>{f.p}</Text>
            <Dv driver={c.book.driver(f.d)} color={c.book.color(team)} size={40} />
            <DrvCell c={c} d={f.d} team={team} extra={` · ${t('f1g.lapAt', { lap: f.lap ?? '' })}`} />
            <View style={s.tm2}>
              <Text style={[s.tm2B, { color: v.t1 }]}>{f.tm || '—'}</Text>
              <Text style={[s.tm2Small, { color: v.t3 }]}>{f.sp ? `${f.sp.toFixed(1)} km/h` : ''}</Text>
            </View>
          </Pressable>
        );
      })}
    </Card>
  );
}

function Pits({ c, s: x }: { c: GpCtx; s: F1SessionDoc }) {
  const v = useV2();
  const { t, book } = c;
  const pits = x.pits ?? [];
  if (!pits.length) return <NoteBox strong={t('f1g.noPitsB')} body={t(x.k === 'race' ? 'f1g.noPitsRace' : 'f1g.noPits')} />;
  const R = x.R ?? [];
  const laps = x.laps || R[0]?.l || 1;
  const by: Record<string, typeof pits> = {};
  pits.forEach(p => { (by[p.d] = by[p.d] ?? []).push(p); });
  const fast = pits.filter(p => /^\d+\.\d+$/.test(p.tm || '')).sort((a, b) => Number(a.tm) - Number(b.tm)).slice(0, 5);
  return (
    <>
      <Blk title={t('f1g.stratTitle')}>
        <View style={s.stgx}>
          {['1', String(Math.round(laps / 2)), String(laps)].map((l, i) => <Text key={i} style={[s.stgxText, { color: v.t3 }]}>{l}</Text>)}
        </View>
        {R.map(r => {
          const ps = (by[r.d] ?? []).slice().sort((a, b) => a.lap - b.lap);
          const done = r.l || 0;
          const col = book.color(r.t);
          const segs: Array<{ a: number; b: number; n: number }> = [];
          let prev = 0;
          [...ps.map(p => p.lap), done].forEach((l, n) => { if (l > prev) segs.push({ a: prev, b: l, n }); prev = l; });
          return (
            <View key={r.d} style={s.stg}>
              <Text style={[s.stgB, { color: isMe(c, r.d, r.t) ? v.emerald : v.t1 }]}>{book.driver(r.d).a}</Text>
              <View style={[s.bar2, { backgroundColor: v.surface }]}>
                {segs.map(g => (
                  <View
                    key={g.a}
                    style={[s.seg, { left: `${(g.a / laps) * 100}%`, width: `${((g.b - g.a) / laps) * 100}%`, backgroundColor: mixColor(col, g.n % 2 ? 42 : 78, v.card) }]}
                  >
                    <Text allowFontScaling={false} style={s.segText}>{g.b - g.a}</Text>
                  </View>
                ))}
                {ps.map(p => <View key={`u${p.n}`} style={[s.stop, { left: `${(p.lap / laps) * 100}%`, backgroundColor: v.card }]} />)}
              </View>
            </View>
          );
        })}
        <Cap>{t('f1g.stratCap')}</Cap>
      </Blk>
      <Blk title={t('f1g.fastPitsTitle')}>
        {fast.map((p, n) => (
          <View key={`${p.d}${p.n}`} style={[s.kv, n > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }, n === 0 && { paddingTop: 0 }]}>
            <View style={s.kvL}>
              <Text numberOfLines={1} style={[s.kvText, { color: v.t3, flexShrink: 1 }]}>{`${n + 1}. ${book.driver(p.d).n} `}</Text>
              <Text style={[s.kvSmall, { color: v.t3 }]}>{`· ${t('f1g.lapAt', { lap: p.lap })}`}</Text>
            </View>
            <Text style={[s.kvText, s.kvB, { color: v.t1 }]}>{`${p.tm} s`}</Text>
          </View>
        ))}
        <Cap>{t('f1g.fastPitsCap')}</Cap>
      </Blk>
    </>
  );
}

function Quali({ c, s: x }: { c: GpCtx; s: F1SessionDoc }) {
  const v = useV2();
  const { t, book } = c;
  const Q = x.Q ?? [];
  const lab = x.k === 'sq' ? 'SQ' : 'Q';
  const cols = ['q1', 'q2', 'q3'] as const;
  const best = cols.map(k => Q.map(r => r[k]).filter((z): z is string => !!z).sort()[0]);
  let cut = 0;
  const out2: React.ReactNode[] = [];
  Q.forEach((r, n) => {
    const seg = r.q3 ? 3 : r.q2 ? 2 : 1;
    if (n && seg !== cut) {
      out2.push(
        <View key={`cut${seg}`} style={[s.qcut, { backgroundColor: v.surface, borderTopColor: v.border2 }]}>
          <Text style={[s.qcutText, { color: v.t3 }]}>{t('f1g.qOut', { seg: `${lab}${seg}` })}</Text>
        </View>,
      );
    }
    cut = seg;
    out2.push(
      <Pressable
        key={r.d}
        onPress={() => c.openDriver(r.d)}
        accessibilityRole="button"
        style={[s.rr, s.rrQ, { borderTopWidth: 1, borderTopColor: v.border2 }, isMe(c, r.d, r.t) && { backgroundColor: v.emeraldDim }]}
      >
        <Text style={[s.ps, { color: v.t2 }]}>{r.p}</Text>
        <View style={[s.tx, s.qName]}>
          <Tk color={book.color(r.t)} />
          <Text numberOfLines={1} style={[s.qNameText, { color: v.t1 }]}>{book.driver(r.d).s}</Text>
        </View>
        {cols.map((k, i) => {
          const val = r[k];
          const isBest = !!val && val === best[i];
          const fin = i + 1 === seg;
          return (
            <Text key={k} style={[s.qt2, { color: isBest ? v.emerald : fin ? v.t1 : v.t3, fontWeight: fin ? '800' : '600' }]}>{val || '—'}</Text>
          );
        })}
      </Pressable>,
    );
  });
  return (
    <>
      <Card>
        <View style={s.qh}>
          <View style={{ flex: 1 }} />
          {[1, 2, 3].map(i => <Text key={i} style={[s.qt2, { color: v.t3 }]}>{`${lab}${i}`}</Text>)}
        </View>
        {out2}
      </Card>
      <Cap style={{ marginTop: 0, paddingHorizontal: 4 }}>{t('f1g.qCap')}</Cap>
    </>
  );
}

function Practice({ c, s: x }: { c: GpCtx; s: F1SessionDoc }) {
  const v = useV2();
  const { t } = c;
  const R = x.R ?? [];
  return (
    <Card>
      {R.map((r: F1ResultRow, i) => (
        <Pressable
          key={r.d}
          onPress={() => c.openDriver(r.d)}
          accessibilityRole="button"
          style={[s.rr, i > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }, isMe(c, r.d, r.t) && { backgroundColor: v.emeraldDim }]}
        >
          <Text style={[s.ps, { color: i < 3 ? '#d97706' : v.t2 }]}>{r.p}</Text>
          <Dv driver={c.book.driver(r.d)} color={c.book.color(r.t)} size={40} />
          <DrvCell c={c} d={r.d} team={r.t} extra={r.l ? ` · ${t('f1g.laps', { n: r.l })}` : ''} />
          <View style={s.tm2}>
            <Text style={[s.tm2B, { color: v.t1 }]}>{r.tm || t('f1g.noTime')}</Text>
            <Text style={[s.tm2Small, { color: v.t3 }]}>{r.p === 1 ? '' : r.gap || ''}</Text>
          </View>
        </Pressable>
      ))}
    </Card>
  );
}

function NoteBox({ strong, body }: { strong: string; body: string }) {
  const v = useV2();
  return (
    <View style={[s.note, { backgroundColor: v.surface, borderColor: v.border }]}>
      <Text style={[s.noteText, { color: v.t3 }]}>
        <Text style={{ color: v.t2, fontWeight: '700' }}>{strong} </Text>
        {body}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  // `.wait .swr` con `.swr.big`: «Avisarme de esta sesión».
  swr: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, marginTop: 8, paddingTop: 11 },
  swrTx: { flex: 1, minWidth: 0 },
  swrB: { fontSize: 15, fontWeight: '800', lineHeight: lh(15) },
  swrS: { fontSize: 11.5, lineHeight: 15.525 },
  pills: { marginHorizontal: -2, flexGrow: 0 },
  pillsIn: { gap: 8, paddingBottom: 2 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1 },
  pillText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  pillB: { paddingVertical: 1, paddingHorizontal: 6, borderRadius: 8 },
  pillBText: { fontSize: 11, fontWeight: '700', lineHeight: lh(11) },
  sline: { fontSize: 12, lineHeight: lh(12), paddingHorizontal: 2 },

  tseg: { flexDirection: 'row', gap: 3, padding: 3, borderRadius: 12 },
  tsegBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 9 },
  tsegText: { fontSize: 12, fontWeight: '700', lineHeight: lh(12) },

  rr: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 9, paddingHorizontal: 12 },
  rrQ: { paddingHorizontal: 10, gap: 6 },
  ps: { width: 18, textAlign: 'center', fontSize: 13, fontWeight: '800', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  tx: { flex: 1, minWidth: 0 },
  txB: { fontSize: 15, fontWeight: '700', lineHeight: lh(15) },
  txSmall: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  txSmallText: { fontSize: 12, lineHeight: lh(12), flexShrink: 1 },
  mv: { fontSize: 10, fontWeight: '800' },
  tm2: { alignItems: 'flex-end' },
  tm2B: { fontSize: 14, fontWeight: '700', lineHeight: lh(14), fontVariant: ['tabular-nums'] },
  tm2Small: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(14), fontVariant: ['tabular-nums'] },
  pp: { width: 26, textAlign: 'right', fontSize: 12, fontWeight: '800', lineHeight: lh(12), fontVariant: ['tabular-nums'] },

  qName: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  qNameText: { fontSize: 13, fontWeight: '700', lineHeight: lh(13), flexShrink: 1 },
  qt2: { width: 62, textAlign: 'right', fontSize: 11.5, lineHeight: lh(11.5), fontVariant: ['tabular-nums'] },
  qh: { flexDirection: 'row', gap: 6, paddingTop: 9, paddingHorizontal: 10, paddingBottom: 6 },
  qcut: { paddingVertical: 5, paddingHorizontal: 12, borderTopWidth: 1 },
  qcutText: { fontSize: 9.5, fontWeight: '800', lineHeight: lh(9.5), letterSpacing: 0.67, textTransform: 'uppercase' },

  grd: { paddingTop: 4, paddingHorizontal: 6 },
  grdRow: { flexDirection: 'row', gap: 14 },
  gs: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 8, paddingHorizontal: 8, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderTopWidth: 3, marginBottom: 10 },
  gsN: { width: 20, textAlign: 'center', fontSize: 16, fontWeight: '900', lineHeight: lh(16), fontVariant: ['tabular-nums'] },
  gsB: { fontSize: 14, fontWeight: '800', lineHeight: lh(14), letterSpacing: 0.28 },
  gsI: { fontSize: 10, fontWeight: '700' },
  gsSmall: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(14), fontVariant: ['tabular-nums'] },

  stgx: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: 40, marginBottom: 4 },
  stgxText: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5) },
  stg: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
  stgB: { width: 32, fontSize: 11, fontWeight: '800', lineHeight: lh(11) },
  bar2: { flex: 1, height: 16, borderRadius: 4, overflow: 'hidden' },
  seg: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  segText: { fontSize: 9.5, fontWeight: '800', lineHeight: 12, color: '#fff', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3 },
  stop: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1 },

  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8 },
  kvText: { fontSize: 13, lineHeight: lh(13) },
  kvL: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1, minWidth: 0 },
  kvSmall: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), marginLeft: 7 },
  kvB: { fontWeight: '600', textAlign: 'right' },

  note: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 11 },
  noteText: { fontSize: 11.5, lineHeight: lh(11.5) },
});
