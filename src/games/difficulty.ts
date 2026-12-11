import type { Difficulty } from './types';

/**
 * What each Arena difficulty changes in every game. "medium" is always the standard
 * game (the exact rules and stimuli of the daily battery). Scores are compared with the
 * norms of the level played (see LEVEL_NORMS), so a T of 50 means "typical for this
 * level" on any of them, and the Elo stays fair whatever the difficulty.
 */

/** Dual Echo: how many steps back. */
export const NBACK_N: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3, extreme: 4 };

/** Matrix: grid size and the rule level (1–3) of each of the three puzzles. */
export const RAVEN: Record<Difficulty, { size: number; levels: (1 | 2 | 3)[] }> = {
  easy: { size: 3, levels: [1, 1, 2] },
  medium: { size: 3, levels: [1, 2, 3] },
  hard: { size: 3, levels: [2, 3, 3] },
  extreme: { size: 4, levels: [2, 3, 3] },
};

/** Switch: time to answer each card. */
export const STROOP_WINDOW_MS: Record<Difficulty, number> = {
  easy: 3200,
  medium: 2500,
  hard: 1875,
  extreme: 1400,
};

/** Rotation: pairs, cubes per solid (8–10; null = random) and the angles drawn. */
export const ROTATION: Record<
  Difficulty,
  { pairs: number; cubes: number | null; angles: (45 | 90 | 135)[] | null }
> = {
  easy: { pairs: 8, cubes: 8, angles: [45, 45, 45, 45, 90, 90, 90, 90] },
  medium: { pairs: 8, cubes: null, angles: null },
  hard: { pairs: 12, cubes: 10, angles: null },
  extreme: { pairs: 12, cubes: 10, angles: [90, 90, 90, 90, 135, 135, 135, 135] },
};

/** Periphery: table side (4×4 … 7×7). */
export const SCHULTE_SIZE: Record<Difficulty, number> = { easy: 4, medium: 5, hard: 6, extreme: 7 };

/**
 * Deduction: case size and how the premises are picked. "easy" lists direct facts first,
 * "extreme" gives no direct fact at all (every answer comes from chained inference).
 */
export const SYLLOGISM: Record<Difficulty, { n: number; style: 'direct' | 'normal' | 'indirect' }> =
  {
    easy: { n: 3, style: 'direct' },
    medium: { n: 3, style: 'normal' },
    hard: { n: 4, style: 'normal' },
    extreme: { n: 4, style: 'indirect' },
  };

/** Tower: the minimum number of moves of each problem. */
export const TOWER_MOVES: Record<Difficulty, number[]> = {
  easy: [3, 4, 5],
  medium: [4, 5, 7],
  hard: [6, 7, 8],
  extreme: [7, 8, 8],
};
