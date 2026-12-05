// Textos del béisbol que salen de los datos (bb.js del prototipo): nombre de cada
// liga, de cada ronda (`KIND`), la etapa de un juego («LMP · Segunda vuelta»,
// `stageOf`), la media entrada en corto («Alta 5.ª», `segShort`), cómo va la serie
// («Juego 2 de 3 · Serie 1–1», `serieTxt`) y lo que va de la entrada en vivo
// («2 carreras de Yankees en esta entrada»).
import type { TFunction } from 'i18next';
import { bbIndexFinal, bbIndexWinner, bbLeagueKey, type BbLeagueKey, type BbSeasonIndex } from '../../services/baseball/read';
import { bbIsPost, type BbGameDoc, type BbKind } from '../../services/baseball/types';

/** «MLB», «LMB», «LMP» (`LGS[k].n`). */
export const BB_LEAGUE_SHORT: Record<BbLeagueKey, string> = { mlb: 'MLB', lmb: 'LMB', lmp: 'LMP' };

/** «Playoffs» en la LMP, «Postemporada» en MLB y LMB (`POST`). */
export const bbPostLabel = (k: BbLeagueKey, t: TFunction) => t(k === 'lmp' ? 'bb.lg.playoffs' : 'bb.lg.post');

export const bbKindLabel = (kind: BbKind, t: TFunction) => t(`bb.kind.${kind}`);

/** La etapa de un juego (`stageOf`): en la LMP de esta temporada, su vuelta; si no, la ronda o «Temporada regular». */
export function bbStage(g: Pick<BbGameDoc, 'lg' | 'kind' | 'timestamp' | 'season'>, half2From: number | null | undefined, lmpSeason: string | null, t: TFunction): string {
  if (g.lg === 'lmp' && g.kind === 'r' && half2From && g.season === lmpSeason) return t(g.timestamp >= half2From ? 'bb.half2' : 'bb.half1');
  return bbKindLabel(g.kind || 'r', t);
}

/** «LMP · Segunda vuelta» (encabezado de sección y línea de Favoritos). */
export function bbCompLabel(g: Pick<BbGameDoc, 'lg' | 'kind' | 'timestamp' | 'season'>, half2From: number | null | undefined, lmpSeason: string | null, t: TFunction): string {
  return `${BB_LEAGUE_SHORT[bbLeagueKey(g.lg)]} · ${bbStage(g, half2From, lmpSeason, t)}`;
}

/** «Alta 5.ª», «Baja 5.ª», «Extra» (`segShort`). */
export function bbSegShort(g: Pick<BbGameDoc, 'inning' | 'half'>, t: TFunction): string {
  if (g.half === 2 || (g.inning ?? 0) > 9) return t('bb.extraShort');
  if (g.inning == null || g.half == null) return '';
  return t(g.half ? 'bb.bottomN' : 'bb.topN', { n: g.inning });
}

/** Carreras del equipo que batea en la media entrada en curso (null en extra o sin dato). */
export function bbHalfRuns(g: BbGameDoc): { side: 'away' | 'home'; runs: number } | null {
  if (g.status !== 'live' || g.inning == null || g.half == null || g.half === 2 || g.inning > 9) return null;
  const side = g.half ? 'home' : 'away';
  const runs = (side === 'home' ? g.homeInnings : g.awayInnings)[g.inning - 1];
  return runs ? { side, runs } : null;
}

/** ¿Terminó el juego con entradas extra? / ¿en menos de nueve entradas? */
export const bbExtra = (g: BbGameDoc) => g.homeExtra != null || g.awayExtra != null;

/**
 * Cómo va la serie (`serieTxt`): «Juego 2 de 3 · Serie 1–1», «Juego 3 de 3 · Charros barre la serie»,
 * «Juego 5 · Tomateros gana la serie 4–1». Los juegos anteriores salen del calendario de la temporada; si falta
 * alguno, solo dice qué juego es.
 */
export function bbSerieTxt(g: BbGameDoc, ix: BbSeasonIndex | null | undefined, t: TFunction): string {
  const s = g.series;
  if (!s || s.kind === 'asg') return '';
  const post = bbIsPost(s.kind);
  const tot = s.of || s.games.length;
  const i = Math.max(0, s.n - 1);
  if (!post && tot < 2) return '';
  const head = post ? t('bb.serie.game', { n: i + 1 }) : t('bb.serie.gameOf', { n: i + 1, m: tot });
  const f = g.status === 'finished' && g.homeScore != null && g.awayScore != null;
  const name = (id: string) => (id === g.home.id ? g.home.shortName : g.away.shortName);
  let wh = 0, wa = 0, miss = false;
  for (let k = 0; k < (f ? i + 1 : i); k++) {
    const id = s.games[k];
    if (id === g.id) {
      if (g.winner === 'home') wh++; else if (g.winner === 'away') wa++;
      continue;
    }
    const r = ix?.byId.get(id);
    if (!r) { miss = true; continue; }
    if (!bbIndexFinal(r)) continue;
    const w = bbIndexWinner(r);
    if (w === g.home.id) wh++; else if (w === g.away.id) wa++;
  }
  if (miss) return head;
  const lead = wh > wa ? g.home.id : wa > wh ? g.away.id : null;
  const hi = Math.max(wh, wa), lo = Math.min(wh, wa), last = i === tot - 1;
  const up = () => t('bb.serie.up', { team: name(lead!), hi, lo });
  if (!f) return i === 0 ? head : `${head} · ${lead ? up() : t('bb.serie.even', { hi, lo })}`;
  if (post) {
    const best = s.best ?? 7;
    return `${head} · ${hi > best / 2 && lead ? t('bb.serie.wins', { team: name(lead), hi, lo }) : lead ? up() : t('bb.serie.tied', { hi, lo })}`;
  }
  if (last) {
    if (!lead) return `${head} · ${t('bb.serie.split', { hi, lo })}`;
    return `${head} · ${lo === 0 && tot >= 3 ? t('bb.serie.sweep', { team: name(lead) }) : t('bb.serie.wins', { team: name(lead), hi, lo })}`;
  }
  return `${head} · ${lead ? up() : t('bb.serie.even', { hi, lo })}`;
}
