import { describe, expect, it } from 'vitest';
import { reconcileBattery, selectBattery } from './battery';
import { DAILY_GAME_IDS as GAME_IDS, type GameId } from '@/games/types';

const day = '2026-12-11';
const fresh = selectBattery(day);
const base = { results: {}, interrupted: [] as GameId[], inProgress: null, rewards: null };

describe('reconcileBattery', () => {
  it('keeps a battery that matches the current rules (order kept)', () => {
    const stored = [...fresh].reverse();
    expect(reconcileBattery({ ...base, games: stored }, fresh)).toBe(stored);
  });

  it('swaps an old-version battery that was not started', () => {
    const old = fresh.slice(0, -1);
    expect(reconcileBattery({ ...base, games: old }, fresh)).toBe(fresh);
  });

  it('swaps when every game already played is still in the new battery', () => {
    const old = fresh.slice(0, -1);
    const played = { [fresh[0] as GameId]: {} };
    expect(reconcileBattery({ ...base, games: old, results: played }, fresh)).toBe(fresh);
  });

  it('keeps the old battery when a played or started game would drop out', () => {
    const other = GAME_IDS.find((g) => !fresh.includes(g)) as GameId;
    const old = [other, ...fresh.slice(0, 2)];
    expect(reconcileBattery({ ...base, games: old, results: { [other]: {} } }, fresh)).toBe(old);
    expect(reconcileBattery({ ...base, games: old, inProgress: other }, fresh)).toBe(old);
    expect(reconcileBattery({ ...base, games: old, interrupted: [other] }, fresh)).toBe(old);
  });

  it('never touches a completed day', () => {
    const old = fresh.slice(0, -1);
    expect(reconcileBattery({ ...base, games: old, rewards: {} }, fresh)).toBe(old);
  });
});
