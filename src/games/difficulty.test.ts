import { describe, expect, it } from 'vitest';
import { Rng } from '@/lib/prng';
import { DIFFICULTIES } from './types';
import { RAVEN, ROTATION, SCHULTE_SIZE, SYLLOGISM, TOWER_MOVES } from './difficulty';
import { generateMatrix, figKey } from './raven/logic';
import { generateRotation } from './rotation/logic';
import { generateSchulte } from './schulte/logic';
import { countSolutions, generateSyllogism } from './syllogism/logic';
import { bfsDistance, generateTower, stateKey } from './tower/logic';
import { normFor, NORMS } from '@/lib/psychometrics/norms';
import { scoreOutcome } from '@/lib/psychometrics/scoring';
import type { GameOutcome } from './types';

const seeds = ['a', 'b', 'c', 'd'];

describe('Arena difficulty levels', () => {
  it('medium is the standard game: same stimuli as the daily battery', () => {
    const rng = new Rng('2026-12-11');
    expect(generateRotation(rng, ROTATION.medium.pairs)).toEqual(generateRotation(rng));
    expect(generateSyllogism(rng, SYLLOGISM.medium.n, SYLLOGISM.medium.style)).toEqual(
      generateSyllogism(rng, 3),
    );
    expect(generateTower(rng, TOWER_MOVES.medium)).toEqual(generateTower(rng));
    expect(SCHULTE_SIZE.medium).toBe(5);
  });

  it.each(DIFFICULTIES)('%s: Matrix draws distinct puzzles at the right size', (level) => {
    const { size, levels } = RAVEN[level];
    for (const s of seeds) {
      const rng = new Rng(s);
      const ms = levels.map((lv, k) =>
        generateMatrix(levels.indexOf(lv) === k ? rng : rng.fork(`again-${k}`), lv, size),
      );
      ms.forEach((m) => expect(m.cells).toHaveLength(size * size));
      const keys = ms.map((m) => m.cells.map(figKey).join('|'));
      expect(new Set(keys).size).toBe(ms.length);
    }
  });

  it.each(DIFFICULTIES)('%s: Rotation has the planned number of pairs', (level) => {
    const spec = ROTATION[level];
    const pairs = generateRotation(
      new Rng('rot'),
      spec.pairs,
      spec.cubes ?? undefined,
      spec.angles ?? undefined,
    );
    expect(pairs).toHaveLength(spec.pairs);
    if (spec.cubes) pairs.forEach((p) => expect(p.shape).toHaveLength(spec.cubes as number));
    if (spec.angles) pairs.forEach((p) => expect(spec.angles).toContain(p.angle));
  });

  it.each(DIFFICULTIES)('%s: Periphery table holds every number once', (level) => {
    const n = SCHULTE_SIZE[level];
    const cells = generateSchulte(new Rng('sc'), n);
    expect(new Set(cells.map((c) => c.value)).size).toBe(n * n);
  });

  it.each(DIFFICULTIES)('%s: Deduction always has exactly one answer', (level) => {
    const { n, style } = SYLLOGISM[level];
    for (const s of seeds) {
      const p = generateSyllogism(new Rng(s), n, style);
      expect(p.n).toBe(n);
      expect(countSolutions(n, p.clues)).toBe(1);
      if (style === 'indirect')
        expect(p.clues.some((c) => c.t === 'posIs' || c.t === 'objIs')).toBe(false);
    }
  });

  it.each(DIFFICULTIES)('%s: Tower problems have the planned length', (level) => {
    const moves = TOWER_MOVES[level];
    for (const s of seeds) {
      const ps = generateTower(new Rng(s), moves);
      expect(ps.map((p) => p.optimal)).toEqual(moves);
      ps.forEach((p) => expect(bfsDistance(p.start, p.goal)).toBe(p.optimal));
      const ids = ps.map((p) => stateKey(p.start) + stateKey(p.goal));
      expect(new Set(ids).size).toBe(ps.length);
    }
  });
});

describe('scores are normed per level', () => {
  const outcome = (time: number, level?: GameOutcome['level']): GameOutcome => ({
    raw: { reactionTimesMs: [], accuracyRatio: 1, actionSequence: [], falseAlarms: 0 },
    items: [],
    measures: { 'sudoku.time': time },
    highlights: [],
    level,
  });

  it('medium (and the daily battery) use the standard norm', () => {
    expect(normFor('stroop.ies', 'medium')).toBe(NORMS['stroop.ies']);
    expect(normFor('stroop.ies')).toBe(NORMS['stroop.ies']);
    expect(normFor('stroop.ies', 'easy').mean).toBeGreaterThan(NORMS['stroop.ies'].mean);
  });

  it('the same time is worth more on a harder level', () => {
    const t = (level: GameOutcome['level']) => scoreOutcome(outcome(900, level)).tScore;
    expect(t('easy')).toBeLessThan(t('medium'));
    expect(t('medium')).toBeLessThan(t('hard'));
    expect(t('hard')).toBeLessThan(t('extreme'));
  });

  it('a typical time on each level scores about 50', () => {
    for (const level of DIFFICULTIES) {
      const typical = Math.exp(normFor('sudoku.time', level).mean);
      expect(Math.abs(scoreOutcome(outcome(typical, level)).tScore - 50)).toBeLessThanOrEqual(1);
    }
  });
});
