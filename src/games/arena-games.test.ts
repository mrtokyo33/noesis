import { describe, expect, it } from 'vitest';
import { Rng } from '@/lib/prng';
import { DIFFICULTIES } from './types';
import { makeProblem, MATH_TIERS } from './math/logic';
import { COMPARE_TIERS, generateCompare, makeTrial } from './compare/logic';
import { generateSequences, makeSeq, SEQ_TYPES } from './sequence/logic';
import { corsiItem, corsiNext, corsiSpan, makeSequence } from './corsi/logic';
import { p3pl } from '@/lib/psychometrics/irt';
import { BOARD_H, BOARD_W, DOT_R, layoutTrail, trailLabels } from './trails/logic';
import { endlessMines, generateBoard, MINES_LEVEL, neighbours, solvable } from './mines/logic';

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
        const t = makeTrial(r, tier);
        expect(t.ask).toBe('max');
        expect(t.left.value).not.toBe(t.right.value);
        const pick = t.answer === 0 ? t.left.value : t.right.value;
        const other = t.answer === 0 ? t.right.value : t.left.value;
        if (t.ask === 'max') expect(pick).toBeGreaterThan(other);
        else expect(pick).toBeLessThan(other);
      }
  });
  it('judge by the numbers shown on the cards, not a hidden value', () => {
    const shown = (v: ReturnType<typeof makeTrial>['left']) =>
      v.kind === 'frac' ? v.num / v.den : v.kind === 'dec' ? Number(v.text) : v.value;
    const r = new Rng('cmp-shown');
    for (let tier = 0; tier < COMPARE_TIERS; tier++)
      for (let k = 0; k < 500; k++) {
        const t = makeTrial(r, tier);
        const [pick, other] =
          t.answer === 0 ? [shown(t.left), shown(t.right)] : [shown(t.right), shown(t.left)];
        expect(t.ask === 'max' ? pick > other : pick < other).toBe(true);
      }
  });
  it('draws 30 trials on every level', () => {
    for (const d of DIFFICULTIES) expect(generateCompare(new Rng('x'), d)).toHaveLength(30);
  });
});

describe('Number series', () => {
  it('are whole, non-negative, not constant and fit the number pad', () => {
    const r = new Rng('seq');
    for (let type = 0; type < SEQ_TYPES.length; type++)
      for (let k = 0; k < 300; k++) {
        const s = makeSeq(r, type);
        const all = [...s.terms, s.answer];
        for (const x of all) expect(Number.isInteger(x) && x >= 0).toBe(true);
        expect(new Set(all).size).toBeGreaterThan(2);
        expect(String(s.answer).length).toBeLessThanOrEqual(5);
        expect(s.terms.length).toBeGreaterThanOrEqual(4);
      }
  });
  it('gets harder through a normal run', () => {
    for (const d of DIFFICULTIES) {
      const bs = generateSequences(new Rng('x'), d).map((s) => s.item.b);
      expect(bs).toHaveLength(8);
      expect(bs[7]).toBeGreaterThanOrEqual(bs[0] as number);
    }
  });
});

describe('Corsi', () => {
  it('follows the standard stop rule', () => {
    const R = (length: number, ok: boolean) => ({ length, ok });
    expect(corsiNext([], 3)).toEqual({ length: 3 });
    expect(corsiNext([R(3, false)], 3)).toEqual({ length: 3 });
    expect(corsiNext([R(3, false), R(3, true)], 3)).toEqual({ length: 4 });
    expect(corsiNext([R(3, true), R(3, true), R(4, false), R(4, false)], 3)).toBeNull();
    expect(
      corsiSpan([R(3, true), R(3, true), R(4, true), R(4, false), R(5, false), R(5, false)]),
    ).toEqual({ span: 4, total: 12 });
  });
  it('puts the typical forward span at about six blocks', () => {
    expect(p3pl(0, corsiItem(5))).toBeGreaterThan(0.85);
    expect(p3pl(0, corsiItem(6))).toBeGreaterThan(0.5);
    expect(p3pl(0, corsiItem(7))).toBeLessThan(0.3);
  });
  it('never repeats a block within nine, never twice in a row beyond', () => {
    const r = new Rng('c');
    for (let len = 2; len <= 12; len++) {
      const s = makeSequence(r, len);
      expect(s).toHaveLength(len);
      if (len <= 9) expect(new Set(s).size).toBe(len);
      for (let i = 1; i < s.length; i++) expect(s[i]).not.toBe(s[i - 1]);
    }
  });
});

describe('Trails', () => {
  it('labels part B as 1-A-2-B…', () => {
    expect(trailLabels('B', 6)).toEqual(['1', 'A', '2', 'B', '3', 'C']);
    expect(trailLabels('A', 3)).toEqual(['1', '2', '3']);
  });
  it('lays out up to 37 circles inside the board without overlaps', () => {
    for (const n of [15, 25, 31, 37]) {
      const dots = layoutTrail(new Rng(`t${n}`), 'B', n);
      expect(dots).toHaveLength(n);
      for (const d of dots) {
        expect(d.x - DOT_R).toBeGreaterThan(0);
        expect(d.x + DOT_R).toBeLessThan(BOARD_W);
        expect(d.y - DOT_R).toBeGreaterThan(0);
        expect(d.y + DOT_R).toBeLessThan(BOARD_H);
      }
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const a = dots[i]!;
          const b = dots[j]!;
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(2 * DOT_R + 1);
        }
    }
  });
});

describe('No-guess minesweeper', () => {
  it('draws solvable boards with every mine and a safe opening, quickly', () => {
    const t0 = performance.now();
    for (const d of DIFFICULTIES) {
      const spec = MINES_LEVEL[d];
      for (let k = 0; k < 5; k++) {
        const first = (k * 13) % (spec.w * spec.h);
        const b = generateBoard(new Rng(`m${d}${k}`), spec, first);
        expect(b.mine.filter(Boolean)).toHaveLength(spec.mines);
        expect(b.mine[first]).toBe(false);
        for (const j of neighbours(spec.w, spec.h, first)) expect(b.mine[j]).toBe(false);
        expect(solvable(b, first)).toBe(true);
      }
    }
    for (let lv = 0; lv <= 12; lv++) {
      const spec = endlessMines(lv);
      const b = generateBoard(new Rng(`e${lv}`), spec, 0);
      expect(b.mine.filter(Boolean)).toHaveLength(spec.mines);
    }
    expect(performance.now() - t0).toBeLessThan(8000);
  });
});
