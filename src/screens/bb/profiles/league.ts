// Lo que el perfil de liga de béisbol lee de la tabla y del calendario de la
// temporada (bb.js: `CONFS`, `seeds`, `vuelta`, `general`, `regOver`): los
// grupos de la tabla que calcula el servidor (bb_standings) y, del calendario
// (bb_season_index), cuándo empieza y termina cada cosa.
import {
  bbSpan, bbTeamLite, type BbLeagueKey, type BbSeasonIndex, type BbTeamLite,
} from '../../../services/baseball/read';
import type { BbIndexGameTuple, BbStandingRow, BbStandingsDoc, BbStandingsGroup } from '../../../services/baseball/types';

export type BbConf = 'LA' | 'LN' | 'Norte' | 'Sur';
export const BB_CONFS: Record<'mlb' | 'lmb', BbConf[]> = { mlb: ['LA', 'LN'], lmb: ['Norte', 'Sur'] };
export const BB_DIVS = ['Este', 'Central', 'Oeste'] as const;
/** Puntos por lugar de cada vuelta de la LMP (`PTS`). */
export const LMP_PTS = [10, 9, 8, 7, 6, 5.5, 5, 4.5, 4, 3.5];

/** Un juego cuenta como terminado tres horas después de su inicio (`DURS`). */
const DURS = 3 * 3600;

/** El equipo con sus datos de esa temporada (o los nuestros si no está en el calendario). */
export function bbTeamOf(k: BbLeagueKey, ix: BbSeasonIndex | null | undefined, id: string): BbTeamLite {
  return ix?.teams[id] ?? bbTeamLite(k, id);
}

/** ¿Ya terminó la temporada regular? (`regOver`). Sin calendario, por la tabla. */
export function bbRegOver(ix: BbSeasonIndex | null | undefined, st: BbStandingsDoc | null | undefined, nowSec = Date.now() / 1000): boolean {
  const sp = ix ? bbSpan(ix) : null;
  if (sp) return nowSec > sp.r1 + DURS;
  return !!st && st.scheduled > 0 && st.played >= st.scheduled;
}

/** La tabla de una liga (MLB) o zona (LMB): los sembrados con su corte. */
export function bbConfGroup(st: BbStandingsDoc | null | undefined, k: BbLeagueKey, conf: BbConf): BbStandingsGroup | null {
  if (!st) return null;
  const name = conf === 'LA' ? 'Liga Americana' : conf === 'LN' ? 'Liga Nacional' : `Zona ${conf}`;
  return st.groups.find(g => g.kind === (k === 'mlb' ? 'league' : 'zone') && g.name === name) ?? null;
}

/** Una división de MLB («LA Este»). */
export function bbDivGroup(st: BbStandingsDoc | null | undefined, conf: BbConf, div: string): BbStandingsGroup | null {
  return st?.groups.find(g => g.kind === 'division' && g.name === `${conf} ${div}`) ?? null;
}

export interface LmpHalf {
  v: 0 | 1;
  rows: BbStandingRow[];
  started: boolean;
  over: boolean;
  /** Primer juego y último (sin cancelados ni pospuestos) de la vuelta. */
  first: number | null;
  last: number | null;
}

/** Las dos vueltas de la LMP y la tabla de puntos (`vuelta` y `general`). */
export function lmpTables(st: BbStandingsDoc | null | undefined, ix: BbSeasonIndex | null | undefined): { points: BbStandingRow[]; v1: LmpHalf; v2: LmpHalf } {
  const g = (kind: BbStandingsGroup['kind']) => st?.groups.find(x => x.kind === kind) ?? null;
  const reg = (ix?.games ?? []).filter(x => x.kind === 'r');
  const half = (v: 0 | 1): LmpHalf => {
    const grp = g(v === 0 ? 'half1' : 'half2');
    const cut = st?.half2From ?? null;
    const inHalf = (x: BbIndexGameTuple) => (cut == null ? v === 0 : v === 0 ? x.ts < cut : x.ts >= cut);
    const mine = reg.filter(inHalf);
    const live = mine.filter(x => x.st !== 'CANC' && x.st !== 'POST');
    const started = grp ? !!grp.started : v === 0 && (st?.played ?? 0) > 0;
    return {
      v, rows: grp?.rows ?? [], started, over: !!grp?.over,
      first: mine[0]?.ts ?? (grp?.from || null), last: live[live.length - 1]?.ts ?? null,
    };
  };
  return { points: g('points')?.rows ?? [], v1: half(0), v2: half(1) };
}

/** Juegos de diferencia: «—», «3», «½», «2½» (`gbTxt`). */
export const gbTxt = (x: number) => (x === 0 ? '—' : Number.isInteger(x) ? String(Math.abs(x)) : `${Math.floor(Math.abs(x)) || ''}½`);
