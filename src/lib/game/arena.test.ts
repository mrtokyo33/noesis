import { describe, expect, it } from 'vitest';
import { liftArena, placed, type ArenaStat } from './arena';

const stat = (rating: number, n: number): ArenaStat => ({
  rating,
  n,
  peak: -1,
  bestT: 55,
  lastDate: '2026-12-10',
});

describe('liftArena', () => {
  it('recovers a placed rating the device does not know', () => {
    const out = liftArena({}, { G5: { r: 1053, n: 7 } });
    expect(out.G5?.rating).toBe(1053);
    expect(placed(out.G5)).toBe(true);
    expect(out.G5?.peak).toBe(2); // gold
  });

  it('lifts a game this device has fewer runs of, keeping its best T', () => {
    const out = liftArena({ G5: stat(1010, 1) }, { G5: { r: 1053, n: 7 } });
    expect(out.G5).toMatchObject({ rating: 1053, n: 7, bestT: 55 });
  });

  it('never moves a game back', () => {
    const local = { G5: stat(1100, 9) };
    expect(liftArena(local, { G5: { r: 1053, n: 7 } })).toBe(local);
    expect(liftArena(local, undefined)).toBe(local);
  });
});
