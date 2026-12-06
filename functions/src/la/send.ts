/**
 * la/send.ts — envío de las Live Activities de NBA, NFL y F1 (contrato v3) por FCM.
 *
 * Igual que el de fútbol (football/live-activities.ts): los registros viven en
 * `liveActivities/{clave}_{uid}_{dispositivo}`; iOS recibe el push por FCM con
 * `apns.live_activity_token` (`apns-push-type: liveactivity`), Android un mensaje de datos que
 * dibuja su aviso fijo. Lo propio de estos deportes:
 *   - A lo más una actualización por minuto; lo urgente (anotación en NFL, cambio de cuarto,
 *     nuevo líder, final) sale en el momento (common.ts › decideSend).
 *   - `lastState` guarda {t, c, k}: cuándo se envió, lo urgente y todo el estado.
 *   - Apagado salvo con LA_SPORTS_ENABLED=true (functions/.env).
 * Nunca lanza: corre dentro de los pollers en vivo.
 */

import * as logger from 'firebase-functions/logger';
import { admin, db } from '../admin-init';
import type {
  LiveActivityRegistration,
  LiveActivitySport,
  MatchActivityAttributes,
  MatchActivityState,
} from '../live-activity-contract';
import { decideSend, decodeSent, encodeSent, stateKeyV3 } from './common';
import type { Built } from './bk';

export const LA_COL = 'liveActivities';
/** El marcador final se queda este tiempo en la pantalla (como fútbol). */
const END_LINGER_SEC = 10 * 60;

export const sportsEnabled = () => process.env.LA_SPORTS_ENABLED === 'true';
export const autoEnabled = () => process.env.LA_AUTOSTART_ENABLED === 'true';

export interface RegDoc extends LiveActivityRegistration {
  lastState?: string;
}
export interface Reg { ref: FirebaseFirestore.DocumentReference; data: RegDoc }

/** Un partido o sesión listo para enviar a sus registros. */
export interface LaGame {
  key: string;
  sport: LiveActivitySport;
  /** Estado para un registro (en F1 cambia el renglón del piloto que sigue cada quien). */
  build(reg: RegDoc): Promise<Built> | Built;
  attrs: MatchActivityAttributes;
  /** Escudos para el aviso fijo de Android (izquierda / derecha). */
  logos?: { home?: string; away?: string };
}

/** Registros abiertos o no de estas claves (`in` admite 30 valores por consulta). */
export async function regsFor(keys: string[]): Promise<Map<string, Reg[]>> {
  const out = new Map<string, Reg[]>();
  const ids = [...new Set(keys)];
  for (let i = 0; i < ids.length; i += 30) {
    const snap = await db.collection(LA_COL).where('matchId', 'in', ids.slice(i, i + 30)).get();
    snap.forEach(d => {
      const data = d.data() as RegDoc;
      const list = out.get(data.matchId) ?? [];
      list.push({ ref: d.ref, data });
      out.set(data.matchId, list);
    });
  }
  return out;
}

/** Registros abiertos de un deporte (para rescatar los que ya no salen en el poller). */
export async function openRegsOf(sport: LiveActivitySport, limit = 50): Promise<Reg[]> {
  const snap = await db.collection(LA_COL).where('sport', '==', sport).where('ended', '==', false).limit(limit).get();
  return snap.docs.map(d => ({ ref: d.ref, data: d.data() as RegDoc }));
}

// ── FCM ───────────────────────────────────────────────────────────────────────

type Alert = { title: string; body: string } | null;

export async function sendIosUpdate(reg: RegDoc, state: MatchActivityState, end: boolean, alert: Alert, urgent: boolean): Promise<boolean> {
  if (!reg.fcmToken || !reg.activityPushToken) return false; // el token de la tarjeta aún no llega
  const now = Math.floor(Date.now() / 1000);
  const aps: Record<string, unknown> = { timestamp: now, event: end ? 'end' : 'update', 'content-state': state };
  if (alert) aps.alert = { title: alert.title, body: alert.body, sound: 'default' };
  if (end) aps['dismissal-date'] = now + END_LINGER_SEC;
  const message = {
    token: reg.fcmToken,
    apns: {
      // firebase-admin puede no tipar live_activity_token (issue #2875); FCM sí lo acepta.
      live_activity_token: reg.activityPushToken,
      headers: { 'apns-push-type': 'liveactivity', 'apns-priority': urgent || end || alert ? '10' : '5' },
      payload: { aps },
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await admin.messaging().send(message as any);
  return true;
}

/** Atributos para Android: los del contrato más el escudo de cada lado (el aviso fijo los descarga). */
export function androidAttributes(attrs: MatchActivityAttributes, logos?: { home?: string; away?: string }) {
  return {
    ...attrs,
    home: { ...attrs.home, logo: logos?.home ?? '' },
    away: { ...attrs.away, logo: logos?.away ?? '' },
  };
}

export async function sendAndroidUpdate(
  fcmToken: string | undefined,
  key: string,
  sport: LiveActivitySport,
  state: MatchActivityState,
  end: boolean,
  attrs: MatchActivityAttributes,
  logos?: { home?: string; away?: string },
  extra: Record<string, string> = {},
): Promise<boolean> {
  if (!fcmToken) return false;
  await admin.messaging().send({
    token: fcmToken,
    data: {
      type: end ? 'live_activity_end' : 'live_activity_update',
      matchId: key,
      sport,
      state: JSON.stringify(state),
      attributes: JSON.stringify(androidAttributes(attrs, logos)),
      ...extra,
    },
    android: { priority: 'high' },
  });
  return true;
}

/** Termina ya una tarjeta (la persona encendió otra a mano y ya había tres). */
export async function endNow(reg: Reg, sport: LiveActivitySport, attrs?: MatchActivityAttributes): Promise<void> {
  const d = reg.data;
  try {
    if (d.platform === 'ios' && d.fcmToken && d.activityPushToken) {
      const now = Math.floor(Date.now() / 1000);
      const last = decodeSent(d.lastState);
      let state: MatchActivityState = { homeScore: 0, awayScore: 0, phase: 'FT' };
      try { if (last) state = Object.fromEntries(JSON.parse(last.k) as Array<[string, unknown]>) as unknown as MatchActivityState; } catch { /* */ }
      const message = {
        token: d.fcmToken,
        apns: {
          live_activity_token: d.activityPushToken,
          headers: { 'apns-push-type': 'liveactivity', 'apns-priority': '10' },
          payload: { aps: { timestamp: now, event: 'end', 'content-state': state, 'dismissal-date': now } },
        },
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await admin.messaging().send(message as any);
    } else if (d.platform === 'android' && d.fcmToken) {
      await admin.messaging().send({
        token: d.fcmToken,
        data: { type: 'live_activity_end', matchId: d.matchId, sport, immediate: '1', ...(attrs ? { attributes: JSON.stringify(attrs) } : {}) },
        android: { priority: 'high' },
      });
    }
  } catch (err) {
    logger.warn('la: endNow falló', { matchId: d.matchId, err: String(err) });
  }
  await reg.ref.set({ ended: true }, { merge: true }).catch(() => {});
}

// ── Ciclo de envío ────────────────────────────────────────────────────────────

const TTL_MS = 12 * 60 * 60 * 1000;

/** Envía a cada registro de cada partido lo que toque (o nada). Devuelve cuántos envíos salieron. */
export async function sendGames(games: LaGame[], regs: Map<string, Reg[]>, nowMs = Date.now()): Promise<number> {
  let sent = 0;
  await Promise.all(games.flatMap(g => (regs.get(g.key) ?? []).map(async ({ ref, data }) => {
    try {
      const created = (data.createdAt as FirebaseFirestore.Timestamp | undefined)?.toMillis?.() ?? 0;
      if (created > 0 && nowMs - created > TTL_MS) { await ref.delete(); return; }
      if (data.ended) return;
      const b = await g.build(data);
      const key = stateKeyV3(b.state);
      const prev = decodeSent(data.lastState);
      const decision = decideSend(prev, b.core, key, nowMs, b.end);
      if (decision === 'same') {
        if (b.end && !data.ended) await ref.set({ ended: true }, { merge: true }).catch(() => {});
        return;
      }
      if (decision === 'wait') return;
      const alert = b.alert(prev?.c ?? null);
      const urgent = !prev || prev.c !== b.core;
      const ok = data.platform === 'ios'
        ? await sendIosUpdate(data, b.state, b.end, alert, urgent)
        : await sendAndroidUpdate(data.fcmToken, g.key, g.sport, b.state, b.end, g.attrs, g.logos);
      if (!ok) return; // sin token todavía: el siguiente ciclo lo intenta con el estado del momento
      sent++;
      await ref.set({ lastState: encodeSent({ t: nowMs, c: b.core, k: key }), ...(b.end ? { ended: true } : {}) }, { merge: true });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'messaging/registration-token-not-registered') {
        logger.info('la: token muerto, registro borrado', { matchId: data.matchId });
        await ref.delete().catch(() => {});
      } else if (code === 'messaging/invalid-argument' && /Invalid Live Activity Token/i.test((err as Error)?.message ?? '')) {
        // La tarjeta ya no existe en el teléfono (la quitó la persona o iOS): se cierra el registro
        // en lugar de reintentar cada minuto por horas (diagnóstico del 6-dic-2026).
        logger.info('la: tarjeta ya no existe, registro cerrado', { matchId: data.matchId });
        await ref.set({ ended: true }, { merge: true }).catch(() => {});
      } else {
        logger.warn('la: envío falló', { matchId: data.matchId, platform: data.platform, code, msg: (err as Error)?.message ?? String(err) });
      }
    }
  })));
  if (sent) logger.info(`la: ${sent} envío(s)`, { sports: [...new Set(games.map(g => g.sport))] });
  return sent;
}
