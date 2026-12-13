import { describe, expect, it } from 'vitest';
import { addDays, isCurrentDay, msUntilNextDay, todayKey } from './date';

describe('local-clock days', () => {
  it('names the day on the device clock, not UTC', () => {
    // 22:30 local time on Dec 12 is already Dec 13 in UTC for players west of Greenwich.
    const late = new Date(2026, 11, 12, 22, 30);
    expect(todayKey(late)).toBe('2026-12-12');
    expect(msUntilNextDay(late)).toBe(90 * 60_000);
  });

  it('keeps a battery dated one day ahead current (old UTC clock)', () => {
    const now = new Date(2026, 11, 12, 22, 30);
    expect(isCurrentDay('2026-12-12', now)).toBe(true);
    expect(isCurrentDay('2026-12-13', now)).toBe(true);
    expect(isCurrentDay('2026-12-11', now)).toBe(false);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
