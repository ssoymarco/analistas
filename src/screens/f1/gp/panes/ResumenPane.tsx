// Pestaña «Resumen» (terminado) o «Previa» del Gran Premio (`gpResumen` del
// prototipo).
//   Terminado: flujo de la carrera (si hay datos vuelta por vuelta), cuatro
//   datos de la carrera, tus pilotos y escuderías, predicciones y «Ver
//   resultados completos».
//   Previa: sesiones, lo que está en juego (solo el Gran Premio de la semana),
//   predicciones, cómo llegan, tus pilotos y escuderías y el año pasado aquí.
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../../ui/Text';
import { lh, useV2 } from '../../../../theme/v2';
import { Blk, Kv } from '../../../../ui/v2/Blk';
import { TeamLogo } from '../../../../ui/v2/TeamLogo';
import type { F1SessionDoc } from '../../../../services/f1/types';
import type { GpCtx } from '../ctx';
import {
  bestOf, hasRes, km, lastDone, nextSession, out, parseLines, ptsOf, questions, raceOf, rowsOf, stt, type TEntry,
} from '../model';
import { Card, Cta, Dv, More, Slabel, Tk } from '../pieces/Atoms';
import { Flow } from '../pieces/Flow';
import { F1Polls } from '../pieces/F1Polls';

export function ResumenPane({ c }: { c: GpCtx }) {
  const { gp, st, now, t } = c;
  const race = raceOf(gp.s);
  const qs = useMemo(
    () => questions(c.season, gp, c.book, c.fd, now, [t('f1g.pollOther'), t('f1g.pollOtherSub')], [[t('f1g.pollYes'), t('f1g.pollYesSub')], [t('f1g.pollNo'), t('f1g.pollNoSub')]]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [c.season, gp, c.book, c.fd.join(','), Math.floor(now / 60e3), t],
  );
  if (st === 'done' && race?.R?.length) {
    return (
      <>
        {!!c.flow && <Flow c={c} f={c.flow} race={race} compact />}
        <RaceFacts c={c} race={race} />
        <Mine c={c} />
        <F1Polls c={c} qs={qs} />
        <Cta label={t('f1g.seeResults')} onPress={() => c.goTab('ses')} />
      </>
    );
  }
  return (
    <>
      <Sessions c={c} />
      {c.isCurrent && <Stakes c={c} />}
      <F1Polls c={c} qs={qs} />
      <Form c={c} />
      <Mine c={c} />
      <LastYear c={c} />
    </>
  );
}

// ── Sesiones ─────────────────────────────────────────────────────────────

function tzLabel(t: GpCtx['t']): string {
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* sin zona */ }
  const key = tz.split('/').pop() || '';
  return t(`f1g.tz.${key}`, { defaultValue: key.replace(/_/g, ' ') });
}

function Sessions({ c }: { c: GpCtx }) {
  const v = useV2();
  const { gp, now, t, book } = c;
  const nx = nextSession(gp.s, now);
  let pd = -1;
  return (
    <View style={[s.sec, { backgroundColor: v.card }]}>
      <View style={[s.secH, { backgroundColor: v.surface, borderBottomColor: v.border }]}>
        <Text allowFontScaling={false} style={s.secFl}>🗓️</Text>
        <Text style={[s.secT, { color: v.t2 }]}>{t('f1g.sessions')}</Text>
        <View style={{ flex: 1 }} />
        <Text style={[s.secSmall, { color: v.t3 }]}>{t('f1g.yourTime', { tz: tzLabel(t) })}</Text>
      </View>
      {gp.s.map((x, i) => {
        const day = new Date(x.d).getDate();
        const rep = day === pd;
        pd = day;
        return <SesRow key={x.k} c={c} s={x} rep={rep} next={x === nx && c.isCurrent} last={i === gp.s.length - 1} book={book} />;
      })}
    </View>
  );
}

function SesRow({ c, s: x, rep, next, last }: { c: GpCtx; s: F1SessionDoc; rep: boolean; next: boolean; last: boolean; book: GpCtx['book'] }) {
  const v = useV2();
  const { t, now, gp, book } = c;
  const st = stt(x, now);
  const main = x.k === 'race';
  const rows = rowsOf(x);
  let sub = '';
  let right: React.ReactNode = null;
  const tp = (label: string) => (
    <View style={[s.tp, { backgroundColor: next ? v.emeraldDim : v.surface }]}>
      <Text style={[s.tpText, { color: next ? v.emerald : v.t2 }]}>{label}</Text>
    </View>
  );
  if (st === 'done' && rows.length) {
    sub = x.k === 'race' || x.k === 'spr'
      ? t('f1g.subRace', { laps: x.R?.[0]?.l ?? '', best: bestOf(x) })
      : x.k === 'q' || x.k === 'sq' ? t('f1g.subPole', { best: bestOf(x) }) : t('f1g.subBest', { best: bestOf(x) });
    right = (
      <View style={s.t3}>
        {rows.slice(0, 3).map((r, i) => (
          <View key={r.d} style={s.t3i}>
            <Tk color={book.color(r.t)} height={12} />
            <Text style={[s.t3Text, { color: i ? v.t2 : v.t1, fontWeight: i ? '700' : '800' }]}>{book.driver(r.d).a}</Text>
          </View>
        ))}
      </View>
    );
  } else if (st === 'done') { sub = t('f1g.subDone'); right = tp(t('f1g.noData')); }
  else if (st === 'live') {
    sub = t('f1g.onTrack');
    right = (
      <View style={s.liveB}>
        <View style={[s.liveDot, { backgroundColor: v.live }]} />
        <Text style={[s.liveText, { color: v.live }]}>{t('f1g.live')}</Text>
      </View>
    );
  } else if (st === 'canc') { sub = t('f1g.subCanc'); right = tp('—'); }
  else {
    sub = main ? t('f1g.subLaps', { laps: gp.C.laps || x.laps || '', km: km(gp.C.dist) })
      : x.k === 'q' ? t('f1g.subQ') : x.k === 'sq' ? t('f1g.subSq') : x.k === 'spr' ? t('f1g.subSpr') : t('f1g.subFp');
    right = tp(c.hm(x.d));
  }
  return (
    <Pressable onPress={() => c.openSession(x.k)} accessibilityRole="button" style={[s.ss, !last && { borderBottomWidth: 1, borderBottomColor: v.border }]}>
      <View style={[s.dd, rep && { opacity: 0.35 }]}>
        <Text style={[s.ddSpan, { color: v.t3 }]}>{c.DOW(x.d)}</Text>
        <Text style={[s.ddB, { color: v.t2 }]}>{new Date(x.d).getDate()}</Text>
      </View>
      <View style={s.mm}>
        <View style={s.mmB}>
          <Text numberOfLines={1} style={[s.mmBText, { color: v.t1, fontWeight: main ? '800' : '700' }]}>{t(`f1g.s_${x.k}`)}</Text>
          {next && (
            <View style={[s.sig, { backgroundColor: v.emeraldDim }]}>
              <Text style={[s.sigText, { color: v.emerald }]}>{t('f1g.nextTag')}</Text>
            </View>
          )}
        </View>
        <Text numberOfLines={1} style={[s.mmSmall, { color: v.t3 }]}>{sub}</Text>
      </View>
      {right}
    </Pressable>
  );
}

// ── Lo que está en juego ─────────────────────────────────────────────────

function split(rows: TEntry[], left: number) {
  const lim = Math.min(rows.length - 1, 10);
  let i = 0;
  while (i < lim && rows[i].pts - rows[i + 1].pts > left) i++;
  if (i >= lim) return { locked: rows.slice(0, 3), fight: [] as TEntry[] };
  let j = i + 1;
  while (j + 1 < rows.length && rows[j].pts - rows[j + 1].pts <= left && j - i < 3) j++;
  return { locked: rows.slice(0, i), fight: rows.slice(i, j + 1) };
}

function Stakes({ c }: { c: GpCtx }) {
  const v = useV2();
  const { table: tb, t, book } = c;
  if (!tb.left || tb.d.length < 2 || tb.t.length < 2) return null;
  const fightLabel = (f: TEntry[]) => f[0].pos === 1 ? t('f1g.fightTitle')
    : f.length === 2 ? t('f1g.fightFor', { pos: c.ord(f[0].pos) }) : t('f1g.fightFrom', { a: c.ord(f[0].pos), b: c.ord(f[f.length - 1].pos) });
  const part = (rows: TEntry[], left: number, name: (e: TEntry) => string, sub: boolean) => {
    const sp = split(rows, left);
    const row = (e: TEntry, f: boolean) => (
      <View key={e.id} style={s.fr}>
        <Text style={[s.frPs, { color: v.t3 }]}>{c.ord(e.pos)}</Text>
        <Tk color={book.color(sub ? e.t : e.id)} />
        <Text numberOfLines={1} style={[s.frNm, { color: f ? v.t1 : v.t2 }]}>
          {name(e)}
          {sub && <Text style={[s.frNmSmall, { color: v.t3 }]}>{'  '}{book.team(e.t)?.n ?? '—'}</Text>}
        </Text>
        <Text style={[s.frPts, { color: f ? v.t1 : v.t2 }]}>{e.pts}</Text>
        {f ? (
          <Text style={[s.frDf, { color: v.t3 }]}>
            {e === sp.fight[0] ? t('f1g.pts') : e.pts === sp.fight[0].pts ? '=' : '−' + (sp.fight[0].pts - e.pts)}
          </Text>
        ) : (
          <View style={[s.lkt, e.pos === 1 ? { backgroundColor: 'rgba(245,158,11,0.2)' } : { backgroundColor: v.surface }]}>
            <Text style={[s.lktText, { color: e.pos === 1 ? '#d97706' : v.t3 }]}>{e.pos === 1 ? t('f1g.champion') : t('f1g.secured')}</Text>
          </View>
        )}
      </View>
    );
    return (
      <>
        {sp.locked.map(e => row(e, false))}
        {!!sp.fight.length && <Text style={[s.k, s.fk, { color: v.emerald }]}>{fightLabel(sp.fight)}</Text>}
        {sp.fight.map(e => row(e, true))}
      </>
    );
  };
  const d = tb.d, tt = tb.t;
  const dn = (e: TEntry) => book.driver(e.id).s;
  const tn = (e: TEntry) => book.team(e.id)?.n ?? '—';
  const lead = d[0].pts - d[1].pts, leadT = tt[0].pts - tt[1].pts;
  const dDone = lead > tb.left, tDone = leadT > tb.leftT;
  const P = ({ b, rest }: { b: string; rest: string }) => (
    <Text style={[s.stkP, { color: v.t2 }]}><Text style={[s.stkPb, { color: v.t1 }]}>{b}</Text> {rest}</Text>
  );
  return (
    <Blk title={t('f1g.stakes', { left: tb.races === 1 ? t('f1g.leftOne') : t('f1g.leftN', { n: tb.races }) })}>
      <View style={s.stk}>
        <View style={s.it}>
          <Text style={[s.k, { color: v.t3 }]}>{t('f1g.drivers')}</Text>
          {dDone
            ? <P b={t('f1g.isChamp', { name: dn(d[0]) })} rest={t('f1g.isChampD', { lead, name: dn(d[1]), left: tb.left })} />
            : <P b={t('f1g.open')} rest={t('f1g.openD', { left: tb.left })} />}
          {part(d, tb.left, dn, true)}
        </View>
        <View style={[s.it, s.itNext, { borderTopColor: v.border2 }]}>
          <Text style={[s.k, { color: v.t3 }]}>{t('f1g.constructors')}</Text>
          {tDone
            ? <P b={t('f1g.isChamp', { name: tn(tt[0]) })} rest={t('f1g.isChampT', { lead: leadT, left: tb.leftT })} />
            : <P b={t('f1g.openT')} rest={t('f1g.openTd', { left: tb.leftT })} />}
          {part(tt, tb.leftT, tn, false)}
        </View>
      </View>
    </Blk>
  );
}

// ── Cómo llegan ──────────────────────────────────────────────────────────

const CHIP = { w: '#f59e0b', p: '#10b981', s: '#64748b', x: '#ef4444' };

function Form({ c }: { c: GpCtx }) {
  const v = useV2();
  const { season, gp, table, t, book } = c;
  const past = season.gps.filter(o => !o.x && o.r != null && gp.r != null && o.r < gp.r && season.res?.[o.id]?.race?.length).slice(-5);
  if (!past.length) return null;
  const lines = past.map(o => parseLines(season.res[o.id].race ?? []));
  const chip = (r: ReturnType<typeof parseLines>[number] | undefined, k: number) => {
    const [txt, bg, col, size] = !r ? ['–', v.surface, v.t3, 11] : r.o ? ['AB', CHIP.x, '#fff', 9]
      : [String(r.p), r.p === 1 ? CHIP.w : r.p <= 3 ? CHIP.p : r.p <= 10 ? CHIP.s : v.surface, r.p <= 10 ? '#fff' : v.t3, 11];
    return (
      <View key={k} style={[s.fc, { backgroundColor: bg as string }]}>
        <Text allowFontScaling={false} style={[s.fcText, { color: col as string, fontSize: size as number }]}>{txt}</Text>
      </View>
    );
  };
  return (
    <Blk title={t('f1g.form', { n: past.length })}>
      <View style={s.fmh}>
        <View style={{ flex: 1 }} />
        {past.map(o => <Text key={o.id} allowFontScaling={false} style={s.fmhFlag}>{o.fl}</Text>)}
      </View>
      {table.d.slice(0, 6).map(e => (
        <View key={e.id} style={[s.fm, { borderTopColor: v.border2 }]}>
          <Tk color={book.color(e.t)} />
          <Text numberOfLines={1} style={[s.fmB, { color: v.t1 }]}>{book.driver(e.id).s}</Text>
          <View style={s.fcRow}>{lines.map((ls, k) => chip(ls.find(r => r.d === e.id), k))}</View>
        </View>
      ))}
      <View style={s.lg}>
        {([['w', 'formWin'], ['p', 'formPod'], ['s', 'formPts'], ['x', 'formOut']] as const).map(([k, l]) => (
          <View key={k} style={s.lgI}>
            <View style={[s.lgSq, { backgroundColor: CHIP[k] }]} />
            <Text style={[s.lgText, { color: v.t3 }]}>{t(`f1g.${l}`)}</Text>
          </View>
        ))}
      </View>
    </Blk>
  );
}

// ── Tus pilotos y escuderías ─────────────────────────────────────────────

function Mine({ c }: { c: GpCtx }) {
  const v = useV2();
  const { gp, now, table: tb, t, book, fd, ft } = c;
  const ld = lastDone(gp.s, now);
  const lab = ld ? t(`f1g.ss_${ld.k}`) : '';
  const race = raceOf(gp.s);
  const q = gp.s.find(x => x.k === 'q');
  const raceOk = hasRes(race, now);
  const qOk = hasRes(q, now);
  /** Lo que va bajo el nombre: cómo le fue aquí o su lugar en el campeonato (con la rayita de su escudería). */
  const line = (id: string, e: { t: string | null; pos: number | string; pts: number }): { tk?: string; text: string } => {
    const rr = raceOk ? race!.R!.find(x => x.d === id) : undefined;
    const qr = qOk ? q!.Q!.find(x => x.d === id) : undefined;
    if (rr) {
      return {
        text: t('f1g.mineRace', {
          grid: rr.g ? c.ord(rr.g) : '—',
          res: out(rr) ? t('f1g.mineOut', { lap: rr.l ?? 0 }) : t('f1g.mineFin', { pos: c.ord(rr.p) }),
          pts: ptsOf('race', rr) ? t('f1g.minePts', { n: ptsOf('race', rr) }) : '',
        }),
      };
    }
    if (qr) return { text: t('f1g.mineQ', { pos: c.ord(qr.p) }) };
    return { tk: book.color(e.t), text: `${book.team(e.t)?.n ?? '—'} · ${t('f1g.mineChamp', { pos: typeof e.pos === 'number' ? c.ord(e.pos) : e.pos, pts: e.pts })}` };
  };
  const ldRows = ld ? rowsOf(ld) : [];
  return (
    <>
      <Slabel>{t('f1g.mine')}</Slabel>
      <Card>
        {!fd.length && !ft.length && (
          <View style={s.idle}>
            <Text style={[s.idleB, { color: v.t1 }]}>{t('f1g.mineNoneB')}</Text>
            <Text style={[s.idleT, { color: v.t3 }]}>{t('f1g.mineNone')}</Text>
          </View>
        )}
        {fd.map((id, i) => {
          const e = tb.d.find(x => x.id === id) ?? { pts: 0, pos: '—', t: book.driver(id).t };
          const r = ldRows.find(x => x.d === id);
          const ln = line(id, e);
          return (
            <Pressable key={`d${id}`} onPress={() => c.openDriver(id)} accessibilityRole="button" style={[s.my, i > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }]}>
              <Dv driver={book.driver(id)} color={book.color(e.t)} size={44} />
              <View style={s.tx}>
                <Text numberOfLines={1} style={[s.txB, { color: v.t1 }]}>{book.driver(id).n}</Text>
                <View style={s.txSmallRow}>
                  {!!ln.tk && <Tk color={ln.tk} />}
                  <Text numberOfLines={1} style={[s.txSmall, { color: v.t3 }]}>{ln.text}</Text>
                </View>
              </View>
              {!!ld && (
                <View style={s.rs}>
                  <Text style={[s.rsB, { color: v.t1 }]}>{r ? (out(r) ? (r.o === 'DNS' ? 'NS' : 'AB') : c.ord(r.p)) : '—'}</Text>
                  <Text style={[s.rsSmall, { color: v.t3 }]}>{lab}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
        {ft.map((id, i) => {
          const e = tb.t.find(x => x.id === id);
          const rs = ld ? ldRows.filter(x => x.t === id).map(x => (out(x) ? 'AB' : c.ord(x.p))) : [];
          return (
            <Pressable key={`t${id}`} onPress={() => c.openTeam(id)} accessibilityRole="button" style={[s.my, (fd.length > 0 || i > 0) && { borderTopWidth: 1, borderTopColor: v.border2 }]}>
              <View style={s.myLg}><TeamLogo logo={book.team(id)?.logo ?? undefined} size={30} /></View>
              <View style={s.tx}>
                <Text numberOfLines={1} style={[s.txB, { color: v.t1 }]}>{book.team(id)?.n ?? id}</Text>
                <Text numberOfLines={1} style={[s.txSmall, { color: v.t3 }]}>{e ? t('f1g.mineTeam', { pos: c.ord(e.pos), pts: e.pts }) : ''}</Text>
              </View>
              {!!rs.length && (
                <View style={s.rs}>
                  <Text style={[s.rsB, { color: v.t1 }]}>{rs.join(` ${t('f1g.and')} `)}</Text>
                  <Text style={[s.rsSmall, { color: v.t3 }]}>{lab}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
        <More label={t('f1g.minePick')} onPress={c.openPick} />
      </Card>
    </>
  );
}

// ── El año pasado aquí ───────────────────────────────────────────────────

function LastYear({ c }: { c: GpCtx }) {
  const { gp, t, book } = c;
  if (!gp.prev) return null;
  const p = gp.prev, rec = gp.C.rec;
  return (
    <Blk title={t('f1g.lastYear', { y: p.y })}>
      {p.pod.map((id, n) => <Kv key={id + n} first={n === 0} label={c.ord(n + 1)} value={book.driver(id).n} />)}
      {!!p.pole && <Kv label={t('f1g.pole')} value={`${book.driver(p.pole.d).n} · ${p.pole.time ?? ''}`} />}
      {!!rec && <Kv label={t('f1g.lapRecord')} value={`${rec.time} · ${rec.driver} (${rec.year})`} last />}
    </Blk>
  );
}

// ── Datos de la carrera ──────────────────────────────────────────────────

function RaceFacts({ c, race }: { c: GpCtx; race: F1SessionDoc }) {
  const v = useV2();
  const { t, book } = c;
  const pole = (race.grid ?? [])[0];
  const fl = (race.fast ?? [])[0];
  const pit = (race.pits ?? []).filter(p => /^\d+\.\d+$/.test(p.tm || '')).sort((a, b) => Number(a.tm) - Number(b.tm))[0];
  const cl = (race.R ?? []).filter(r => !out(r) && r.g);
  const up = cl.slice().sort((x, y) => ((y.g ?? 0) - y.p) - ((x.g ?? 0) - x.p))[0];
  const tiles: Array<[string, string, string, string]> = [];
  if (pole) tiles.push(['⏱️', t('f1g.pole'), book.driver(pole.d).s, pole.tm ?? '']);
  if (fl) tiles.push(['⚡', t('f1g.fastLap'), book.driver(fl.d).s, t('f1g.timeLap', { tm: fl.tm ?? '', lap: fl.lap ?? '' })]);
  if (pit) tiles.push(['🔧', t('f1g.fastPit'), book.driver(pit.d).s, t('f1g.pitLap', { tm: pit.tm, lap: pit.lap })]);
  if (up && (up.g ?? 0) > up.p) tiles.push(['📈', t('f1g.mostGained'), book.driver(up.d).s, t('f1g.gained', { n: (up.g ?? 0) - up.p, a: c.ord(up.g ?? 0), b: c.ord(up.p) })]);
  if (!tiles.length) return null;
  const rowsOf2: Array<typeof tiles> = [];
  for (let i = 0; i < tiles.length; i += 2) rowsOf2.push(tiles.slice(i, i + 2));
  return (
    <View style={s.tiles}>
      {rowsOf2.map((r, i) => (
        <View key={i} style={s.tilesRow}>
          {r.map(([ic, lab, who, val]) => (
            <View key={lab} style={[s.tile, { backgroundColor: v.surface, borderColor: v.border }]}>
              <Text numberOfLines={1} style={[s.tileSpan, { color: v.t3 }]}>{ic} {lab}</Text>
              <Text numberOfLines={1} style={[s.tileB, { color: v.t1 }]}>{who}</Text>
              <Text numberOfLines={1} style={[s.tileSmall, { color: v.t3 }]}>{val}</Text>
            </View>
          ))}
          {r.length === 1 && <View style={s.tileGhost} />}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  // Sesiones
  sec: { borderRadius: 12, overflow: 'hidden' },
  secH: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 16, borderBottomWidth: 1 },
  secFl: { fontSize: 15, lineHeight: lh(15) },
  secT: { fontSize: 12, fontWeight: '600', lineHeight: lh(12) },
  secSmall: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), marginRight: 6 },
  ss: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 14 },
  dd: { width: 34, alignItems: 'center' },
  ddSpan: { fontSize: 9.5, fontWeight: '700', lineHeight: lh(9.5), letterSpacing: 0.38 },
  ddB: { fontSize: 16, fontWeight: '800', lineHeight: 18.4 },
  mm: { flex: 1, minWidth: 0 },
  mmB: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mmBText: { fontSize: 14, lineHeight: lh(14), flexShrink: 1 },
  mmSmall: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), marginTop: 1 },
  sig: { paddingVertical: 1, paddingHorizontal: 5, borderRadius: 5 },
  sigText: { fontSize: 8.5, fontWeight: '800', lineHeight: lh(8.5), letterSpacing: 0.6 },
  t3: { flexDirection: 'row', gap: 7 },
  t3i: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  t3Text: { fontSize: 11.5, lineHeight: lh(11.5), fontVariant: ['tabular-nums'] },
  tp: { borderRadius: 8, paddingVertical: 4, paddingHorizontal: 8 },
  tpText: { fontSize: 13, fontWeight: '600', lineHeight: lh(13) },
  liveB: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  liveDot: { width: 5, height: 5, borderRadius: 3 },
  liveText: { fontSize: 9, fontWeight: '800', lineHeight: lh(9), letterSpacing: 0.72 },

  // Lo que está en juego
  stk: { gap: 12 },
  it: { gap: 8 },
  itNext: { paddingTop: 12, borderTopWidth: 1 },
  k: { fontSize: 10, fontWeight: '800', lineHeight: lh(10), letterSpacing: 0.8, textTransform: 'uppercase' },
  fk: { marginTop: 4 },
  stkP: { fontSize: 13.5, lineHeight: 18.9 },
  stkPb: { fontWeight: '800' },
  fr: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  frPs: { width: 22, fontSize: 12, fontWeight: '700', lineHeight: lh(12) },
  frNm: { flex: 1, minWidth: 0, fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  frNmSmall: { fontSize: 11, fontWeight: '600' },
  frPts: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
  frDf: { width: 74, textAlign: 'right', fontSize: 12, fontWeight: '600', lineHeight: lh(12), fontVariant: ['tabular-nums'] },
  lkt: { minWidth: 74, paddingVertical: 2, paddingHorizontal: 6, borderRadius: 5, alignItems: 'center' },
  lktText: { fontSize: 8.5, fontWeight: '800', lineHeight: lh(8.5), letterSpacing: 0.51 },

  // Cómo llegan
  fmh: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  fmhFlag: { width: 26, textAlign: 'center', fontSize: 14, lineHeight: lh(14) },
  fm: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderTopWidth: 1 },
  fmB: { flex: 1, fontSize: 13, fontWeight: '700', lineHeight: lh(13) },
  fcRow: { flexDirection: 'row', gap: 8 },
  fc: { width: 26, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  fcText: { fontWeight: '800', lineHeight: 13, fontVariant: ['tabular-nums'] },
  lg: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  lgI: { flexDirection: 'row', alignItems: 'center' },
  lgSq: { width: 8, height: 8, borderRadius: 2, marginRight: 4 },
  lgText: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(10.5) },

  // Tus pilotos
  idle: { paddingVertical: 16, paddingHorizontal: 14, alignItems: 'center' },
  idleB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14), marginBottom: 3, textAlign: 'center' },
  idleT: { fontSize: 12.5, lineHeight: lh(12.5), textAlign: 'center' },
  my: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14 },
  myLg: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  tx: { flex: 1, minWidth: 0 },
  txB: { fontSize: 15, fontWeight: '700', lineHeight: lh(15) },
  txSmallRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  txSmall: { fontSize: 12, lineHeight: lh(12), flexShrink: 1 },
  rs: { alignItems: 'flex-end' },
  rsB: { fontSize: 17, fontWeight: '900', lineHeight: 18.7, fontVariant: ['tabular-nums'] },
  rsSmall: { fontSize: 10, fontWeight: '600', lineHeight: lh(14) },

  // Datos de la carrera
  tiles: { gap: 8 },
  tilesRow: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 },
  tileGhost: { flex: 1 },
  tileSpan: { fontSize: 10.5, fontWeight: '600', lineHeight: lh(14) },
  tileB: { fontSize: 15, fontWeight: '700', lineHeight: lh(15), marginTop: 2 },
  tileSmall: { fontSize: 11, fontWeight: '600', lineHeight: lh(11), marginTop: 1, fontVariant: ['tabular-nums'] },
});
