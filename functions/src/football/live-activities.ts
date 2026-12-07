/**
 * Live Activities — push de updates a lock screen / Dynamic Island.
 * Versión API-Sports (fútbol) — portada 1:1 de functions/src/live-activities.ts
 * (rama feature/live-activities); solo cambia la fuente: FbMatchDoc en vez del
 * MatchDoc de Sportmonks, y `fb_matches` para el catch-up de huérfanos.
 * Los registros nuevos traen matchId de API-Sports (fixtures ~1.5M); los de
 * builds viejos traen ids de Sportmonks (~19M) — rangos disjuntos, y el TTL
 * de 12 h los purga.
 *
 * Colgado del ciclo de fbPollLive (tras el batch write): para cada partido
 * con registros en `liveActivities`, construye el ContentState del contrato y
 * lo empuja VÍA FCM:
 *   • iOS: `apns.live_activity_token` + header `apns-push-type: liveactivity`
 *     (event update/end + content-state). Sin cliente APNs propio.
 *   • Android: data message (lo consume el background handler — Fase 3).
 *
 * Presupuesto (lección del apagón de billing): solo se envía cuando el estado
 * CAMBIÓ vs `lastState` guardado en el registro; en juego normal eso es ~0
 * pushes/min por partido, con ráfagas solo en gol/fase. 1 query por poll,
 * filtrada por los matchIds del ciclo. NUNCA lanza: cualquier error se loguea
 * y el poll sigue intacto.
 *
 * Contrato: functions/src/live-activity-contract.ts (espejo del cliente y de
 * los structs Swift — keys literales).
 */

import { admin, db } from '../admin-init';
import * as logger from 'firebase-functions/logger';
import { isFinalHeld, type FbMatchDoc } from '../shared/football/model';
import {
  LIVE_ACTIVITY_CONTRACT_V2,
  type LiveActivityPhase,
  type LiveActivityRegistration,
  type MatchActivityState,
} from '../live-activity-contract';
import { displayLeague } from './notify';
import { COL } from './store';

type MatchDoc = FbMatchDoc;

const COLLECTION = 'liveActivities';
/** Registros más viejos que esto se purgan (previa 4h + partido + linger). */
const REGISTRATION_TTL_MS = 12 * 60 * 60 * 1000;
/** El marcador final se queda visible este tiempo tras el `end` (FT natural).
 *  10 min — feedback del dueño: 30 min se sentía demasiado. */
const END_LINGER_SEC = 10 * 60;

// ── MatchDoc → ContentState (espejo de buildActivityState del cliente) ───────

const TICKING: ReadonlySet<LiveActivityPhase> = new Set(['1H', '2H', 'ET']);

/** API-Sports status → fase del widget.
 *  - PST/CANC/ABD/AWD/WO cierran la Activity (el partido no se jugará hoy).
 *  - BT (descanso antes/entre la prórroga) viaja como 'ET' SIN reloj.
 *  API-Sports no tiene un estado "retrasado": un retraso es un kickoff nuevo
 *  con status NS → la Activity se queda en previa con la hora nueva. */
function phaseFromMatchDoc(m: MatchDoc): LiveActivityPhase {
  // «Final» en espera (H18): eliminatoria empatada a los 90, puede irse a la prórroga. La tarjeta
  // NO se cierra (en iPhone una tarjeta cerrada ya no se reabre): viaja como el descanso previo a
  // la prórroga, con su texto «Fin de los 90'».
  if (isFinalHeld(m)) return 'ET';
  switch (m.statusShort) {
    case 'TBD':
    case 'NS':   return 'pre';
    case '1H':   return '1H';
    case 'HT':   return 'HT';
    case '2H':   return '2H';
    case 'ET':
    case 'BT':   return 'ET';
    case 'P':    return 'PEN';
    case 'SUSP':
    case 'INT':  return 'SUSP';
    case 'LIVE': return '1H';
    default:     return 'FT'; // FT, AET, PEN, PST, CANC, ABD, AWD, WO
  }
}

function kickoffUnixSeconds(m: MatchDoc): number | undefined {
  return Number.isFinite(m.timestamp) ? m.timestamp : undefined;
}

export function buildStateFromMatchDoc(m: MatchDoc, contractVersion = 1): MatchActivityState {
  const base = buildBaseState(m);
  if (contractVersion < LIVE_ACTIVITY_CONTRACT_V2 || base.phase === 'pre') return base;
  // Widget rediseñado: expulsados, jugadas por lado y franja de estadísticas.
  const ls = Array.isArray(m.liveStats) && m.liveStats.length >= 5 ? m.liveStats : null;
  return {
    ...base,
    homeRed: m.homeRedCards || undefined,
    awayRed: m.awayRedCards || undefined,
    homeEvents: m.homeEvents || undefined,
    awayEvents: m.awayEvents || undefined,
    possHome: ls ? ls[0] : undefined,
    sotHome: ls ? ls[1] : undefined,
    sotAway: ls ? ls[2] : undefined,
    cornersHome: ls ? ls[3] : undefined,
    cornersAway: ls ? ls[4] : undefined,
    yellowHome: ls ? (m.homeYellowCards ?? 0) : undefined,
    yellowAway: ls ? (m.awayYellowCards ?? 0) : undefined,
  };
}

function buildBaseState(m: MatchDoc): MatchActivityState {
  const phase = phaseFromMatchDoc(m);
  // 'ETB' (descanso pre/entre prórroga) viaja como fase 'ET' para los widgets
  // ya instalados, pero JAMÁS con reloj ni minuto: el break no corre. Sin este
  // guard, un ancla vieja (merge:true) mantenía el timer contando en pleno
  // descanso (ARG-SUI 11 jul 2026) y el minuto estático mandaba basura (45').
  const held = isFinalHeld(m);
  const isBreak = m.statusShort === 'BT' || held;
  const anchor = isBreak ? undefined : m.liveClock;
  const ticks = TICKING.has(phase) && !!anchor && anchor.periodStartedAt > 0;
  return {
    homeScore: m.homeScore ?? 0,
    awayScore: m.awayScore ?? 0,
    phase,
    periodStartedAt: ticks ? anchor!.periodStartedAt : undefined,
    periodMinuteOffset: ticks ? anchor!.periodMinuteOffset : undefined,
    // Fallback sin ancla (amistosos de bajo perfil, 11 jul 2026): el último
    // minuto del servidor, estático en el widget. Solo cuando la fase corre
    // pero NO hay ancla — con ancla el timer nativo manda y meter el minuto
    // aquí generaría un push por minuto sin necesidad (presupuesto de
    // ActivityKit).
    minute: !ticks && !isBreak && TICKING.has(phase) && typeof m.minute === 'number'
      ? m.minute
      : undefined,
    kickoffAt: phase === 'pre' ? kickoffUnixSeconds(m) : undefined,
    penHome: typeof m.homePenScore === 'number' ? m.homePenScore : undefined,
    penAway: typeof m.awayPenScore === 'number' ? m.awayPenScore : undefined,
    // El global de la vuelta de una eliminatoria: la ida más el marcador (antes de empezar, la ida).
    aggHome: m.firstLeg ? (m.homeScore ?? 0) + m.firstLeg.home : undefined,
    aggAway: m.firstLeg ? (m.awayScore ?? 0) + m.firstLeg.away : undefined,
    // Última jugada clave ("⚽ 36' Berterame (Monterrey)") — el widget la pinta
    // bajo el marcador desde su primera versión, pero nadie la llenaba. La
    // calcula el poller (mapping.lastEventLine) y vive en el doc del partido.
    lastEventText: phase !== 'pre' && m.lastEvent ? m.lastEvent : undefined,
    // Solo en la espera del «Final»: el widget pinta este texto en vez del de la fase.
    status: held ? HELD_STATUS : undefined,
    statusShort: held ? HELD_STATUS_SHORT : undefined,
  };
}

/** Texto de la tarjeta mientras el «Final» de una eliminatoria empatada está en espera (H18). */
export const HELD_STATUS = "Fin de los 90'";
const HELD_STATUS_SHORT = "90'";

/** Elementos de la clave que describen marcador, fase, reloj y última jugada. */
const CORE_KEY_LENGTH = 10;

/** Clave de deduplicación: si no cambió, no se envía nada. Los primeros
 *  CORE_KEY_LENGTH elementos son lo urgente; el resto (contrato v2) es
 *  contexto que puede esperar. */
export function stateKey(s: MatchActivityState): string {
  return JSON.stringify([
    s.homeScore, s.awayScore, s.phase, s.periodStartedAt ?? 0,
    s.periodMinuteOffset ?? 0, s.kickoffAt ?? 0, s.penHome ?? -1, s.penAway ?? -1,
    s.minute ?? -1, s.lastEventText ?? '',
    s.homeRed ?? 0, s.awayRed ?? 0, s.homeEvents ?? '', s.awayEvents ?? '',
    s.possHome ?? -1, s.sotHome ?? -1, s.sotAway ?? -1, s.cornersHome ?? -1, s.cornersAway ?? -1,
    s.yellowHome ?? -1, s.yellowAway ?? -1,
    s.aggHome ?? -1, s.aggAway ?? -1,
    s.status ?? '',
  ]);
}

/** Posición de `status` en la clave (el último elemento). */
const STATUS_KEY_INDEX = 23;

/** Lado que acaba de anotar respecto a lo último entregado (0 local, 1 visitante), o null. */
export function scoringSide(prevKey: string | undefined, s: MatchActivityState): number | null {
  try {
    const prev = prevKey ? (JSON.parse(prevKey) as unknown[]) : null;
    if (!Array.isArray(prev)) return null;
    if (s.homeScore > Number(prev[0])) return 0;
    if (s.awayScore > Number(prev[1])) return 1;
  } catch { /* lastState ilegible */ }
  return null;
}

/** Hasta aquí la clave es urgente: lo esencial más expulsados y jugadas por lado. */
const URGENT_KEY_LENGTH = CORE_KEY_LENGTH + 4;

/**
 * ¿El cambio respecto a lo último entregado es solo de contexto (estadísticas,
 * amarillas)? Esos pushes van con prioridad baja: Apple limita cuántos updates
 * de prioridad alta acepta por hora, y ese cupo es para goles y cambios de fase.
 */
export function isContextOnlyChange(prevKey: string | undefined, key: string): boolean {
  try {
    const prev = prevKey ? (JSON.parse(prevKey) as unknown[]) : null;
    const cur = JSON.parse(key) as unknown[];
    // Clave de un formato anterior (otra longitud) → se trata como urgente, una vez.
    if (!Array.isArray(prev) || prev.length !== cur.length) return false;
    return JSON.stringify(prev.slice(0, URGENT_KEY_LENGTH)) === JSON.stringify(cur.slice(0, URGENT_KEY_LENGTH));
  } catch {
    return false;
  }
}

// ── Alert (vibración/pantalla) por transición ─────────────────────────────────
// Los push de TRANSICIÓN real llevan alert para que el iPhone vibre/encienda
// pantalla en gol, MT, 2T, penales y final (petición del dueño). Devuelve null
// (sin alert) en: (a) el PRIMER push de un registro — es solo sincronización
// inicial, no un evento; (b) la fase 'pre' — no hay nada que anunciar antes
// del kickoff. El estado previo viene del lastState (formato de stateKey).

export function alertForTransition(
  prevKey: string | undefined,
  s: MatchActivityState,
  m: MatchDoc,
): { title: string; body: string } | null {
  let prev: [number, number, string] | null = null;
  let prevHeld = false;   // lo último enviado era «Fin de los 90'» (el «Final» en espera)
  try {
    const arr = prevKey ? (JSON.parse(prevKey) as unknown[]) : null;
    if (Array.isArray(arr)) {
      prev = [Number(arr[0]), Number(arr[1]), String(arr[2])];
      prevHeld = arr[STATUS_KEY_INDEX] === HELD_STATUS;
    }
  } catch { /* lastState ilegible → tratar como primer push */ }

  if (!prev) return null;          // sync inicial: silencioso
  if (s.phase === 'pre') return null; // previa: nada que anunciar

  const score = `${m.homeTeam?.shortName ?? ''} ${s.homeScore} - ${s.awayScore} ${m.awayTeam?.shortName ?? ''}`;

  if (s.homeScore > prev[0] || s.awayScore > prev[1]) {
    return { title: '⚽ ¡GOOOL!', body: score };
  }
  if (s.homeScore < prev[0] || s.awayScore < prev[1]) {
    return { title: 'Gol anulado', body: score }; // VAR / corrección de SM
  }
  // Solo un CAMBIO de fase avisa. Un push dentro de la misma fase (nueva
  // última jugada, re-ancla del reloj, minuto estático) actualiza en silencio;
  // antes cualquier push durante el 2T volvía a vibrar "¡Arranca el 2do tiempo!".
  // El «Final» en espera viaja como fase 'ET': se distingue por su texto.
  const held = s.status === HELD_STATUS;
  if (held) return prevHeld ? null : { title: 'Fin de los 90 minutos', body: score };
  if (prevHeld && s.phase === 'ET') return { title: 'Tiempo extra', body: score };
  if (prev[2] === s.phase) return null;
  switch (s.phase) {
    // El inicio: solo si lo último enviado era la previa (igual que en los demás deportes).
    case '1H':   return prev[2] === 'pre'
      ? { title: '⚽ ¡Empieza el partido!', body: `${m.homeTeam?.shortName ?? ''} vs ${m.awayTeam?.shortName ?? ''}` }
      : null;
    case 'HT':   return { title: 'Medio tiempo', body: score };
    case '2H':   return { title: '¡Arranca el 2do tiempo!', body: score };
    case 'ET':   return { title: 'Tiempo extra', body: score };
    case 'PEN':  return { title: '¡Tanda de penales!', body: score };
    case 'SUSP': return { title: 'Partido suspendido', body: score };
    case 'FT': {
      // No se jugó (o no se terminó): no es un «Final del partido 0 - 0».
      const vs = `${m.homeTeam?.shortName ?? ''} vs ${m.awayTeam?.shortName ?? ''}`;
      if (m.statusShort === 'PST') return { title: 'Partido aplazado', body: vs };
      if (m.statusShort === 'CANC') return { title: 'Partido cancelado', body: vs };
      if (m.statusShort === 'ABD') return { title: 'Partido suspendido', body: score };
      const pens = typeof s.penHome === 'number' && typeof s.penAway === 'number'
        ? ` (${s.penHome}-${s.penAway} pen)` : '';
      return { title: 'Final del partido', body: score + pens };
    }
    default:     return null;
  }
}

// ── Envío ─────────────────────────────────────────────────────────────────────

interface RegDoc extends LiveActivityRegistration {
  lastState?: string;
}

/** @returns true solo si hubo entrega real a FCM (false = sin token aún —
 *  el caller NO debe estampar lastState, para que el próximo poll reintente
 *  y haga catch-up en cuanto el token llegue). */
async function sendIos(
  reg: RegDoc,
  state: MatchActivityState,
  isEnd: boolean,
  alert: { title: string; body: string } | null,
  lowPriority = false,
  lingerSec = END_LINGER_SEC,
): Promise<boolean> {
  if (!reg.fcmToken || !reg.activityPushToken) return false; // token aún no llega
  const nowSec = Math.floor(Date.now() / 1000);
  const aps: Record<string, unknown> = {
    timestamp: nowSec,
    event: isEnd ? 'end' : 'update',
    'content-state': state,
  };
  // Alert = la Activity "avisa" (vibración + pantalla) SOLO en transiciones
  // reales; el sync inicial y la previa van silenciosos (alert null).
  if (alert) {
    aps.alert = { title: alert.title, body: alert.body, sound: 'default' };
  }
  if (isEnd) aps['dismissal-date'] = nowSec + lingerSec;

  const message = {
    token: reg.fcmToken,
    apns: {
      // `live_activity_token` puede faltar en los types de firebase-admin
      // (issue #2875) — el cast lo deja pasar; el backend FCM sí lo soporta.
      live_activity_token: reg.activityPushToken,
      headers: {
        'apns-push-type': 'liveactivity',
        'apns-priority': lowPriority && !isEnd && !alert ? '5' : '10',
      },
      payload: { aps },
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await admin.messaging().send(message as any);
  return true;
}

/** @returns true solo si hubo entrega real (ver sendIos). */
async function sendAndroid(
  reg: RegDoc,
  state: MatchActivityState,
  isEnd: boolean,
  match: MatchDoc,
): Promise<boolean> {
  if (!reg.fcmToken) return false;
  // `attributes` viaja en CADA data message: el handler headless de Android
  // pinta la notificación sin depender de estado local (la app puede llevar
  // horas muerta cuando llega el push). Espejo de MatchActivityAttributes.
  const attributes = {
    matchId: reg.matchId,
    home: {
      name: match.homeTeam?.name ?? '',
      shortName: match.homeTeam?.shortName ?? '',
      logo: match.homeTeam?.logo ?? '',
    },
    away: {
      name: match.awayTeam?.name ?? '',
      shortName: match.awayTeam?.shortName ?? '',
      logo: match.awayTeam?.logo ?? '',
    },
    leagueName: displayLeague(match.league),
  };
  await admin.messaging().send({
    token: reg.fcmToken,
    data: {
      type: isEnd ? 'live_activity_end' : 'live_activity_update',
      matchId: reg.matchId,
      state: JSON.stringify(state),
      attributes: JSON.stringify(attributes),
    },
    android: { priority: 'high' },
  });
  return true;
}


/** Ids of the football matches with an open Live Activity (numeric ids: the
 *  other sports carry a prefix and have their own poller). */
export async function openFootballActivityIds(): Promise<Set<string>> {
  const snap = await db.collection(COLLECTION).where('ended', '==', false).limit(200).get();
  const ids = new Set<string>();
  snap.forEach(d => {
    const id = (d.data() as RegDoc).matchId;
    if (/^\d+$/.test(id ?? '')) ids.add(id);
  });
  return ids;
}

/**
 * Punto de entrada — llamado desde executeSinglePoll tras el batch write.
 * `matchDocs` = partidos del ciclo (live + próximos a empezar). NUNCA lanza.
 */
export async function sendLiveActivityUpdates(
  matchDocs: MatchDoc[],
  opts?: { deepPass?: boolean },
): Promise<void> {
  try {
    // Firestore 'in' admite máx 30 valores — chunk defensivo.
    const byId = new Map(matchDocs.map(m => [m.id, m]));
    const ids = [...byId.keys()];
    const regs: { ref: FirebaseFirestore.DocumentReference; data: RegDoc }[] = [];
    for (let i = 0; i < ids.length; i += 30) {
      const snap = await db.collection(COLLECTION)
        .where('matchId', 'in', ids.slice(i, i + 30))
        .get();
      snap.forEach(d => regs.push({ ref: d.ref, data: d.data() as RegDoc }));
    }

    // ── Catch-up de HUÉRFANOS (paso profundo, 1×/min) ─────────────────────
    // Incidente España-Bélgica (10 jul 2026): SM saca al partido de la lista
    // en vivo casi de inmediato tras el FT. Si el push del FINAL falló una
    // vez, o el registro llegó tarde, NADIE reintentaba — la Activity quedaba
    // contando para siempre (104' en un partido terminado al 90+14). Aquí se
    // rescatan los registros abiertos (ended=false) cuyo partido YA no está
    // en el ciclo: se lee su doc de Firestore (que syncFixtures mantiene) y
    // si el partido terminó, se entrega el FINAL desde el doc.
    const orphanRegs: { ref: FirebaseFirestore.DocumentReference; data: RegDoc }[] = [];
    if (opts?.deepPass) {
      try {
        const open = await db.collection(COLLECTION)
          .where('ended', '==', false)
          .limit(200)
          .get();
        // Solo fútbol (ids numéricos): los de NBA, NFL y F1 ('bk-…') los rescata su propio poller (la/live.ts).
        const orphans = open.docs.filter(d => {
          const id = (d.data() as RegDoc).matchId;
          return /^\d+$/.test(id ?? '') && !byId.has(id);
        });
        const orphanIds = [...new Set(orphans.map(d => (d.data() as RegDoc).matchId))];
        for (let i = 0; i < orphanIds.length; i += 10) {
          const chunk = orphanIds.slice(i, i + 10);
          const docs = await db.getAll(...chunk.map(id => db.collection(COL.matches).doc(id)));
          for (const snap of docs) {
            if (snap.exists) byId.set(snap.id, snap.data() as MatchDoc);
          }
        }
        for (const d of orphans) {
          if (byId.has((d.data() as RegDoc).matchId)) {
            orphanRegs.push({ ref: d.ref, data: d.data() as RegDoc });
          }
        }
        if (orphanRegs.length > 0) {
          logger.info(`liveActivities: catch-up de ${orphanRegs.length} registro(s) fuera del ciclo`);
        }
      } catch (err) {
        logger.warn('liveActivities: catch-up de huérfanos falló', { err });
      }
    }

    const allRegs = regs.concat(orphanRegs);
    const now = Date.now();
    let sent = 0;

    await Promise.all(allRegs.map(async ({ ref, data }) => {
      try {
        // TTL: registros viejos se borran y ya.
        const createdMs = (data.createdAt as FirebaseFirestore.Timestamp | undefined)
          ?.toMillis?.() ?? 0;
        if (createdMs > 0 && now - createdMs > REGISTRATION_TTL_MS) {
          await ref.delete();
          return;
        }
        const match = byId.get(data.matchId);
        if (!match) return;

        const state = buildStateFromMatchDoc(match, data.contractVersion ?? 1);
        const key = stateKey(state);
        // Contrato v3 (todos los deportes): el número de quien anota se enciende con el color de su
        // equipo en el envío del gol; el siguiente envío ya no lo lleva.
        if ((data.contractVersion ?? 1) >= 3) {
          const side = scoringSide(data.lastState, state);
          if (side != null) state.hot = side;
        }

        if (data.ended) {
          // Flapping de SM (FT→live, visto en producción con syncFixtures):
          // si el partido "revivió", reabrir el registro para que ANDROID
          // retome updates. iOS no puede (una Activity terminada está muerta
          // hasta que el usuario re-siga) — limitación de ActivityKit.
          if (state.phase !== 'FT' && data.platform === 'android') {
            await ref.set({ ended: false, lastState: '' }, { merge: true });
            data.ended = false;
            data.lastState = '';
          } else {
            return;
          }
        }

        if (data.lastState === key) {
          // Sin cambios → sin push. Pero si el estado ya entregado es FT y el
          // flag `ended` no quedó estampado (crash entre el push y el write),
          // ciérralo ahora para que el catch-up no lo revisite cada minuto.
          if (state.phase === 'FT' && !data.ended) {
            await ref.set({ ended: true }, { merge: true }).catch(() => {});
          }
          return;
        }

        const isEnd = state.phase === 'FT';
        const delivered = data.platform === 'ios'
          ? await sendIos(data, state, isEnd, alertForTransition(data.lastState, state, match),
              isContextOnlyChange(data.lastState, key),
              // Aplazado o cancelado: la tarjeta (que diría «Final 0 - 0») se va en un minuto.
              match.statusShort === 'PST' || match.statusShort === 'CANC' ? 60 : undefined)
          : await sendAndroid(data, state, isEnd, match);
        // Sin token todavía → NO estampar lastState: el próximo poll reintenta
        // y entrega el estado vigente en cuanto el token llegue (catch-up).
        if (!delivered) return;
        sent++;

        await ref.set(
          { lastState: key, ...(isEnd ? { ended: true } : {}) },
          { merge: true },
        );
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code ?? '';
        const msg = (err as Error)?.message ?? String(err);
        if (code === 'messaging/registration-token-not-registered') {
          // Token FCM muerto → limpiar el registro para no reintentar.
          logger.info('liveActivities: token muerto, registro purgado', {
            matchId: data.matchId,
          });
          await ref.delete().catch(() => {});
        } else if (code === 'messaging/invalid-argument' && /Invalid Live Activity Token/i.test(msg)) {
          // La tarjeta ya no existe en el teléfono (la quitó la persona o iOS): se cierra el
          // registro en lugar de reintentar cada minuto por horas (diagnóstico del 6-dic-2026).
          logger.info('liveActivities: tarjeta ya no existe, registro cerrado', { matchId: data.matchId });
          await ref.set({ ended: true }, { merge: true }).catch(() => {});
        } else {
          // OJO: invalid-argument NO borra el registro — casi siempre señala
          // un payload malformado NUESTRO (borrarlo escondía el error y
          // dejaba al usuario sin updates, sin rastro en logs).
          logger.warn('liveActivities: send falló', {
            matchId: data.matchId, platform: data.platform, code, msg,
          });
        }
      }
    }));

    if (sent > 0) logger.info(`liveActivities: ${sent} push(es) enviados`);

    // Sweep global de TTL — SOLO en el paso profundo (1×/min) y SIN depender
    // de que haya registros en el ciclo actual (antes los early-returns lo
    // saltaban y los registros zombie sobrevivían días — visto el 10 jul con
    // un registro del día 8 aún vivo). Barrido barato (≤50, index automático).
    if (opts?.deepPass) {
      try {
        const cutoff = admin.firestore.Timestamp.fromMillis(now - REGISTRATION_TTL_MS);
        const stale = await db.collection(COLLECTION)
          .where('createdAt', '<', cutoff)
          .limit(50)
          .get();
        if (!stale.empty) {
          await Promise.all(stale.docs.map(d => d.ref.delete().catch(() => {})));
          logger.info(`liveActivities: sweep purgó ${stale.size} registro(s) viejos`);
        }
      } catch {
        // best-effort — el sweep jamás debe afectar el poll
      }
    }
  } catch (err) {
    // Blindaje total: esto corre dentro del poll de producción.
    logger.warn('liveActivities: sendLiveActivityUpdates falló', { err });
  }
}
