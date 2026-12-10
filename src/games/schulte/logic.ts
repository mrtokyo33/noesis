import type { Rng } from '@/lib/prng';

export interface SchulteCell {
  value: number;
  /** Procedural parametric variation: small rotation and scale per glyph. */
  rot: number;
  scale: number;
}

export function generateSchulte(rng: Rng, size = 5): SchulteCell[] {
  const r = rng.fork(`schulte-${size}`);
  const values = r.shuffle(Array.from({ length: size * size }, (_, i) => i + 1));
  return values.map((value) => ({ value, rot: r.int(-7, 7), scale: 0.92 + r.next() * 0.16 }));
}
