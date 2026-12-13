import type { Rng } from '@/lib/prng';
import type { Item } from '@/lib/psychometrics/irt';
import type { Difficulty } from '../types';

/**
 * No-guessing Minesweeper. Minesweeper consistency is NP-complete (Kaye, 2000), but a board
 * that a simple deterministic solver clears from the first click never needs a guess: every
 * mine can be found by deduction. Boards are drawn after the first tap (which always opens
 * an area) and redrawn until the solver below clears them, so luck plays no part and the
 * score measures deductive reasoning under a working-memory load.
 *
 * Solver rules (what a careful human applies): a number whose mines are all found frees
 * its other neighbours; a number with exactly as many hidden neighbours as missing mines
 * flags them all; for two numbers whose hidden neighbours nest (A ⊆ B), the difference
 * B ∖ A holds exactly need(B) − need(A) mines; and the total mine count at the end.
 */

export interface MinesSpec {
  w: number;
  h: number;
  mines: number;
}

export const MINES_LEVEL: Record<Difficulty, MinesSpec> = {
  easy: { w: 8, h: 8, mines: 9 },
  medium: { w: 9, h: 9, mines: 13 },
  hard: { w: 9, h: 12, mines: 22 },
  extreme: { w: 10, h: 13, mines: 28 },
};

/** Seconds added per mine hit (the board stays playable). */
export const MINE_PENALTY_S = 20;

export interface Board {
  w: number;
  h: number;
  mine: boolean[];
  /** Mines around each cell. */
  count: number[];
}

export function neighbours(w: number, h: number, i: number): number[] {
  const x = i % w;
  const y = Math.floor(i / w);
  const out: number[] = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h) out.push(ny * w + nx);
    }
  return out;
}

function build(w: number, h: number, mineCells: Set<number>): Board {
  const n = w * h;
  const mine = Array.from({ length: n }, (_, i) => mineCells.has(i));
  const count = mine.map((_, i) => neighbours(w, h, i).filter((j) => mine[j]).length);
  return { w, h, mine, count };
}

/** Cells opened by revealing `i` (flood fill through zeros). */
export function floodOpen(b: Board, i: number, open: boolean[]): number[] {
  const out: number[] = [];
  const stack = [i];
  while (stack.length) {
    const c = stack.pop() as number;
    if (open[c] || b.mine[c]) continue;
    open[c] = true;
    out.push(c);
    if (b.count[c] === 0) for (const j of neighbours(b.w, b.h, c)) if (!open[j]) stack.push(j);
  }
  return out;
}

/** True when deduction alone clears every safe cell after opening `first`. */
export function solvable(b: Board, first: number): boolean {
  const n = b.w * b.h;
  const open = new Array<boolean>(n).fill(false);
  const flag = new Array<boolean>(n).fill(false);
  const totalMines = b.mine.filter(Boolean).length;
  floodOpen(b, first, open);
  const safeLeft = () => open.reduce((s, o, i) => s + (!o && !b.mine[i] ? 1 : 0), 0);

  for (let guard = 0; guard < n * 4; guard++) {
    if (safeLeft() === 0) return true;
    let progress = false;
    const reveal = (c: number) => {
      if (open[c] || flag[c]) return;
      if (b.mine[c]) throw new Error('solver revealed a mine');
      floodOpen(b, c, open);
      progress = true;
    };
    const mark = (c: number) => {
      if (!flag[c]) {
        flag[c] = true;
        progress = true;
      }
    };
    // Constraints: for every open number, its hidden neighbours and the mines still missing.
    const cons: { cells: number[]; need: number }[] = [];
    for (let i = 0; i < n; i++) {
      if (!open[i] || b.count[i] === 0) continue;
      const nb = neighbours(b.w, b.h, i);
      const hidden = nb.filter((j) => !open[j] && !flag[j]);
      if (!hidden.length) continue;
      const need = (b.count[i] as number) - nb.filter((j) => flag[j]).length;
      if (need === 0) hidden.forEach(reveal);
      else if (need === hidden.length) hidden.forEach(mark);
      else cons.push({ cells: hidden, need });
    }
    if (progress) continue;
    // Nested constraints.
    for (const A of cons) {
      for (const B of cons) {
        if (A === B || A.cells.length >= B.cells.length) continue;
        if (!A.cells.every((c) => B.cells.includes(c))) continue;
        const rest = B.cells.filter((c) => !A.cells.includes(c));
        const d = B.need - A.need;
        if (d === 0) rest.forEach(reveal);
        else if (d === rest.length) rest.forEach(mark);
      }
      if (progress) break;
    }
    if (progress) continue;
    // Global count.
    const hidden = Array.from({ length: n }, (_, i) => i).filter((i) => !open[i] && !flag[i]);
    const minesLeft = totalMines - flag.filter(Boolean).length;
    if (minesLeft === 0) hidden.forEach(reveal);
    else if (minesLeft === hidden.length) hidden.forEach(mark);
    if (!progress) return false;
  }
  return safeLeft() === 0;
}

/**
 * A no-guess board for a first tap on `first`: mines never in the 3×3 around it (so it
 * always opens an area), redrawn until the solver clears it. Falls back to fewer mines in
 * the (practically unreachable) case that nothing solvable turns up.
 */
export function generateBoard(r: Rng, spec: MinesSpec, first: number): Board {
  const { w, h } = spec;
  const keepOut = new Set([first, ...neighbours(w, h, first)]);
  const cells = Array.from({ length: w * h }, (_, i) => i).filter((i) => !keepOut.has(i));
  for (let mines = spec.mines; mines > 0; mines--) {
    for (let attempt = 0; attempt < 400; attempt++) {
      const board = build(w, h, new Set(r.shuffle(cells).slice(0, mines)));
      if (solvable(board, first)) return board;
    }
  }
  return build(w, h, new Set());
}

/**
 * Endless: one board per level, growing from 6×6 and getting denser (10 % → 22 % mines);
 * from level 4 each board has a time limit (1.5 s per safe cell, tightening to 0.8 s).
 */
export function endlessMines(level: number): MinesSpec & { limitMs: number | null } {
  const w = Math.min(10, 6 + Math.floor(level / 2));
  const h = Math.min(13, 6 + Math.ceil(level / 2) + Math.floor(level / 4));
  const density = Math.min(0.22, 0.1 + 0.015 * level);
  const mines = Math.max(4, Math.round(w * h * density));
  const perCell = Math.max(800, 1500 - 70 * (level - 4));
  return { w, h, mines, limitMs: level < 4 ? null : (w * h - mines) * perCell };
}

/** A cleared endless board (right) or a mine hit / timeout (wrong). */
export const minesItem = (level: number): Item => ({ a: 1.0, b: -1.4 + 0.3 * level, c: 0 });
