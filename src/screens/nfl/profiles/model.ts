// Cuentas de los perfiles de la NFL, copiadas del módulo NFL del prototipo
// (`team()`, `player()`, `league()` y sus ayudas): tabla y siembra, carrera a
// postemporada, calendario y forma de un equipo, puntos por cuarto, reporte de
// lesiones, organigrama, y lo que se muestra de cada tipo de jugador (`SPEC`).
import type { NflIndexGameRow, NflInjuriesDoc, NflInjury, NflStandingRow, NflStandingsDoc, NflTeamDoc } from '../../../services/nfl/types';
import type { NflSeasonIndex, NflWeek } from '../../../services/nfl/read';

export const sum = (a: number[] | null | undefined) => (a ?? []).reduce((s, v) => s + (v || 0), 0);
export const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
/** «.727» */
export const pct3 = (x: number) => x.toFixed(3).replace(/^0/, '');

export function initials(n: string): string {
  const p = n.replace(/\./g, '').split(' ').filter(Boolean);
  return ((p[0] || '')[0] || '') + ((p[p.length - 1] || '')[0] || '');
}

/** Récord «8-3» o «8-8-1». */
export const recOf = (r: { won: number; lost: number; ties: number } | null | undefined) =>
  r ? `${r.won}-${r.lost}${r.ties ? `-${r.ties}` : ''}` : '';

// ── Tabla ────────────────────────────────────────────────────────────────────

export const pctOf = (s: { won: number; lost: number; ties: number }) =>
  s.won + s.lost + s.ties ? (s.won + s.ties / 2) / (s.won + s.lost + s.ties) : 0;
const byPct = (a: NflStandingRow, b: NflStandingRow) =>
  pctOf(b) - pctOf(a) || (b.pointsFor - b.pointsAgainst) - (a.pointsFor - a.pointsAgainst);

export type Conf = 'AFC' | 'NFC';
export const CONFS: Conf[] = ['AFC', 'NFC'];
export const DIVS = ['Este', 'Norte', 'Sur', 'Oeste'] as const;

/** Siembra de una conferencia (`seeds()`): campeones de división y luego los demás, por porcentaje y diferencia. */
export function seedsOf(st: NflStandingsDoc | null | undefined, conf: Conf): NflStandingRow[] {
  const rows = (st?.rows ?? []).filter(r => r.conference === conf);
  // El servidor ya la calcula igual («si la temporada terminara hoy»).
  const ids = st?.seeds?.[conf];
  if (ids?.length === rows.length) return ids.map(id => rows.find(r => r.teamId === id)).filter((r): r is NflStandingRow => !!r);
  return [...rows.filter(r => r.divisionRank === 1).sort(byPct), ...rows.filter(r => r.divisionRank !== 1).sort(byPct)];
}

export function divisionRows(st: NflStandingsDoc | null | undefined, conf: string, div: string): NflStandingRow[] {
  return (st?.rows ?? []).filter(r => r.conference === conf && r.division === div).sort((a, b) => a.divisionRank - b.divisionRank);
}

/** Juegos de diferencia de `a` con `b` (`gamesBack()`). */
export const gamesBack = (a: NflStandingRow, b: NflStandingRow) => ((b.won - a.won) + (a.lost - b.lost)) / 2;

export type RaceKind = 'in' | 'pi' | 'out';
/** Dónde estaría hoy (`raceLine()`): campeón de división, comodín o cuánto le falta. */
export function raceLine(st: NflStandingsDoc | null | undefined, teamId: string): { kind: RaceKind; seed: number; gb: number; conf: Conf } | null {
  const me = st?.rows.find(r => r.teamId === teamId);
  if (!me) return null;
  const sd = seedsOf(st, me.conference);
  const n = sd.findIndex(r => r.teamId === teamId) + 1;
  if (n <= 4) return { kind: 'in', seed: n, gb: 0, conf: me.conference };
  if (n <= 7) return { kind: 'pi', seed: n, gb: 0, conf: me.conference };
  return { kind: 'out', seed: n, gb: sd[6] ? gamesBack(me, sd[6]) : 0, conf: me.conference };
}

/** Clave del texto «a N juegos de»: tied · half · one · n. */
export const gbKey = (x: number) => (x <= 0 ? 'tied' : x === 0.5 ? 'half' : x === 1 ? 'one' : 'n');

// ── Calendario de un equipo ──────────────────────────────────────────────────

export const isFinal = (g: NflIndexGameRow) => g.homeScore != null && g.awayScore != null && /^(FT|AOT)$/.test(g.statusShort);

/** Partidos de temporada regular de un equipo, por fecha (`teamGames()`). */
export function teamGames(ix: NflSeasonIndex | null | undefined, teamId: string): NflIndexGameRow[] {
  if (!ix) return [];
  const reg = new Set(ix.weeks.filter(w => w.stage === 'reg').map(w => w.index));
  return ix.games.filter(g => reg.has(g.round) && (g.homeId === teamId || g.awayId === teamId)).sort((a, b) => a.timestamp - b.timestamp);
}

export type Res = 'g' | 'p' | 'e';
/** Resultado de un equipo en un partido terminado (`resOf()`). */
export function resOf(g: NflIndexGameRow, teamId: string): Res {
  const me = g.homeId === teamId ? g.homeScore ?? 0 : g.awayScore ?? 0;
  const op = g.homeId === teamId ? g.awayScore ?? 0 : g.homeScore ?? 0;
  return me > op ? 'g' : me < op ? 'p' : 'e';
}

/** Semanas de descanso de un equipo (entre su primer y su último partido de temporada regular). */
export function byeWeeks(ix: NflSeasonIndex | null | undefined, gs: NflIndexGameRow[]): NflWeek[] {
  if (!ix || !gs.length) return [];
  const first = gs[0].round, last = gs[gs.length - 1].round;
  return ix.weeks.filter(w => w.stage === 'reg' && w.index > first && w.index < last && !gs.some(g => g.round === w.index));
}

/** Puntos por cuarto a favor y en contra, sumados en sus partidos terminados. */
export function quarters(fin: NflIndexGameRow[], teamId: string) {
  const q = [0, 1, 2, 3].map(k => [
    fin.reduce((a, g) => a + ((g.homeId === teamId ? g.homeQuarters : g.awayQuarters)?.[k] || 0), 0),
    fin.reduce((a, g) => a + ((g.homeId === teamId ? g.awayQuarters : g.homeQuarters)?.[k] || 0), 0),
  ]);
  return { q, n: fin.length || 1 };
}

/** La semana en curso (`curWeek()`): la primera cuyo último partido empezó hace menos de 30 horas. */
export function currentWeek(ix: NflSeasonIndex, nowSec = Date.now() / 1000): NflWeek | null {
  if (!ix.weeks.length) return null;
  return ix.weeks.find(w => w.games[w.games.length - 1].timestamp + 30 * 3600 > nowSec) ?? ix.weeks[ix.weeks.length - 1];
}

// ── Posiciones ───────────────────────────────────────────────────────────────

export const GRPS = ['QB', 'RB', 'WR', 'TE', 'DL', 'LB', 'CB', 'S', 'K', 'P'] as const;
export type Grp = (typeof GRPS)[number];
export const GOF: Record<string, Grp> = {
  QB: 'QB', RB: 'RB', FB: 'RB', WR: 'WR', TE: 'TE', DT: 'DL', DE: 'DL', NT: 'DL', DL: 'DL', LB: 'LB', OLB: 'LB', ILB: 'LB', MLB: 'LB',
  CB: 'CB', DB: 'CB', S: 'S', FS: 'S', SS: 'S', PK: 'K', K: 'K', P: 'P',
};
export const OFFG: Grp[] = ['QB', 'RB', 'WR', 'TE'];
/** Posiciones con nombre propio (`POS`): las demás se muestran como vienen. */
export const POS_KEYS = ['QB', 'RB', 'FB', 'WR', 'TE', 'OT', 'T', 'G', 'C', 'OL', 'DE', 'DT', 'NT', 'DL', 'LB', 'OLB', 'ILB', 'MLB', 'CB', 'S', 'FS', 'SS', 'DB', 'PK', 'K', 'P', 'LS'];

export type Kind = 'QB' | 'RB' | 'WR' | 'D' | 'K' | 'P';
/** Qué se muestra de cada jugador (`KIND()`). */
export function kindOf(pos: string | null | undefined): Kind {
  const k = GOF[pos ?? ''];
  return k === 'QB' || k === 'RB' || k === 'K' || k === 'P' ? k : k === 'WR' || k === 'TE' ? 'WR' : 'D';
}

// ── Reporte de lesiones (`injAll()`, `injOf()`) ─────────────────────────────

export type InjKind = 'inact' | 'il' | 'out' | 'q';
export interface InjRow {
  pid: string;
  name: string;
  date: string;
  wk: number | null;
  kind: InjKind;
  /** inactive · il · PUP · NFI · suspended · out · doubtful · questionable · inDoubt · (texto del proveedor). */
  label: string;
  /** Zonas del cuerpo en inglés (se traducen) o '@coach'. */
  body: string[];
  ret: number | null;
  inj?: boolean;
  missed?: number;
  until?: number;
  status: string;
}

export function readInjuries(list: NflInjury[]): InjRow[] {
  return list.map(({ playerId, name, date, status, description: desc }) => {
    const wk = /(?:for|until) Week (\d+)/i.exec(desc);
    const ret = /Expected Return - Week (\d+)/i.exec(desc);
    const body = desc.replace(/^I\.L\.\s*-\s*/, '')
      .split(/\s*-?\s*(?:Questionable|Doubtful|Out for|Inactive for|Physically Unable|NFI-R|Expected Return|Suspended|Coach's)/i)[0]
      .split(' - ').map(x => x.trim()).filter(Boolean);
    const o = { pid: playerId, name, date, wk: wk ? +wk[1] : null, body, ret: ret ? +ret[1] : null, status };
    if (/Inactive for Week/i.test(desc)) {
      const coach = /Coach's Decision/i.test(desc);
      return { ...o, kind: 'inact' as const, label: 'inactive', inj: !coach, body: coach ? ['@coach'] : [status], ret: null };
    }
    if (status === 'I.L.') return { ...o, kind: 'il' as const, label: 'il' };
    if (status === 'PUP' || status === 'NFI') return { ...o, kind: 'il' as const, label: status };
    if (status === 'Suspension' || status === 'Suspended') return { ...o, kind: 'out' as const, label: 'suspended', body: [], until: wk ? +wk[1] : undefined };
    if (/Out for Week/i.test(desc)) return { ...o, kind: 'out' as const, label: 'out' };
    if (/Doubtful/i.test(desc + status)) return { ...o, kind: 'q' as const, label: 'doubtful' };
    return { ...o, kind: 'q' as const, label: status === 'Questionable' ? 'questionable' : status };
  });
}

export const weekNo = (key: string) => {
  const m = /^reg_(\d+)$/.exec(key);
  return m ? +m[1] : null;
};

export interface InjOf { inact: InjRow[]; out: InjRow[]; q: InjRow[]; il: InjRow[]; wk: number | null }

/** Lo que aplica a un partido por jugar (`injOf()` con el partido sin jugar). */
export function injFor(doc: NflInjuriesDoc | null | undefined, roundKey: string, ts: number): InjOf {
  const wk = weekNo(roundKey);
  const o: InjOf = { inact: [], out: [], q: [], il: [], wk };
  for (const x of readInjuries(doc?.report ?? [])) {
    if (x.kind === 'il') o.il.push(x);
    else if (x.kind === 'inact') { if (wk != null && x.wk === wk - 1 && x.inj) o.q.push({ ...x, label: 'inDoubt', missed: x.wk ?? undefined }); }
    else if (x.wk === wk) o[x.kind].push(x);
  }
  void ts;
  return o;
}

export type Depth = Record<Grp, string[]>;
/** Organigrama para el próximo partido (`depth()` sin jugar): sin lesionados, inactivos ni descartados. */
export function depthFor(team: NflTeamDoc | null | undefined, inj: InjOf): Depth {
  const out = new Set([...inj.il, ...inj.inact, ...inj.out].map(x => x.pid));
  const dc = team?.depth ?? {};
  const o = {} as Depth;
  for (const k of GRPS) o[k] = (dc[k] ?? []).filter(id => !out.has(id));
  return o;
}

export interface Lineup { d: Depth; n: Record<Grp, number>; doubt: Map<string, InjRow> }
/** Titulares por grupo (`lineup()`): cuatro de línea, apoyadores hasta siete, dos esquineros y dos profundos. */
export function lineupFor(d: Depth, inj: InjOf, pos: (id: string) => string | null): Lineup {
  const dl = d.DL.slice(0, 4), lb = d.LB.slice(0, 7 - dl.length), cb = d.CB.slice(0, 2), s = d.S.slice(0, 2);
  const rest = [...d.CB.slice(2), ...d.S.slice(2), ...d.LB.slice(lb.length)];
  while (dl.length + lb.length + cb.length + s.length < 11 && rest.length) {
    const id = rest.shift()!;
    const g = GOF[pos(id) ?? ''];
    (g === 'CB' ? cb : g === 'S' ? s : lb).push(id);
  }
  const wr = d.WR.slice(0, 3);
  return {
    d,
    n: { QB: 1, RB: 1, WR: Math.max(1, wr.length), TE: 1, DL: Math.max(1, dl.length), LB: Math.max(1, lb.length), CB: Math.max(1, cb.length), S: Math.max(1, s.length), K: 1, P: 1 },
    doubt: new Map(inj.q.map(x => [x.pid, x])),
  };
}

// ── Rating de pasador de una temporada (`ssRating()`) ───────────────────────

export function ssRating(ss: Record<string, number> | null | undefined): number {
  if (!ss || !ss.pa) return 0;
  const cl = (v: number) => Math.max(0, Math.min(2.375, v));
  const a = cl(((ss.pc || 0) / ss.pa - 0.3) * 5);
  const b = cl(((ss.py || 0) / ss.pa - 3) * 0.25);
  const c = cl(((ss.ptd || 0) / ss.pa) * 20);
  const d = cl(2.375 - ((ss.pin || 0) / ss.pa) * 25);
  return Math.round(((a + b + c + d) / 6) * 1000) / 10;
}
