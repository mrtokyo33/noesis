import { describe, expect, it, vi } from 'vitest';

// i18n reads the language from the store, which needs a browser; the dictionaries do not.
vi.mock('@/store/useNoesis', () => ({ useNoesis: () => 'pt' }));
const { translate } = await import('@/lib/i18n');
import { levelSpec } from './levelSpecs';
import { DIFFICULTIES, GAME_IDS } from './types';

describe('difficulty specs', () => {
  for (const lang of ['pt', 'en'] as const) {
    const t = (k: string, v?: Record<string, string | number>) => translate(lang, k, v);
    it(`say what each level changes, in words (${lang})`, () => {
      for (const g of GAME_IDS) {
        const specs = DIFFICULTIES.map((d) => levelSpec(g, d, t, lang));
        if (g === 'G8') {
          // Sudoku: the level name already says it all.
          expect(specs.every((s) => s === null)).toBe(true);
          continue;
        }
        for (const s of specs) {
          expect(s).toBeTruthy();
          expect(s).not.toMatch(/spec\.|\{/);
        }
        // Every level reads differently from the others.
        expect(new Set(specs).size).toBe(DIFFICULTIES.length);
      }
    });
  }
});
