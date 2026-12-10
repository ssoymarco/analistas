/**
 * shared/push-direct.ts
 *
 * Avisos directos al teléfono — the contract between the app and the `pushSync`
 * callable (see functions/src/push-direct.ts). Shared verbatim by both.
 *
 * FCM topics are built for volume, not speed: a push sent to a topic condition
 * took 30 to 100 seconds to arrive (owner's measurement against the server log,
 * Arsenal–Real Madrid, 9-dic-2026), while one sent to a device token arrives in
 * a couple of seconds. On the direct lane the device no longer subscribes to
 * topics: it tells the server which ones it would hold, and the server sends
 * each push to the tokens of the devices whose list matches the push's
 * condition. Topic names and conditions stay the single description of who
 * gets what, for every sport.
 */

/** Topics a device may declare (a heavy user holds a few hundred). */
export const PUSH_DIRECT_MAX_TOPICS = 3000;

export interface PushSyncRequest {
  /** The device's FCM registration token: the credential, and where its pushes go. */
  fcmToken: string;
  /** Every topic this device would be subscribed to, all sports. */
  topics: string[];
  /** The token this device registered before, when FCM gave it a new one. */
  prevToken?: string;
  platform?: 'ios' | 'android';
}

export interface PushSyncResponse {
  ok: true;
  /** true: this device is served by token and must leave its FCM topics.
   *  false: it stays on the topics (the lane is not open for it). */
  direct: boolean;
}

const SPORT_PREFIX = /^(fb|bk|nfl|f1|bb)_[A-Za-z0-9_-]{1,96}$/;

/** A topic of the current topic families (the previous provider's `team_…` ones are not). */
export function isDirectTopic(topic: string): boolean {
  return SPORT_PREFIX.test(topic);
}

/**
 * Where a topic is stored: the devices of one team, player or game live
 * together, whatever the kind of event. `fb_team_541_goals_d0` → group
 * `fb_team_541`, rest `goals_d0`; a topic with no number in it is its own group.
 */
export function topicGroup(topic: string): { group: string; rest: string } {
  const parts = topic.split('_');
  const i = parts.findIndex(p => /^\d+$/.test(p));
  if (i < 0 || i === parts.length - 1) return { group: topic, rest: '' };
  return { group: parts.slice(0, i + 1).join('_'), rest: parts.slice(i + 1).join('_') };
}
