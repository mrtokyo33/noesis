import type { Rng } from '@/lib/prng';
import type { Item } from '@/lib/psychometrics/irt';
import type { Difficulty } from '../types';

/**
 * Sequence (number series completion). Find the rule, type the next number: the classic
 * inductive-reasoning item (Thurstone's Primary Mental Abilities; the Number Series tests of
 * the ETS Kit and the Woodcock–Johnson). Item difficulty is driven by the rule's complexity:
 * how many relations must be held at once and whether the pattern is a constant difference
 * or a relation between terms (Simon & Kotovsky, 1963; Holzman, Pellegrino & Glaser, 1983).
 */

export interface SeqItem {
  terms: number[];
  answer: number;
  type: number;
  item: Item;
}

/** Rule types, easiest first, with their IRT difficulty (typed answer: no guessing). */
export const SEQ_TYPES = [
  { key: 'add', b: -1.8 },
  { key: 'sub', b: -1.5 },
  { key: 'mul', b: -1.0 },
  { key: 'growing', b: -0.5 },
  { key: 'fib', b: 0.0 },
  { key: 'alt', b: 0.3 },
  { key: 'interleave', b: 0.5 },
  { key: 'squares', b: 0.7 },
  { key: 'double', b: 1.0 },
] as const;

export const SEQ_A = 1.4;

/** The eight items of a normal run, by rule type (easiest first). */
export const SEQ_LEVEL: Record<Difficulty, number[]> = {
  easy: [0, 1, 0, 2, 1, 3, 2, 4],
  medium: [0, 2, 1, 3, 4, 5, 6, 7],
  hard: [2, 3, 4, 5, 6, 7, 8, 8],
  extreme: [4, 5, 6, 7, 8, 6, 7, 8],
};

/** A normal item counts as wrong after this long. */
export const SEQ_LIMIT_MS = 60_000;

function terms(r: Rng, type: number): { terms: number[]; answer: number } {
  const run = (first: number, next: (x: number, i: number) => number, n: number) => {
    const out = [first];
    for (let i = 1; i <= n; i++) out.push(next(out[i - 1] as number, i));
    return out;
  };
  const split = (xs: number[]) => ({ terms: xs.slice(0, -1), answer: xs[xs.length - 1] as number });
  switch (type) {
    case 0: {
      const k = r.int(2, 9);
      return split(run(r.int(1, 20), (x) => x + k, 5));
    }
    case 1: {
      const k = r.int(3, 9);
      return split(run(r.int(60, 99), (x) => x - k, 5));
    }
    case 2: {
      const k = r.int(2, 3);
      return split(run(r.int(1, k === 2 ? 6 : 3), (x) => x * k, 5));
    }
    case 3: {
      // Differences grow: +d, +(d+s), +(d+2s)…
      const d = r.int(1, 4);
      const s = r.int(1, 2);
      return split(run(r.int(1, 12), (x, i) => x + d + s * (i - 1), 5));
    }
    case 4: {
      const a = r.int(1, 5);
      const b = r.int(a, a + 4);
      const xs = [a, b];
      while (xs.length < 7) xs.push((xs[xs.length - 1] as number) + (xs[xs.length - 2] as number));
      return split(xs);
    }
    case 5: {
      // Two operations take turns: +k, ×2, +k, ×2…
      const k = r.int(1, 5);
      return split(run(r.int(1, 6), (x, i) => (i % 2 ? x + k : x * 2), 6));
    }
    case 6: {
      // Two series interleaved: one goes up, the other down.
      const a = r.int(1, 9);
      const da = r.int(2, 5);
      const b = r.int(30, 60);
      const db = r.int(2, 6);
      const xs = Array.from({ length: 7 }, (_, i) =>
        i % 2 === 0 ? a + da * (i / 2) : b - db * ((i - 1) / 2),
      );
      return split(xs);
    }
    case 7: {
      // Squares, shifted.
      const n0 = r.int(1, 5);
      const c = r.int(-1, 3);
      return split(Array.from({ length: 6 }, (_, i) => (n0 + i) ** 2 + c));
    }
    default: {
      // Each term is twice the last, plus or minus a constant.
      const c = r.pick([-1, 1, 2, -2, 3]);
      return split(run(r.int(3, 6), (x) => 2 * x + c, 5));
    }
  }
}

export function makeSeq(r: Rng, type: number, extraB = 0): SeqItem {
  const t = Math.max(0, Math.min(SEQ_TYPES.length - 1, type));
  const s = terms(r, t);
  return { ...s, type: t, item: { a: SEQ_A, b: (SEQ_TYPES[t]?.b ?? 0) + extraB, c: 0 } };
}

export function generateSequences(rng: Rng, level: Difficulty): SeqItem[] {
  const r = rng.fork(`sequence-${level}`);
  return SEQ_LEVEL[level].map((type) => makeSeq(r, type));
}

/**
 * Endless: one hit per level, the rule type follows the level (with a step back now and
 * then), and from level 4 each item has a time limit, 40 s → 12 s (+0.5 b at the tightest).
 */
export const endlessSeqType = (r: Rng, level: number) =>
  Math.min(SEQ_TYPES.length - 1, Math.max(0, level - (r.chance(0.3) ? 1 : 0)));
export const endlessSeqLimit = (level: number) =>
  level < 4 ? null : Math.max(12_000, 40_000 - 4_000 * (level - 4));
export const seqPressureB = (limitMs: number | null) =>
  limitMs === null ? 0 : (0.5 * (40_000 - limitMs)) / 28_000;
