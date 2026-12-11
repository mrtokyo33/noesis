import { describe, expect, it } from 'vitest';
import { conflictCells, type Mark } from './logic';

describe('conflictCells', () => {
  it('is empty for a clean board, X marks included', () => {
    const g: Mark[][] = [
      [2, 1, 1],
      [1, 2, 0],
      [0, 1, 2],
    ];
    expect(conflictCells(g).size).toBe(0);
  });

  it('flags both ✓ that share a row or a column', () => {
    const row: Mark[][] = [
      [2, 2, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    expect([...conflictCells(row)].sort()).toEqual(['0:0', '0:1']);
    const col: Mark[][] = [
      [0, 0, 2],
      [0, 0, 0],
      [0, 0, 2],
    ];
    expect([...conflictCells(col)].sort()).toEqual(['0:2', '2:2']);
  });
});
