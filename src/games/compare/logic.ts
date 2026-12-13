import type { Rng } from '@/lib/prng';
import type { Item } from '@/lib/psychometrics/irt';
import { median } from '@/lib/psychometrics/normal';
import { MIN_PLAUSIBLE_RT_MS } from '@/lib/psychometrics/scoring';
import type { Difficulty } from '../types';

/**
 * Compare (symbolic magnitude comparison). Two numbers, tap the larger (or, when the cue
 * says so, the smaller). Classic findings it builds on:
 * - the distance effect: close numbers take longer (Moyer & Landauer, 1967);
 * - fractions and decimals are harder than whole numbers, and "longer looks larger"
 *   misleads on decimals (whole-number bias; Resnick et al., 1989; Siegler et al., 2011);
 * - symbolic comparison speed predicts math achievement (Schneider et al., 2017, meta-analysis).
 */

export type NumVal =
  | { kind: 'int'; value: number }
  | { kind: 'dec'; value: number; text: string }
  | { kind: 'frac'; value: number; num: number; den: number };

export interface CompareTrial {
  left: NumVal;
  right: NumVal;
  /** Which one to tap. */
  ask: 'max' | 'min';
  /** 0 = left, 1 = right. */
  answer: 0 | 1;
  tier: number;
}

/** The number as plain text ("4/11", "0,37"), as the card shows it. */
export function numText(v: NumVal, lang: string): string {
  if (v.kind === 'frac') return `${v.num}/${v.den}`;
  const text = v.kind === 'dec' ? v.text : String(v.value);
  return lang === 'pt' ? text.replace('.', ',') : text;
}

export const COMPARE_TIERS = 8;
export const COMPARE_TRIALS = 30;

/** Tiers drawn on each difficulty, and the share of "tap the smaller" trials. */
export const COMPARE_LEVEL: Record<Difficulty, { tiers: number[]; minShare: number }> = {
  easy: { tiers: [0, 1, 2], minShare: 0 },
  medium: { tiers: [1, 2, 3, 4], minShare: 0 },
  hard: { tiers: [2, 3, 4, 5, 6], minShare: 0.25 },
  extreme: { tiers: [4, 5, 6, 7], minShare: 0.5 },
};

const int = (value: number): NumVal => ({ kind: 'int', value });
const frac = (num: number, den: number): NumVal => ({ kind: 'frac', value: num / den, num, den });
const dec = (value: number): NumVal => ({ kind: 'dec', value, text: String(value) });

function pair(r: Rng, tier: number): [NumVal, NumVal] {
  switch (tier) {
    case 0: {
      // Single digits, far apart.
      const a = r.int(1, 6);
      return [int(a), int(a + r.int(3, 9 - a))];
    }
    case 1: {
      // Two digits, different decades.
      const a = r.int(12, 59);
      return [int(a), int(a + r.int(11, 39))];
    }
    case 2: {
      // Two digits, close (the distance effect).
      const a = r.int(21, 89);
      return [int(a), int(a + r.int(1, 6))];
    }
    case 3: {
      // Same denominator, or unit fractions (a bigger denominator is a smaller piece).
      if (r.chance(0.5)) {
        const den = r.int(5, 12);
        const a = r.int(1, den - 2);
        return [frac(a, den), frac(a + r.int(1, den - 1 - a), den)];
      }
      const d = r.int(2, 8);
      return [frac(1, d + r.int(1, 4)), frac(1, d)];
    }
    case 4: {
      // Decimals where the longer one is smaller (0.45 vs 0.5).
      const a = r.int(2, 8) / 10;
      const b = Math.round((a - 0.1 + r.int(1, 9) / 100) * 100) / 100;
      return [dec(b), dec(a)];
    }
    case 5: {
      // Different denominators.
      for (;;) {
        const d1 = r.int(3, 9);
        const d2 = r.int(3, 9);
        const n1 = r.int(1, d1 - 1);
        const n2 = r.int(1, d2 - 1);
        const v1 = n1 / d1;
        const v2 = n2 / d2;
        if (d1 !== d2 && Math.abs(v1 - v2) > 0.05)
          return v1 < v2 ? [frac(n1, d1), frac(n2, d2)] : [frac(n2, d2), frac(n1, d1)];
      }
    }
    case 6: {
      // A fraction against a decimal.
      for (;;) {
        const d = r.int(3, 9);
        const n = r.int(1, d - 1);
        const v = Math.round((n / d + ((r.chance(0.5) ? 1 : -1) * r.int(4, 15)) / 100) * 100) / 100;
        if (v > 0 && v < 1 && Math.abs(v - n / d) > 0.02) {
          const f = frac(n, d);
          const x = dec(v);
          return f.value < x.value ? [f, x] : [x, f];
        }
      }
    }
    default: {
      // Close fractions (cross-multiplication needed).
      for (;;) {
        const d1 = r.int(5, 12);
        const d2 = r.int(5, 12);
        const n1 = r.int(2, d1 - 1);
        const n2 = r.int(2, d2 - 1);
        const v1 = n1 / d1;
        const v2 = n2 / d2;
        const gap = Math.abs(v1 - v2);
        if (d1 !== d2 && gap > 0.005 && gap < 0.06)
          return v1 < v2 ? [frac(n1, d1), frac(n2, d2)] : [frac(n2, d2), frac(n1, d1)];
      }
    }
  }
}

/** One trial: `[smaller, larger]` shuffled left/right, asking for the max or the min. */
export function makeTrial(r: Rng, tier: number, minShare: number): CompareTrial {
  const t = Math.max(0, Math.min(COMPARE_TIERS - 1, tier));
  const [lo, hi] = pair(r, t);
  const flip = r.chance(0.5);
  const ask = r.chance(minShare) ? 'min' : 'max';
  const left = flip ? hi : lo;
  const right = flip ? lo : hi;
  const leftIsHi = flip;
  const answer: 0 | 1 = ask === 'max' ? (leftIsHi ? 0 : 1) : leftIsHi ? 1 : 0;
  return { left, right, ask, answer, tier: t };
}

export function generateCompare(
  rng: Rng,
  level: Difficulty,
  count = COMPARE_TRIALS,
): CompareTrial[] {
  const r = rng.fork(`compare-${level}`);
  const { tiers, minShare } = COMPARE_LEVEL[level];
  // Every tier of the level appears equally often, in random order.
  const plan = r.shuffle(
    Array.from({ length: count }, (_, i) => tiers[i % tiers.length] as number),
  );
  return plan.map((tier) => makeTrial(r, tier, minShare));
}

/** Time to answer a normal trial before it counts as missed. */
export const COMPARE_WINDOW_MS = 5000;

export interface CompareScore {
  accuracy: number;
  medianRt: number;
  ies: number;
  rts: number[];
  anticipations: number;
}

export function scoreCompare(
  responses: { ok: boolean; rt: number | null }[],
  total: number,
): CompareScore {
  const good = responses.filter((r) => r.ok && r.rt !== null && r.rt >= MIN_PLAUSIBLE_RT_MS);
  const rts = good.map((r) => r.rt as number);
  const accuracy = good.length / total;
  const medianRt = median(rts);
  return {
    accuracy,
    medianRt,
    ies: accuracy > 0 ? medianRt / accuracy : NaN,
    rts,
    anticipations: responses.filter((r) => r.rt !== null && r.rt < MIN_PLAUSIBLE_RT_MS).length,
  };
}

/**
 * Endless: four hits per level; the tier climbs every two levels, the answer window shrinks
 * from 5 s to 1.2 s and, from level 6, 40 % of trials ask for the smaller one.
 * b = −1.8 + 0.3·tier + 0.6·pressure (2AFC, c = 0.5): a typical adult starts erring on
 * fractions with different denominators under time pressure (tier 5–6), where b ≈ 0.
 */
export const COMPARE_ENDLESS = { perLevel: 4 };
export const endlessCompareTier = (level: number) =>
  Math.min(COMPARE_TIERS - 1, Math.floor(level / 2));
export const endlessCompareWindow = (level: number) => Math.max(1200, 5000 - 250 * level);
export const endlessMinShare = (level: number) => (level >= 6 ? 0.4 : 0);

export function compareItem(tier: number, windowMs: number): Item {
  const pressure = (5000 - windowMs) / 3800;
  return { a: 1.2, b: -1.8 + 0.3 * tier + 0.6 * pressure, c: 0.5 };
}
