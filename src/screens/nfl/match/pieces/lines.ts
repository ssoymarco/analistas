// Frases de las cifras de un jugador, como las escribe el prototipo:
// `lines()` (lo que hizo en el partido, por faceta), `seasonMain()` (su cifra
// principal por partido en la temporada) y `seasonLine()` (su temporada).
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { NflStatGroup } from '../../../../services/nfl/types';
import { GOF, statOf, type Box } from '../model';

export interface Line {
  /** Faceta (los regresos se buscan aparte en Equipos especiales). */
  k: NflStatGroup;
  text: string;
  v: number;
}

/** Totales de la temporada del jugador (la `ss` del prototipo). */
export type Season = Record<string, number> | undefined;

/** Promedio por partido a un decimal (`per()`). */
export const perOf = (ss: Season, f: string) => (ss?.gp ? Math.round(((ss[f] || 0) / ss.gp) * 10) / 10 : 0);
const perInt = (ss: Season, f: string) => Math.round(perOf(ss, f));

/** Cifra principal de la temporada por partido y su unidad (`seasonMain()`): yardas o tacleadas; nada para K y P. */
export function seasonMain(ss: Season, pos: string | null): [number | null, 'yd' | 'tkl' | ''] {
  const k = GOF[pos ?? ''];
  if (k === 'QB') return [perInt(ss, 'py'), 'yd'];
  if (k === 'RB') return [perInt(ss, 'ry'), 'yd'];
  if (k === 'WR' || k === 'TE') return [perInt(ss, 'cy'), 'yd'];
  if (k === 'K' || k === 'P') return [null, ''];
  return [perOf(ss, 'tk'), 'tkl'];
}

export function useLines() {
  const { t } = useTranslation();
  const n = useCallback((key: string, count: number) => t(`nflm.n.${key}`, { count }), [t]);
  const big = useCallback((x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, t('nflm.thousands')), [t]);

  /** Lo que hizo en el partido, por faceta. */
  const game = useCallback((box: Box, tid: string, pid: string): Line[] => {
    const o: Line[] = [];
    const s = (grp: NflStatGroup) => statOf(box, tid, grp, pid);
    let v: Record<string, number> | null;
    if ((v = s('passing'))) o.push({ k: 'passing', v: v.yds || 0, text: `${t('nflm.ofN', { a: v.cmp || 0, b: v.att || 0 })} · ${v.yds || 0} yd · ${v.td || 0} TD · ${v.int || 0} INT` });
    if ((v = s('rushing'))) o.push({ k: 'rushing', v: v.yds || 0, text: [n('carry', v.att || 0), `${v.yds || 0} yd`, v.td ? `${v.td} TD` : ''].filter(Boolean).join(' · ') });
    if ((v = s('receiving'))) o.push({ k: 'receiving', v: v.yds || 0, text: [`${n('reception', v.rec || 0)} ${t('nflm.ofTargets', { n: v.tgt || 0 })}`, `${v.yds || 0} yd`, v.td ? `${v.td} TD` : ''].filter(Boolean).join(' · ') });
    if ((v = s('defensive'))) {
      const ex = [
        v.sk ? n('sack', v.sk) : '',
        v.tfl ? t('nflm.tflLoss', { n: v.tfl }) : '',
        v.pd ? n('pd', v.pd) : '',
        v.qbh ? n('qbHit', v.qbh) : '',
        v.ff ? n('ff', v.ff) : '',
      ].filter(Boolean);
      o.push({ k: 'defensive', v: v.tk || 0, text: [n('tackle', v.tk || 0), ...ex].join(' · ') });
    }
    if ((v = s('interceptions'))) o.push({ k: 'interceptions', v: v.int || 0, text: `${n('int', v.int || 0)} · ${t('nflm.retYds', { n: v.yds || 0 })}` });
    if ((v = s('fumbles')) && (v.lost || v.rec)) {
      o.push({ k: 'fumbles', v: 0, text: [v.lost ? n('fumLost', v.lost) : '', v.rec ? n('fumRec', v.rec) : ''].filter(Boolean).join(' · ') });
    }
    if ((v = s('kicking'))) {
      o.push({
        k: 'kicking',
        v: v.pts || 0,
        text: `${t('nflm.fgLine', { v: `${v.fgm || 0}/${v.fga || 0}` })}${v.lng ? t('nflm.longN', { n: v.lng }) : ''} · ${t('nflm.xpLine', { v: `${v.xpm || 0}/${v.xpa || 0}` })}`,
      });
    }
    if ((v = s('punting'))) o.push({ k: 'punting', v: v.punts || 0, text: `${n('punt', v.punts || 0)} · ${t('nflm.avgYd', { n: v.avg ?? 0 })} · ${t('nflm.in20', { n: v.in20 || 0 })}` });
    if ((v = s('kickReturns'))) o.push({ k: 'kickReturns', v: v.yds || 0, text: `${n('ret', v.ret || 0)} · ${v.yds || 0} yd` });
    if ((v = s('puntReturns'))) o.push({ k: 'puntReturns', v: v.yds || 0, text: `${n('ret', v.ret || 0)} · ${v.yds || 0} yd` });
    return o;
  }, [t, n]);

  /** Su temporada en una línea. */
  const season = useCallback((ss: Season, pos: string | null): string => {
    if (!ss) return t('nflm.noSeasonStats');
    const k = GOF[pos ?? ''];
    const c = (f: string, key: string) => (ss[f] ? n(key, ss[f]) : '');
    const o: string[] = [];
    if (k === 'QB') o.push(t('nflm.ofN', { a: ss.pc || 0, b: ss.pa || 0 }), `${big(ss.py || 0)} yd`, `${ss.ptd || 0} TD`, `${ss.pin || 0} INT`);
    else if (k === 'RB') o.push(c('rn', 'carry'), `${ss.ry || 0} yd`, `${(ss.rtd || 0) + (ss.ctd || 0)} TD`, ss.cr ? n('reception', ss.cr) : '');
    else if (k === 'WR' || k === 'TE') o.push(n('reception', ss.cr || 0), `${ss.cy || 0} yd`, `${ss.ctd || 0} TD`);
    else if (k === 'K') o.push(t('nflm.fgLine', { v: `${ss.fgm || 0}/${ss.fga || 0}` }), t('nflm.xpLine', { v: `${ss.xpm || 0}/${ss.xpa || 0}` }));
    else if (k === 'P') o.push(n('punt', ss.pn || 0), ss.pn ? t('nflm.avgYd', { n: ((ss.pyd || 0) / ss.pn).toFixed(1) }) : '');
    else o.push(n('tackle', ss.tk || 0), c('sk', 'sack'), c('it', 'int'), c('pd', 'pd'));
    return `${o.filter(Boolean).join(' · ')} · ${n('game', ss.gp || 0)}`;
  }, [t, n, big]);

  return { game, season };
}
