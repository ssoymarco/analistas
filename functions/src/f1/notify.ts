/**
 * f1/notify.ts
 *
 * Sends the events of detect.ts as immediate FCM pushes with football's sender (same Android channel, same iOS
 * category), on the Motor topics `f1_*` — they never collide with football's `fb_*`, basketball's `bk_*` nor the
 * NFL's `nfl_*`.
 *
 * OFF by default: nothing is sent unless the function runs with the environment variable F1_PUSH_ENABLED=true
 * (functions/.env). Until the app subscribes to the f1_* topics there is nobody to send to.
 *
 * Pending (docs/F1_SERVIDOR.md): Modo Estadio delays (Cloud Tasks like football's deliverDelayedPush).
 */

import * as logger from 'firebase-functions/logger';
import type { F1Event } from './detect';

export function f1PushEnabled(): boolean {
  return process.env.F1_PUSH_ENABLED === 'true';
}

export async function dispatchF1Events(events: F1Event[]): Promise<number> {
  if (!events.length) return 0;
  if (!f1PushEnabled()) {
    logger.info('f1 push disabled; events not sent', { events: events.length, ids: events.slice(0, 20).map(e => e.dedupId) });
    return 0;
  }
  // Lazy: loads Firebase Admin only when actually sending.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { sendFcm } = require('../football/notify') as typeof import('../football/notify');
  for (let i = 0; i < events.length; i += 50) {
    await Promise.all(events.slice(i, i + 50).map(e =>
      sendFcm({ condition: e.condition }, { title: e.title, body: e.body }, e.data, e.collapse)));
  }
  return events.length;
}
