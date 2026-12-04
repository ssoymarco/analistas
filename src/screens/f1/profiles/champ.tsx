// Pestañas del campeonato de la temporada en curso (prototipo, app.js:
// `champTable`, `leadersBlock`, `matrix`, `evo`): la tabla con sus flechas, los
// líderes, los puntos Gran Premio por Gran Premio y la evolución de los cinco
// primeros.
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { useFavorites, sportFollowIds } from '../../../contexts/FavoritesContext';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Blk } from '../../../ui/v2/Blk';
import { Cap, Pc, SLabel } from '../../bk/profiles/parts';
import { Chh, Chr, Dv, LeaderTile, Small, Split, TLogo, Tk, series } from './parts';
import { leaders, split, teamColor, teamName, useF1Nav, type Prep } from './data';

export type Side = 'd' | 't';

/** Pilotos y escuderías que sigue (para pintarlos de verde, `.me`). */
export function useMine() {
  const { followedSportKeys } = useFavorites();
  return useMemo(() => ({
    d: new Set(sportFollowIds(followedSportKeys, 'f1', 'player')),
    t: new Set(sportFollowIds(followedSportKeys, 'f1', 'team')),
  }), [followedSportKeys]);
}

// «10 V · 17 P»: victorias y podios, sin los que están en cero.
export const vpText = (w: number, p: number, t: (key: string, opts?: Record<string, unknown>) => string) =>
  [w ? t('f1p.vShort', { n: w }) : '', p ? t('f1p.pShort', { n: p }) : ''].filter(Boolean).join(' · ');

// ── Tabla ───────────────────────────────────────────────────────────────────

export function ChampTable({ p, side }: { p: Prep; side: Side }) {
  const { t } = useTranslation();
  const nav = useF1Nav();
  const mine = useMine();
  const { doc } = p;
  const tb = doc.table;
  const rows = side === 'd' ? tb.d : tb.t;
  const done = side === 'd' ? tb.decided : tb.decidedT;
  const top = rows[0];
  return (
    <>
      <Pc>
        <Chh cols={[t('f1p.pts'), t('f1p.dif')]} />
        {side === 'd'
          ? tb.d.map((e, i) => {
            const x = doc.stats.d[e.id];
            const sub = x ? vpText(x.wins, x.pods, t) : '';
            const prev = p.prevD.get(e.id);
            const dr = doc.drivers[e.id];
            return (
              <Chr
                key={e.id}
                first={i === 0}
                pos={e.pos}
                lead={e.pos === 1}
                mv={prev ? prev - e.pos : 0}
                me={mine.d.has(e.id)}
                who={<Dv img={dr?.img} text={dr?.a ?? '?'} color={teamColor(doc, e.t)} />}
                name={`${dr?.n ?? '—'}${e.pos === 1 && done ? ' 🏆' : ''}`}
                sub={<><Tk color={teamColor(doc, e.t)} /><Small>{`${teamName(doc, e.t)}${sub ? ` · ${sub}` : ''}`}</Small></>}
                pts={e.pts}
                df={e.pos === 1 ? '' : `−${top.pts - e.pts}`}
                onPress={() => nav.driver(e.id)}
              />
            );
          })
          : tb.t.map((e, i) => {
            const x = doc.stats.t[e.id];
            const sub = x ? vpText(x.wins, x.pods, t) : '';
            const prev = p.prevT.get(e.id);
            const tm = doc.teams[e.id];
            const sp = split(p, e.id);
            return (
              <Chr
                key={e.id}
                first={i === 0}
                pos={e.pos}
                lead={e.pos === 1}
                mv={prev ? prev - e.pos : 0}
                me={mine.t.has(e.id)}
                who={<TLogo logo={tm?.logo} color={tm?.c} name={tm?.n} />}
                name={`${tm?.n ?? '—'}${e.pos === 1 && done ? ' 🏆' : ''}`}
                sub={<Small>{sub || tb.d.filter(v => v.t === e.id).slice(0, 2).map(v => doc.drivers[v.id]?.s ?? '').join(' · ')}</Small>}
                extra={sp.length ? <Split color={teamColor(doc, e.id)} parts={sp.map(z => z[1])} /> : null}
                pts={e.pts}
                df={e.pos === 1 ? '' : `−${top.pts - e.pts}`}
                onPress={() => nav.team(e.id)}
              />
            );
          })}
      </Pc>
      <Cap style={s.capPad}>{t('f1p.tableCap')}</Cap>
    </>
  );
}

export function Leaders({ p }: { p: Prep }) {
  const { t } = useTranslation();
  const nav = useF1Nav();
  const name = (id: string) => p.doc.drivers[id]?.s ?? '';
  const tiles = ([['wins', '🏆'], ['pods', '🥂'], ['poles', '⏱️'], ['fl', '⚡']] as const)
    .map(([f, ic]) => ({ f, ic, rows: leaders(p, f) }))
    .filter(x => x.rows.length);
  if (!tiles.length) return null;
  const pairs: (typeof tiles)[] = [];
  tiles.forEach((x, i) => { if (i % 2 === 0) pairs.push([]); pairs[pairs.length - 1].push(x); });
  return (
    <>
      <SLabel>{t('f1p.leaders')}</SLabel>
      <View style={s.tiles}>
        {pairs.map((r, i) => (
          <View key={i} style={s.tilesRow}>
            {r.map(x => (
              <LeaderTile
                key={x.f}
                label={`${x.ic} ${t(`f1p.lead.${x.f}`)}`}
                rows={x.rows.map(z => ({ id: z.id, n: z.n, name: name(z.id) }))}
                onPress={nav.driver}
              />
            ))}
            {r.length < 2 && <View style={{ flex: 1 }} />}
          </View>
        ))}
      </View>
    </>
  );
}

// ── Por carrera ─────────────────────────────────────────────────────────────

const W_POS = 30, W_NAME = 70, W_GP = 26.2, W_TOT = 35;

export function Matrix({ p, side }: { p: Prep; side: Side }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useF1Nav();
  const mine = useMine();
  const { doc } = p;
  const rows = side === 'd' ? doc.table.d : doc.table.t;
  const by = side === 'd' ? p.byD : p.byT;
  const mx = useMemo(() => {
    const o: Record<string, number> = {};
    for (const g of p.done) o[g.id] = Math.max(0, ...rows.map(e => by[e.id]?.[g.id] ?? 0));
    return o;
  }, [p, rows, by]);
  const th = [s.th, { color: v.t3, borderBottomColor: v.border }];
  const td = (me: boolean) => [s.td, { borderBottomColor: v.border2 }, me && { backgroundColor: v.emeraldDim }];
  return (
    <>
      <View style={[s.stt, { backgroundColor: v.card }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
          <View>
            <View style={s.tr}>
              <View style={[th, { width: W_POS }]}><Text style={[s.th10, { color: v.t3 }]}>#</Text></View>
              <View style={[th, { width: W_NAME, alignItems: 'flex-start' }]}><Text style={[s.th10, { color: v.t3 }]}>{side === 'd' ? t('f1p.mxDriver') : t('f1p.mxTeam')}</Text></View>
              {p.done.map(g => (
                <View key={g.id} style={[th, { width: W_GP }]}><Text allowFontScaling={false} style={s.th13}>{g.fl}</Text></View>
              ))}
            </View>
            {rows.map(e => {
              const me = side === 'd' ? mine.d.has(e.id) : mine.t.has(e.id);
              const color = side === 'd' ? teamColor(doc, (e as { t?: string | null }).t) : teamColor(doc, e.id);
              const label = side === 'd' ? doc.drivers[e.id]?.a ?? '' : doc.teams[e.id]?.n ?? '';
              return (
                <Pressable key={e.id} style={s.tr} onPress={() => (side === 'd' ? nav.driver(e.id) : nav.team(e.id))} accessibilityRole="button">
                  <View style={[td(me), { width: W_POS }]}>
                    <Text style={[s.tdText, { color: v.t3, fontWeight: '700' }]}>{e.pos}</Text>
                  </View>
                  <View style={[td(me), { width: W_NAME, alignItems: 'flex-start' }]}>
                    <View style={s.tn}>
                      <Tk color={color} />
                      <Text numberOfLines={1} style={[s.tdText, { color: v.t1, fontWeight: '600', flexShrink: 1 }]}>{label}</Text>
                    </View>
                  </View>
                  {p.done.map(g => {
                    const x = by[e.id]?.[g.id];
                    const hi = !!x && x === mx[g.id];
                    return (
                      <View key={g.id} style={[td(me), { width: W_GP }]}>
                        <Text allowFontScaling={false} style={[s.tdText, { color: hi ? v.emerald : v.t2, fontWeight: hi ? '800' : '400' }]}>{x == null ? '' : x || '·'}</Text>
                      </View>
                    );
                  })}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
        <View style={[s.totCol, { backgroundColor: v.card }]}>
          <View style={[th, { width: W_TOT }]}><Text style={[s.th10, { color: v.t3 }]}>{t('f1p.pts')}</Text></View>
          {rows.map(e => {
            const me = side === 'd' ? mine.d.has(e.id) : mine.t.has(e.id);
            return (
              <View key={e.id} style={[td(me), { width: W_TOT, backgroundColor: v.card }]}>
                {me && <View style={[StyleSheet.absoluteFill, { backgroundColor: v.emeraldDim }]} />}
                <Text allowFontScaling={false} style={[s.tdText, { color: v.t1, fontWeight: '900' }]}>{e.pts}</Text>
              </View>
            );
          })}
        </View>
      </View>
      <Cap style={s.capPad}>{t('f1p.mxCap')}</Cap>
    </>
  );
}

// ── Evolución ───────────────────────────────────────────────────────────────

const W = 340, H = 210, L = 30, R = 8, TOP = 10, B = 22;

export function Evo({ p, side }: { p: Prep; side: Side }) {
  const v = useV2();
  const { t } = useTranslation();
  const nav = useF1Nav();
  const { doc } = p;
  const rows = (side === 'd' ? doc.table.d : doc.table.t).slice(0, 5);
  const by = side === 'd' ? p.byD : p.byT;
  const gs = p.done, n = gs.length;
  const col = series(v);
  const ser = useMemo(() => rows.map(e => { let a = 0; return { e, v: gs.map(g => (a += by[e.id]?.[g.id] ?? 0)) }; }), [rows, gs, by]);
  const [w, setW] = useState(W);
  const [at, setAt] = useState<number | null>(null);
  const ref = useRef<View>(null);
  if (!n) return null;
  const max = Math.max(100, Math.ceil(Math.max(...ser.map(z => z.v[n - 1] ?? 0)) / 100) * 100);
  const x = (i: number) => L + (W - L - R) * (n > 1 ? i / (n - 1) : 0);
  const y = (val: number) => TOP + (H - TOP - B) * (1 - val / max);
  const nm = (id: string) => (side === 'd' ? doc.drivers[id]?.s : doc.teams[id]?.n) ?? '';
  const sc = w / W;

  const move = (e: GestureResponderEvent) => {
    const px = e.nativeEvent.locationX / sc;
    let i = 0, bd = 1e9;
    gs.forEach((_, k) => { const d = Math.abs(x(k) - px); if (d < bd) { bd = d; i = k; } });
    setAt(i);
  };
  const g = at != null ? gs[at] : null;
  return (
    <Blk title={t(side === 'd' ? 'f1p.evoTitleD' : 'f1p.evoTitleT')}>
      <View
        ref={ref}
        onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={move}
        onResponderMove={move}
        onResponderRelease={() => setAt(null)}
        onResponderTerminate={() => setAt(null)}
        onResponderTerminationRequest={() => true}
      >
        <Svg width={w} height={(H + 10) * sc} viewBox={`0 0 ${W} ${H + 10}`}>
          {Array.from({ length: max / 100 + 1 }, (_, k) => k * 100).map(val => (
            <React.Fragment key={val}>
              <Line x1={L} x2={W - R} y1={y(val)} y2={y(val)} stroke={v.border} strokeWidth={1} />
              <SvgText x={L - 5} y={y(val) + 3} textAnchor="end" fontSize={9.5} fontFamily="Geist" fill={v.t3}>{String(val)}</SvgText>
            </React.Fragment>
          ))}
          {gs.map((gp, i) => (i === 0 || i === n - 1 || (i + 1) % 5 === 0 ? (
            <SvgText key={gp.id} x={x(i)} y={H - 6} textAnchor="middle" fontSize={9.5} fontFamily="Geist" fill={v.t3}>{String(gp.r ?? '')}</SvgText>
          ) : null))}
          <SvgText x={(L + W - R) / 2} y={H + 8} textAnchor="middle" fontSize={9.5} fontFamily="Geist" fill={v.t3}>{t('f1p.round')}</SvgText>
          {at != null && <Line x1={x(at)} x2={x(at)} y1={TOP} y2={H - B} stroke={v.t3} strokeWidth={1} />}
          {ser.map((z, k) => (
            <Path
              key={z.e.id}
              d={z.v.map((val, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(val).toFixed(1)}`).join('')}
              fill="none"
              stroke={col[k]}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {ser.map((z, k) => (
            <Circle key={z.e.id} cx={x(n - 1)} cy={y(z.v[n - 1])} r={4} fill={col[k]} stroke={v.card} strokeWidth={2} />
          ))}
        </Svg>
        {g != null && at != null && (
          <View
            style={[
              s.tip,
              { backgroundColor: v.elev, borderColor: v.border },
              { left: Math.max(0, Math.min(w - 150, (x(at) / W) * w + (x(at) > W / 2 ? -160 : 10))) },
            ]}
            pointerEvents="none"
          >
            <Text style={[s.tipB, { color: v.t1 }]}>{`${g.fl} ${t('f1p.roundN', { n: g.r ?? '' })} · ${g.n}`}</Text>
            {ser.slice().sort((a, b) => b.v[at] - a.v[at]).map(z => (
              <View key={z.e.id} style={s.tipRow}>
                <View style={[s.tipI, { backgroundColor: col[ser.indexOf(z)] }]} />
                <Text numberOfLines={1} style={[s.tipT, { color: v.t2 }]}>{nm(z.e.id)}</Text>
                <Text style={[s.tipEm, { color: v.t1 }]}>{z.v[at]}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
      <View style={s.evl}>
        {ser.map((z, k) => (
          <Pressable
            key={z.e.id}
            onPress={() => (side === 'd' ? nav.driver(z.e.id) : nav.team(z.e.id))}
            accessibilityRole="button"
            style={s.evlBtn}
          >
            <View style={[s.evlI, { backgroundColor: col[k] }]} />
            <Text numberOfLines={1} style={[s.evlSpan, { color: v.t2 }]}>{nm(z.e.id)}</Text>
            <Text style={[s.evlB, { color: v.t1 }]}>{z.e.pts}</Text>
          </Pressable>
        ))}
      </View>
      <Cap>{t('f1p.evoCap')}</Cap>
    </Blk>
  );
}

const s = StyleSheet.create({
  capPad: { paddingHorizontal: 4 },
  tiles: { gap: 8 },
  tilesRow: { flexDirection: 'row', gap: 8 },

  stt: { flexDirection: 'row', borderRadius: 14, overflow: 'hidden' },
  tr: { flexDirection: 'row' },
  th: { height: 35.3, paddingVertical: 8, paddingHorizontal: 5, borderBottomWidth: 1, alignItems: 'center', justifyContent: 'center' },
  th10: { fontSize: 10, fontWeight: '700', lineHeight: lh(10) },
  th13: { fontSize: 13, lineHeight: lh(13) },
  td: { height: 35.1, paddingVertical: 8, paddingHorizontal: 5, borderBottomWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tdText: { fontSize: 12.5, lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
  tn: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: W_NAME - 10 },
  totCol: { boxShadow: '-6px 0px 6px -6px rgba(0,0,0,0.35)' },

  tip: {
    position: 'absolute', top: 4, width: 150, borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10, gap: 3,
    boxShadow: '0px 8px 24px rgba(0,0,0,0.3)', zIndex: 2,
  },
  tipB: { fontSize: 11, fontWeight: '800', lineHeight: lh(11), marginBottom: 2 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tipI: { width: 10, height: 3, borderRadius: 2 },
  tipT: { flex: 1, fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  tipEm: { fontSize: 11.5, fontWeight: '800', lineHeight: lh(11.5), fontVariant: ['tabular-nums'] },

  evl: { gap: 2, marginTop: 0 },
  evlBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  evlI: { width: 14, height: 3, borderRadius: 2 },
  evlSpan: { flex: 1, fontSize: 12.5, fontWeight: '600', lineHeight: lh(12.5) },
  evlB: { fontSize: 12.5, fontWeight: '800', lineHeight: lh(12.5), fontVariant: ['tabular-nums'] },
});
