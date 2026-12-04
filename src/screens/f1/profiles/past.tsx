// Una temporada anterior de Fórmula 1 (prototipo, f1h.js: `league`, `raceSheet`):
// la tabla final (pilotos y constructores), cada Gran Premio con su ganador (al
// tocarlo, la hoja con cómo terminó la carrera) y cada escudería con sus pilotos.
// Los equipos llevan el nombre y el color de esa época; solo los pilotos y las
// escuderías que siguen en la parrilla abren su perfil.
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../ui/Text';
import { lh, useV2 } from '../../../theme/v2';
import { Blk } from '../../../ui/v2/Blk';
import { Cap, Pc } from '../../bk/profiles/parts';
import type { F1HistoryRace, F1HistorySeasonDoc, F1SeasonDoc } from '../../../services/f1/types';
import { Chh, Chr, Dv, Small, TLogo, Tk } from './parts';
import { ord, useF1Nav } from './data';
import { useMine, vpText, type Side } from './champ';
import { F1Sheet } from './Sheet';

const PHOTO = (id: string) => `https://media.api-sports.io/formula-1/drivers/${id}.png`;
const LOGO = (id: string) => `https://media.api-sports.io/formula-1/teams/${id}.png`;

/** Cifras de puntos: enteras, o con su medio punto («395.5»). */
export const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Piezas de una temporada anterior, con lo de hoy para fotos, escudos y perfiles. */
export function useHist(d: F1HistorySeasonDoc, cur: F1SeasonDoc | null | undefined) {
  return useMemo(() => {
    const tcl = (t: string) => d.T[t]?.c || '#64748b';
    const tnm = (t: string) => d.T[t]?.n || '—';
    const logo = (t: string) => (d.T[t]?.logo ? cur?.teams[t]?.logo ?? LOGO(t) : null);
    const photo = (id: string) => (d.D[id]?.img ? cur?.drivers[id]?.img ?? PHOTO(id) : null);
    const av = (id: string, t: string, size?: number) => (
      <Dv img={photo(id)} text={d.D[id]?.a ?? '?'} color={tcl(t)} size={size} />
    );
    const tlg = (t: string) => <TLogo logo={logo(t)} color={tcl(t)} name={tnm(t)} />;
    /** Abren perfil solo los que siguen en la parrilla. */
    const goD = (id: string) => !!cur?.drivers[id];
    const goT = (t: string) => !!cur?.teams[t] && !!d.T[t]?.logo;
    return { tcl, tnm, logo, photo, av, tlg, goD, goT };
  }, [d, cur]);
}

/** Encabezado de la temporada: campeón, constructores y sus victorias (`.f1hs`). */
export function pastStrip(d: F1HistorySeasonDoc, t: (k: string, o?: Record<string, unknown>) => string) {
  const cd = d.RD[0], ct = d.RT[0];
  if (!cd || !ct) return [];
  return [
    { value: d.D[cd.d]?.a ?? '', label: t('f1p.past.champion') },
    { value: d.T[ct.t]?.n ?? '', label: t('f1p.past.constructors') },
    { value: String(cd.w), label: t('f1p.past.champWins', { count: cd.w }) },
  ];
}

// ── Tabla ───────────────────────────────────────────────────────────────────

export function PastTable({ d, cur, side }: { d: F1HistorySeasonDoc; cur: F1SeasonDoc | null | undefined; side: Side }) {
  const { t } = useTranslation();
  const nav = useF1Nav();
  const mine = useMine();
  const h = useHist(d, cur);
  const vp = (w: number, p: number) => vpText(w, p, t);
  const cd = d.RD[0], ct = d.RT[0];
  return (
    <>
      <Pc>
        <Chh cols={[t('f1p.pts'), t('f1p.dif')]} />
        {side === 'd'
          ? d.RD.map((r, n) => {
            const sub = vp(r.w, r.pod);
            return (
              <Chr
                key={r.d}
                first={n === 0}
                pos={n + 1}
                lead={n === 0}
                me={mine.d.has(r.d)}
                who={h.av(r.d, r.t)}
                name={`${d.D[r.d]?.n ?? ''}${n ? '' : ' 🏆'}`}
                sub={<><Tk color={h.tcl(r.t)} /><Small>{`${h.tnm(r.t)}${sub ? ` · ${sub}` : ''}`}</Small></>}
                pts={num(r.pts)}
                df={n ? `−${num(cd.pts - r.pts)}` : ''}
                onPress={h.goD(r.d) ? () => nav.driver(r.d) : undefined}
              />
            );
          })
          : d.RT.map((r, n) => (
            <Chr
              key={r.t}
              first={n === 0}
              pos={n + 1}
              lead={n === 0}
              me={mine.t.has(r.t) && !!d.T[r.t]?.logo}
              who={h.tlg(r.t)}
              name={`${h.tnm(r.t)}${n ? '' : ' 🏆'}`}
              sub={<Small>{vp(r.w, r.pod) || d.RD.filter(x => x.t === r.t).slice(0, 2).map(x => d.D[x.d]?.s ?? '').join(' · ')}</Small>}
              pts={num(r.pts)}
              df={n ? `−${num(ct.pts - r.pts)}` : ''}
              onPress={h.goT(r.t) ? () => nav.team(r.t) : undefined}
            />
          ))}
      </Pc>
      <Cap style={s.capPad}>{t('f1p.past.tableCap', { y: d.y })}</Cap>
    </>
  );
}

// ── Carreras ────────────────────────────────────────────────────────────────

export function PastRaces({ d, cur, months, onRace }: {
  d: F1HistorySeasonDoc; cur: F1SeasonDoc | null | undefined; months: string[]; onRace: (id: string) => void;
}) {
  const v = useV2();
  const { t } = useTranslation();
  const h = useHist(d, cur);
  const fecha = (ts: number) => { const x = new Date(ts * 1000); return `${x.getDate()} ${months[x.getMonth()] ?? ''}`; };
  return (
    <>
      <View style={[s.sec, { backgroundColor: v.card }]}>
        {d.G.map((g, n) => {
          const w = g.R[0];
          return (
            <Pressable
              key={g.id}
              onPress={() => onRace(g.id)}
              accessibilityRole="button"
              style={[s.cr, { borderBottomColor: v.border }]}
            >
              <Text allowFontScaling={false} style={[s.rn, { color: v.t3 }]}>{n + 1}</Text>
              <Text allowFontScaling={false} style={s.f}>{g.fl}</Text>
              <View style={s.tx}>
                <Text numberOfLines={1} style={[s.crB, { color: v.t1 }]}>{g.n}</Text>
                <Text numberOfLines={1} style={[s.small, { color: v.t3 }]}>{`${g.city} · ${fecha(g.ts)}`}</Text>
              </View>
              {!!w && (
                <View style={s.wn}>
                  {h.av(w.d, w.t, 28)}
                  <Text style={[s.wnText, { color: v.t1 }]}>{d.D[w.d]?.s ?? ''}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      <Cap style={s.capPad}>{t('f1p.past.racesCap', { y: d.y })}</Cap>
    </>
  );
}

// ── Escuderías ──────────────────────────────────────────────────────────────

export function PastTeams({ d, cur }: { d: F1HistorySeasonDoc; cur: F1SeasonDoc | null | undefined }) {
  const { t } = useTranslation();
  const nav = useF1Nav();
  const h = useHist(d, cur);
  const corr = useMemo(() => {
    const c: Record<string, number> = {};
    for (const g of d.G) for (const r of g.R) { const k = `${r.t}:${r.d}`; c[k] = (c[k] ?? 0) + 1; }
    return c;
  }, [d]);
  return (
    <>
      {d.RT.map((r, n) => {
        const ds = Object.keys(corr).filter(k => k.split(':')[0] === r.t).map(k => [k.split(':')[1], corr[k]] as [string, number])
          .sort((a, b) => b[1] - a[1]);
        return (
          <Pc key={r.t}>
            <Chr
              first
              f1ht
              pos=""
              who={h.tlg(r.t)}
              name={h.tnm(r.t)}
              nameSize={15}
              sub={<Small>{`${t('f1p.past.ofConstructors', { pos: ord(n + 1, t) })}${r.w ? ` · ${t('f1p.past.wins', { count: r.w })}` : ''}`}</Small>}
              pts={num(r.pts)}
              df={t('f1p.ptsLower')}
              dfAuto
              onPress={h.goT(r.t) ? () => nav.team(r.t) : undefined}
              noPs
            />
            {ds.map(([id, k]) => {
              const x = d.RD.findIndex(z => z.d === id);
              return (
                <Chr
                  key={id}
                  pos=""
                  who={h.av(id, r.t, 30)}
                  name={d.D[id]?.n ?? ''}
                  sub={<Small>{`${t('f1p.past.gps', { count: k })}${x >= 0 ? ` · ${t('f1p.past.ofChamp', { pos: ord(x + 1, t) })}` : ''}`}</Small>}
                  onPress={h.goD(id) ? () => nav.driver(id) : undefined}
                />
              );
            })}
          </Pc>
        );
      })}
      <Cap style={s.capPad}>{t('f1p.past.teamsCap', { y: d.y })}</Cap>
    </>
  );
}

// ── La hoja de una carrera ──────────────────────────────────────────────────

export function RaceSheet({ d, cur, raceId, months, onClose }: {
  d: F1HistorySeasonDoc | null; cur: F1SeasonDoc | null | undefined; raceId: string | null; months: string[]; onClose: () => void;
}) {
  const g = d && raceId ? d.G.find(x => x.id === raceId) ?? null : null;
  return (
    <F1Sheet visible={!!g} title={g && d ? `${g.fl} ${g.full} ${d.y}` : ''} onClose={onClose}>
      {g && d ? <RaceBody d={d} cur={cur} g={g} months={months} /> : <View />}
    </F1Sheet>
  );
}

function RaceBody({ d, cur, g, months }: { d: F1HistorySeasonDoc; cur: F1SeasonDoc | null | undefined; g: F1HistoryRace; months: string[] }) {
  const v = useV2();
  const { t } = useTranslation();
  const h = useHist(d, cur);
  const n = d.G.indexOf(g) + 1;
  const team = (id: string) => g.R.find(r => r.d === id)?.t ?? '';
  const x = new Date(g.ts * 1000);
  const who = (id: string, small?: string | null) => (
    <View style={s.f1hw}>
      {h.av(id, team(id), 22)}
      <Text style={[s.kvB, { color: v.t1 }]}>{d.D[id]?.s ?? ''}</Text>
      {!!small && <Text style={[s.f1hwSmall, { color: v.t3 }]}>{small}</Text>}
    </View>
  );
  const kv = (label: string, value: React.ReactNode, first?: boolean, last?: boolean) => (
    <View style={[s.kv, first ? { paddingTop: 0 } : { borderTopWidth: 1, borderTopColor: v.border2 }, last && { paddingBottom: 0 }]}>
      <Text style={[s.kvSpan, { color: v.t3 }]}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number'
        ? <Text style={[s.kvB, { color: v.t1 }]}>{value}</Text>
        : value}
    </View>
  );
  return (
    <>
      <Blk style={{ marginBottom: 12 }}>
        {kv(t('f1p.past.round'), t('f1p.past.roundOf', { n, of: d.G.length }), true)}
        {kv(t('f1p.past.date'), `${x.getDate()} ${months[x.getMonth()] ?? ''} ${d.y}`)}
        {kv(t('f1p.past.circuit'), g.circ)}
        {!!g.laps && kv(t('f1p.past.laps'), g.laps, false, !g.pole && !g.fast)}
        {!!g.pole && kv(t('f1p.past.pole'), who(g.pole.d), false, !g.fast)}
        {!!g.fast && kv(t('f1p.past.fast'), who(g.fast.d, g.fast.time), false, true)}
      </Blk>
      <View style={s.f1hl}>
        {g.R.map((r, i) => {
          const out = !r.p;
          return (
            <View key={r.d} style={[s.f1hr, i > 0 && { borderTopWidth: 1, borderTopColor: v.border2 }]}>
              <Text allowFontScaling={false} style={[s.f1hrPs, { color: r.p === 1 ? '#f59e0b' : v.t3 }]}>{out ? '—' : r.p}</Text>
              {h.av(r.d, r.t, 30)}
              <View style={s.tx}>
                <Text numberOfLines={1} style={[s.f1hrB, { color: out ? v.t2 : v.t1 }]}>{d.D[r.d]?.n ?? ''}</Text>
                <View style={s.f1hrSmall}>
                  <Tk color={h.tcl(r.t)} />
                  <Text numberOfLines={1} style={[s.f1hrSmallText, { color: v.t3 }]}>
                    {`${h.tnm(r.t)}${r.g ? ` · ${t('f1p.started', { pos: ord(r.g, t) })}` : ''}`}
                  </Text>
                </View>
              </View>
              <Text numberOfLines={1} style={[s.tm, { color: out ? v.t3 : v.t2, fontWeight: out ? '600' : '700' }]}>
                {r.tm || (out ? t('f1p.retired') : '')}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={[s.sheetCap, { color: v.t3 }]}>{t('f1p.past.raceCap', { city: g.city })}</Text>
    </>
  );
}

const s = StyleSheet.create({
  capPad: { paddingHorizontal: 4 },

  sec: { borderRadius: 12, overflow: 'hidden' },
  cr: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 1 },
  rn: { width: 20, fontSize: 12, fontWeight: '800', lineHeight: lh(12), textAlign: 'center' },
  f: { fontSize: 22, lineHeight: 22 },
  tx: { flex: 1, minWidth: 0 },
  crB: { fontSize: 14, fontWeight: '700', lineHeight: lh(14) },
  small: { fontSize: 11, lineHeight: lh(11) },
  wn: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  wnText: { fontSize: 12.5, fontWeight: '700', lineHeight: lh(12.5) },

  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 8 },
  kvSpan: { fontSize: 13, lineHeight: lh(13) },
  kvB: { flexShrink: 1, fontSize: 13, fontWeight: '600', lineHeight: lh(13), textAlign: 'right' },
  f1hw: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  f1hwSmall: { fontSize: 11.5, lineHeight: lh(11.5) },

  f1hl: { marginHorizontal: -4 },
  f1hr: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, paddingHorizontal: 4 },
  f1hrPs: { width: 18, fontSize: 13, fontWeight: '800', lineHeight: lh(13), textAlign: 'center' },
  f1hrB: { fontSize: 13.5, fontWeight: '700', lineHeight: lh(13.5) },
  f1hrSmall: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  f1hrSmallText: { flexShrink: 1, fontSize: 11.5, lineHeight: lh(11.5) },
  tm: { maxWidth: 118, fontSize: 12, lineHeight: lh(12), textAlign: 'right' },
  sheetCap: { fontSize: 11, lineHeight: lh(11), marginTop: 8 },
});
