/**
 * shared/sport-estadio.ts
 *
 * Modo Estadio for one game of basketball, NFL or baseball (the app and the
 * server share this file). Football keeps its own (shared/football/estadio.ts).
 *
 * The device sends the FCM topics it holds for that sport; the server mutes it
 * for the game and delivers, by token and a few minutes late, every event the
 * topics would have brought (see functions/src/sport-estadio.ts).
 */

export const SP_ESTADIO_SPORTS = ['bk', 'nfl', 'bb'] as const;
export type SpEstadioSport = typeof SP_ESTADIO_SPORTS[number];

/** Same two options as football: cable or antenna, streaming. */
export const SP_ESTADIO_DELAYS = [3, 5] as const;

/** Most topics a request may carry (a device following many teams of the sport). */
export const SP_ESTADIO_MAX_TOPICS = 400;

export interface SpEstadioRequest {
  action: 'start' | 'stop';
  sport: SpEstadioSport;
  gameId: string;
  fcmToken: string;
  /** start: 3 or 5. */
  delayMin?: number;
  /** start: the device's topics of this sport (without the game's mute topic). */
  topics?: string[];
  /** start: kickoff, unix seconds. */
  kickoff?: number;
  platform?: 'ios' | 'android';
}

export interface SpEstadioResponse {
  ok: boolean;
  active: boolean;
  delayMin: number;
  /** Unix seconds after which the server has dropped the session. */
  endsAt?: number;
}

/** The game's mute topic, per sport (BkTopics.mute, NflTopics.mute, BbTopics.mute). */
export const spMuteTopic = (sport: SpEstadioSport, gameId: string): string => `${sport}_mute_${gameId}`;

/** How long a game lasts, at most (same spans as the app's bells). */
export const SP_GAME_SPAN_SEC: Record<SpEstadioSport, number> = { bk: 4 * 3600, nfl: 5 * 3600, bb: 5 * 3600 };
