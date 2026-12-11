import type { Rng } from '@/lib/prng';
import type { Item } from '@/lib/psychometrics/irt';

/**
 * Einstein-style deduction grid. Three categories — Entity, Object, Room —
 * each with n values. Premises are sampled from all statements true of a hidden
 * solution until exactly one assignment survives, then pruned to a minimal set.
 */

export type Clue =
  | { t: 'posIs'; e: number; k: number }
  | { t: 'posNot'; e: number; k: number }
  | { t: 'objIs'; e: number; o: number }
  | { t: 'objNot'; e: number; o: number }
  | { t: 'ownerLeftOf'; o: number; e: number }
  | { t: 'ownerBefore'; o: number; e: number }
  | { t: 'ownerPos'; o: number; k: number }
  | { t: 'ownerNotPos'; o: number; k: number }
  | { t: 'adjacent'; e1: number; e2: number }
  | { t: 'notAdjacent'; e1: number; e2: number };

export interface Assignment {
  objOf: number[]; // entity → object
  posOf: number[]; // entity → room (0-based)
}

export interface SylPuzzle {
  n: number;
  entityNames: number[]; // indices into the localized entity pool
  objectNames: number[];
  solution: Assignment;
  clues: Clue[];
  item: Item;
}

export const ENTITY_POOL_SIZE = 8;
export const OBJECT_POOL_SIZE = 8;

function perms(n: number): number[][] {
  if (n === 1) return [[0]];
  const out: number[][] = [];
  for (const p of perms(n - 1))
    for (let i = 0; i <= p.length; i++) out.push([...p.slice(0, i), n - 1, ...p.slice(i)]);
  return out;
}

export function allAssignments(n: number): Assignment[] {
  const ps = perms(n);
  const out: Assignment[] = [];
  for (const objOf of ps) for (const posOf of ps) out.push({ objOf, posOf });
  return out;
}

const ownerOf = (a: Assignment, o: number) => a.objOf.indexOf(o);

export function holds(c: Clue, a: Assignment): boolean {
  switch (c.t) {
    case 'posIs':
      return a.posOf[c.e] === c.k;
    case 'posNot':
      return a.posOf[c.e] !== c.k;
    case 'objIs':
      return a.objOf[c.e] === c.o;
    case 'objNot':
      return a.objOf[c.e] !== c.o;
    case 'ownerLeftOf':
      return (a.posOf[ownerOf(a, c.o)] as number) === (a.posOf[c.e] as number) - 1;
    case 'ownerBefore':
      return (
        ownerOf(a, c.o) !== c.e && (a.posOf[ownerOf(a, c.o)] as number) < (a.posOf[c.e] as number)
      );
    case 'ownerPos':
      return a.posOf[ownerOf(a, c.o)] === c.k;
    case 'ownerNotPos':
      return a.posOf[ownerOf(a, c.o)] !== c.k;
    case 'adjacent':
      return Math.abs((a.posOf[c.e1] as number) - (a.posOf[c.e2] as number)) === 1;
    case 'notAdjacent':
      return Math.abs((a.posOf[c.e1] as number) - (a.posOf[c.e2] as number)) > 1;
  }
}

function allClues(n: number): Clue[] {
  const cs: Clue[] = [];
  for (let e = 0; e < n; e++)
    for (let k = 0; k < n; k++) {
      cs.push(
        { t: 'posIs', e, k },
        { t: 'posNot', e, k },
        { t: 'objIs', e, o: k },
        { t: 'objNot', e, o: k },
      );
      cs.push({ t: 'ownerLeftOf', o: k, e }, { t: 'ownerBefore', o: k, e });
      cs.push({ t: 'ownerPos', o: e, k }, { t: 'ownerNotPos', o: e, k });
    }
  for (let e1 = 0; e1 < n; e1++)
    for (let e2 = e1 + 1; e2 < n; e2++)
      cs.push({ t: 'adjacent', e1, e2 }, { t: 'notAdjacent', e1, e2 });
  return cs;
}

const DIRECT = new Set(['posIs', 'objIs']);

export function countSolutions(n: number, clues: Clue[]): number {
  return allAssignments(n).filter((a) => clues.every((c) => holds(c, a))).length;
}

/**
 * How premises are picked: "normal" is the standard puzzle; "direct" lists direct facts
 * first (easier); "indirect" never states a fact directly (harder: all chained inference).
 */
export type SylStyle = 'direct' | 'normal' | 'indirect';

const ITEM_B: Record<string, number> = { '3-direct': -0.4, '3-normal': 0.2, '4-normal': 1.2 };

export function generateSyllogism(rng: Rng, n = 3, style: SylStyle = 'normal'): SylPuzzle {
  const r = rng.fork(style === 'normal' ? `syllogism-${n}` : `syllogism-${n}-${style}`);
  const space = allAssignments(n);
  const solution = r.pick(space);
  const trueClues = allClues(n).filter(
    (c) => holds(c, solution) && (style !== 'indirect' || !DIRECT.has(c.t)),
  );
  const target = n === 3 ? 4 : 7;
  let best: Clue[] | null = null;
  let bestScore = Infinity;
  for (let attempt = 0; attempt < 80; attempt++) {
    let cands = space;
    const chosen: Clue[] = [];
    // Weaker (negative / relational) premises first: they demand chained inference.
    // The easy style does the opposite: direct facts first.
    const sign = style === 'direct' ? -1 : 1;
    const ordered = r
      .shuffle(trueClues)
      .sort(
        (a, b) =>
          sign * (Number(DIRECT.has(a.t)) - Number(DIRECT.has(b.t))) + (r.next() - 0.5) * 1.2,
      );
    for (const c of ordered) {
      const next = cands.filter((a) => holds(c, a));
      if (next.length < cands.length) {
        chosen.push(c);
        cands = next;
      }
      if (cands.length === 1) break;
    }
    if (cands.length !== 1) continue; // only possible without direct facts
    // Prune redundant premises.
    for (let i = chosen.length - 1; i >= 0; i--) {
      const without = chosen.filter((_, k) => k !== i);
      if (countSolutions(n, without) === 1) chosen.splice(i, 1);
    }
    const direct = chosen.filter((c) => DIRECT.has(c.t)).length;
    // Standard: as few direct facts as possible. Easy: at least two of them.
    const score =
      Math.abs(chosen.length - target) * 3 +
      (style === 'direct' ? Math.max(0, 2 - direct) : direct);
    if (score < bestScore) {
      bestScore = score;
      best = chosen;
    }
    if (score === 0) break;
  }
  return {
    n,
    entityNames: r.shuffle(Array.from({ length: ENTITY_POOL_SIZE }, (_, i) => i)).slice(0, n),
    objectNames: r.shuffle(Array.from({ length: OBJECT_POOL_SIZE }, (_, i) => i)).slice(0, n),
    solution,
    clues: r.shuffle(best ?? trueClues),
    item: { a: n === 3 ? 1.2 : 1.3, b: ITEM_B[`${n}-${style}`] ?? 1.8, c: 0 },
  };
}

/** Board marks: 0 empty, 1 = X (false), 2 = V (true). */
export type Mark = 0 | 1 | 2;

/** Rows/columns with more than one V — direct, visible contradictions. */
export function structuralContradictions(grid: Mark[][]): number {
  let c = 0;
  const n = grid.length;
  for (let i = 0; i < n; i++) {
    if ((grid[i] as Mark[]).filter((m) => m === 2).length > 1) c++;
    if (grid.map((row) => row[i]).filter((m) => m === 2).length > 1) c++;
  }
  return c;
}

/** The V cells ("r:c") that share a row or column with another V. */
export function conflictCells(grid: Mark[][]): Set<string> {
  const out = new Set<string>();
  const n = grid.length;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r]?.[c] !== 2) continue;
      const rowV = (grid[r] as Mark[]).filter((m) => m === 2).length;
      const colV = grid.map((row) => row[c]).filter((m) => m === 2).length;
      if (rowV > 1 || colV > 1) out.add(`${r}:${c}`);
    }
  }
  return out;
}

/** Reads a complete assignment out of the V marks, or null if incomplete. */
export function readAssignment(grid: Mark[][]): number[] | null {
  const out: number[] = [];
  for (const row of grid) {
    const v = row.indexOf(2);
    if (v < 0 || row.lastIndexOf(2) !== v) return null;
    out.push(v);
  }
  return new Set(out).size === out.length ? out : null;
}
