import { describe, expect, it, vi } from 'vitest';

vi.mock('@/store/useAuth', () => ({ useAuth: { getState: () => ({ me: null }) } }));
const { passed } = await import('./overtake');

describe('friend overtakes', () => {
  it('needs a snapshot to compare with', () => {
    expect(passed(null, 500, { a: 100 })).toEqual([]);
  });
  it('finds friends who were ahead (or level) and are now behind, best first', () => {
    const before = { me: 300, them: { a: 350, b: 300, c: 200, d: 900 } };
    expect(passed(before, 400, { a: 360, b: 310, c: 250, d: 950 })).toEqual(['a', 'b']);
  });
  it('ignores friends who were already behind or are still ahead', () => {
    const before = { me: 300, them: { a: 200, b: 500 } };
    expect(passed(before, 450, { a: 220, b: 520 })).toEqual([]);
  });
  it('ignores friends who were not in the snapshot', () => {
    expect(passed({ me: 10, them: {} }, 50, { new: 20 })).toEqual([]);
  });
});
