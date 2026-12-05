/**
 * la/live.ts — lo que cada poller en vivo llama para las Live Activities de NBA, NFL, béisbol y F1.
 *
 * Sin consultas extra al proveedor: todo sale de lo que el poller acaba de escribir
 * (bk_games + bk_game_details, nfl_games + nfl_game_details, la sesión de f1_gp). Solo se
 * leen los detalles de los partidos que tienen alguna tarjeta abierta.
 *   - En cada lectura del poller: los registros de sus partidos (1 consulta) y el envío.
 *   - Una vez por minuto (`deep`): rescate de los registros abiertos cuyo partido ya no sale
 *     en el poller (el final que falló una vez) y la pasada de las automáticas.
 * Nunca lanza: corre dentro del poller.
 */

import * as logger from 'firebase-functions/logger';
import { db } from '../admin-init';
import {
  BK_COL,
  bkSeasonKey,
  type BkGameDetailDoc,
  type BkGameDoc,
  type BkOddsDoc,
  type BkStandingsDoc,
} from '../shared/basketball/model';
import {
  NFL_COL,
  type NflGameDetailDoc,
  type NflGameDoc,
  type NflOddsDoc,
  type NflStandingsDoc,
} from '../shared/nfl/model';
import {
  BB_COL,
  bbSeasonKey as bbSeasonKeyOf,
  type BbGameDetailDoc,
  type BbGameDoc,
  type BbOddsDoc,
  type BbStandingsDoc,
} from '../shared/baseball/model';
import type { SeriesCount } from '../baseball/detect';
import { bbAttributes, bbKey, buildBbState } from './bb';
import type { F1GpDoc, F1SeasonDoc, F1SessionDoc } from '../shared/f1/model';
import type { LiveActivityDevice } from '../live-activity-contract';
import { autoStartPass, DEVICES_COL, type AutoGame } from './auto';
import { bkAttributes, bkAwayLeft, bkKey, buildBkState } from './bk';
import { buildNflState, nflAttributes, nflKey } from './nfl';
import { buildF1State, f1Attributes, f1Key, f1MineOf, f1Observe, f1Sessions, type F1Mem } from './f1';
import { autoEnabled, openRegsOf, regsFor, sendGames, sportsEnabled, type LaGame, type Reg } from './send';

export const STATE_COL = 'la_state';

// ── Caché de la instancia (las tablas y el mercado cambian poco) ─────────────

const memo = new Map<string, { at: number; v: unknown }>();
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.v as T;
  const v = await load();
  memo.set(key, { at: Date.now(), v });
  if (memo.size > 500) for (const k of [...memo.keys()].slice(0, 100)) memo.delete(k);
  return v;
}
const read = async <T>(path: string) => {
  const s = await db.doc(path).get();
  return s.exists ? (s.data() as T) : null;
};
const readAll = async <T>(paths: string[]): Promise<Array<T | null>> => {
  if (!paths.length) return [];
  const snaps = await db.getAll(...paths.map(p => db.doc(p)));
  return snaps.map(s => (s.exists ? (s.data() as T) : null));
};

const TEN_MIN = 10 * 60_000;

/** Junta los registros del ciclo con los abiertos que ya no salen en el poller (una vez por minuto). */
async function withOrphans(sport: 'bk' | 'nfl' | 'f1' | 'bb', keys: string[], deep: boolean) {
  const regs = await regsFor(keys);
  const orphans: Reg[] = [];
  if (deep) {
    const seen = new Set(keys);
    for (const r of await openRegsOf(sport)) {
      if (seen.has(r.data.matchId)) continue;
      orphans.push(r);
      const list = regs.get(r.data.matchId) ?? [];
      if (!list.some(x => x.ref.path === r.ref.path)) list.push(r);
      regs.set(r.data.matchId, list);
    }
  }
  return { regs, orphanKeys: [...new Set(orphans.map(r => r.data.matchId))] };
}

// ── NBA ───────────────────────────────────────────────────────────────────────

export async function laBasketball(rows: BkGameDoc[], opts: { deep: boolean }): Promise<void> {
  if (!sportsEnabled() && !autoEnabled()) return;
  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const byKey = new Map(rows.map(g => [bkKey(g.id), g]));
    const standingsOf = (g: BkGameDoc) => cached(`bks:${g.leagueId}_${g.season}`, TEN_MIN,
      () => read<BkStandingsDoc>(`${BK_COL.standings}/${bkSeasonKey(g.leagueId, g.season)}`));
    const oddsOf = (g: BkGameDoc) => (g.status === 'scheduled'
      ? cached(`bko:${g.id}`, TEN_MIN, () => read<BkOddsDoc>(`${BK_COL.odds}/${g.id}`)) : Promise.resolve(null));

    if (sportsEnabled()) {
      const { regs, orphanKeys } = await withOrphans('bk', [...byKey.keys()], opts.deep);
      const lost = orphanKeys.filter(k => !byKey.has(k));
      (await readAll<BkGameDoc>(lost.map(k => `${BK_COL.games}/${k.slice(3)}`)))
        .forEach(g => { if (g) byKey.set(bkKey(g.id), g); });
      const keys = [...byKey.keys()].filter(k => regs.get(k)?.some(r => !r.data.ended));
      if (keys.length) {
        const details = await readAll<BkGameDetailDoc>(keys.map(k => `${BK_COL.details}/${k.slice(3)}`));
        const games: LaGame[] = [];
        for (let i = 0; i < keys.length; i++) {
          const g = byKey.get(keys[i])!;
          const odds = await oddsOf(g);
          const built = buildBkState(g, details[i], odds, nowSec);
          const [L, R] = bkAwayLeft(g) ? [g.awayTeam, g.homeTeam] : [g.homeTeam, g.awayTeam];
          games.push({
            key: keys[i], sport: 'bk', build: () => built,
            attrs: bkAttributes(g, await standingsOf(g)), logos: { home: L.logo, away: R.logo },
          });
        }
        await sendGames(games, regs);
      }
    }

    if (opts.deep && autoEnabled()) {
      const autos: AutoGame[] = rows.map(g => {
        const [L, R] = bkAwayLeft(g) ? [g.awayTeam, g.homeTeam] : [g.homeTeam, g.awayTeam];
        return {
          key: bkKey(g.id), sport: 'bk', kickoff: g.timestamp,
          over: g.status === 'finished' || ['CANC', 'POST', 'ABD', 'AWD'].includes(String(g.statusShort)),
          teams: [`bk:${g.homeTeam.id}`, `bk:${g.awayTeam.id}`],
          title: `🏀 ${bkAwayLeft(g) ? `${L.shortName} en ${R.shortName}` : `${L.shortName} vs ${R.shortName}`}`,
          logos: { home: L.logo, away: R.logo },
          async build() {
            const d = g.status === 'scheduled' ? null : await read<BkGameDetailDoc>(`${BK_COL.details}/${g.id}`);
            return { attrs: bkAttributes(g, await standingsOf(g)), state: buildBkState(g, d, await oddsOf(g), nowSec).state };
          },
        };
      });
      await autoStartPass(autos, nowSec);
    }
  } catch (err) {
    logger.warn('la bk: falló', { err: String(err) });
  }
}

// ── NFL ───────────────────────────────────────────────────────────────────────

export async function laNfl(rows: NflGameDoc[], opts: { deep: boolean }): Promise<void> {
  if (!sportsEnabled() && !autoEnabled()) return;
  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const byKey = new Map(rows.map(g => [nflKey(g.id), g]));
    const standingsOf = (g: NflGameDoc) => cached(`nfls:${g.season}`, TEN_MIN,
      () => read<NflStandingsDoc>(`${NFL_COL.standings}/${g.season}`));
    const oddsOf = (g: NflGameDoc) => (g.status === 'scheduled'
      ? cached(`nflo:${g.id}`, TEN_MIN, () => read<NflOddsDoc>(`${NFL_COL.odds}/${g.id}`)) : Promise.resolve(null));

    if (sportsEnabled()) {
      const { regs, orphanKeys } = await withOrphans('nfl', [...byKey.keys()], opts.deep);
      const lost = orphanKeys.filter(k => !byKey.has(k));
      (await readAll<NflGameDoc>(lost.map(k => `${NFL_COL.games}/${k.slice(4)}`)))
        .forEach(g => { if (g) byKey.set(nflKey(g.id), g); });
      const keys = [...byKey.keys()].filter(k => regs.get(k)?.some(r => !r.data.ended));
      if (keys.length) {
        const details = await readAll<NflGameDetailDoc>(keys.map(k => `${NFL_COL.details}/${k.slice(4)}`));
        const games: LaGame[] = [];
        for (let i = 0; i < keys.length; i++) {
          const g = byKey.get(keys[i])!;
          const built = buildNflState(g, details[i], await oddsOf(g), nowSec);
          games.push({
            key: keys[i], sport: 'nfl', build: () => built,
            attrs: nflAttributes(g, await standingsOf(g)), logos: { home: g.awayTeam.logo, away: g.homeTeam.logo },
          });
        }
        await sendGames(games, regs);
      }
    }

    if (opts.deep && autoEnabled()) {
      const autos: AutoGame[] = rows.map(g => ({
        key: nflKey(g.id), sport: 'nfl', kickoff: g.timestamp,
        over: g.status === 'finished' || ['CANC', 'PST'].includes(String(g.statusShort)),
        teams: [`nfl:${g.homeTeam.id}`, `nfl:${g.awayTeam.id}`],
        title: `🏈 ${g.awayTeam.shortName} en ${g.homeTeam.shortName}`,
        logos: { home: g.awayTeam.logo, away: g.homeTeam.logo },
        async build() {
          const d = g.status === 'scheduled' ? null : await read<NflGameDetailDoc>(`${NFL_COL.details}/${g.id}`);
          return { attrs: nflAttributes(g, await standingsOf(g)), state: buildNflState(g, d, await oddsOf(g), nowSec).state };
        },
      }));
      await autoStartPass(autos, nowSec);
    }
  } catch (err) {
    logger.warn('la nfl: falló', { err: String(err) });
  }
}

// ── Béisbol ───────────────────────────────────────────────────────────────────

export async function laBaseball(rows: BbGameDoc[], opts: { deep: boolean }): Promise<void> {
  if (!sportsEnabled() && !autoEnabled()) return;
  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const byKey = new Map(rows.map(g => [bbKey(g.id), g]));
    const standingsOf = (g: BbGameDoc) => cached(`bbs:${g.leagueId}_${g.season}`, TEN_MIN,
      () => read<BbStandingsDoc>(`${BB_COL.standings}/${bbSeasonKeyOf(g.leagueId, g.season)}`));
    const oddsOf = (g: BbGameDoc) => (g.status === 'scheduled'
      ? cached(`bbo:${g.id}`, TEN_MIN, () => read<BbOddsDoc>(`${BB_COL.odds}/${g.id}`)) : Promise.resolve(null));
    // Cómo queda la serie (solo al final): las filas de los otros juegos de la serie.
    const seriesOf = async (g: BbGameDoc): Promise<SeriesCount | null> => {
      if (g.status !== 'finished' || !g.series) return null;
      const others = await readAll<BbGameDoc>(g.series.games.filter(id => id !== g.id).map(id => `${BB_COL.games}/${id}`));
      const c: SeriesCount = { away: 0, home: 0 };
      for (const r of [...others, g]) {
        if (!r || r.status !== 'finished' || !r.winner) continue;
        const w = r.winner === 'home' ? r.home.id : r.away.id;
        if (w === g.away.id) c.away++; else if (w === g.home.id) c.home++;
      }
      return c;
    };

    if (sportsEnabled()) {
      const { regs, orphanKeys } = await withOrphans('bb', [...byKey.keys()], opts.deep);
      const lost = orphanKeys.filter(k => !byKey.has(k));
      (await readAll<BbGameDoc>(lost.map(k => `${BB_COL.games}/${k.slice(3)}`)))
        .forEach(g => { if (g) byKey.set(bbKey(g.id), g); });
      const keys = [...byKey.keys()].filter(k => regs.get(k)?.some(r => !r.data.ended));
      if (keys.length) {
        const details = await readAll<BbGameDetailDoc>(keys.map(k => `${BB_COL.details}/${k.slice(3)}`));
        const games: LaGame[] = [];
        for (let i = 0; i < keys.length; i++) {
          const g = byKey.get(keys[i])!;
          const built = buildBbState(g, details[i], await oddsOf(g), nowSec, await seriesOf(g));
          games.push({
            key: keys[i], sport: 'bb', build: () => built,
            attrs: bbAttributes(g, await standingsOf(g)), logos: { home: g.away.logo, away: g.home.logo },
          });
        }
        await sendGames(games, regs);
      }
    }

    if (opts.deep && autoEnabled()) {
      const autos: AutoGame[] = rows.map(g => ({
        key: bbKey(g.id), sport: 'bb', kickoff: g.timestamp,
        over: g.status === 'finished' || g.status === 'canceled' || g.status === 'postponed',
        teams: [`bb:${g.home.club ?? g.home.id}`, `bb:${g.away.club ?? g.away.id}`], // el club: Charros vale en sus dos ligas
        title: `⚾ ${g.away.shortName} en ${g.home.shortName}`,
        logos: { home: g.away.logo, away: g.home.logo },
        async build() {
          const d = g.status === 'scheduled' ? null : await read<BbGameDetailDoc>(`${BB_COL.details}/${g.id}`);
          return { attrs: bbAttributes(g, await standingsOf(g)), state: buildBbState(g, d, await oddsOf(g), nowSec).state };
        },
      }));
      await autoStartPass(autos, nowSec);
    }
  } catch (err) {
    logger.warn('la bb: falló', { err: String(err) });
  }
}

// ── F1 (carrera y sprint) ─────────────────────────────────────────────────────

type Names = Pick<F1SeasonDoc, 'drivers' | 'teams'>;

/**
 * Una sesión del poller de F1: antes de las luces (para las automáticas), en cada lectura en
 * vivo y al terminar. `status` es el texto de estado del proveedor (para la bandera roja).
 */
export async function laF1(
  gp: F1GpDoc,
  s: F1SessionDoc,
  status: string | null,
  names: Names,
  opts: { deep: boolean },
): Promise<void> {
  if (!f1Sessions.has(s.k) || (!sportsEnabled() && !autoEnabled())) return;
  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const key = f1Key(s.id);
    // laDevices/{uid}_{dispositivo}, como lo escribe la app.
    const devOf = (uid: string | undefined, id: string | undefined) => (uid && id
      ? cached(`dev:${uid}_${id}`, 2 * 60_000, () => read<LiveActivityDevice>(`${DEVICES_COL}/${uid}_${id}`)) : Promise.resolve(null));
    const rowsForMine = s.st === 'sched' ? (s.grid ?? []) : (s.R ?? []);

    // Memoria de la sesión: nuevo líder, paradas, bandera roja.
    let mem: F1Mem = {};
    if (sportsEnabled() && s.st !== 'sched') {
      const memRef = db.collection(STATE_COL).doc(key);
      const snap = await memRef.get();
      const prev = (snap.data() as (F1Mem & { at?: number }) | undefined) ?? {};
      // Memoria vieja (el poller no la tocó en 3 min): solo sirve de base, sin inventar eventos.
      const base: F1Mem = prev.at && nowSec - prev.at <= 180 ? prev : { leader: undefined, pits: undefined, ev: prev.ev, evAt: prev.evAt };
      mem = f1Observe(base, s, status, names, nowSec);
      if (JSON.stringify(mem) !== JSON.stringify(base) || !prev.at || nowSec - prev.at > 60) {
        await memRef.set({ ...mem, at: nowSec });
      }
    }

    if (sportsEnabled()) {
      const regs = await regsFor([key]);
      if (regs.get(key)?.some(r => !r.data.ended)) {
        const attrs = f1Attributes(gp, s);
        await sendGames([{
          key, sport: 'f1', attrs,
          async build(reg) {
            const dev = await devOf(reg.userId, reg.deviceId);
            const mine = dev ? f1MineOf(dev.follows ?? [], rowsForMine, names) : null;
            return buildF1State(s, names, mem, status, mine, nowSec);
          },
        }], regs);
      }
    }

    if (opts.deep && autoEnabled() && s.st !== 'done' && s.st !== 'canc') {
      const teams = [
        ...Object.keys(names.drivers ?? {}).map(d => `f1d:${d}`),
        ...Object.keys(names.teams ?? {}).map(t => `f1t:${t}`),
      ];
      await autoStartPass([{
        key, sport: 'f1', kickoff: Math.floor(Date.parse(s.d) / 1000), over: false, teams,
        title: `🏁 ${f1Attributes(gp, s).leagueName.replace(/^F1 · /, '')}`,
        async build(device) {
          const mine = f1MineOf(device.follows ?? [], rowsForMine, names);
          return { attrs: f1Attributes(gp, s), state: buildF1State(s, names, mem, status, mine, nowSec).state };
        },
      }], nowSec);
    }
  } catch (err) {
    logger.warn('la f1: falló', { err: String(err) });
  }
}
