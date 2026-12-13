import { describe, expect, it } from 'vitest';
import { strengthFromGames, strengthsFromTraits } from './strengths';

const T = (theta: number, n = 3) => ({
  theta,
  se: 0.3,
  n,
  lastDate: '2026-12-13',
  recentRts: [],
  lastSd: null,
});

describe('strengths', () => {
  it('picks the strongest and weakest skill of the graph', () => {
    const s = strengthsFromTraits(
      { 'gf.inference': T(1.2), 'att.inhibit': T(-0.6), 'gs.decision': T(0.2) },
      '2026-12-13',
    );
    expect(s.best?.axis).toBe('gf');
    expect(s.worst?.axis).toBe('att');
  });
  it('has no weakest with a single skill, and nothing without data', () => {
    expect(strengthsFromTraits({ 'gf.inference': T(1) }, '2026-12-13').worst).toBeNull();
    expect(strengthsFromTraits({}, '2026-12-13')).toEqual({ best: null, worst: null });
  });
  it('finds a profile’s strongest skill from its game averages', () => {
    const best = strengthFromGames([
      { gameId: 'G1-DNB', n: 4, avg: 48 },
      { gameId: 'G2-RPM', n: 3, avg: 61 },
      { gameId: 'G6-SYL', n: 1, avg: 55 },
      { gameId: 'G3-STS', n: 1, avg: 80 },
    ]);
    expect(best?.axis).toBe('gf');
    expect(Math.round(best!.t)).toBe(60);
  });
});
