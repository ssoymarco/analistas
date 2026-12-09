// Zonas de la tabla (a qué clasifica cada lugar): salen de la descripción que la
// competencia pone en cada renglón («Promotion - Champions League (League phase)»,
// «Relegation - Championship», «Promotion - Championship (Play Offs: Semi-finals)»…).
//
// Revisado con las tablas reales el 5-dic-2026 (pedido del dueño): antes
// «Championship» se leía como «Champions» (el descenso de la Premier salía como
// Champions League), el ascenso de las segundas divisiones no se pintaba y sus
// liguillas de ascenso salían como «Fase final». Se probó con las descripciones
// reales de la Premier, Championship, Segunda, 2. Bundesliga, Serie A, Portugal,
// Eredivisie, Escocia, Champions, MLS, Liga MX, Dinamarca, Argentina y Arabia.
import type { LeagueStanding } from '../../../../data/types';
import type { V2Tokens } from '../../../../theme/v2';

/**
 * 1: torneo principal o ascenso directo · 2: segunda plaza o liguilla de ascenso ·
 * 3: tercera plaza o fase previa · r: descenso · rp: repechaje por no descender · 0: nada.
 */
export type Zone = 0 | 1 | 2 | 3 | 'r' | 'rp';

export type ZoneKey =
  | 'relegation' | 'relegationPlayoff' | 'playIn' | 'finals' | 'promotion' | 'promotionPlayoff' | 'prelim'
  | 'z1' | 'z2' | 'z3';

/** Nombre de la zona: el torneo (nombre propio, no se traduce) o una clave de `mx.tabla.zone`. */
export interface ZoneLabel { text?: string; key?: ZoneKey }

export interface ZoneInfo { zone: Zone; label: ZoneLabel }

/** Lo que hace falta saber de toda la tabla para leer un renglón. */
export interface ZoneCtx {
  /** Es una segunda división: algún renglón asciende directo («Promotion - Premier League», «Promotion»). */
  second: boolean;
  /** Cuántos renglones llevan cada descripción. */
  count: Map<string, number>;
}

const NONE: ZoneInfo = { zone: 0, label: {} };

/** Torneos continentales: su nombre en la leyenda y su zona. El orden importa (lo más específico primero). */
const CONTINENTAL: { re: RegExp; text: string; zone: 1 | 2 | 3 }[] = [
  { re: /afc champions league 2/i, text: 'AFC Champions League 2', zone: 2 },
  { re: /afc champions league/i, text: 'AFC Champions League', zone: 1 },
  { re: /caf champions league/i, text: 'CAF Champions League', zone: 1 },
  { re: /concacaf champions/i, text: 'Concacaf Champions Cup', zone: 1 },
  { re: /gulf club champions league/i, text: 'Gulf Club Champions League', zone: 3 },
  { re: /champions league/i, text: 'Champions League', zone: 1 },
  { re: /europa league/i, text: 'Europa League', zone: 2 },
  { re: /conference league/i, text: 'Conference League', zone: 3 },
  { re: /libertadores|\blibc\b/i, text: 'Copa Libertadores', zone: 1 },
  { re: /sudamericana/i, text: 'Copa Sudamericana', zone: 2 },
  { re: /confederation cup/i, text: 'CAF Confederation Cup', zone: 2 },
];
const continental = (s: string) => CONTINENTAL.find(c => c.re.test(s)) ?? null;

const PLAYOFF = /play.?offs?|quadrangular|cuadrangular/i;
/** «Promotion» o «Promotion - Premier League»: ascenso directo (sin liguilla ni torneo continental). */
const isDirectPromotion = (d: string) => {
  const m = /^promotion(?: - ([^()]+))?$/i.exec(d.trim());
  return !!m && !continental(m[1] ?? '');
};

export function zoneCtx(rows: Pick<LeagueStanding, 'description'>[]): ZoneCtx {
  const count = new Map<string, number>();
  let second = false;
  for (const r of rows) {
    const d = (r.description ?? '').trim();
    if (!d) continue;
    count.set(d, (count.get(d) ?? 0) + 1);
    if (isDirectPromotion(d)) second = true;
  }
  return { second, count };
}

/** La zona y el nombre de un renglón. */
export function zoneInfo(description: string | null | undefined, ctx: ZoneCtx): ZoneInfo {
  const d = (description ?? '').trim();
  if (!d) return NONE;
  const low = d.toLowerCase();

  // La liga se parte en grupos a mitad de temporada (Escocia, Grecia, Bélgica…): no es una zona.
  if (/(championship|relegation|conference league|qualifying) (group|round)/.test(low)) return NONE;

  // Descenso y repechaje por no descender.
  if (low.includes('relegation')) {
    if (PLAYOFF.test(low) || /\(relegation\)/.test(low)) return { zone: 'rp', label: { key: 'relegationPlayoff' } };
    return { zone: 'r', label: { key: 'relegation' } };
  }

  // «Promotion - X (…)»: X es a dónde va; lo de los paréntesis, cómo.
  const m = /^promotion(?: - ([^(]+?))?\s*(?:\((.*)\))?$/i.exec(d);
  const target = (m?.[1] ?? '').trim();
  const how = (m?.[2] ?? '').trim();

  // Segunda división: ascenso directo o liguilla de ascenso.
  if (ctx.second && low.startsWith('promotion') && !continental(d)) {
    return PLAYOFF.test(low) || /semi|quarter|final/.test(low)
      ? { zone: 2, label: { key: 'promotionPlayoff' } }
      : { zone: 1, label: { key: 'promotion' } };
  }

  // La tabla de un torneo continental o de una liga con liguilla por el título:
  // «Promotion - Champions League (Play Offs: 1/8-finals)», «Promotion - Liga MX (Apertura - Play Offs: Quarter-finals)».
  const ownPlayoff = !!m && PLAYOFF.test(how) && !continental(how);
  if (ownPlayoff) {
    return /1\/16/.test(how)
      ? { zone: 2, label: { key: 'playIn' } }
      : { zone: 1, label: { key: 'finals' } };
  }

  // A un torneo continental (también dentro del paréntesis: «Promotion - Eredivisie (Conference League - Play Offs)»).
  const c = continental(d);
  if (c) return { zone: c.zone, label: { text: c.text } };
  void target;

  // Descripciones sin nombre de torneo.
  if (/play.?in|reclasif/.test(low)) return { zone: 2, label: { key: 'playIn' } };
  if (/knockout|quarter|semi|1\/8|final/.test(low)) return { zone: 1, label: { key: 'finals' } };
  if (PLAYOFF.test(low) || /qualif/.test(low)) {
    // Con muchos equipos es la ronda por el título (Dinamarca, 6 equipos); con uno o dos, la fase previa europea.
    return (ctx.count.get(d) ?? 0) >= 3
      ? { zone: 1, label: { key: 'finals' } }
      : { zone: 3, label: { key: 'prelim' } };
  }
  return NONE;
}

/** La zona de un renglón. `rows`: toda la tabla (o el grupo), para leerlo en su contexto. */
export function zoneOf(description: string | null | undefined, rows: Pick<LeagueStanding, 'description'>[] = []): Zone {
  return zoneInfo(description, zoneCtx(rows)).zone;
}

export function zoneColor(z: Zone, v: V2Tokens): string | null {
  return z === 1 ? v.emerald : z === 2 ? v.accent : z === 3 ? '#f59e0b' : z === 'r' ? v.live : z === 'rp' ? `${v.live}8c` : null;
}

/** Las zonas de una tabla para la leyenda, en el orden en que aparecen, una por nombre. */
export function zoneLegend(rows: Pick<LeagueStanding, 'description'>[]): { zone: Exclude<Zone, 0>; label: ZoneLabel }[] {
  const ctx = zoneCtx(rows);
  const out: { zone: Exclude<Zone, 0>; label: ZoneLabel }[] = [];
  for (const r of rows) {
    const i = zoneInfo(r.description, ctx);
    if (!i.zone) continue;
    if (out.some(o => o.zone === i.zone && o.label.text === i.label.text && o.label.key === i.label.key)) continue;
    out.push({ zone: i.zone, label: i.label });
  }
  return out;
}
