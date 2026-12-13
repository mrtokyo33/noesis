import { describe, expect, it } from 'vitest';
import { addDays } from '@/lib/date';
import { GAMES } from '@/games/registry';
import { AXES, DAILY_GAME_IDS } from '@/games/types';
import { BATTERY_BUDGET, dayPicks, selectBattery } from './battery';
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
const secs = (gs: string[]) => gs.reduce((s, g) => s + GAMES[g as keyof typeof GAMES].seconds, 0);

describe('smart daily battery', () => {
  it('is deterministic and the same base for everyone', () => {
    for (const d of days.slice(0, 30)) expect(selectBattery(d)).toEqual(selectBattery(d));
  });

  it('has 4–5 games, one per skill, within the time budget', () => {
    for (const d of days) {
      const b = selectBattery(d);
      expect(b.length === 4 || b.length === 5).toBe(true);
      const axes = b.map((g) => GAMES[g].axis);
      expect(new Set(axes).size).toBe(b.length);
      expect(secs(b)).toBeLessThanOrEqual(BATTERY_BUDGET);
    }
  });

  it('uses all five skills when the day’s games are short, four when long', () => {
    for (const d of days) {
      const b = selectBattery(d);
      const picks = dayPicks(d);
      // A 4-game day only happens when the 5 picks would not fit the budget.
      if (b.length === 4) expect(secs(picks)).toBeGreaterThan(BATTERY_BUDGET);
      else expect([...b].sort()).toEqual([...picks].sort());
    }
    const counts = days.map((d) => selectBattery(d).length);
    expect(counts.filter((n) => n === 5).length).toBeGreaterThan(100);
    expect(counts.filter((n) => n === 4).length).toBeGreaterThan(100);
  });

  it('covers every game and skill regularly', () => {
    const seen = new Map<string, number>();
    for (const d of days) for (const g of selectBattery(d)) seen.set(g, (seen.get(g) ?? 0) + 1);
    for (const g of DAILY_GAME_IDS) expect(seen.get(g) ?? 0).toBeGreaterThan(80);
    // Sudoku is Arena-only: far too long for the daily battery.
    expect(seen.get('G8') ?? 0).toBe(0);
  });

  it('a modulator keeps its skill in and puts it first', () => {
    for (const axis of AXES) {
      for (const d of days.slice(0, 120)) {
        const b = selectBattery(d, axis);
        expect(GAMES[b[0]!].axis).toBe(axis);
        expect(secs(b)).toBeLessThanOrEqual(BATTERY_BUDGET);
        expect(b.length).toBe(selectBattery(d).length);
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
