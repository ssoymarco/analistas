/**
 * baseball/notify.ts — sends the events of detect.ts as immediate FCM pushes, reusing football's sender (same
 * Android channel, iOS category and collapse ids), on the baseball topics `bb_*`.
 *
 * OFF by default: nothing is sent unless the function runs with BB_PUSH_ENABLED=true (functions/.env). Until the
 * app subscribes to the bb_* topics there is nobody to send to.
 *
 * Modo Estadio: sport-estadio.ts (delayed copies by token).
 * Pending, same as basketball and NFL: not sending the rival push to a device that follows both teams of the game.
 */

import * as logger from 'firebase-functions/logger';
import { BbTopics } from '../shared/baseball/model';
import type { BbEvent } from './detect';

export function pushEnabled(): boolean {
  return process.env.BB_PUSH_ENABLED === 'true';
}

/** `(a || b || game) [&& lead] && !mute [&& !excluded…]` — FCM allows five topics per condition. */
export function conditionFor(e: BbEvent): string {
  const exclude = e.exclude ?? [];
  const room = 5 - 1 - (e.require ? 1 : 0) - exclude.length;
  const topics = e.topics.slice(0, Math.max(1, room));
  const any = topics.map(t => `'${t}' in topics`).join(' || ');
  return (topics.length > 1 ? `(${any})` : any)
    + (e.require ? ` && '${e.require}' in topics` : '')
    + ` && !('${BbTopics.mute(e.gameId)}' in topics)`
    + exclude.map(t => ` && !('${t}' in topics)`).join('');
}

export async function dispatchBaseballEvents(events: BbEvent[]): Promise<number> {
  if (!events.length) return 0;
  if (!pushEnabled()) {
    logger.info('bb push disabled; events not sent', { events: events.map(e => e.dedupId) });
    return 0;
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { sendFcm } = require('../football/notify') as typeof import('../football/notify');
  await Promise.all(events.map(e =>
    sendFcm({ condition: conditionFor(e) }, { title: e.title, body: e.body }, e.data, e.dedupId)));
  // Modo Estadio: the devices muted for a game get their copies by token, a few minutes late.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { dispatchSportEstadio } = require('../sport-estadio') as typeof import('../sport-estadio');
  await dispatchSportEstadio('bb', events);
  return events.length;
}
