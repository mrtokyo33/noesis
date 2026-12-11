import { describe, expect, it } from 'vitest';
import { mergeStates, normalizeSynced, sameState, type SyncedState } from './merge';
import type { DailyState, DailyGameResult } from '@/store/useNoesis';

const state = (over: Partial<SyncedState> = {}): SyncedState =>
  normalizeSynced({ createdAt: 1000, ...over });

const result = (gameId: DailyGameResult['gameId'], completedAt: number): DailyGameResult => ({
  gameId,
  psych: { thetaEstimated: 0, standardError: 0.5, zScore: 0, tScore: 50, percentile: 50 },
  highlights: [],
  completedAt,
});

const daily = (date: string, results: DailyState['results'], over: Partial<DailyState> = {}) => ({
  date,
  games: ['G1', 'G3', 'G5'] as DailyState['games'],
  results,
  inProgress: null,
  interrupted: [],
  rewards: null,
  ...over,
});

describe('account state merge', () => {
  it('adds up what each device earned and spent since the last sync', () => {
    const base = state({ xp: 100, ps: 10, shields: 1 });
    const phone = state({ xp: 160, ps: 4, shields: 1 }); // played (+60 XP) and bought (−6 PS)
    const pc = state({ xp: 130, ps: 13, shields: 0 }); // played (+30 XP, +3 PS), used a shield
    const m = mergeStates(base, phone, pc);
    expect(m.xp).toBe(190);
    expect(m.ps).toBe(7);
    expect(m.shields).toBe(0);
  });

  it('first sync of a device never double counts: the larger value wins', () => {
    const m = mergeStates(null, state({ xp: 500, ps: 3 }), state({ xp: 300, ps: 9 }));
    expect(m.xp).toBe(500);
    expect(m.ps).toBe(9);
  });

  it('a device with no changes simply takes the account copy', () => {
    const base = state({ xp: 100, ps: 5, modulator: null });
    const remote = state({ xp: 140, ps: 2, modulator: 'gf' });
    expect(sameState(mergeStates(base, base, remote), remote)).toBe(true);
  });

  it('keeps choices made on this device, otherwise the account ones', () => {
    const base = state({ cosmetics: { owned: ['a'], frame: 'a', banner: null } });
    const local = state({ cosmetics: { owned: ['a', 'b'], frame: 'b', banner: null } });
    const remote = state({ cosmetics: { owned: ['a', 'c'], frame: 'a', banner: 'c' } });
    const m = mergeStates(base, local, remote);
    expect(m.cosmetics.owned.sort()).toEqual(['a', 'b', 'c']);
    expect(m.cosmetics.frame).toBe('b');
    expect(m.cosmetics.banner).toBe('c');
  });

  it('joins the day: games played on either device all count', () => {
    const phone = state({ daily: daily('2026-12-11', { G1: result('G1', 10) }) });
    const pc = state({
      daily: daily('2026-12-11', { G1: result('G1', 20), G3: result('G3', 30) }),
    });
    const m = mergeStates(null, phone, pc);
    expect(Object.keys(m.daily?.results ?? {}).sort()).toEqual(['G1', 'G3']);
    // The device further along keeps its own results (they match its rewards).
    expect(m.daily?.results.G1?.completedAt).toBe(20);
  });

  it('a newer day replaces an older one', () => {
    const m = mergeStates(
      null,
      state({ daily: daily('2026-12-10', { G1: result('G1', 1) }) }),
      state({ daily: daily('2026-12-11', {}) }),
    );
    expect(m.daily?.date).toBe('2026-12-11');
  });

  it('a finished battery (with rewards) is never undone', () => {
    const done = daily(
      '2026-12-11',
      { G1: result('G1', 1), G3: result('G3', 2), G5: result('G5', 3) },
      { rewards: { xp: 50 } as unknown as DailyState['rewards'] },
    );
    const m = mergeStates(null, state({ daily: done }), state({ daily: daily('2026-12-11', {}) }));
    expect(m.daily?.rewards).toBeTruthy();
    expect(Object.keys(m.daily?.results ?? {})).toHaveLength(3);
  });

  it('history, streak and stats keep the most progress', () => {
    const local = state({
      history: [{ date: '2026-12-10', index: 52, t: { G1: 52 } }],
      streak: { current: 4, best: 4, lastDate: '2026-12-10' },
      gameStats: { G1: { theta: 0.2, se: 0.4, n: 5, lastDate: '2026-12-10', bestT: 60 } },
    });
    const remote = state({
      history: [{ date: '2026-12-11', index: 55, t: { G3: 55 } }],
      streak: { current: 5, best: 5, lastDate: '2026-12-11' },
      gameStats: { G1: { theta: 0.1, se: 0.5, n: 3, lastDate: '2026-12-09', bestT: 58 } },
    });
    const m = mergeStates(null, local, remote);
    expect(m.history.map((h) => h.date)).toEqual(['2026-12-10', '2026-12-11']);
    expect(m.streak).toEqual({ current: 5, best: 5, lastDate: '2026-12-11' });
    expect(m.gameStats.G1?.n).toBe(5);
  });

  it('copes with a state written by an older version (missing fields)', () => {
    const old = { xp: 20 } as unknown as SyncedState;
    const m = mergeStates(null, state({ xp: 10 }), old);
    expect(m.xp).toBe(20);
    expect(m.cosmetics.owned).toEqual([]);
  });

  it('compares states regardless of key order', () => {
    expect(sameState({ a: 1, b: { c: 2, d: undefined } }, { b: { c: 2 }, a: 1 })).toBe(true);
  });
});
