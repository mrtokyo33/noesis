import type { Rng } from '@/lib/prng';
import type { Item } from '@/lib/psychometrics/irt';
import type { Difficulty } from '../types';

/**
 * Math (arithmetic fluency). Speeded mental arithmetic, the "Number Facility" factor of
 * the French Kit (Ekstrom et al., 1976) and the Math Fluency subtest of the
 * Woodcock–Johnson: simple problems, a fixed time, the score is correct answers per minute.
 * Answers are typed (no options), so guessing is impossible.
 *
 * Problems come in tiers of increasing difficulty (carrying, larger operands, ×, ÷,
 * three terms), each with an IRT difficulty used by the endless run.
 */

export type Op = '+' | '−' | '×' | '÷';

export interface MathProblem {
  text: string;
  answer: number;
  tier: number;
}

export const MATH_TIERS = 8;

/** Seconds of one normal run. */
export const MATH_SECONDS = 60;

/** Tiers drawn on each difficulty (uniformly). */
export const MATH_LEVEL_TIERS: Record<Difficulty, number[]> = {
  easy: [0, 1, 2],
  medium: [1, 2, 3, 4],
  hard: [3, 4, 5, 6],
  extreme: [5, 6, 7],
};

const fmt = (a: number, op: Op, b: number) => `${a} ${op} ${b}`;

export function makeProblem(r: Rng, tier: number): MathProblem {
  const t = Math.max(0, Math.min(MATH_TIERS - 1, tier));
  const p = (text: string, answer: number): MathProblem => ({ text, answer, tier: t });
  switch (t) {
    case 0: {
      // Single-digit addition.
      const a = r.int(2, 9);
      const b = r.int(1, 9);
      return p(fmt(a, '+', b), a + b);
    }
    case 1: {
      // Subtraction within 20.
      const b = r.int(2, 9);
      const a = r.int(b + 1, 18);
      return p(fmt(a, '−', b), a - b);
    }
    case 2: {
      // Two-digit ± one-digit, crossing the ten.
      const a = r.int(2, 9) * 10 + r.int(3, 9);
      const b = r.int(4, 9);
      return r.chance(0.5) ? p(fmt(a, '+', b), a + b) : p(fmt(a, '−', b), a - b);
    }
    case 3: {
      // Times tables.
      const a = r.int(3, 9);
      const b = r.int(3, 9);
      return p(fmt(a, '×', b), a * b);
    }
    case 4: {
      // Two-digit + two-digit, or an exact division from the tables.
      if (r.chance(0.5)) {
        const a = r.int(15, 69);
        const b = r.int(12, 29);
        return p(fmt(a, '+', b), a + b);
      }
      const b = r.int(3, 9);
      const q = r.int(3, 9);
      return p(fmt(b * q, '÷', b), q);
    }
    case 5: {
      // Two-digit − two-digit (borrowing), or two-digit × one-digit.
      if (r.chance(0.5)) {
        const b = r.int(13, 48);
        const a = b + r.int(12, 49);
        return p(fmt(a, '−', b), a - b);
      }
      const a = r.int(12, 25);
      const b = r.int(3, 8);
      return p(fmt(a, '×', b), a * b);
    }
    case 6: {
      // Three terms.
      const a = r.int(12, 59);
      const b = r.int(11, 39);
      const c = r.int(5, Math.min(40, a + b - 1));
      return p(`${a} + ${b} − ${c}`, a + b - c);
    }
    default: {
      // Two-digit × one-digit beyond the tables, or a two-digit division.
      if (r.chance(0.5)) {
        const a = r.int(26, 89);
        const b = r.int(3, 9);
        return p(fmt(a, '×', b), a * b);
      }
      const b = r.int(4, 9);
      const q = r.int(12, 29);
      return p(fmt(b * q, '÷', b), q);
    }
  }
}

/** One problem of a normal run (tiers drawn uniformly from the level's set). */
export function levelProblem(r: Rng, level: Difficulty): MathProblem {
  return makeProblem(r, r.pick(MATH_LEVEL_TIERS[level]));
}

/**
 * Endless: three hits per level; the tier climbs one step every two levels, and the time
 * per problem shrinks from 9 s to 3 s. Calibration: b = −1.6 at tier 0 and +0.35 per tier,
 * plus up to +0.5 for time pressure; a typical adult starts failing around tier 4–5
 * (two-digit sums with carrying, tables under time pressure), where b ≈ 0.
 */
export const MATH_ENDLESS = { perLevel: 3 };
export const endlessTier = (level: number) => Math.min(MATH_TIERS - 1, Math.floor(level / 2));
export const endlessLimitMs = (level: number) => Math.max(3000, 9000 - 400 * level);

export function mathItem(tier: number, limitMs?: number): Item {
  const pressure = limitMs ? (9000 - limitMs) / 6000 : 0;
  return { a: 1.2, b: -1.6 + 0.35 * tier + 0.5 * pressure, c: 0 };
}
