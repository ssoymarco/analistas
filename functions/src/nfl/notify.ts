/**
 * nfl/notify.ts
 *
 * Sends the events of detect.ts as immediate FCM pushes, reusing football's
 * sender (same Android channel, same iOS category, same collapse ids), on the
 * NFL topics `nfl_*` — they never collide with football's `fb_*` nor
 * basketball's `bk_*`.
 *
 * OFF by default: nothing is sent unless the function runs with the
 * environment variable NFL_PUSH_ENABLED=true (functions/.env). Until the app
 * subscribes to the nfl_* topics there is nobody to send to.
 *
 * Modo Estadio: sport-estadio.ts (delayed copies by token).
 * Pending (docs/NFL_SERVIDOR.md): not sending N7 to a device that already
 * gets N4 of that team (the rule says it must not be duplicated: needs the
 * device's settings, not just topics).
 */

import * as logger from 'firebase-functions/logger';
import { NflTopics } from '../shared/nfl/model';
import type { NflEvent } from './detect';

export function pushEnabled(): boolean {
  return process.env.NFL_PUSH_ENABLED === 'true';
}

/** `(a || b || c) && !mute` — FCM allows five topics per condition. */
export function conditionFor(e: NflEvent): string {
  // Five topics at most: the reminder spends one on its lead (`(a || b || game) && lead && !mute`).
  const topics = e.topics.slice(0, e.require ? 3 : 4);
  const any = topics.map(t => `'${t}' in topics`).join(' || ');
  const grouped = (topics.length > 1 ? `(${any})` : any) + (e.require ? ` && '${e.require}' in topics` : '');
  return `${grouped} && !('${NflTopics.mute(e.gameId)}' in topics)`;
}

export async function dispatchNflEvents(events: NflEvent[]): Promise<number> {
  if (!events.length) return 0;
  if (!pushEnabled()) {
    logger.info('nfl push disabled; events not sent', { events: events.map(e => e.dedupId) });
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
  await dispatchSportEstadio('nfl', events);
  return events.length;
}
