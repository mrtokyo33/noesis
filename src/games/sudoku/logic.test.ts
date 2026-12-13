import { describe, expect, it } from 'vitest';
import { Rng } from '@/lib/prng';
import {
  countSolutions,
  dig,
  fullGrid,
  generateSudoku,
  givenCount,
  logicSolve,
  PEERS,
  solve,
} from './logic';
import { DIFFICULTIES } from '../types';

describe('sudoku generator', () => {
  it('builds valid full grids', () => {
    for (let s = 0; s < 20; s++) {
      const g = fullGrid(new Rng(`full${s}`));
      g.forEach((v, i) => {
        expect(v).toBeGreaterThanOrEqual(1);
        for (const p of PEERS[i]!) expect(g[p]).not.toBe(v);
      });
    }
  });

  it('is deterministic for a seed', () => {
    const a = generateSudoku(new Rng('same'), 'hard');
    const b = generateSudoku(new Rng('same'), 'hard');
    expect(a.givens).toEqual(b.givens);
  });

  it.each(DIFFICULTIES)('%s puzzles have one solution and the right grade', (level) => {
    const want = { easy: 1, medium: 1, hard: 2, extreme: 3 }[level];
    let hits = 0;
    for (let s = 0; s < 12; s++) {
      const p = generateSudoku(new Rng(`lv${s}`), level);
      expect(countSolutions(p.givens, 2)).toBe(1);
      expect(solve(p.givens)).toEqual(p.solution);
      // Givens always agree with the solution.
      p.givens.forEach((v, i) => v && expect(v).toBe(p.solution[i]));
      if (p.tier === want) hits++;
      if (level === 'easy') expect(givenCount(p.givens)).toBeGreaterThanOrEqual(38);
      if (level === 'medium') expect(givenCount(p.givens)).toBeLessThan(36);
    }
    expect(hits).toBeGreaterThanOrEqual(11);
  });

  it('human techniques never make a wrong deduction', () => {
    for (let s = 0; s < 150; s++) {
      const r = new Rng(`sound${s}`);
      const solution = fullGrid(r);
      const { values } = logicSolve(dig(r, solution, 0));
      values.forEach((v, i) => v && expect(v).toBe(solution[i]));
    }
  });
});

describe('daily quick sudoku', () => {
  it('is a unique, singles-only grid with about 30 empty cells', () => {
    for (let k = 0; k < 4; k++) {
      const p = generateSudoku(new Rng(`quick-${k}`), 'medium', true);
      expect(countSolutions(p.givens, 2)).toBe(1);
      expect(givenCount(p.givens)).toBeGreaterThanOrEqual(50);
      expect(p.tier).toBe(1);
    }
  });
});
