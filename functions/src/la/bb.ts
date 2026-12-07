/**
 * la/bb.ts — Live Activity de béisbol (MLB, LMB y LMP), puro.
 *
 * Maqueta: `D.bb` de `la.js`. El visitante va a la IZQUIERDA (`home` del contrato = izquierda), como en la
 * pantalla del juego del prototipo.
 *   - Estado: «▲ 7.ª» (alta, batea la izquierda) / «▼ 7.ª» (baja), «Entradas extra», «Final» (« · EE» si hubo extra).
 *   - La pizarra: carreras por entrada (`inn`), hits y errores; `batting` = el lado que batea (su última casilla en
 *     verde). Las entradas extra van juntas en una sola casilla, como en el prototipo.
 *   - Lo último: «Carrera de Yankees en la 7.ª · 2 hits en la entrada» / «Dodgers anota 2 en la 8.ª y le da la
 *     vuelta», del resumen por media entrada (baseball/live.ts). Al final, cómo queda la serie.
 *   - Antes: cuenta regresiva, «hacia dónde se inclina» (mercado, sin nombrar casas) y el estadio.
 */

import {
  BB_KIND_LABEL,
  bbIsPost,
  bbOrd,
  type BbGameDetailDoc,
  type BbGameDoc,
  type BbOddsDoc,
  type BbStandingsDoc,
} from '../shared/baseball/model';
import { liveActivityKey, type LiveActivityPhaseV3, type MatchActivityAttributes, type MatchActivityState } from '../live-activity-contract';
import { liveView } from '../baseball/live';
import { seriesText, type SeriesCount } from '../baseball/detect';
import { leagueName } from '../baseball/mapping';
import { EVENT_SEC, HOT_SEC, LABELS_ES, bbColors, clean, wasPre } from './common';
import type { Built } from './bk';

export const bbKey = (id: string) => liveActivityKey('bb', id);

export const BB_LABELS = { ...LABELS_ES, runs: 'C', hitsShort: 'H', errorsShort: 'E' };

/** Récord «71-49» de cada equipo, de la tabla (el primer grupo donde aparece). */
export function bbRecords(st: BbStandingsDoc | null | undefined): Map<string, string> {
  const out = new Map<string, string>();
  for (const grp of st?.groups ?? []) for (const r of grp.rows ?? []) if (!out.has(r.teamId)) out.set(r.teamId, `${r.won}-${r.lost}`);
  return out;
}

export function bbAttributes(g: BbGameDoc, standings?: BbStandingsDoc | null): MatchActivityAttributes {
  const rec = bbRecords(standings);
  const [cl, cr] = bbColors(g.away, g.home);
  const team = (t: BbGameDoc['home'], c: string) => {
    const sub = rec.get(t.id);
    return { name: t.shortName || t.name || '', shortName: t.code || t.shortName || '', colorHex: c, ...(sub ? { sub } : {}), crest: `bb-${t.club ?? t.id}` };
  };
  const s = g.series;
  const lg = leagueName(g.leagueId);
  const what = bbIsPost(g.kind) ? `${BB_KIND_LABEL[g.kind]}${s ? ` · Juego ${s.n}` : ''}`
    : s && s.of > 1 ? `Juego ${s.n} de ${s.of}` : BB_KIND_LABEL[g.kind];
  return {
    matchId: bbKey(g.id),
    home: team(g.away, cl),
    away: team(g.home, cr),
    leagueName: `${lg} · ${what}`,
    sport: 'bb',
    labels: BB_LABELS,
  };
}

function phaseOf(g: BbGameDoc, nowSec: number): { phase: LiveActivityPhaseV3; status?: string; end: boolean } {
  const ext = g.homeExtra != null || g.awayExtra != null;
  switch (g.status) {
    case 'scheduled': return { phase: 'pre', end: false };
    case 'live':
      if (g.inning != null && g.inning > 9) return { phase: 'LIVE', status: 'Entradas extra', end: false };
      return { phase: 'LIVE', status: `${g.half === 1 ? '▼' : '▲'} ${bbOrd(g.inning ?? 1)}`, end: false };
    case 'finished': return { phase: 'FT', status: ext ? 'Final · EE' : 'Final', end: true };
    case 'suspended': return { phase: 'SUSP', status: 'Suspendido', end: false };
    case 'postponed': return { phase: 'SUSP', status: 'Pospuesto', end: nowSec > g.timestamp + 90 * 60 };
    default: return { phase: 'FT', status: 'Cancelado', end: true };
  }
}

/** Carreras por entrada de un lado para la pizarra (la casilla de extra al final, si hubo). */
function innRow(cells: Array<number | null>, extra: number | null, other: number | null): Array<number | null> {
  return extra != null || other != null ? [...cells, ...Array(Math.max(0, 9 - cells.length)).fill(null), extra ?? 0] : cells;
}

export function buildBbState(
  g: BbGameDoc,
  d: BbGameDetailDoc | null | undefined,
  odds: BbOddsDoc | null | undefined,
  nowSec: number,
  series: SeriesCount | null = null,
): Built {
  const ph = phaseOf(g, nowSec);
  const as = g.awayScore ?? 0;
  const hs = g.homeScore ?? 0;
  const state: MatchActivityState = { homeScore: as, awayScore: hs, phase: ph.phase as never };
  const names: [string, string] = [g.away.shortName || g.away.name, g.home.shortName || g.home.name];

  if (ph.phase === 'pre') {
    state.kickoffAt = g.timestamp;
    const pct = odds?.latest?.ph;
    if (typeof pct === 'number' && pct > 0 && pct < 100) state.lean = [100 - Math.round(pct), 0, Math.round(pct)];
    if (g.venue) state.lastEventText = g.venue;
  } else {
    state.status = ph.status;
    if (g.awayInnings.length || g.homeInnings.length) {
      state.inn = [innRow(g.awayInnings, g.awayExtra, g.homeExtra), innRow(g.homeInnings, g.homeExtra, g.awayExtra)];
      state.hits = [g.awayHits ?? 0, g.homeHits ?? 0];
      state.errors = [g.awayErrors ?? 0, g.homeErrors ?? 0];
    }
    if (ph.phase === 'LIVE' && (g.half === 0 || g.half === 1)) state.batting = g.half;
    if (ph.phase === 'LIVE' && d?.readings?.length) {
      const v = liveView(d.readings);
      const c = v.cur;
      const k: 0 | 1 = c && c.half < 2 ? (c.half as 0 | 1) : g.half === 1 ? 1 : 0;
      if (c && c.C[k] > 0 && v.runT != null && nowSec - v.runT <= EVENT_SEC) {
        const where = c.i === 'x' ? 'en entradas extra' : `en la ${bbOrd(c.i)}`;
        // ¿Le dio la vuelta en esta media entrada? Antes de sus carreras iba abajo y ahora va arriba.
        const now = k === 0 ? as - hs : hs - as;
        const flip = now > 0 && now - c.C[k] < 0;
        state.lastEventText = c.C[k] === 1 && !flip ? `Carrera de ${names[k]} ${where}`
          : `${names[k]} anota ${c.C[k]} ${where}${flip ? ' y le da la vuelta' : ''}`;
        if (c.H[k] > 0 && !flip) state.lastEventText += ` · ${c.H[k]} ${c.H[k] === 1 ? 'hit' : 'hits'} en la entrada`;
        if (nowSec - v.runT <= HOT_SEC) state.hot = k;
      }
    } else if (ph.phase === 'FT' && g.status === 'finished') {
      const st = seriesText(g, series);
      if (st) state.lastEventText = st;
    }
  }

  // Una carrera es urgente: va en el núcleo.
  const core = JSON.stringify([state.phase, state.status ?? '', ph.end, as, hs]);
  const label = `${names[0]} ${as}-${hs} ${names[1]}`;
  return {
    state: clean(state),
    core,
    end: ph.end,
    alert(prevCore) {
      if (!prevCore || prevCore === core) return null;
      if (ph.end) return { title: g.status === 'canceled' ? 'Juego cancelado' : '🏁 Final', body: label };
      if (ph.phase === 'LIVE' && wasPre(prevCore)) return { title: '⚾ ¡Play ball!', body: `${names[0]} vs ${names[1]}` };
      return null;
    },
  };
}
