import type { Rng } from '@/lib/prng';
import type { Item } from '@/lib/psychometrics/irt';
import type { Difficulty } from '../types';

/**
 * Corsi block-tapping (Corsi, 1972; standardised by Kessels et al., 2000). Nine blocks in
 * fixed, irregular places; some of them light up one by one and the player taps the same
 * blocks in the same order (or in reverse on the backward levels). Two sequences per
 * length; the test goes on while at least one of the two is right.
 *
 * Every sequence is an IRT item whose difficulty depends on its length, so the span is
 * read on the θ scale: P(right | θ, L) = σ(1.7·a·(θ − b_L)) with b_L = (L − 6.3) / 1.1,
 * which puts the typical adult forward span at ≈ 6 blocks and 1 SD at ≈ 1.1 blocks
 * (Kessels et al., 2000: 6.2 ± 1.3; tablet versions ≈ 5.5–6, Brunetti et al., 2014).
 */

/** Block centres on a 100 × 80 board (irregular, after the original layout). */
export const CORSI_BLOCKS: [number, number][] = [
  [14, 14],
  [45, 9],
  [83, 17],
  [31, 34],
  [64, 31],
  [10, 55],
  [50, 54],
  [86, 50],
  [33, 72],
];

export interface CorsiSpec {
  /** First sequence length. */
  start: number;
  backward: boolean;
  /** Each block stays lit this long, then a short gap (standard: 1 block per second). */
  onMs: number;
  gapMs: number;
  /** Added to every item's b (backward recall and fast presentation are harder). */
  shift: number;
}

export const CORSI_LEVEL: Record<Difficulty, CorsiSpec> = {
  easy: { start: 2, backward: false, onMs: 850, gapMs: 350, shift: -0.15 },
  medium: { start: 3, backward: false, onMs: 700, gapMs: 300, shift: 0 },
  hard: { start: 3, backward: true, onMs: 700, gapMs: 300, shift: 0.5 },
  extreme: { start: 3, backward: true, onMs: 500, gapMs: 220, shift: 0.8 },
};

export const CORSI_A = 1.5;
export const MAX_SPAN = 9;

export const corsiItem = (length: number, shift = 0): Item => ({
  a: CORSI_A,
  b: (length - 6.3) / 1.1 + shift,
  c: 0,
});

/**
 * A sequence of `length` blocks. Up to nine blocks none repeats (as in the standard test);
 * longer endless sequences may revisit a block, never twice in a row.
 */
export function makeSequence(r: Rng, length: number): number[] {
  if (length <= CORSI_BLOCKS.length)
    return r.shuffle(CORSI_BLOCKS.map((_, i) => i)).slice(0, length);
  const out: number[] = [];
  while (out.length < length) {
    const b = r.int(0, CORSI_BLOCKS.length - 1);
    if (b !== out[out.length - 1]) out.push(b);
  }
  return out;
}

/** Standard stop rule: both sequences of a length wrong. */
export function corsiNext(
  results: { length: number; ok: boolean }[],
  start: number,
): { length: number } | null {
  if (!results.length) return { length: start };
  const last = results[results.length - 1] as { length: number; ok: boolean };
  const same = results.filter((x) => x.length === last.length);
  if (same.length < 2) return { length: last.length };
  if (!same.some((x) => x.ok)) return null;
  return last.length >= MAX_SPAN ? null : { length: last.length + 1 };
}

/** Longest length with at least one right sequence, and Kessels' total score. */
export function corsiSpan(results: { length: number; ok: boolean }[]): {
  span: number;
  total: number;
} {
  const right = results.filter((x) => x.ok);
  const span = right.reduce((m, x) => Math.max(m, x.length), 0);
  return { span, total: span * right.length };
}

/** Endless: one sequence per level, length 2 + level; a mistake repeats the length. */
export const endlessCorsiLength = (level: number) => 2 + level;
