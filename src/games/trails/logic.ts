import type { Rng } from '@/lib/prng';
import type { Item } from '@/lib/psychometrics/irt';
import type { Difficulty } from '../types';

/**
 * Trail Making Test (Reitan, 1958), digital. Part A: tap 1-2-3… in order (visual search and
 * processing speed). Part B: alternate numbers and letters, 1-A-2-B-3-C… (the same search
 * plus set-shifting, an executive function). B − A and B / A isolate the switching cost
 * (Arbuthnott & Frank, 2000; Sánchez-Cubillo et al., 2009).
 */

export const BOARD_W = 100;
export const BOARD_H = 125;
export const DOT_R = 5.2;

export interface Dot {
  x: number;
  y: number;
  label: string;
}

export type Part = 'A' | 'B';

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Labels of a trail of `n` circles, in the order they must be tapped. */
export function trailLabels(part: Part, n: number): string[] {
  if (part === 'A') return Array.from({ length: n }, (_, i) => String(i + 1));
  return Array.from({ length: n }, (_, i) =>
    i % 2 === 0 ? String(i / 2 + 1) : (LETTERS[(i - 1) / 2] as string),
  );
}

/** Circles scattered without overlapping (rejection sampling, then a looser retry). */
export function layoutTrail(r: Rng, part: Part, n: number): Dot[] {
  const labels = trailLabels(part, n);
  const pad = DOT_R + 1.5;
  for (let minGap = 15; ; minGap -= 0.75) {
    const pts: { x: number; y: number }[] = [];
    let tries = 0;
    while (pts.length < n && tries < 4000) {
      tries++;
      const x = pad + r.next() * (BOARD_W - 2 * pad);
      const y = pad + r.next() * (BOARD_H - 2 * pad);
      if (pts.every((p) => Math.hypot(p.x - x, p.y - y) >= minGap)) pts.push({ x, y });
    }
    if (pts.length === n) return pts.map((p, i) => ({ ...p, label: labels[i] as string }));
  }
}

export interface TrailsSpec {
  a: number;
  b: number;
}

/** Circles in parts A and B (medium is the standard 25 + 25). */
export const TRAILS_LEVEL: Record<Difficulty, TrailsSpec> = {
  easy: { a: 15, b: 15 },
  medium: { a: 25, b: 25 },
  hard: { a: 25, b: 31 },
  extreme: { a: 31, b: 37 },
};

/**
 * Endless: one trail per level, alternating parts (A on even levels, B on odd), 8 circles
 * plus 3 per level, each with a time limit that tightens (2.6 s → 1.3 s per circle).
 * A wrong tap or a timeout costs a life (a timeout also redraws the trail).
 */
export const endlessTrail = (level: number): { part: Part; n: number; limitMs: number } => {
  const n = Math.min(37, 8 + 3 * level);
  const perDot = Math.max(1300, 2600 - 100 * level);
  return { part: level % 2 === 0 ? 'A' : 'B', n, limitMs: n * perDot };
};

/** One endless trail or one wrong tap, as an IRT item (b grows with the level). */
export const trailItem = (level: number): Item => ({ a: 1.0, b: -1.6 + 0.25 * level, c: 0 });
