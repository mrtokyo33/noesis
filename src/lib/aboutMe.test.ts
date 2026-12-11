import { describe, expect, it } from 'vitest';
import { chronotype, ncsScore, nfcLevel, rmeqScore } from './aboutMe';
import { ABOUT_COPY } from '@/content/about';

describe('rMEQ (Adan & Almirall, 1991)', () => {
  it('spans 4 to 25', () => {
    expect(rmeqScore([4, 0, 4, 4, 3])).toBe(4); // latest answers everywhere
    expect(rmeqScore([0, 3, 0, 0, 0])).toBe(25); // earliest answers everywhere
  });
  it('uses the published cut-offs', () => {
    expect(chronotype(11)).toBe('evening');
    expect(chronotype(12)).toBe('neither');
    expect(chronotype(17)).toBe('neither');
    expect(chronotype(18)).toBe('morning');
  });
  it('gives no score when any item is skipped', () => {
    expect(rmeqScore([0, 3, null, 0, 0])).toBeNull();
    expect(rmeqScore([0, 3, 0])).toBeNull();
  });
  it('has one option per scored answer in both languages', () => {
    for (const lang of ['pt', 'en'] as const) {
      const items = ABOUT_COPY[lang].quiz.find((s) => s.id === 'chrono')!.items;
      expect(items.map((i) => i.options.length)).toEqual([5, 4, 5, 5, 4]);
    }
  });
});

describe('NCS-6 (Lins de Holanda Coelho et al., 2020)', () => {
  it('reverses items 3 and 4 and averages', () => {
    expect(ncsScore([5, 5, 1, 1, 5, 5])).toBe(5);
    expect(ncsScore([1, 1, 5, 5, 1, 1])).toBe(1);
    expect(ncsScore([3, 3, 3, 3, 3, 3])).toBe(3);
    expect(ncsScore([4, 4, 2, 3, 4, 5])).toBeCloseTo((4 + 4 + 4 + 3 + 4 + 5) / 6, 2);
  });
  it('averages the answered items when at least four of six are left', () => {
    expect(ncsScore([5, 5, null, 1, 5, null])).toBe(5);
    expect(ncsScore([5, null, null, 1, 5, null])).toBeNull();
  });
  it('bands around the published mean', () => {
    expect(nfcLevel(2.9)).toBe('low');
    expect(nfcLevel(3.6)).toBe('mid');
    expect(nfcLevel(4)).toBe('high');
  });
  it('asks all six items on a five-point scale', () => {
    for (const lang of ['pt', 'en'] as const) {
      const items = ABOUT_COPY[lang].quiz.find((s) => s.id === 'nfc')!.items;
      expect(items).toHaveLength(6);
      expect(items.every((i) => i.options.length === 5)).toBe(true);
    }
  });
});
