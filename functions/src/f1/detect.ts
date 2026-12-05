/**
 * f1/detect.ts
 *
 * Pure detection of the Motor notifications (docs/NOTIFICACIONES_REGLAS.md, M1–M7). No Firestore, no FCM:
 * notify.ts sends what this returns (when sending is switched on) and the local script prints it.
 *
 *   M1 reminder      30 / 15 / 5 min before each session (the device chooses the lead)     f1_lead_{n}
 *   M2 result        the session ends: top 3 and, in the fan copies, how your driver / team did   f1_on_res
 *   M3 lights out    the race starts                                                       f1_on_live
 *   M4 retirement    one of your drivers (or of your team) retires in the race or sprint   f1_on_live
 *   M5 chequered     the race ends: the winner (only devices with «Resultado al terminar» off)  f1_on_live && !f1_on_res
 *   M6 rival driver  retires · finishes out of the points · drops out in Q1                 f1_on_rival
 *   M7 rival team    retires a car · leaves without points                                  f1_on_rival
 *
 * Who receives them («Quién lo recibe»): the championship followers of the session's group (f1_all_{g}), the
 * devices that chose that session of that Grand Prix (f1_ses_{id}), and — M1, M2, M3, M4 — the followers of a
 * driver or team that runs (f1_drv_{id} / f1_team_{id}). FCM topics cannot tell a device's own drivers apart, so
 * there is one general copy (for devices without f1_fan) and one copy per driver and per team; they share the
 * collapse id, so a device that gets two shows one.
 *
 * Every condition ends with `!f1_off_{session}`: a session switched off in the Grand Prix's bell gets nothing,
 * even while following the championship or a driver (owner decision, fase 5). To stay within five topics the
 * reminder no longer asks for f1_on_rem: the device holds f1_lead_{n} only while «Recordatorio» is on.
 */

import {
  F1_GROUP,
  F1_SESSION_NAME,
  F1Topics,
  type F1GpDoc,
  type F1ResultRow,
  type F1SeasonDoc,
  type F1SessionDoc,
} from '../shared/f1/model';

export type F1EventKind = 'reminder' | 'result' | 'start' | 'retire' | 'chequered' | 'rivalDriver' | 'rivalTeam';

export interface F1Event {
  kind: F1EventKind;
  rule: 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6' | 'M7';
  gpId: string;
  sessionId: string;
  title: string;
  body: string;
  /** FCM condition (at most five topics). */
  condition: string;
  /** Collapse id shared by the copies of the same event. */
  collapse: string;
  /** Stable id of this copy: it never goes out twice. */
  dedupId: string;
  data: Record<string, string>;
}

const T = (t: string) => `'${t}' in topics`;
const NOT = (t: string) => `!('${t}' in topics)`;

type Names = Pick<F1SeasonDoc, 'drivers' | 'teams'>;

export const gpShort = (g: Pick<F1GpDoc, 'full'>) => g.full.replace(/^Gran Premio/, 'GP');
const dn = (names: Names, id: string) => names.drivers[id]?.s ?? `#${id}`;
const tn = (names: Names, id: string | null) => (id ? names.teams[id]?.n ?? `#${id}` : '');
const ord = (p: number) => `${p}.º`;

function ev(
  e: Omit<F1Event, 'data' | 'collapse'> & { collapse?: string; k?: string },
  extra: Record<string, string> = {},
): F1Event {
  const { k, ...rest } = e;
  return {
    ...rest,
    collapse: e.collapse ?? e.dedupId,
    // `k`: the session's kind, so a tap opens the Grand Prix on that session (F1Gp `tab`).
    data: { sport: 'f1', v: '2', type: e.kind, rule: e.rule, gp: e.gpId, session: e.sessionId, ...(k ? { k } : {}), ...extra },
  };
}

/** Drivers and teams of a session: its rows, else every driver of the season with a team. */
export function entrants(s: F1SessionDoc, names: Names): { d: string[]; t: string[] } {
  const rows = s.R ?? s.Q ?? [];
  const d = rows.length ? rows.map(r => r.d) : Object.entries(names.drivers).filter(([, x]) => x.t).map(([id]) => id);
  const t = [...new Set(rows.length ? rows.map(r => r.t).filter((x): x is string => !!x)
    : Object.values(names.drivers).map(x => x.t).filter((x): x is string => !!x))];
  return { d, t };
}

// ── M1 ────────────────────────────────────────────────────────────────────────

/** Which reminder leads are due now (a 4-minute window, so a late tick still sends it once). */
export function remindersDue(startSec: number, nowSec: number): Array<5 | 15 | 30> {
  return ([30, 15, 5] as const).filter(m => nowSec >= startSec - m * 60 && nowSec < startSec - m * 60 + 4 * 60);
}

export function reminderEvents(g: F1GpDoc, s: F1SessionDoc, lead: 5 | 15 | 30, names: Names): F1Event[] {
  const grp = F1_GROUP[s.k];
  const title = `⏰ ${s.k === 'race' ? 'La carrera' : s.k === 'q' ? 'La clasificación' : s.k === 'sq' ? 'La clasificación sprint' : s.k === 'spr' ? 'El sprint' : `La ${F1_SESSION_NAME[s.k].toLowerCase()}`} del ${gpShort(g)} empieza en ${lead} min`;
  const body = `${g.fl} ${g.circ}`;
  const base = `f1:${s.id}:rem${lead}`;
  const common = { kind: 'reminder' as const, rule: 'M1' as const, gpId: g.id, sessionId: s.id, k: s.k, title, body, collapse: base };
  const on = `${T(F1Topics.lead(lead))} && ${NOT(F1Topics.off(s.id))}`;
  const out = [ev({ ...common, dedupId: base, condition: `(${T(F1Topics.all(grp))} || ${T(F1Topics.session(s.id))}) && ${on}` })];
  const fan = `${NOT(F1Topics.all(grp))} && ${NOT(F1Topics.session(s.id))}`;
  // Followers of a driver or team that runs: the race weekend groups switched on by default (qualifying, sprint, race).
  if (grp !== 'fp') {
    const who = entrants(s, names);
    for (const d of who.d) out.push(ev({ ...common, dedupId: `${base}:d${d}`, condition: `${T(F1Topics.driver(d))} && ${on} && ${fan}` }));
    for (const t of who.t) out.push(ev({ ...common, dedupId: `${base}:t${t}`, condition: `${T(F1Topics.team(t))} && ${on} && ${fan}` }));
  }
  return out;
}

// ── M3 ────────────────────────────────────────────────────────────────────────

export function startEvents(g: F1GpDoc, s: F1SessionDoc, names: Names): F1Event[] {
  if (s.k !== 'race') return [];
  const base = `f1:${s.id}:start`;
  const common = {
    kind: 'start' as const, rule: 'M3' as const, gpId: g.id, sessionId: s.id, k: s.k, collapse: base,
    title: `🚦 ¡Luces fuera en el ${gpShort(g)}!`, body: `${g.fl} ${s.laps ? `${s.laps} vueltas` : 'Carrera'} · ${g.circ}`,
  };
  const on = `${T(F1Topics.on('live'))} && ${NOT(F1Topics.off(s.id))}`;
  const out = [ev({ ...common, dedupId: base, condition: `(${T(F1Topics.all('race'))} || ${T(F1Topics.session(s.id))}) && ${on} && ${NOT(F1Topics.fan)}` })];
  const who = entrants(s, names);
  for (const d of who.d) out.push(ev({ ...common, dedupId: `${base}:d${d}`, condition: `${T(F1Topics.driver(d))} && ${on}` }));
  for (const t of who.t) out.push(ev({ ...common, dedupId: `${base}:t${t}`, condition: `${T(F1Topics.team(t))} && ${on}` }));
  return out;
}

// ── M4 / M6 / M7 (live retirement) ───────────────────────────────────────────

export function retireEvents(g: F1GpDoc, s: F1SessionDoc, r: Pick<F1ResultRow, 'd' | 't' | 'o' | 'l'>, names: Names): F1Event[] {
  if (s.k !== 'race' && s.k !== 'spr') return [];
  const what = r.o === 'DNS' ? 'no sale' : r.o === 'DSQ' ? 'queda descalificado' : 'abandona';
  const lap = r.l != null && r.o !== 'DNS' ? ` · vuelta ${r.l + 1}${s.laps ? ` de ${s.laps}` : ''}` : '';
  const where = `${s.k === 'spr' ? 'Sprint · ' : ''}${gpShort(g)}`;
  const base = `f1:${s.id}:out:${r.d}`;
  const off = NOT(F1Topics.off(s.id));
  const live = `${T(F1Topics.on('live'))} && ${off}`;
  const rival = `${T(F1Topics.on('rival'))} && ${off}`;
  const out: F1Event[] = [];
  const m4 = { kind: 'retire' as const, rule: 'M4' as const, gpId: g.id, sessionId: s.id, k: s.k, collapse: base, title: `💥 ${dn(names, r.d)} ${what}${lap}`, body: where };
  out.push(ev({ ...m4, dedupId: base, condition: `${T(F1Topics.driver(r.d))} && ${live}` }, { driver: r.d }));
  if (r.t) out.push(ev({ ...m4, dedupId: `${base}:t`, condition: `${T(F1Topics.team(r.t))} && ${live}` }, { driver: r.d }));
  out.push(ev({
    kind: 'rivalDriver', rule: 'M6', gpId: g.id, sessionId: s.id, k: s.k, dedupId: `${base}:rd`, title: `😈 ${dn(names, r.d)} ${what}${lap}`, body: where,
    condition: `${T(F1Topics.rivalDriver(r.d))} && ${rival}`,
  }, { driver: r.d }));
  if (r.t) out.push(ev({
    kind: 'rivalTeam', rule: 'M7', gpId: g.id, sessionId: s.id, k: s.k, dedupId: `${base}:rt`,
    title: `😈 ${tn(names, r.t)} pierde un auto · ${dn(names, r.d)} ${what}${lap}`, body: where,
    condition: `${T(F1Topics.rivalTeam(r.t))} && ${rival}`,
  }, { team: r.t }));
  return out;
}

// ── M2 / M5 / M6 / M7 at the end ─────────────────────────────────────────────

function lineOf(names: Names, r: { d: string; p: number; o?: string }): string {
  if (r.o === 'DNS') return `${dn(names, r.d)} no salió`;
  if (r.o === 'DSQ') return `${dn(names, r.d)} descalificado`;
  if (r.o) return `${dn(names, r.d)} abandonó`;
  return `${dn(names, r.d)}, ${ord(r.p)}`;
}

/**
 * Events when a session ends. `retired` are the drivers that already got a live retirement push (no second rival
 * push for the same driver).
 */
export function resultEvents(g: F1GpDoc, s: F1SessionDoc, names: Names, retired: string[] = []): F1Event[] {
  const rows: Array<{ d: string; t: string | null; p: number; o?: string }> = s.R ?? s.Q ?? [];
  if (!rows.length) return [];
  const grp = F1_GROUP[s.k];
  const top = rows.slice(0, 3).map(r => `${ord(r.p)} ${dn(names, r.d)}`).join(', ');
  const title = `${s.k === 'race' ? '🏆' : s.k === 'q' || s.k === 'sq' ? '⏱️' : '🏁'} ${gpShort(g)}${s.k === 'race' ? '' : ` · ${F1_SESSION_NAME[s.k]}`}`;
  const base = `f1:${s.id}:res`;
  const off = NOT(F1Topics.off(s.id));
  const res = `${T(F1Topics.on('res'))} && ${off}`;
  const common = { kind: 'result' as const, rule: 'M2' as const, gpId: g.id, sessionId: s.id, k: s.k, title, collapse: base };
  const out: F1Event[] = [ev({ ...common, dedupId: base, body: top, condition: `(${T(F1Topics.all(grp))} || ${T(F1Topics.session(s.id))}) && ${res} && ${NOT(F1Topics.fan)}` })];
  const byD = new Map(rows.map(r => [r.d, r]));
  const who = entrants(s, names);
  // Quien sigue a un piloto o escudería recibe clasificación, sprint y carrera; las prácticas, solo si las eligió
  // (todas las prácticas o esa sesión con su campana). Decisión del dueño, 6-dic-2026.
  const picked = grp === 'fp' ? ` && (${T(F1Topics.all(grp))} || ${T(F1Topics.session(s.id))})` : '';
  for (const d of who.d) {
    const r = byD.get(d);
    out.push(ev({ ...common, dedupId: `${base}:d${d}`, body: r && rows.indexOf(r) >= 3 ? `${top} · ${lineOf(names, r)}` : top, condition: `${T(F1Topics.driver(d))} && ${res}${picked}` }));
  }
  for (const t of who.t) {
    const mine = rows.filter(r => r.t === t && rows.indexOf(r) >= 3).slice(0, 2).map(r => lineOf(names, r));
    out.push(ev({ ...common, dedupId: `${base}:t${t}`, body: mine.length ? `${top} · ${mine.join(' · ')}` : top, condition: `${T(F1Topics.team(t))} && ${res}${picked}` }));
  }
  const rival = `${T(F1Topics.on('rival'))} && ${off}`;
  if (s.k === 'race') {
    const w = rows[0];
    out.push(ev({
      kind: 'chequered', rule: 'M5', gpId: g.id, sessionId: s.id, k: s.k, dedupId: `f1:${s.id}:flag`,
      title: `🏁 ${dn(names, w.d)} gana el ${gpShort(g)}`, body: rows.slice(1, 3).map(r => `${ord(r.p)} ${dn(names, r.d)}`).join(' · '),
      condition: `(${T(F1Topics.all('race'))} || ${T(F1Topics.session(s.id))}) && ${T(F1Topics.on('live'))} && ${NOT(F1Topics.on('res'))} && ${off}`,
    }));
  }
  if (s.k === 'race' || s.k === 'spr') {
    // M6: finishes out of the points (retirements already went out live, or go out now if the poller missed them).
    for (const r of s.R ?? []) {
      if (retired.includes(r.d)) continue;
      const outPts = r.o ? (r.o === 'DNS' ? 'no salió' : r.o === 'DSQ' ? 'queda descalificado' : 'abandonó')
        : (r.pts ?? 0) === 0 && s.k === 'race' ? `termina fuera de los puntos · ${ord(r.p)}` : '';
      if (!outPts) continue;
      out.push(ev({
        kind: 'rivalDriver', rule: 'M6', gpId: g.id, sessionId: s.id, k: s.k, dedupId: `f1:${s.id}:out:${r.d}:rd`,
        title: `😈 ${dn(names, r.d)} ${outPts}`, body: `${s.k === 'spr' ? 'Sprint · ' : ''}${gpShort(g)}`,
        condition: `${T(F1Topics.rivalDriver(r.d))} && ${rival}`,
      }, { driver: r.d }));
    }
  }
  if (s.k === 'race') {
    // M7: the rival team leaves the Grand Prix (sprint + race) without points.
    const sprint = g.s.find(x => x.k === 'spr');
    const teams = [...new Set((s.R ?? []).map(r => r.t).filter((x): x is string => !!x))];
    for (const t of teams) {
      const pts = [...(s.R ?? []), ...(sprint?.R ?? [])].filter(r => r.t === t).reduce((a, r) => a + (r.pts ?? 0), 0);
      if (pts > 0) continue;
      out.push(ev({
        kind: 'rivalTeam', rule: 'M7', gpId: g.id, sessionId: s.id, k: s.k, dedupId: `f1:${s.id}:nopts:${t}`,
        title: `😈 ${tn(names, t)} se va sin puntos del ${gpShort(g)}`, body: (s.R ?? []).filter(r => r.t === t).map(r => lineOf(names, r)).join(' · '),
        condition: `${T(F1Topics.rivalTeam(t))} && ${rival}`,
      }, { team: t }));
    }
  }
  if (s.k === 'q' && s.Q) {
    // M6: drops out in Q1 (no Q2 time while the session had a Q2).
    const hadQ2 = s.Q.some(r => r.q2);
    if (hadQ2) for (const r of s.Q) {
      if (r.q2 || r.q3) continue;
      out.push(ev({
        kind: 'rivalDriver', rule: 'M6', gpId: g.id, sessionId: s.id, k: s.k, dedupId: `f1:${s.id}:q1:${r.d}`,
        title: `😈 ${dn(names, r.d)} cae en la Q1 · ${ord(r.p)}`, body: gpShort(g),
        condition: `${T(F1Topics.rivalDriver(r.d))} && ${rival}`,
      }, { driver: r.d }));
    }
  }
  return out;
}
