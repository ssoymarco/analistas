/**
 * la/nfl.ts — Live Activity de la NFL, pura.
 *
 * Maqueta: `D.nfl` de `la.js`. El visitante va a la IZQUIERDA (`home` del contrato = izquierda).
 *   - Estado sin reloj (decisión del dueño, 5-dic-2026): «3.er cuarto», «Medio tiempo», «Final».
 *   - Por lado: el pase del mariscal («Mahomes 214 yd · 1 TD»).
 *   - Lo último: la última anotación («🏈 Touchdown de Rams · Nacua, pase de 12 yd»); en el
 *     descanso, el marcador por cuarto; al final, la figura (el mariscal del que ganó).
 *   - Franja: yardas, primeros y diez, pérdidas. No hay oportunidad ni yarda (el proveedor no las da).
 *   - Antes: cuenta regresiva, «hacia dónde se inclina» (mercado) y el estadio.
 * Cada anotación se envía en el momento (con el número encendido del lado que anotó).
 */

import {
  parseScoreSample,
  type NflGameDetailDoc,
  type NflGameDoc,
  type NflOddsDoc,
  type NflPlayerLine,
  type NflScoringPlay,
  type NflStandingsDoc,
} from '../shared/nfl/model';
import {
  liveActivityKey,
  type LiveActivityPhaseV3,
  type MatchActivityAttributes,
  type MatchActivityState,
} from '../live-activity-contract';
import { HOT_SEC, LABELS_ES, clean, nflColors, quarterLine, quarterName, surname, wasPre } from './common';
import type { Built } from './bk';

export const nflKey = (id: string) => liveActivityKey('nfl', id);

export function nflRecords(st: NflStandingsDoc | null | undefined): Map<string, string> {
  const out = new Map<string, string>();
  for (const r of st?.rows ?? []) out.set(r.teamId, r.ties ? `${r.won}-${r.lost}-${r.ties}` : `${r.won}-${r.lost}`);
  return out;
}

export function nflAttributes(g: NflGameDoc, standings?: NflStandingsDoc | null): MatchActivityAttributes {
  const rec = nflRecords(standings);
  const L = g.awayTeam;
  const R = g.homeTeam;
  const [cl, cr] = nflColors(L.id, R.id);
  // Las llaves obligatorias del contrato van siempre (el widget no decodifica sin ellas).
  const team = (t: typeof L, c: string) => {
    const sub = rec.get(t.id);
    return {
      name: t.shortName || t.name || '',
      shortName: t.code || t.shortName || '',
      colorHex: c,
      ...(sub ? { sub } : {}),
      crest: `nfl-${t.id}`,
    };
  };
  return {
    matchId: nflKey(g.id),
    home: team(L, cl),
    away: team(R, cr),
    leagueName: g.roundLabel ? `NFL · ${g.roundLabel}` : 'NFL',
    sport: 'nfl',
    labels: LABELS_ES,
  };
}

const yd = (n: number) => `${n} yd`;

/** «Nacua, pase de 12 yd» / «Butker, 45 yd» / «Pacheco, acarreo de 3 yd». */
export function playShort(p: NflScoringPlay): string {
  const body = (p.text ?? '').replace(/\s*\([^)]*\)\s*$/, '');
  let m: RegExpExecArray | null;
  let what: string;
  if ((m = /(\d+) Yds? Field Goal/i.exec(body))) what = yd(+m[1]);
  else if ((m = /(\d+) Yds? pass from/i.exec(body))) what = `pase de ${yd(+m[1])}`;
  else if ((m = /(\d+) Yds? Interception Return/i.exec(body))) what = `intercepción, ${yd(+m[1])}`;
  else if ((m = /(\d+) Yds? Fumble (Return|Recovery)/i.exec(body))) what = `balón suelto, ${yd(+m[1])}`;
  else if ((m = /(\d+) Yds? (Kickoff|Punt) Return/i.exec(body))) what = `regreso de ${yd(+m[1])}`;
  else if ((m = /(\d+) Yds? (Rush|Run)/i.exec(body))) what = `acarreo de ${yd(+m[1])}`;
  else what = '';
  const who = surname(p.playerName);
  return [who, what].filter(Boolean).join(', ');
}

function playKind(type: string): string {
  if (type === 'TD') return 'Touchdown';
  if (type === 'FG') return 'Gol de campo';
  if (/safety/i.test(type)) return 'Safety';
  return 'Anotación';
}

/** El mariscal de cada equipo: el de más pases intentados en el grupo «passing». */
function qbOf(players: NflPlayerLine[], teamId: string): NflPlayerLine | null {
  return players.filter(p => p.group === 'passing' && p.teamId === teamId)
    .reduce<NflPlayerLine | null>((b, p) => (!b || (p.s.att ?? 0) > (b.s.att ?? 0) ? p : b), null);
}

function phaseOf(g: NflGameDoc): { phase: LiveActivityPhaseV3; status?: string; end: boolean } {
  switch (g.statusShort) {
    case 'NS': return { phase: 'pre', end: false };
    case 'Q1': case 'Q2': case 'Q3': case 'Q4': case 'OT':
      return { phase: 'LIVE', status: quarterName(g.quarter ?? (g.statusShort === 'OT' ? 5 : Number(g.statusShort.slice(1)))), end: false };
    case 'HT': return { phase: 'BRK', status: 'Medio tiempo', end: false };
    case 'FT': return { phase: 'FT', status: 'Final', end: true };
    case 'AOT': return { phase: 'FT', status: 'Final · TE', end: true };
    case 'SUSP': return { phase: 'SUSP', status: 'Suspendido', end: false };
    case 'PST': return { phase: 'FT', status: 'Aplazado', end: true };
    case 'CANC': return { phase: 'FT', status: 'Cancelado', end: true };
    default:
      return g.status === 'finished' ? { phase: 'FT', status: 'Final', end: true }
        : g.status === 'live' ? { phase: 'LIVE', status: quarterName(g.quarter), end: false }
          : { phase: 'pre', end: false };
  }
}

export function buildNflState(
  g: NflGameDoc,
  d: NflGameDetailDoc | null | undefined,
  odds: NflOddsDoc | null | undefined,
  nowSec: number,
): Built {
  const L = g.awayTeam;
  const R = g.homeTeam;
  const sl = g.awayScore ?? 0;
  const sr = g.homeScore ?? 0;
  const ph = phaseOf(g);
  const state: MatchActivityState = { homeScore: sl, awayScore: sr, phase: ph.phase as never };

  if (ph.phase === 'pre') {
    state.kickoffAt = g.timestamp;
    if (typeof odds?.ph === 'number' && odds.ph > 0 && odds.ph < 100) {
      const h = Math.round(odds.ph);
      state.lean = [100 - h, 0, h];
    }
    const place = [g.venue, g.city].filter(Boolean).join(' · ');
    if (place) state.lastEventText = place;
  } else {
    state.status = ph.status;
    const players = d?.players ?? [];
    const qbLine = (p: NflPlayerLine | null) => {
      if (!p) return undefined;
      const td = p.s.td ?? 0;
      return `${surname(p.name)} ${yd(p.s.yds ?? 0)}${td ? ` · ${td} TD` : ''}`;
    };
    state.homeEvents = qbLine(qbOf(players, L.id));
    state.awayEvents = qbLine(qbOf(players, R.id));
    const a = d?.awayStats;
    const h = d?.homeStats;
    if (a && h) {
      state.stats = [
        { k: 'Yardas', a: String(a.yards), b: String(h.yards) },
        { k: '1.º y 10', a: String(a.firstDowns), b: String(h.firstDowns) },
        { k: 'Pérdidas', a: String(a.turnovers), b: String(h.turnovers) },
      ];
    }
    if (ph.phase === 'FT') {
      const winId = g.winner === 'home' ? R.id : g.winner === 'away' ? L.id : null;
      const qb = winId ? qbOf(players, winId) : null;
      if (qb) {
        const td = qb.s.td ?? 0;
        const tdText = td ? ` · ${td} ${td === 1 ? 'pase' : 'pases'} de anotación` : '';
        state.lastEventText = `⭐ ${surname(qb.name)} · ${yd(qb.s.yds ?? 0)}${tdText}`;
      }
    } else if (ph.phase === 'BRK') {
      const q = quarterLine(g.awayQuarters ?? [], g.homeQuarters ?? []);
      if (q) state.lastEventText = q;
    } else {
      const plays = d?.plays ?? [];
      const last = plays[plays.length - 1];
      if (last) {
        const team = last.teamId === R.id ? R : L;
        const detail = playShort(last);
        state.lastEventText = `🏈 ${playKind(last.type)} de ${team.shortName}${detail ? ` · ${detail}` : ''}`;
      }
      // Número encendido: el lado cuyo marcador subió en la última lectura, si fue hace poco.
      const tl = (d?.timeline ?? []).map(parseScoreSample);
      for (let i = tl.length - 1; i > 0; i--) {
        const [t, , , hh, aa] = tl[i];
        const [, , , ph0, pa0] = tl[i - 1];
        if (hh === ph0 && aa === pa0) continue;
        if (nowSec - t <= HOT_SEC) state.hot = aa > pa0 ? 0 : hh > ph0 ? 1 : undefined;
        break;
      }
    }
  }

  // Cada anotación es urgente (sale en el momento), igual que el cambio de cuarto.
  const core = JSON.stringify([sl, sr, state.phase, state.status ?? '', ph.end]);
  const line = `${L.shortName} ${sl}-${sr} ${R.shortName}`;
  return {
    state: clean(state),
    core,
    end: ph.end,
    alert(prevCore) {
      if (!prevCore || prevCore === core) return null;
      let prev: [number, number] | null = null;
      try { const p = JSON.parse(prevCore) as unknown[]; prev = [Number(p[0]), Number(p[1])]; } catch { /* */ }
      if (ph.end) return { title: ph.status === 'Final' || ph.status === 'Final · TE' ? '🏁 Final' : `NFL · ${ph.status}`, body: line };
      if (ph.phase === 'LIVE' && wasPre(prevCore, 2)) return { title: '🏈 ¡Patada inicial!', body: `${L.shortName} vs ${R.shortName}` };
      if (prev && (sl > prev[0] || sr > prev[1])) {
        const plays = d?.plays ?? [];
        const last = plays[plays.length - 1];
        const team = sl > prev[0] ? L : R;
        return { title: `🏈 ¡${last ? playKind(last.type) : 'Anotación'} de ${team.shortName}!`, body: line };
      }
      return null;
    },
  };
}
