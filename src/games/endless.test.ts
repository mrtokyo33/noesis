import { describe, expect, it } from 'vitest';
import { endlessOutcome, levelOf, pointsFor, stairItem, type EndlessRun } from './endless';
import { scoreOutcome } from '@/lib/psychometrics/scoring';
import { p3pl, type Item } from '@/lib/psychometrics/irt';
import { STROOP_ENDLESS } from './stroop/logic';
import { Rng } from '@/lib/prng';

/** Simulates an endless run of a player of ability θ against an item staircase. */
function simulate(
  theta: number,
  perLevel: number,
  itemAt: (level: number) => Item,
  seed: string,
): EndlessRun {
  const r = new Rng(seed);
  const run: EndlessRun = {
    hits: 0,
    misses: 0,
    level: 0,
    score: 0,
    items: [],
    rts: [],
    actions: [],
  };
  while (run.misses < 3 && run.items.length < 2000) {
    const item = itemAt(run.level);
    const ok = r.next() < p3pl(theta, item);
    run.items.push({ item, score: ok ? 1 : 0 });
    if (ok) {
      run.score += pointsFor(run.level);
      run.hits++;
      run.level = levelOf(run.hits, perLevel);
    } else run.misses++;
  }
  return run;
}

const meanT = (theta: number, n = 60) => {
  let sum = 0;
  for (let k = 0; k < n; k++) {
    const run = simulate(
      theta,
      STROOP_ENDLESS.perLevel,
      (l) => stairItem(l, STROOP_ENDLESS),
      `s${k}`,
    );
    sum += scoreOutcome(endlessOutcome(run)).tScore;
  }
  return sum / n;
};

describe('endless runs (IRT staircase)', () => {
  it('recovers the ability of simulated players on average', () => {
    const low = meanT(-1);
    const mid = meanT(0);
    const high = meanT(1);
    expect(low).toBeLessThan(mid);
    expect(mid).toBeLessThan(high);
    expect(Math.abs(mid - 50)).toBeLessThan(6);
    expect(Math.abs(high - 60)).toBeLessThan(7);
  });

  it('ends at the third mistake and pays more for higher levels', () => {
    const run = simulate(0, 5, (l) => stairItem(l, STROOP_ENDLESS), 'x');
    expect(run.misses).toBe(3);
    expect(run.score).toBeGreaterThanOrEqual(run.hits);
    const o = endlessOutcome(run);
    expect(o.meta?.endless).toBe(true);
    expect(o.items).toHaveLength(run.hits + run.misses);
  });
});
