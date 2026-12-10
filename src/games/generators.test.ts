import { describe, expect, it } from 'vitest';
import { Rng } from '@/lib/prng';
import { generateNBack, scoreNBack } from './nback/logic';
import { generateStroop } from './stroop/logic';
import { generateSchulte } from './schulte/logic';
import { generateMatrix, figKey } from './raven/logic';
import {
  generateRotation,
  isChiral,
  mirror,
  canonical,
  CUBE_ROTATIONS,
  mul,
} from './rotation/logic';
import { generateSyllogism, countSolutions, holds } from './syllogism/logic';
import { generateTower, bfsDistance, allStates } from './tower/logic';

const seeds = ['2026-12-10', '2026-12-11', '2027-01-01', '2026-02-29x', 'practice-42'];

describe('PRNG determinism', () => {
  it('same date → identical stimuli for every player', () => {
    expect(generateNBack(new Rng('2026-12-10'), 2)).toEqual(
      generateNBack(new Rng('2026-12-10'), 2),
    );
    expect(generateNBack(new Rng('2026-12-10'), 2)).not.toEqual(
      generateNBack(new Rng('2026-12-11'), 2),
    );
  });
});

describe('G1 dual n-back', () => {
  it('has the exact target structure and consistent flags', () => {
    for (const s of seeds) {
      const t = generateNBack(new Rng(s), 2);
      expect(t).toHaveLength(22);
      expect(t.filter((x) => x.posTarget)).toHaveLength(6);
      expect(t.filter((x) => x.letterTarget)).toHaveLength(6);
      t.forEach((x, i) => {
        if (i < 2) return;
        expect(x.pos === t[i - 2]?.pos).toBe(x.posTarget);
        expect(x.letter === t[i - 2]?.letter).toBe(x.letterTarget);
      });
    }
  });
  it('perfect responding levels up', () => {
    const t = generateNBack(new Rng('x'), 2);
    const resp = t.map((x) => ({
      pos: x.posTarget,
      letter: x.letterTarget,
      posRt: 600,
      letterRt: 600,
    }));
    const s = scoreNBack(t, resp, 2);
    expect(s.accuracy).toBe(1);
    expect(s.nextLevel).toBe(3);
  });
});

describe('G3 stroop switching', () => {
  it('rule runs are 1–3 long and answers follow the rule', () => {
    const t = generateStroop(new Rng('a'));
    let run = 1;
    for (let i = 1; i < t.length; i++) {
      run = t[i]?.switch ? 1 : run + 1;
      expect(run).toBeLessThanOrEqual(3);
    }
    t.forEach((x) => expect(x.answer).toBe(x.rule === 'ink' ? x.ink : x.word));
  });
});

describe('G5 schulte', () => {
  it('contains 1..25 exactly once', () => {
    const v = generateSchulte(new Rng('s'))
      .map((c) => c.value)
      .sort((a, b) => a - b);
    expect(v).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
  });
});

describe('G2 procedural matrices', () => {
  it('8 unique options with exactly one correct answer', () => {
    for (const s of seeds)
      for (const level of [1, 2, 3] as const)
        for (const size of [3, 4]) {
          const m = generateMatrix(new Rng(s), level, size);
          expect(m.options).toHaveLength(8);
          expect(new Set(m.options.map(figKey)).size).toBe(8);
          expect(figKey(m.options[m.answerIndex]!)).toBe(figKey(m.cells[m.cells.length - 1]!));
        }
  });
});

describe('G4 Shepard–Metzler', () => {
  it('there are 24 cube rotations', () => expect(CUBE_ROTATIONS).toHaveLength(24));
  it('every figure is chiral, so "mirror" is never solvable by rotation', () => {
    for (const s of seeds)
      for (const p of generateRotation(new Rng(s))) {
        expect(isChiral(p.shape)).toBe(true);
        const m = canonical(mirror(p.shape));
        expect(CUBE_ROTATIONS.some((R) => canonical(p.shape.map((c) => mul(R, c))) === m)).toBe(
          false,
        );
        expect(p.shape.length).toBeGreaterThanOrEqual(8);
        expect(p.shape.length).toBeLessThanOrEqual(10);
      }
  });
  it('balances same / mirror pairs', () => {
    const ps = generateRotation(new Rng('r'));
    expect(ps.filter((p) => p.mirrored)).toHaveLength(4);
  });
});

describe('G6 deduction grid', () => {
  it('premises admit exactly one solution, which is the hidden one', () => {
    for (const s of seeds)
      for (const n of [3, 4]) {
        const p = generateSyllogism(new Rng(s), n);
        expect(countSolutions(n, p.clues)).toBe(1);
        expect(p.clues.every((c) => holds(c, p.solution))).toBe(true);
        if (n === 3) expect(p.clues.length).toBeLessThanOrEqual(5);
      }
  });
});

describe('G7 tower of london', () => {
  it('state space has 36 configurations', () => expect(allStates()).toHaveLength(36));
  it('problems have the requested BFS-optimal distances', () => {
    for (const s of seeds) {
      const ps = generateTower(new Rng(s));
      expect(ps.map((p) => p.optimal)).toEqual([4, 5, 7]);
      ps.forEach((p) => expect(bfsDistance(p.start, p.goal)).toBe(p.optimal));
    }
  });
});
