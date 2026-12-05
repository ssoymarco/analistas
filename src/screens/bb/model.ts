// Cuentas del béisbol que el prototipo hace con las pizarras (bb.js: `standOf`,
// `leagueNums`, `walkoff`, `numbers`): la temporada regular en números, lo de cada
// equipo (carreras, hits, errores, juegos de una carrera, blanqueadas, en casa y
// de visita) y en qué entrada cae la carrera. Salen del calendario de la
// temporada (bb_season_index), que guarda la pizarra de cada juego terminado.
import { bbIndexFinal, type BbSeasonIndex } from '../../services/baseball/read';
import { decodeInnings, type BbIndexGameTuple } from '../../services/baseball/types';

const sum = (a: Array<number | null>) => a.reduce<number>((s, x) => s + (x ?? 0), 0);

/** Juegos terminados de temporada regular. */
export function regularGames(ix: BbSeasonIndex | null | undefined): BbIndexGameTuple[] {
  return ix ? ix.games.filter(g => g.kind === 'r' && bbIndexFinal(g)) : [];
}

const extra = (g: BbIndexGameTuple) => g.ax != null || g.hx != null;

/** El local ganó en su último turno (lo dejó en el terreno). */
export function walkoff(g: BbIndexGameTuple): boolean {
  const as = g.as ?? 0, hs = g.hs ?? 0;
  if (hs <= as) return false;
  if (g.hx != null) return true;
  const ai = decodeInnings(g.ai), hi = decodeInnings(g.hi);
  const lastH = hi[hi.length - 1] ?? 0;
  return hi.length === ai.length && hs - (lastH ?? 0) <= as;
}

export interface BbTeamAgg {
  t: string;
  w: number; l: number; n: number;
  rf: number; ra: number;
  hw: number; hl: number; aw: number; al: number;
  h: number; e: number; hn: number;
  r1w: number; r1l: number;
  sho: number;
}

/** Lo de cada equipo en la temporada regular (`standOf`). */
export function teamAgg(ix: BbSeasonIndex | null | undefined): Record<string, BbTeamAgg> {
  const o: Record<string, BbTeamAgg> = {};
  const get = (t: string) => (o[t] ??= { t, w: 0, l: 0, n: 0, rf: 0, ra: 0, hw: 0, hl: 0, aw: 0, al: 0, h: 0, e: 0, hn: 0, r1w: 0, r1l: 0, sho: 0 });
  for (const g of regularGames(ix)) {
    for (const home of [true, false]) {
      const s = get(home ? g.home : g.away);
      const my = (home ? g.hs : g.as) ?? 0, th = (home ? g.as : g.hs) ?? 0, w = my > th;
      if (w) s.w++; else s.l++;
      s.n++; s.rf += my; s.ra += th;
      if (home) { if (w) s.hw++; else s.hl++; } else if (w) s.aw++; else s.al++;
      if (Math.abs(my - th) === 1) { if (w) s.r1w++; else s.r1l++; }
      if (th === 0) s.sho++;
      const hh = home ? g.hH : g.aH, ee = home ? g.hE : g.aE;
      if (hh != null) { s.h += hh; s.e += ee ?? 0; s.hn++; }
    }
  }
  return o;
}

export interface BbLeagueNums {
  n: number;
  /** Carreras y hits por juego. */
  rpg: number;
  hpg: number;
  /** Juegos por una carrera, con extra, blanqueadas, dejados en el terreno, ganados por el local. */
  one: number;
  ext: number;
  sho: number;
  wo: number;
  hw: number;
  /** Ganados por quien anotó primero; remontadas de 3 o más. */
  first: number;
  come: number;
  /** Carreras de cada entrada (1.ª a 9.ª). */
  inn: number[];
}

/** La temporada regular en números (`leagueNums` y `numbers`). */
export function leagueNums(ix: BbSeasonIndex | null | undefined): BbLeagueNums {
  const reg = regularGames(ix);
  const n = reg.length || 1;
  const withH = reg.filter(g => g.aH != null && g.hH != null);
  const inn = Array<number>(9).fill(0);
  let first = 0, come = 0;
  for (const g of reg) {
    const ai = decodeInnings(g.ai), hi = decodeInnings(g.hi);
    ai.forEach((x, i) => { if (i < 9) inn[i] += x ?? 0; });
    hi.forEach((x, i) => { if (i < 9) inn[i] += x ?? 0; });
    const homeWon = (g.hs ?? 0) > (g.as ?? 0);
    // Quién anotó primero y cuánto llegó a perder el ganador, media entrada por media entrada.
    let as = 0, hs = 0, firstHome: boolean | null = null, worst = 0;
    for (let i = 0; i < Math.max(ai.length, hi.length); i++) {
      for (const home of [false, true]) {
        const r = (home ? hi : ai)[i];
        if (!r) continue;
        if (firstHome === null) firstHome = home;
        if (home) hs += r; else as += r;
        worst = Math.max(worst, homeWon ? as - hs : hs - as);
      }
    }
    if (firstHome !== null && firstHome === homeWon) first++;
    if (worst >= 3) come++;
  }
  return {
    n: reg.length,
    rpg: reg.reduce((a, g) => a + (g.as ?? 0) + (g.hs ?? 0), 0) / n,
    hpg: withH.reduce((a, g) => a + (g.aH ?? 0) + (g.hH ?? 0), 0) / (withH.length || 1),
    one: reg.filter(g => Math.abs((g.as ?? 0) - (g.hs ?? 0)) === 1).length,
    ext: reg.filter(extra).length,
    sho: reg.filter(g => !g.as || !g.hs).length,
    wo: reg.filter(walkoff).length,
    hw: reg.filter(g => (g.hs ?? 0) > (g.as ?? 0)).length,
    first, come, inn,
  };
}

export const bbF1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
export const bbF2 = (x: number) => (Math.round(x * 100) / 100).toFixed(2);
/** «.612» */
export const bbPct3 = (w: number, l: number) => (w + l ? (w / (w + l)).toFixed(3).replace(/^0/, '') : '—');
/** Juegos de diferencia: «—», «3», «½», «2½». */
export const bbGbText = (x: number) => (x === 0 ? '—' : Number.isInteger(x) ? String(Math.abs(x)) : `${Math.floor(Math.abs(x)) || ''}½`);
/** Puntos de la LMP: «10», «5.5», «—». */
export const bbPts = (x: number | null | undefined) => (x == null ? '—' : Number.isInteger(x) ? String(x) : x.toFixed(1));
/** Suma de una pizarra en código. */
export const runsOf = (code: string) => sum(decodeInnings(code));
