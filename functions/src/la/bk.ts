/**
 * la/bk.ts — Live Activity de básquetbol (NBA, NBA Cup y LNBP), puro.
 *
 * Maqueta: `D.bk` de `la.js`. En la NBA el visitante va a la IZQUIERDA (`home` del contrato
 * = izquierda), en todas las ligas: así lo dibuja la pantalla del partido en la app
 * (BkMatchScreen, también en la LNBP).
 *   - Estado sin reloj (decisión del dueño, 5-dic-2026): «3.er cuarto», «Medio tiempo», «Final».
 *   - Por lado: el máximo anotador («Dončić 31 pts»).
 *   - Lo último: racha («🔥 Racha de 9–0 de Lakers») o cambio de ventaja («🔁 Rockets toma la
 *     ventaja · racha de 11–3»), calculados del marcador (no hay jugada a jugada). En el
 *     descanso, el marcador por cuarto. Al final, la figura.
 *   - Franja: triples, rebotes y pérdidas.
 *   - Antes: cuenta regresiva, «hacia dónde se inclina» (mercado, sin nombrar casas) y el estadio.
 */

import {
  parseScoreSample,
  type BkGameDetailDoc,
  type BkGameDoc,
  type BkOddsDoc,
  type BkPlayerLine,
  type BkStandingsDoc,
  type BkTeamBox,
} from '../shared/basketball/model';
import {
  liveActivityKey,
  type LiveActivityPhaseV3,
  type MatchActivityAttributes,
  type MatchActivityState,
} from '../live-activity-contract';
import { EVENT_SEC, HOT_SEC, LABELS_ES, bkColors, clean, quarterLine, quarterName, surname, wasPre } from './common';

/** El visitante va a la izquierda en todas las ligas, como en la pantalla del partido de la app. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const bkAwayLeft = (_g: Pick<BkGameDoc, 'leagueId'>) => true;

export const bkKey = (id: string) => liveActivityKey('bk', id);

export interface Built {
  state: MatchActivityState;
  /** Lo urgente: si cambia respecto a lo enviado, se envía en el momento. */
  core: string;
  /** Final (o cancelado): el envío lleva `end`. */
  end: boolean;
  /** Aviso con vibración, solo en transiciones (con el núcleo anterior; null el primer envío). */
  alert(prevCore: string | null): { title: string; body: string } | null;
}

function sides<T>(g: BkGameDoc, home: T, away: T): [T, T] {
  return bkAwayLeft(g) ? [away, home] : [home, away];
}

/** Récord «14-6» de cada equipo, de la tabla (si está). */
export function bkRecords(st: BkStandingsDoc | null | undefined): Map<string, string> {
  const out = new Map<string, string>();
  for (const grp of st?.groups ?? []) {
    for (const r of grp.rows ?? []) if (!out.has(r.teamId)) out.set(r.teamId, `${r.won}-${r.lost}`);
  }
  return out;
}

export function bkAttributes(g: BkGameDoc, standings?: BkStandingsDoc | null): MatchActivityAttributes {
  const rec = bkRecords(standings);
  const [L, R] = sides(g, g.homeTeam, g.awayTeam);
  const [cl, cr] = bkColors({ id: L.id, code: L.code }, { id: R.id, code: R.code });
  // Las llaves obligatorias del contrato van siempre (el widget no decodifica sin ellas).
  const team = (t: typeof L, c: string) => {
    const sub = rec.get(t.id);
    return {
      name: t.shortName || t.name || '',
      shortName: t.code || t.shortName || '',
      colorHex: c,
      ...(sub ? { sub } : {}),
      crest: `bk-${t.id}`,
    };
  };
  const lg = g.leagueId === '12' ? 'NBA' : g.leagueId === '422' ? 'NBA Cup' : g.league;
  const phase = g.phase === 'playoffs' ? 'Playoffs' : g.phase === 'playin' ? 'Play-in' : g.phase === 'cup' ? 'Copa'
    : g.phase === 'preseason' ? 'Pretemporada' : 'Temporada regular';
  return {
    matchId: bkKey(g.id),
    home: team(L, cl),
    away: team(R, cr),
    leagueName: g.leagueId === '422' ? lg : `${lg} · ${phase}`,
    sport: 'bk',
    labels: LABELS_ES,
  };
}

// ── Rachas y cambios de ventaja (del marcador) ──────────────────────────────

interface Pt { t: number; l: number; r: number }

/**
 * Lo último que pasó, del marcador por lecturas: un cambio de ventaja reciente (con la racha
 * que lo hizo) o una racha sin respuesta de 8 o más. `hot` = lado que tomó la ventaja, solo
 * en el minuto en que pasó.
 */
export function bkMomentum(pts: Pt[], nowSec: number, names: [string, string]): { ev?: string; hot?: number } {
  if (pts.length < 2) return {};
  const last = pts[pts.length - 1];
  const lead = last.l - last.r;
  // Cambio de ventaja: el último momento en que el otro iba adelante.
  if (lead !== 0) {
    const side = lead > 0 ? 0 : 1;
    let j = -1;
    for (let i = pts.length - 2; i >= 0; i--) {
      const d = pts[i].l - pts[i].r;
      if ((side === 0 && d < 0) || (side === 1 && d > 0)) { j = i; break; }
    }
    if (j >= 0) {
      // El momento en que se puso adelante (después de un posible empate).
      let w = j + 1;
      while (w < pts.length - 1 && (side === 0 ? pts[w].l - pts[w].r <= 0 : pts[w].r - pts[w].l <= 0)) w++;
      const took = pts[w];
      if (nowSec - took.t <= EVENT_SEC) {
        // La racha: desde la mayor ventaja del otro en su tramo adelante.
        let k = j;
        for (let i = j; i >= 0; i--) {
          const d = pts[i].l - pts[i].r;
          if ((side === 0 && d >= 0) || (side === 1 && d <= 0)) break;
          if (Math.abs(d) >= Math.abs(pts[k].l - pts[k].r)) k = i;
        }
        const a = side === 0 ? last.l - pts[k].l : last.r - pts[k].r;
        const b = side === 0 ? last.r - pts[k].r : last.l - pts[k].l;
        return {
          ev: `🔁 ${names[side]} toma la ventaja · racha de ${a}–${b}`,
          hot: nowSec - took.t <= HOT_SEC ? side : undefined,
        };
      }
    }
  }
  // Racha sin respuesta: puntos de un lado desde que el otro anotó por última vez.
  let i = pts.length - 1;
  const scorer: number = last.l > pts[i - 1].l ? 0 : last.r > pts[i - 1].r ? 1 : -1;
  if (scorer < 0) return {};
  while (i > 0) {
    const p = pts[i - 1];
    const otherMoved = scorer === 0 ? pts[i].r !== p.r : pts[i].l !== p.l;
    if (otherMoved) break;
    i--;
  }
  const from = pts[i];
  const run = scorer === 0 ? last.l - from.l : last.r - from.r;
  if (run >= 8) return { ev: `🔥 Racha de ${run}–0 de ${names[scorer]}` };
  return {};
}

// ── Estado ────────────────────────────────────────────────────────────────────

const pickTop = (players: BkPlayerLine[], team: 'home' | 'away') =>
  players.filter(p => p.team === team).reduce<BkPlayerLine | null>((b, p) => (!b || p.pts > b.pts ? p : b), null);

function phaseOf(g: BkGameDoc, nowSec: number): { phase: LiveActivityPhaseV3; status?: string; end: boolean } {
  const st = g.statusShort;
  switch (st) {
    case 'NS': return { phase: 'pre', end: false };
    case 'Q1': case 'Q2': case 'Q3': case 'Q4': case 'OT':
      return { phase: 'LIVE', status: quarterName(g.period ?? (st === 'OT' ? 5 : Number(st.slice(1)))), end: false };
    case 'HT': return { phase: 'BRK', status: 'Medio tiempo', end: false };
    case 'BT': return { phase: 'BRK', status: `Fin del ${quarterName(g.period)}`.trim(), end: false };
    case 'FT': return { phase: 'FT', status: 'Final', end: true };
    case 'AOT': return { phase: 'FT', status: 'Final · TE', end: true };
    case 'SUSP': return { phase: 'SUSP', status: 'Suspendido', end: false };
    case 'POST': return { phase: 'SUSP', status: 'Aplazado', end: nowSec > g.timestamp + 90 * 60 };
    case 'CANC': return { phase: 'FT', status: 'Cancelado', end: true };
    case 'ABD': return { phase: 'FT', status: 'Suspendido', end: true };
    case 'AWD': return { phase: 'FT', status: 'Final', end: true };
    default:
      return g.status === 'finished' ? { phase: 'FT', status: 'Final', end: true }
        : g.status === 'live' ? { phase: 'LIVE', status: quarterName(g.period), end: false }
          : { phase: 'pre', end: false };
  }
}

export function buildBkState(
  g: BkGameDoc,
  d: BkGameDetailDoc | null | undefined,
  odds: BkOddsDoc | null | undefined,
  nowSec: number,
): Built {
  const awayLeft = bkAwayLeft(g);
  const [L, R] = sides(g, g.homeTeam, g.awayTeam);
  const [sl, sr] = sides(g, g.homeScore ?? 0, g.awayScore ?? 0);
  const names: [string, string] = [L.shortName || L.name, R.shortName || R.name];
  const ph = phaseOf(g, nowSec);
  const state: MatchActivityState = { homeScore: sl, awayScore: sr, phase: ph.phase as never };

  if (ph.phase === 'pre') {
    state.kickoffAt = g.timestamp;
    const pct = odds?.latest?.homeWinPct;
    if (typeof pct === 'number' && pct > 0 && pct < 100) {
      const h = Math.round(pct);
      state.lean = awayLeft ? [100 - h, 0, h] : [h, 0, 100 - h];
    }
    if (g.venue) state.lastEventText = g.venue;
  } else {
    state.status = ph.status;
    const players = d?.players ?? [];
    const [tl, tr] = sides(g, pickTop(players, 'home'), pickTop(players, 'away'));
    const line = (p: BkPlayerLine | null) => (p && p.pts > 0 ? `${surname(p.name || p.fullName)} ${p.pts} pts` : undefined);
    state.homeEvents = line(tl);
    state.awayEvents = line(tr);
    const [bl, br] = sides<BkTeamBox | null>(g, d?.homeBox ?? null, d?.awayBox ?? null);
    if (bl && br) {
      state.stats = [
        { k: 'Triples', a: String(bl.tpm), b: String(br.tpm) },
        { k: 'Rebotes', a: String(bl.reb), b: String(br.reb) },
        { k: 'Pérdidas', a: String(bl.tov), b: String(br.tov) },
      ];
    }
    if (ph.phase === 'FT') {
      // La figura: el máximo anotador del que ganó (o del partido si no hay ganador).
      const win = g.winner ?? ((g.homeScore ?? 0) >= (g.awayScore ?? 0) ? 'home' : 'away');
      const star = pickTop(players, win);
      if (star && star.pts > 0) {
        state.lastEventText = `⭐ ${surname(star.name || star.fullName)} · ${star.pts} pts · ${star.reb} reb · ${star.ast} ast`;
      }
    } else if (ph.phase === 'BRK') {
      const [ql, qr] = sides(g, g.homeQuarters ?? [], g.awayQuarters ?? []);
      const q = quarterLine(ql, qr);
      if (q) state.lastEventText = q;
    } else if (ph.phase === 'LIVE') {
      const pts: Pt[] = (d?.timeline ?? []).map(s => {
        const [t, , , h, a] = parseScoreSample(s);
        return awayLeft ? { t, l: a, r: h } : { t, l: h, r: a };
      });
      const m = bkMomentum(pts, nowSec, names);
      if (m.ev) state.lastEventText = m.ev;
      if (m.hot != null) state.hot = m.hot;
    }
  }

  const core = JSON.stringify([state.phase, state.status ?? '', ph.end]);
  const label = `${L.shortName} ${sl}-${sr} ${R.shortName}`;
  return {
    state: clean(state),
    core,
    end: ph.end,
    alert(prevCore) {
      if (!prevCore || prevCore === core) return null;
      if (ph.end) return { title: g.statusShort === 'CANC' ? 'Partido cancelado' : '🏁 Final', body: label };
      if (ph.phase === 'LIVE' && wasPre(prevCore)) return { title: '🏀 ¡Empieza!', body: `${L.shortName} vs ${R.shortName}` };
      return null;
    },
  };
}
