/**
 * basketball/notify.ts
 *
 * Sends the events of detect.ts as immediate FCM pushes, reusing football's
 * sender (same Android channel, same iOS category, same collapse ids), on the
 * basketball topics `bk_*` — they never collide with football's `fb_*`.
 *
 * OFF by default: nothing is sent unless the function runs with the
 * environment variable BK_PUSH_ENABLED=true (functions/.env). Until the app
 * subscribes to the bk_* topics there is nobody to send to.
 *
 * Modo Estadio: sport-estadio.ts (delayed copies by token).
 * Pending (docs/NBA_SERVIDOR.md): B8, and excluding a device that follows
 * both teams from getting the rival push of the same game.
 */

import * as logger from 'firebase-functions/logger';
import { BkTopics } from '../shared/basketball/model';
import type { BkEvent } from './detect';

export function pushEnabled(): boolean {
  return process.env.BK_PUSH_ENABLED === 'true';
}

/** `(a || b || c) && !mute` — FCM allows five topics per condition. */
export function conditionFor(e: BkEvent): string {
  // Five topics at most: the reminder spends one on its lead (`(a || b || game) && lead && !mute`).
  const topics = e.topics.slice(0, e.require ? 3 : 4);
  const any = topics.map(t => `'${t}' in topics`).join(' || ');
  const grouped = (topics.length > 1 ? `(${any})` : any) + (e.require ? ` && '${e.require}' in topics` : '');
  // A followed player's big night is a stronger opt-in: muting the game doesn't stop it.
  return e.kind === 'night' ? grouped : `${grouped} && !('${BkTopics.mute(e.gameId)}' in topics)`;
}

export async function dispatchBasketballEvents(events: BkEvent[]): Promise<number> {
  if (!events.length) return 0;
  if (!pushEnabled()) {
    logger.info('bk push disabled; events not sent', { events: events.map(e => e.dedupId) });
    return 0;
  }
  // Lazy: loads Firebase Admin only when actually sending.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { sendFcm } = require('../football/notify') as typeof import('../football/notify');
  await Promise.all(events.map(e =>
    sendFcm({ condition: conditionFor(e) }, { title: e.title, body: e.body }, e.data, e.dedupId)));
  // Modo Estadio: the devices muted for a game get their copies by token, a few minutes late.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { dispatchSportEstadio } = require('../sport-estadio') as typeof import('../sport-estadio');
  await dispatchSportEstadio('bk', events);
  return events.length;
}
