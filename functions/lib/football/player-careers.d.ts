/**
 * football/player-careers.ts — fbPlayerCareers, once a night.
 *
 * Loads the closed seasons of the players people are most likely to open, so
 * their Carrera tab is complete without waiting (each season is one provider
 * call and is kept for good, see `ensurePlayerCareer`). Capped per night and
 * low priority: it stops at the cap, at the quota reserve (with the extra
 * margin search uses) or near the function's time limit.
 *
 * Order: the curated popular players → players opened in the last two weeks
 * (their profile was fetched) → top scorers and assisters of the main leagues.
 */
/** Provider calls a night may spend (~5% of the daily plan). */
export declare const CAREER_NIGHTLY_CAP = 400;
/**
 * Candidates in priority order, without repeats. Pure — exported for tests.
 */
export declare function careerCandidates(popular: string[], recent: string[], leaders: string[]): string[];
export declare function syncPlayerCareers(nowMs?: number, cap?: number): Promise<void>;
