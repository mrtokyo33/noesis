import { describe, expect, it } from 'vitest';
import { normalCdf, normalInv } from './normal';
import { dPrime } from './sdt';
import { estimateTheta, p3pl, info3pl, updateTrait, D } from './irt';
import { SPEED_Z_FLOOR, measuresToEvidence, scoreOutcome, tierOf } from './scoring';
import { standardize } from './norms';

describe('normal distribution', () => {
  it('Φ matches reference values', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 4);
    expect(normalCdf(-1)).toBeCloseTo(0.158655, 5);
  });
  it('Φ⁻¹ inverts Φ', () => {
    for (const p of [0.01, 0.1, 0.5, 0.8, 0.999]) expect(normalCdf(normalInv(p))).toBeCloseTo(p, 6);
  });
});

describe('signal detection', () => {
  it('d′ is ~0 at chance and finite for perfect performance', () => {
    expect(dPrime(3, 6, 7, 14)).toBeCloseTo(0, 1);
    const perfect = dPrime(6, 6, 0, 14);
    expect(Number.isFinite(perfect)).toBe(true);
    expect(perfect).toBeGreaterThan(2.5);
  });
});

describe('IRT 3PL', () => {
  const item = { a: 1.3, b: 0.5, c: 0.2 };
  it('P(θ=b) = c + (1−c)/2 with D = 1.702', () => {
    expect(D).toBe(1.702);
    expect(p3pl(0.5, item)).toBeCloseTo(0.6, 6);
  });
  it('information peaks slightly above b when c > 0', () => {
    expect(info3pl(0.6, item)).toBeGreaterThan(info3pl(-1, item));
  });
  it('MAP is monotone in the number of correct responses', () => {
    const items = [-1, 0, 1].map((b) => ({ a: 1.2, b, c: 0.125 }));
    const thetas = [0, 1, 2, 3].map(
      (k) =>
        estimateTheta(
          items.map((it, i) => ({ item: it, score: i < k ? 1 : 0 })),
          [],
        ).theta,
    );
    for (let i = 1; i < thetas.length; i++)
      expect(thetas[i]).toBeGreaterThan(thetas[i - 1] as number);
  });
  it('all-correct yields a finite estimate (MLE would diverge)', () => {
    const est = estimateTheta([{ item: { a: 1, b: 0, c: 0 }, score: 1 }], []);
    expect(est.theta).toBeGreaterThan(0);
    expect(est.theta).toBeLessThan(2);
    expect(est.se).toBeLessThan(1);
  });
  it('Gaussian evidence pulls θ toward the observed z', () => {
    const est = estimateTheta([], [{ z: 2, se: 1 }]);
    expect(est.theta).toBeCloseTo(1, 2); // posterior mean of N(0,1) prior with N(2,1) evidence
    expect(est.se).toBeCloseTo(Math.SQRT1_2, 3);
  });
  it('longitudinal update shrinks uncertainty', () => {
    const a = updateTrait(null, { theta: 0.5, se: 0.6 }, 0);
    const b = updateTrait(a, { theta: 0.7, se: 0.6 }, 1);
    expect(b.se).toBeLessThan(a.se);
    expect(b.theta).toBeGreaterThan(0.5);
  });
});

describe('norms & scoring', () => {
  it('lower RT → higher z for speed measures', () => {
    expect(standardize('schulte.time', 25)).toBeGreaterThan(0);
    expect(standardize('schulte.time', 80)).toBeLessThan(0);
  });
  it('produces T in range with percentile consistent with T', () => {
    const r = scoreOutcome({
      raw: { reactionTimesMs: [], accuracyRatio: 1, actionSequence: [], falseAlarms: 0 },
      items: [],
      measures: { 'schulte.time': 30 },
      highlights: [],
    });
    expect(r.tScore).toBeGreaterThan(50);
    expect(r.percentile).toBeGreaterThan(50);
    expect(tierOf(r.tScore)).toBeGreaterThanOrEqual(2);
  });
});

describe('integrity & speed–accuracy guards', () => {
  const base = {
    raw: { reactionTimesMs: [400, 420, 380], accuracyRatio: 1, actionSequence: [], falseAlarms: 0 },
    items: [],
    highlights: [],
  };
  it('fast random guessing on Switch cannot score above average', () => {
    // 27 % accuracy: RT evidence is withheld by the game, only accuracy remains.
    const r = scoreOutcome({ ...base, measures: { 'stroop.accuracy': 0.27 } });
    expect(r.tScore).toBeLessThan(45);
  });
  it('sub-120 ms median RT is flagged and capped at T50', () => {
    const r = scoreOutcome({
      ...base,
      raw: { ...base.raw, reactionTimesMs: [90, 100, 110, 95] },
      measures: { 'schulte.time': 3 },
    });
    expect(r.flagged).toBe(true);
    expect(r.tScore).toBeLessThanOrEqual(50);
  });
});

describe('speed floor', () => {
  it('a very slow time pulls at most SPEED_Z_FLOOR down, a fast one still counts fully', () => {
    const [slow] = measuresToEvidence({ 'rotation.rt': 60_000 });
    expect(slow?.z).toBe(-SPEED_Z_FLOOR);
    const [fast] = measuresToEvidence({ 'rotation.rt': 1_000 });
    expect(fast?.z).toBeGreaterThan(2.5);
  });

  it('non-speed measures keep the wider floor', () => {
    const [acc] = measuresToEvidence({ 'stroop.accuracy': 0 });
    expect(acc?.z).toBeLessThan(-SPEED_Z_FLOOR);
  });
});
