import { bit, PEERS, UNITS, type Grid } from './logic';

/** What the player has on the grid: digits (pen), pencil notes and wrong digits. */
export interface Board {
  values: Grid;
  /** Pencil notes per cell, as a 9-bit mask (bit 0 = digit 1). */
  notes: number[];
  wrong: boolean[];
}

export const boardFrom = (givens: Grid): Board => ({
  values: givens.slice(),
  notes: new Array<number>(81).fill(0),
  wrong: new Array<boolean>(81).fill(false),
});

/**
 * Pen: writes `d` in cell i. A right digit also clears that digit from the notes of the
 * cells it sees (row, column, box), as paper players do by hand.
 */
export function placeDigit(b: Board, i: number, d: number, solution: Grid): Board {
  const ok = solution[i] === d;
  const values = b.values.slice();
  const notes = b.notes.slice();
  const wrong = b.wrong.slice();
  values[i] = d;
  wrong[i] = !ok;
  notes[i] = 0;
  if (ok) for (const p of PEERS[i] as number[]) notes[p] = (notes[p] as number) & ~bit(d);
  return { values, notes, wrong };
}

/** Pencil: adds or removes a note in an empty cell. */
export function toggleNote(b: Board, i: number, d: number): Board {
  if (b.values[i]) return b;
  const notes = b.notes.slice();
  notes[i] = (notes[i] as number) ^ bit(d);
  return { ...b, notes };
}

/** Eraser: removes the digit of a cell, or its notes when it has no digit. */
export function eraseCell(b: Board, i: number): Board {
  if (b.values[i]) {
    const values = b.values.slice();
    const wrong = b.wrong.slice();
    values[i] = 0;
    wrong[i] = false;
    return { ...b, values, wrong };
  }
  if (!b.notes[i]) return b;
  const notes = b.notes.slice();
  notes[i] = 0;
  return { ...b, notes };
}

export const isSolved = (b: Board, solution: Grid): boolean =>
  b.values.every((v, i) => v === solution[i]);

/** How many of each digit (index 1–9) are still missing from the grid. */
export function remaining(b: Board): number[] {
  const left = new Array<number>(10).fill(9);
  left[0] = 0;
  b.values.forEach((v, i) => {
    if (v && !b.wrong[i]) left[v] = (left[v] as number) - 1;
  });
  return left;
}

/** Cells of every row, column or box through cell i that is now complete and right. */
export function completedAround(b: Board, i: number, solution: Grid): number[] {
  return UNITS.filter((u) => u.includes(i) && u.every((k) => b.values[k] === solution[k])).flat();
}
