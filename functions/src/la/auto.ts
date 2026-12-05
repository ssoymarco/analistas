/**
 * la/auto.ts — las Live Activities que arrancan solas (decisión del dueño, 5-dic-2026).
 *
 * En los partidos de los equipos (y pilotos) que la persona tiene en Siguiendo, y en los que
 * encendió a mano antes de empezar («Pantalla de bloqueo ✓» → `on` de su dispositivo), la
 * tarjeta aparece sola 15 min antes del inicio (los pollers ya leen esos partidos desde 16–20
 * min antes; así se ve la tarjeta de «antes» con su cuenta regresiva). Si el poller ve el
 * partido por primera vez ya empezado, arranca en ese momento.
 *   - iOS 17.2+: push-to-start por FCM al `startToken` del dispositivo (laDevices/{id}).
 *   - Android: el mismo mensaje de datos de las actualizaciones; la app dibuja el aviso fijo.
 *   - Tope de tres a la vez por dispositivo: primero las encendidas a mano, luego las
 *     automáticas en el orden de Siguiendo; la que no cabe queda pendiente y entra cuando
 *     termina otra (common.ts › planSlot).
 *   - `off` del dispositivo (apagada a mano en ese partido) gana siempre.
 * Cada partido se resuelve una vez (la_auto/{clave}: equipos, pendientes); después solo se
 * revisan sus pendientes, así un equipo con muchos seguidores no se vuelve a leer cada minuto.
 * Apagado salvo con LA_AUTOSTART_ENABLED=true. Nunca lanza.
 */

import * as logger from 'firebase-functions/logger';
import { admin, db } from '../admin-init';
import {
  LIVE_ACTIVITY_MAX,
  type LiveActivityDevice,
  type LiveActivitySport,
  type MatchActivityAttributes,
  type MatchActivityState,
} from '../live-activity-contract';
import { AUTO_LEAD_SEC, followPrio, planSlot, type ActiveSlot } from './common';
import { LA_COL, autoEnabled, endNow, sendAndroidUpdate, type Reg, type RegDoc } from './send';

export const DEVICES_COL = 'laDevices';
export const AUTO_COL = 'la_auto';

/** `id` = id del documento (`{uid}_{dispositivo}`, como lo escribe la app); `local` = el dispositivo
 *  solo, el mismo `deviceId` de sus registros (`liveActivities/{clave}_{uid}_{dispositivo}`). */
export type Device = LiveActivityDevice & { id: string; local: string };

export function toDevice(id: string, data: LiveActivityDevice): Device {
  const pre = `${data.userId}_`;
  return { ...data, id, local: data.userId && id.startsWith(pre) ? id.slice(pre.length) : id };
}

export interface AutoGame {
  key: string;
  sport: LiveActivitySport;
  /** Unix s del inicio. */
  kickoff: number;
  /** Terminado, cancelado o aplazado: ya no arranca nada. */
  over: boolean;
  /** Lo que la vuelve automática: 'bk:145', 'fb:2281', 'f1d:…' / 'f1t:…'. */
  teams: string[];
  /** Título del aviso de arranque («🏀 Lakers en Rockets»). */
  title: string;
  /** Atributos y estado inicial (en F1, con el piloto que sigue ese dispositivo). */
  build(device: Device): Promise<{ attrs: MatchActivityAttributes; state: MatchActivityState }>;
  logos?: { home?: string; away?: string };
}

interface AutoDoc { done?: boolean; teams?: string[]; pending?: string[]; kickoff?: number }

/** ¿Este dispositivo puede recibirla? (pura) */
export function eligible(d: Device, key: string): boolean {
  if (!d.userId || d.enabled === false || (d.contractVersion ?? 0) < 3) return false;
  if ((d.off ?? []).includes(key)) return false;
  return d.platform === 'ios' ? !!d.startToken && !!d.fcmToken : !!d.fcmToken;
}

export const regIdOf = (key: string, d: Pick<Device, 'local' | 'userId'>) => `${key}_${d.userId}_${d.local}`;

/** Orden de la pasada: primero las encendidas a mano, luego por lugar en Siguiendo, luego por hora (pura). */
export function orderTuples<T extends { manual: boolean; prio: number; kickoff: number }>(t: T[]): T[] {
  return [...t].sort((a, b) => Number(b.manual) - Number(a.manual) || a.prio - b.prio || a.kickoff - b.kickoff);
}

async function devicesFor(g: AutoGame): Promise<Device[]> {
  const out = new Map<string, Device>();
  const add = (s: FirebaseFirestore.QuerySnapshot) => s.forEach(d => out.set(d.id, toDevice(d.id, d.data() as LiveActivityDevice)));
  for (let i = 0; i < g.teams.length; i += 30) {
    add(await db.collection(DEVICES_COL).where('follows', 'array-contains-any', g.teams.slice(i, i + 30)).get());
  }
  add(await db.collection(DEVICES_COL).where('on', 'array-contains', g.key).get());
  return [...out.values()];
}

export async function autoStartPass(games: AutoGame[], nowSec = Math.floor(Date.now() / 1000)): Promise<void> {
  if (!autoEnabled()) return;
  try {
    const win = games.filter(g => !g.over && nowSec >= g.kickoff - AUTO_LEAD_SEC && nowSec <= g.kickoff + 4 * 3600);
    if (!win.length) return;
    const snaps = await db.getAll(...win.map(g => db.collection(AUTO_COL).doc(g.key)));
    const autoDocs = new Map<string, AutoDoc>();
    snaps.forEach(s => { if (s.exists) autoDocs.set(s.id, s.data() as AutoDoc); });

    type Tuple = { game: AutoGame; device: Device; manual: boolean; prio: number; kickoff: number };
    const tuples: Tuple[] = [];
    const first = new Set<string>();
    const pending = new Map<string, Set<string>>();
    for (const g of win) {
      const doc = autoDocs.get(g.key);
      let devices: Device[] = [];
      if (!doc?.done) {
        first.add(g.key);
        devices = await devicesFor(g);
      } else if (doc.pending?.length) {
        const ds = await db.getAll(...doc.pending.slice(0, 300).map(id => db.collection(DEVICES_COL).doc(id)));
        devices = ds.filter(s => s.exists).map(s => toDevice(s.id, s.data() as LiveActivityDevice));
      } else continue;
      pending.set(g.key, new Set());
      for (const d of devices) {
        if (!eligible(d, g.key)) continue;
        const manual = (d.on ?? []).includes(g.key);
        const prio = manual ? -1 : followPrio(d.follows ?? [], g.teams);
        if (!manual && !Number.isFinite(prio)) continue;
        tuples.push({ game: g, device: d, manual, prio, kickoff: g.kickoff });
      }
    }

    const slotsCache = new Map<string, ActiveSlot[]>();
    const teamsCache = new Map<string, string[]>([...autoDocs].map(([k, v]) => [k, v.teams ?? []]));
    const teamsOf = async (key: string) => {
      if (!teamsCache.has(key)) {
        const s = await db.collection(AUTO_COL).doc(key).get();
        teamsCache.set(key, (s.data() as AutoDoc | undefined)?.teams ?? []);
      }
      return teamsCache.get(key)!;
    };
    for (const g of win) teamsCache.set(g.key, g.teams);
    const regsCache = new Map<string, Reg>();

    const slotsOf = async (d: Device): Promise<ActiveSlot[]> => {
      if (slotsCache.has(d.id)) return slotsCache.get(d.id)!;
      const snap = await db.collection(LA_COL).where('deviceId', '==', d.local).where('userId', '==', d.userId).where('ended', '==', false).get();
      const out: ActiveSlot[] = [];
      for (const s of snap.docs) {
        const r = s.data() as RegDoc;
        // Arrancada en iOS cuyo token nunca llegó (la persona la quitó o iOS no la mostró): no ocupa lugar.
        const created = (r.createdAt as FirebaseFirestore.Timestamp | undefined)?.toMillis?.() ?? 0;
        if (r.platform === 'ios' && !r.activityPushToken && created > 0 && Date.now() - created > 10 * 60_000) {
          await s.ref.set({ ended: true }, { merge: true }).catch(() => {});
          continue;
        }
        regsCache.set(s.id, { ref: s.ref, data: r });
        const manual = r.origin !== 'auto';
        out.push({ id: s.id, manual, prio: manual ? -1 : followPrio(d.follows ?? [], await teamsOf(r.matchId)) });
      }
      slotsCache.set(d.id, out);
      return out;
    };

    let started = 0;
    for (const t of orderTuples(tuples)) {
      const { game: g, device: d } = t;
      const regId = regIdOf(g.key, d);
      const existing = await db.collection(LA_COL).doc(regId).get();
      if (existing.exists) continue; // ya la tiene (o la tuvo y la cerró)
      const slots = await slotsOf(d);
      const plan = planSlot(slots, { manual: t.manual }, LIVE_ACTIVITY_MAX);
      if (plan.kind === 'pending') { pending.get(g.key)!.add(d.id); continue; }
      if (plan.kind === 'evict') {
        const reg = regsCache.get(plan.id);
        if (reg) {
          await endNow(reg, (reg.data.sport ?? 'fb') as LiveActivitySport);
          // La que salió vuelve a la fila: entra cuando se libere un lugar.
          await db.collection(AUTO_COL).doc(reg.data.matchId)
            .set({ pending: admin.firestore.FieldValue.arrayUnion(d.id) }, { merge: true }).catch(() => {});
        }
        slots.splice(slots.findIndex(s => s.id === plan.id), 1);
      }
      const ok = await startOn(g, d, t.manual, regId);
      if (ok) {
        slots.push({ id: regId, manual: t.manual, prio: t.prio });
        started++;
      }
      // Si no arrancó (token de arranque vencido, Live Activities apagadas), no se reintenta cada minuto.
    }

    // Lo resuelto de cada partido.
    const batch = db.batch();
    for (const g of win) {
      const p = pending.get(g.key);
      if (!p) continue;
      const ref = db.collection(AUTO_COL).doc(g.key);
      if (first.has(g.key)) batch.set(ref, { done: true, teams: g.teams, kickoff: g.kickoff, pending: [...p], at: nowSec });
      else batch.set(ref, { pending: [...p], at: nowSec }, { merge: true });
    }
    await batch.commit();
    if (started) logger.info(`la auto: ${started} tarjeta(s) encendidas solas`, { keys: win.map(g => g.key) });
  } catch (err) {
    logger.warn('la auto: la pasada falló', { err: String(err) });
  }
}

/** Arranca la tarjeta en un dispositivo y deja el registro (sin token de actualización todavía). */
async function startOn(g: AutoGame, d: Device, manual: boolean, regId: string): Promise<boolean> {
  try {
    const { attrs, state } = await g.build(d);
    const now = Math.floor(Date.now() / 1000);
    if (d.platform === 'ios') {
      const live = state.phase !== 'pre';
      const message = {
        token: d.fcmToken,
        apns: {
          // Push-to-start (iOS 17.2+): el token de arranque del dispositivo va donde va el de la tarjeta.
          live_activity_token: d.startToken,
          headers: { 'apns-push-type': 'liveactivity', 'apns-priority': '10' },
          payload: {
            aps: {
              timestamp: now,
              event: 'start',
              'content-state': state,
              'attributes-type': 'MatchActivityAttributes',
              attributes: attrs,
              // iOS lo exige al arrancar; sin sonido (los avisos de siempre ya avisan).
              alert: { title: g.title, body: live ? 'En vivo en tu pantalla de bloqueo' : 'En tu pantalla de bloqueo' },
              // iOS 18: pide el token de actualización de la tarjeta nueva (la app lo registra al despertar).
              'input-push-token': 1,
            },
          },
        },
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await admin.messaging().send(message as any);
    } else {
      await sendAndroidUpdate(d.fcmToken, g.key, g.sport, state, false, attrs, g.logos, { origin: manual ? 'manual' : 'auto' });
    }
    await db.collection(LA_COL).doc(regId).set({
      fcmToken: d.fcmToken,
      matchId: g.key,
      platform: d.platform,
      userId: d.userId,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      ended: false,
      contractVersion: d.contractVersion,
      sport: g.sport,
      origin: manual ? 'manual' : 'auto',
      deviceId: d.local,
    }, { merge: true });
    return true;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    logger.warn('la auto: no arrancó', { key: g.key, device: d.id, platform: d.platform, code, msg: (err as Error)?.message ?? String(err) });
    return false;
  }
}
