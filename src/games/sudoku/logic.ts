import type { Rng } from '@/lib/prng';
import type { Difficulty } from '../types';

/**
 * Classic 9×9 sudoku: every row, column and 3×3 box holds 1–9 exactly once.
 *
 * Puzzles are generated from a seeded RNG: a random full grid is dug out in symmetric
 * pairs while the solution stays unique, then graded by the techniques a person needs
 * (Sudoku Explainer style tiers). A level is only accepted when the grade matches it:
 *
 * - easy / medium: singles only (naked + hidden), ~38 and ~30 givens;
 * - hard: needs candidate techniques (pointing, claiming, naked and hidden pairs);
 * - extreme: needs more than that (triples, X-wing, XY-wing or beyond).
 */

/** 81 cells, row-major; 0 = empty. */
export type Grid = number[];

export const ROW_OF = Array.from({ length: 81 }, (_, i) => Math.floor(i / 9));
export const COL_OF = Array.from({ length: 81 }, (_, i) => i % 9);
export const BOX_OF = Array.from(
  { length: 81 },
  (_, i) => Math.floor(Math.floor(i / 9) / 3) * 3 + Math.floor((i % 9) / 3),
);

/** The 27 units: 9 rows, 9 columns, 9 boxes. */
export const UNITS: number[][] = [
  ...Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => r * 9 + c)),
  ...Array.from({ length: 9 }, (_, c) => Array.from({ length: 9 }, (_, r) => r * 9 + c)),
  ...Array.from({ length: 9 }, (_, b) =>
    Array.from(
      { length: 9 },
      (_, k) => (Math.floor(b / 3) * 3 + Math.floor(k / 3)) * 9 + (b % 3) * 3 + (k % 3),
    ),
  ),
];

/** The 20 cells that share a row, column or box with each cell. */
export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const out: number[] = [];
  for (let j = 0; j < 81; j++)
    if (j !== i && (ROW_OF[j] === ROW_OF[i] || COL_OF[j] === COL_OF[i] || BOX_OF[j] === BOX_OF[i]))
      out.push(j);
  return out;
});

const ALL = 0x1ff;
export const bit = (d: number): number => 1 << (d - 1);
export function popcount(m: number): number {
  let n = 0;
  for (let x = m; x; x &= x - 1) n++;
  return n;
}
/** Digits (1–9) present in a candidate mask. */
export function digitsOf(m: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (m & bit(d)) out.push(d);
  return out;
}

/** Counts solutions up to `limit` (bitmask depth-first search, fewest candidates first). */
export function countSolutions(grid: Grid, limit = 2): number {
  const cells = grid.slice();
  const rows = new Array<number>(9).fill(0);
  const cols = new Array<number>(9).fill(0);
  const boxes = new Array<number>(9).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = cells[i] as number;
    if (!v) continue;
    const b = bit(v);
    const r = ROW_OF[i] as number;
    const c = COL_OF[i] as number;
    const x = BOX_OF[i] as number;
    if ((rows[r] as number) & b || (cols[c] as number) & b || (boxes[x] as number) & b) return 0;
    rows[r] = (rows[r] as number) | b;
    cols[c] = (cols[c] as number) | b;
    boxes[x] = (boxes[x] as number) | b;
  }
  let count = 0;
  const dfs = (): boolean => {
    let best = -1;
    let bestMask = 0;
    let bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (cells[i]) continue;
      const m =
        ALL &
        ~(
          (rows[ROW_OF[i] as number] as number) |
          (cols[COL_OF[i] as number] as number) |
          (boxes[BOX_OF[i] as number] as number)
        );
      const n = popcount(m);
      if (n < bestN) {
        best = i;
        bestMask = m;
        bestN = n;
        if (n <= 1) break;
      }
    }
    if (best < 0) {
      count++;
      return count >= limit;
    }
    if (bestN === 0) return false;
    const r = ROW_OF[best] as number;
    const c = COL_OF[best] as number;
    const x = BOX_OF[best] as number;
    for (let m = bestMask; m; m &= m - 1) {
      const b = m & -m;
      cells[best] = 32 - Math.clz32(b);
      rows[r] = (rows[r] as number) | b;
      cols[c] = (cols[c] as number) | b;
      boxes[x] = (boxes[x] as number) | b;
      if (dfs()) return true;
      rows[r] = (rows[r] as number) & ~b;
      cols[c] = (cols[c] as number) & ~b;
      boxes[x] = (boxes[x] as number) & ~b;
      cells[best] = 0;
    }
    return false;
  };
  dfs();
  return count;
}

/** The single solution of a puzzle (or null when it has none). */
export function solve(grid: Grid): Grid | null {
  const out = grid.slice();
  const fill = (i: number): boolean => {
    while (i < 81 && out[i]) i++;
    if (i === 81) return true;
    for (let d = 1; d <= 9; d++) {
      if (PEERS[i]?.some((p) => out[p] === d)) continue;
      out[i] = d;
      if (fill(i + 1)) return true;
    }
    out[i] = 0;
    return false;
  };
  return fill(0) ? out : null;
}

/** A random complete, valid grid. */
export function fullGrid(r: Rng): Grid {
  const cells = new Array<number>(81).fill(0);
  const fill = (i: number): boolean => {
    if (i === 81) return true;
    const used = new Set(PEERS[i]?.map((p) => cells[p]));
    for (const d of r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
      if (used.has(d)) continue;
      cells[i] = d;
      if (fill(i + 1)) return true;
    }
    cells[i] = 0;
    return false;
  };
  fill(0);
  return cells;
}

/** Removes givens in symmetric pairs (i, 80 − i) while the solution stays unique. */
export function dig(r: Rng, solution: Grid, minGivens: number): Grid {
  const puzzle = solution.slice();
  let givens = 81;
  for (const i of r.shuffle(Array.from({ length: 41 }, (_, k) => k))) {
    const j = 80 - i;
    const n = i === j ? 1 : 2;
    if (givens - n < minGivens) continue;
    const a = puzzle[i] as number;
    const b = puzzle[j] as number;
    puzzle[i] = 0;
    puzzle[j] = 0;
    if (countSolutions(puzzle, 2) === 1) givens -= n;
    else {
      puzzle[i] = a;
      puzzle[j] = b;
    }
  }
  return puzzle;
}

// ── Human-style grading ────────────────────────────────────────────────

/** 1 singles · 2 pairs / locked candidates · 3 triples / X-wing / XY-wing · 4 beyond. */
export type Tier = 1 | 2 | 3 | 4;

/** Candidate masks of every empty cell after the givens are placed. */
export function candidates(grid: Grid): number[] {
  const out = new Array<number>(81).fill(0);
  for (let i = 0; i < 81; i++) {
    if (grid[i]) continue;
    let m = ALL;
    for (const p of PEERS[i] as number[]) if (grid[p]) m &= ~bit(grid[p] as number);
    out[i] = m;
  }
  return out;
}

class LogicBoard {
  values: number[];
  cand: number[];
  constructor(grid: Grid) {
    this.values = grid.slice();
    this.cand = candidates(grid);
  }
  place(i: number, d: number) {
    this.values[i] = d;
    this.cand[i] = 0;
    for (const p of PEERS[i] as number[]) this.cand[p] = (this.cand[p] as number) & ~bit(d);
  }
  /** Removes `mask` from cell i; true if something changed. */
  strip(i: number, mask: number): boolean {
    const before = this.cand[i] as number;
    if (!(before & mask)) return false;
    this.cand[i] = before & ~mask;
    return true;
  }
  get solved() {
    return this.values.every((v) => v > 0);
  }
  get broken() {
    return this.values.some((v, i) => !v && !this.cand[i]);
  }

  nakedSingle(): boolean {
    for (let i = 0; i < 81; i++) {
      const m = this.cand[i] as number;
      if (!this.values[i] && m && !(m & (m - 1))) {
        this.place(i, 32 - Math.clz32(m));
        return true;
      }
    }
    return false;
  }

  hiddenSingle(): boolean {
    for (const unit of UNITS)
      for (let d = 1; d <= 9; d++) {
        const b = bit(d);
        let at = -1;
        let n = 0;
        for (const i of unit)
          if ((this.cand[i] as number) & b) {
            n++;
            at = i;
          }
        if (n === 1) {
          this.place(at, d);
          return true;
        }
      }
    return false;
  }

  /** Pointing (box → line) and claiming (line → box). */
  lockedCandidates(): boolean {
    let changed = false;
    for (let u = 0; u < 27; u++) {
      const unit = UNITS[u] as number[];
      for (let d = 1; d <= 9; d++) {
        const b = bit(d);
        const where = unit.filter((i) => (this.cand[i] as number) & b);
        if (where.length < 2) continue;
        const targets: number[][] = [];
        if (u >= 18) {
          // Box: all candidates on one row or one column.
          if (where.every((i) => ROW_OF[i] === ROW_OF[where[0] as number]))
            targets.push(UNITS[ROW_OF[where[0] as number] as number] as number[]);
          if (where.every((i) => COL_OF[i] === COL_OF[where[0] as number]))
            targets.push(UNITS[9 + (COL_OF[where[0] as number] as number)] as number[]);
        } else if (where.every((i) => BOX_OF[i] === BOX_OF[where[0] as number])) {
          targets.push(UNITS[18 + (BOX_OF[where[0] as number] as number)] as number[]);
        }
        for (const t of targets)
          for (const i of t) if (!unit.includes(i) && this.strip(i, b)) changed = true;
        if (changed) return true;
      }
    }
    return false;
  }

  /** Naked subsets of size k: k cells whose candidates together are exactly k digits. */
  nakedSubset(k: number): boolean {
    for (const unit of UNITS) {
      const open = unit.filter((i) => !this.values[i]);
      if (open.length <= k) continue;
      for (const combo of combos(open, k)) {
        const mask = combo.reduce((m, i) => m | (this.cand[i] as number), 0);
        if (popcount(mask) !== k) continue;
        let changed = false;
        for (const i of open) if (!combo.includes(i) && this.strip(i, mask)) changed = true;
        if (changed) return true;
      }
    }
    return false;
  }

  /** Hidden subsets of size k: k digits confined to the same k cells of a unit. */
  hiddenSubset(k: number): boolean {
    for (const unit of UNITS) {
      const digits: number[] = [];
      for (let d = 1; d <= 9; d++) {
        const n = unit.filter((i) => (this.cand[i] as number) & bit(d)).length;
        if (n >= 1 && n <= k) digits.push(d);
      }
      for (const ds of combos(digits, k)) {
        const mask = ds.reduce((m, d) => m | bit(d), 0);
        const cells = unit.filter((i) => (this.cand[i] as number) & mask);
        if (cells.length !== k) continue;
        let changed = false;
        for (const i of cells) if (this.strip(i, ALL & ~mask)) changed = true;
        if (changed) return true;
      }
    }
    return false;
  }

  xWing(): boolean {
    for (let d = 1; d <= 9; d++) {
      const b = bit(d);
      for (const byRow of [true, false]) {
        const lines: number[][] = [];
        for (let l = 0; l < 9; l++) {
          const unit = UNITS[byRow ? l : 9 + l] as number[];
          const at = unit.filter((i) => (this.cand[i] as number) & b);
          lines.push(
            at.length === 2 ? at.map((i) => (byRow ? COL_OF[i] : ROW_OF[i]) as number) : [],
          );
        }
        for (let a = 0; a < 9; a++)
          for (let c = a + 1; c < 9; c++) {
            const p = lines[a] as number[];
            const q = lines[c] as number[];
            if (p.length !== 2 || p[0] !== q[0] || p[1] !== q[1]) continue;
            let changed = false;
            for (const cross of p) {
              const unit = UNITS[byRow ? 9 + cross : cross] as number[];
              for (const i of unit) {
                const line = byRow ? ROW_OF[i] : COL_OF[i];
                if (line !== a && line !== c && this.strip(i, b)) changed = true;
              }
            }
            if (changed) return true;
          }
      }
    }
    return false;
  }

  xyWing(): boolean {
    const bivalue = this.cand.map((m, i) => (popcount(m) === 2 ? i : -1)).filter((i) => i >= 0);
    for (const pivot of bivalue) {
      const pm = this.cand[pivot] as number;
      const wings = (PEERS[pivot] as number[]).filter((i) => bivalue.includes(i));
      for (const a of wings)
        for (const c of wings) {
          if (a >= c) continue;
          const am = this.cand[a] as number;
          const cm = this.cand[c] as number;
          const shareA = am & pm;
          const shareC = cm & pm;
          // Pivot {x,y}; wings {x,z} and {y,z}.
          if (popcount(shareA) !== 1 || popcount(shareC) !== 1 || shareA === shareC) continue;
          const z = am & ~pm;
          if (popcount(z) !== 1 || (cm & ~pm) !== z) continue;
          let changed = false;
          for (const i of PEERS[a] as number[])
            if (i !== c && i !== pivot && (PEERS[c] as number[]).includes(i) && this.strip(i, z))
              changed = true;
          if (changed) return true;
        }
    }
    return false;
  }
}

function combos<T>(items: T[], k: number): T[][] {
  const out: T[][] = [];
  const go = (start: number, acc: T[]) => {
    if (acc.length === k) {
      out.push(acc.slice());
      return;
    }
    for (let i = start; i < items.length; i++) {
      acc.push(items[i] as T);
      go(i + 1, acc);
      acc.pop();
    }
  };
  go(0, []);
  return out;
}

/**
 * Solves like a person, always trying the easiest step first (singles before pairs
 * before X-wings). Returns the hardest tier needed (4 = our techniques are not enough)
 * and the board as far as logic got.
 */
export function logicSolve(puzzle: Grid): { tier: Tier; values: Grid } {
  const b = new LogicBoard(puzzle);
  let tier: Tier = 1;
  for (let guard = 0; guard < 2000 && !b.solved; guard++) {
    if (b.broken) return { tier: 4, values: b.values };
    if (b.nakedSingle() || b.hiddenSingle()) continue;
    if (b.lockedCandidates() || b.nakedSubset(2) || b.hiddenSubset(2)) {
      tier = Math.max(tier, 2) as Tier;
      continue;
    }
    if (b.nakedSubset(3) || b.hiddenSubset(3) || b.xWing() || b.xyWing()) {
      tier = 3;
      continue;
    }
    return { tier: 4, values: b.values };
  }
  return { tier: b.solved ? tier : 4, values: b.values };
}

export const grade = (puzzle: Grid): Tier => logicSolve(puzzle).tier;

// ── Puzzles per level ──────────────────────────────────────────────────

interface LevelSpec {
  /** Stop digging at this many givens (0 = dig as far as uniqueness allows). */
  minGivens: number;
  /** The grade wanted; the closest one found is used if none matches. */
  tier: Tier;
  /** Each try takes a few ms; most minimal puzzles grade 1, so the hard levels try more. */
  attempts: number;
}

const SPEC: Record<Difficulty, LevelSpec> = {
  easy: { minGivens: 38, tier: 1, attempts: 8 },
  medium: { minGivens: 30, tier: 1, attempts: 12 },
  hard: { minGivens: 0, tier: 2, attempts: 60 },
  // Tier 3 (X-wing, XY-wing, triples) is hard but fair; tier 4 is the fallback.
  extreme: { minGivens: 0, tier: 3, attempts: 80 },
};

export interface SudokuPuzzle {
  level: Difficulty;
  givens: Grid;
  solution: Grid;
  tier: Tier;
}

/**
 * The daily battery's quick puzzle: about 30 empty cells, singles only, so it fits the
 * 4–7 minute battery (≈ 2–3 min for a typical player) instead of the Arena's 12 minutes.
 */
const QUICK: LevelSpec = { minGivens: 50, tier: 1, attempts: 4 };

/** A unique-solution puzzle graded for `level` (falls back to the closest grade found). */
export function generateSudoku(rng: Rng, level: Difficulty, quick = false): SudokuPuzzle {
  const spec = quick ? QUICK : SPEC[level];
  let fallback: SudokuPuzzle | null = null;
  for (let k = 0; k < spec.attempts; k++) {
    const r = rng.fork(quick ? `sudoku-quick-${k}` : `sudoku-${level}-${k}`);
    const solution = fullGrid(r);
    const givens = dig(r, solution, spec.minGivens);
    const tier = grade(givens);
    const p = { level, givens, solution, tier };
    if (tier === spec.tier) return p;
    // Otherwise keep the closest grade, leaning harder (a tier-4 "extreme" beats tier 2).
    const far = (x: Tier) => Math.abs(x - spec.tier) * 2 - (x > spec.tier ? 1 : 0);
    if (!fallback || far(tier) < far(fallback.tier)) fallback = p;
  }
  return fallback as SudokuPuzzle;
}

export const givenCount = (g: Grid): number => g.filter((v) => v > 0).length;
