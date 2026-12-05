// Pestaña Historial del juego de béisbol (`paneH2H()` de bb.js): entre ellos esta
// temporada (y desde cuándo, con el cara a cara que guarda el servidor), los juegos
// de la temporada, los de temporadas anteriores y los últimos cinco de cada uno.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../../../ui/Text';
import { Blk, Note } from '../../../../ui/v2/Blk';
import { lh, useV2 } from '../../../../theme/v2';
import { scoreFont } from '../../../../theme/fonts';
import type { BbH2HDoc } from '../../../../services/baseball/types';
import { Cap, Pc } from '../../../nfl/match/pieces/Bits';
import type { BbPaneProps } from '../ctx';
import { T, fin, rec, teamAny, teamGames, type BG, type Season } from '../model';
import { Crest, H2Row, TeamGameRow } from '../pieces/Bits';

export interface Meet { ts: number; a: string; h: string; as: number; hs: number; id?: string }

/** Esta temporada (lo más nuevo primero), las anteriores (del cara a cara del servidor) y el total. */
export function meetings(S: Season, g: BG, h2h: BbH2HDoc | null | undefined) {
  const season: Meet[] = S.games
    .filter(x => fin(x) && ((x.a === g.a && x.h === g.h) || (x.a === g.h && x.h === g.a)))
    .map(x => ({ ts: x.ts, a: x.a, h: x.h, as: x.as, hs: x.hs, id: x.id }))
    .reverse();
  const seen = new Set(season.map(x => x.ts));
  const t0 = S.games[0]?.ts ?? 0;
  const old: Meet[] = (h2h?.last ?? [])
    .map(r => r.split(','))
    .map(p => ({ ts: Number(p[0]), a: p[1], h: p[2], as: Number(p[3]), hs: Number(p[4]) }))
    .filter(x => !seen.has(x.ts) && x.ts < t0);
  const all = h2h && h2h.since
    ? { a: h2h.wins[h2h.teams[0] === g.a ? 0 : 1], h: h2h.wins[h2h.teams[0] === g.a ? 1 : 0], y0: h2h.since }
    : null;
  return { season, old, all };
}

export function HistorialPane(p: BbPaneProps) {
  const v = useV2();
  const { t } = useTranslation();
  const { S, g } = p;
  const m = meetings(S, g, p.h2h);
  const A = T(S, g.a), H = T(S, g.h);
  const w = (tid: string) => m.season.filter(x => (x.hs > x.as ? x.h : x.a) === tid).length;
  const side = (tid: string) => (
    <View style={s.s}>
      <Crest team={T(S, tid)} size={34} />
      <Text style={[s.sText, { color: v.t1 }]}>{T(S, tid).s}</Text>
    </View>
  );
  const lastRows = (tid: string) =>
    teamGames(S, tid).filter(x => fin(x) && x.ts <= g.ts && x.id !== g.id).slice(-5).reverse()
      .map((x, i) => <TeamGameRow key={x.id} S={S} g={x} t={tid} first={i === 0} dateShort={p.dateShort} timeOf={p.timeOf} openGame={p.openGame} />);
  return (
    <>
      {(m.season.length > 0 || !!m.all) && (
        <Blk title={t('bbm.betweenIn', { season: S.label })}>
          <View style={s.series}>
            {side(g.a)}
            <Text style={[scoreFont(30, '800'), { color: v.t1 }]}>{w(g.a)} – {w(g.h)}</Text>
            {side(g.h)}
          </View>
          {!!m.all && (
            <View style={[s.at, { borderTopColor: v.border2 }]}>
              <Text style={[s.atT, { color: v.t3 }]}>{t('bbm.since', { y: m.all.y0 })}</Text>
              <View style={s.trk}>
                <View style={{ flex: Math.max(m.all.a, 0.0001), backgroundColor: p.colL }} />
                <View style={{ flex: Math.max(m.all.h, 0.0001), backgroundColor: p.colR }} />
              </View>
              <Text style={[s.atB, { color: v.t1 }]}>{m.all.a} – {m.all.h}</Text>
            </View>
          )}
        </Blk>
      )}
      {m.season.length > 0 && (
        <Blk title={t('bbm.gamesOf', { season: S.label })}>
          {m.season.map((x, i) => <H2Row key={x.id} S={S} {...x} cur={x.id === g.id} first={i === 0} dateLong={p.dateLong} openGame={p.openGame} />)}
        </Blk>
      )}
      {m.old.length > 0 && (
        <Blk title={t('bbm.prevSeasons')}>
          {m.old.map((x, i) => <H2Row key={`${x.ts}${i}`} S={S} {...x} first={i === 0} dateLong={p.dateLong} openGame={p.openGame} teamOf={id => teamAny(S, id)} />)}
        </Blk>
      )}
      {!m.season.length && !m.old.length && (
        p.h2h === undefined ? null : <Note strong={t('bbm.noMeetingsStrong')}>{t('bbm.noMeetingsBody')}</Note>
      )}
      {[A, H].filter(x => !x.as).map(x => (
        <Pc key={x.id} logo={x.noLogo ? undefined : x.logo} title={t('bbm.lastFiveOf', { team: x.s })} sub={rec(S, x.id)}>
          {lastRows(x.id)}
        </Pc>
      ))}
      <Cap>{t('bbm.historyCap')}</Cap>
    </>
  );
}

const s = StyleSheet.create({
  series: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, paddingTop: 4, paddingBottom: 2 },
  s: { alignItems: 'center', gap: 5 },
  sText: { fontSize: 11, fontWeight: '700', lineHeight: 16 },
  at: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
  atT: { fontSize: 11.5, fontWeight: '600', lineHeight: lh(11.5) },
  trk: { flex: 1, flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', gap: 2 },
  atB: { fontSize: 13, fontWeight: '800', lineHeight: lh(13), fontVariant: ['tabular-nums'] },
});
