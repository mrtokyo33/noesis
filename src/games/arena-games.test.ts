import { describe, expect, it } from 'vitest';
import { Rng } from '@/lib/prng';
import { DIFFICULTIES } from './types';
import { makeProblem, MATH_TIERS } from './math/logic';
import { COMPARE_TIERS, generateCompare, makeTrial } from './compare/logic';

describe('Math problems', () => {
  it('have the right answer, never negative, on every tier', () => {
    const r = new Rng('math');
    for (let tier = 0; tier < MATH_TIERS; tier++)
      for (let k = 0; k < 300; k++) {
        const p = makeProblem(r, tier);
        const expr = p.text.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
        expect(Function(`return ${expr}`)()).toBe(p.answer);
        expect(Number.isInteger(p.answer) && p.answer >= 0).toBe(true);
      }
  });
});

describe('Compare trials', () => {
  it('never show equal values and point at the right card', () => {
    const r = new Rng('cmp');
    for (let tier = 0; tier < COMPARE_TIERS; tier++)
      for (let k = 0; k < 300; k++) {
        const t = makeTrial(r, tier, 0.5);
        expect(t.left.value).not.toBe(t.right.value);
        const pick = t.answer === 0 ? t.left.value : t.right.value;
        const other = t.answer === 0 ? t.right.value : t.left.value;
        if (t.ask === 'max') expect(pick).toBeGreaterThan(other);
        else expect(pick).toBeLessThan(other);
      }
  });
  it('draws 30 trials on every level', () => {
    for (const d of DIFFICULTIES) expect(generateCompare(new Rng('x'), d)).toHaveLength(30);
  });
});
