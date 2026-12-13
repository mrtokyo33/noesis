import { describe, expect, it } from 'vitest';
import { addDays } from '@/lib/date';
import { GAMES } from '@/games/registry';
import { AXES, GAME_IDS, type GameId } from '@/games/types';
import { BATTERY_MAX, BATTERY_MIN, batteryTime, selectBattery } from './battery';
import { computeRewards, liveStreak, nextStreak } from './profile';
import {
  ARENA_START,
  PLACEMENT_RUNS,
  rateRun,
  suggestGame,
  tierIndex,
  type ArenaStat,
} from './arena';

const days = Array.from({ length: 400 }, (_, i) => addDays('2026-01-01', i));

describe('smart daily battery', () => {
  it('is deterministic and the same base for everyone', () => {
    for (const d of days.slice(0, 30)) expect(selectBattery(d)).toEqual(selectBattery(d));
  });

  it('fits 4–6 minutes of play, one game per skill, at least 3 games', () => {
    for (const d of days) {
      const b = selectBattery(d);
      expect(b.length).toBeGreaterThanOrEqual(3);
      const axes = b.map((g) => GAMES[g].axis);
      expect(new Set(axes).size).toBe(b.length);
      expect(batteryTime(b)).toBeLessThanOrEqual(BATTERY_MAX);
      expect(batteryTime(b)).toBeGreaterThanOrEqual(BATTERY_MIN);
    }
  });

  it('gives every game a turn, Sudoku included, whatever its length', () => {
    const seen = new Map<GameId, number[]>();
    days.forEach((d, i) => {
      for (const g of selectBattery(d)) seen.set(g, [...(seen.get(g) ?? []), i]);
    });
    for (const g of GAME_IDS) {
      const at = seen.get(g) ?? [];
      // Fourteen games share ≈ 3–4 slots a day: each one comes back within two weeks…
      expect(at.length).toBeGreaterThan(400 / 14);
      const gaps = at.slice(1).map((x, k) => x - (at[k] as number));
      expect(Math.max(...gaps)).toBeLessThanOrEqual(14);
    }
    // …and no game hogs the battery.
    for (const [, at] of seen) expect(at.length).toBeLessThan(400 * 0.6);
  });

  it('rarely repeats yesterday’s game', () => {
    let repeats = 0;
    let total = 0;
    for (let i = 1; i < days.length; i++) {
      const y = new Set(selectBattery(days[i - 1]!));
      const b = selectBattery(days[i]!);
      total += b.length;
      repeats += b.filter((g) => y.has(g)).length;
    }
    expect(repeats / total).toBeLessThan(0.15);
  });

  it('a modulator keeps its skill in and puts it first', () => {
    for (const axis of AXES) {
      for (const d of days.slice(0, 120)) {
        const b = selectBattery(d, axis);
        expect(GAMES[b[0]!].axis).toBe(axis);
        expect(batteryTime(b)).toBeLessThanOrEqual(BATTERY_MAX);
        expect(new Set(b.map((g) => GAMES[g].axis)).size).toBe(b.length);
        expect(b.length).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

describe('rewards', () => {
  it('pays more synapses for better days', () => {
    const plain = computeRewards([50, 50, 50, 50], 1);
    expect(plain.ps).toBe(4 + 2);
    const strong = computeRewards([62, 65, 50, 50, 70], 7, 1);
    expect(strong.ps).toBe(5 + 2 + 3 + 2 + 5);
    expect(strong.milestone).toBe(true);
  });
});

describe('streak with shields', () => {
  const st = { current: 5, best: 9, lastDate: '2026-03-10' };
  it('continues the next day and holds on the same day', () => {
    expect(nextStreak(st, 0, '2026-03-11').current).toBe(6);
    expect(nextStreak(st, 0, '2026-03-10').current).toBe(5);
  });
  it('a shield covers one missed day', () => {
    const r = nextStreak(st, 1, '2026-03-12');
    expect(r.current).toBe(6);
    expect(r.covered).toEqual(['2026-03-11']);
    expect(liveStreak(st, 1, '2026-03-12')).toBe(5);
  });
  it('resets when missed days outnumber shields', () => {
    expect(nextStreak(st, 1, '2026-03-13').current).toBe(1);
    expect(liveStreak(st, 0, '2026-03-12')).toBe(0);
    expect(liveStreak(st, 0, '2026-03-11')).toBe(5);
  });
});

describe('arena Elo', () => {
  it('holds at the start for an average run and rises for a strong one', () => {
    expect(rateRun(undefined, 50, '2026-03-01').run.delta).toBe(0);
    expect(rateRun(undefined, 65, '2026-03-01').run.delta).toBeGreaterThan(0);
    expect(rateRun(undefined, 35, '2026-03-01').run.delta).toBeLessThan(0);
  });

  it('converges toward the rating that matches the performance', () => {
    let stat: ArenaStat | undefined;
    for (let i = 0; i < 200; i++) stat = rateRun(stat, 60, '2026-03-01').stat;
    // T 60 beats ~84% of people → about 1290.
    expect(stat!.rating).toBeGreaterThan(1240);
    expect(stat!.rating).toBeLessThan(1330);
    expect(tierIndex(stat!.rating)).toBe(3); // Platinum
  });

  it('places after 3 runs and pays a promotion once per tier', () => {
    let stat: ArenaStat | undefined;
    const runs = [];
    for (let i = 0; i < 30; i++) {
      const r = rateRun(stat, 68, '2026-03-01');
      stat = r.stat;
      runs.push(r.run);
    }
    expect(runs.filter((r) => r.placedNow)).toHaveLength(1);
    expect(runs[PLACEMENT_RUNS - 1]!.placedNow).toBe(true);
    const promos = runs.filter((r) => r.promoted).map((r) => r.tierAfter);
    expect(new Set(promos).size).toBe(promos.length);
  });

  it('suggests unplaced games first, then the weakest', () => {
    const s = (rating: number, n = 10): ArenaStat => ({
      rating,
      n,
      peak: 0,
      bestT: 0,
      lastDate: '2026-03-01',
    });
    expect(suggestGame({})).toBe('G1');
    const all = {
      G1: s(1200),
      G2: s(900),
      G3: s(1100),
      G4: s(1300),
      G5: s(1000),
      G6: s(1050),
      G7: s(1150),
      G9: s(1000),
      G10: s(1250),
      G12: s(1100),
      G13: s(950),
    };
    expect(suggestGame(all)).toBe('G2');
    // A new game nobody has placed yet comes first; long games are never suggested.
    expect(suggestGame({ ...all, G9: undefined })).toBe('G9');
    expect(suggestGame({ ...all, G2: s(1400) })).toBe('G13');
    expect(suggestGame({ ...all, G5: s(ARENA_START, 1) })).toBe('G5');
  });
});
