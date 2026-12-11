import type { Rng } from '@/lib/prng';
import type { Item } from '@/lib/psychometrics/irt';

/** Tower of London (Shallice, 1982): pegs hold 3, 2 and 1 balls. */
export const CAPACITY = [3, 2, 1] as const;
export type TowerState = [number[], number[], number[]];

export const stateKey = (s: TowerState): string => s.map((p) => p.join('')).join('|');

export function allStates(): TowerState[] {
  const perms = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  const splits: [number, number, number][] = [];
  for (let a = 0; a <= 3; a++)
    for (let b = 0; b <= 2; b++)
      for (let c = 0; c <= 1; c++) if (a + b + c === 3) splits.push([a, b, c]);
  const out: TowerState[] = [];
  for (const p of perms)
    for (const [a, b] of splits) out.push([p.slice(0, a), p.slice(a, a + b), p.slice(a + b)]);
  return out;
}

export function legalMoves(s: TowerState): [number, number][] {
  const out: [number, number][] = [];
  for (let from = 0; from < 3; from++) {
    if (!s[from]?.length) continue;
    for (let to = 0; to < 3; to++)
      if (to !== from && (s[to] as number[]).length < (CAPACITY[to] as number))
        out.push([from, to]);
  }
  return out;
}

export function applyMove(s: TowerState, from: number, to: number): TowerState {
  const n = s.map((p) => p.slice()) as TowerState;
  const ball = n[from]?.pop();
  if (ball === undefined) return s;
  n[to]?.push(ball);
  return n;
}

/** Breadth-first search distance between two configurations. */
export function bfsDistance(a: TowerState, b: TowerState): number {
  const goal = stateKey(b);
  const seen = new Set([stateKey(a)]);
  let frontier = [a];
  for (let d = 0; frontier.length; d++) {
    const next: TowerState[] = [];
    for (const s of frontier) {
      if (stateKey(s) === goal) return d;
      for (const [f, t] of legalMoves(s)) {
        const ns = applyMove(s, f, t);
        const k = stateKey(ns);
        if (!seen.has(k)) {
          seen.add(k);
          next.push(ns);
        }
      }
    }
    frontier = next;
  }
  return Infinity;
}

export interface TowerProblem {
  start: TowerState;
  goal: TowerState;
  optimal: number;
  item: Item;
}

const B_BY_MOVES: Record<number, number> = { 3: -1.2, 4: -0.6, 5: 0, 6: 0.5, 7: 0.9, 8: 1.3 };

/** Distance between every pair of the 36 states: one BFS per state, computed once. */
let distTable: Map<string, number> | null = null;
function distance(a: TowerState, b: TowerState): number {
  if (!distTable) {
    distTable = new Map();
    for (const s of allStates()) {
      const from = stateKey(s);
      const seen = new Map([[from, 0]]);
      let frontier = [s];
      for (let d = 1; frontier.length; d++) {
        const next: TowerState[] = [];
        for (const x of frontier)
          for (const [f, t] of legalMoves(x)) {
            const ns = applyMove(x, f, t);
            const k = stateKey(ns);
            if (!seen.has(k)) {
              seen.set(k, d);
              next.push(ns);
            }
          }
        frontier = next;
      }
      for (const [to, d] of seen) distTable.set(`${from}>${to}`, d);
    }
  }
  return distTable.get(`${stateKey(a)}>${stateKey(b)}`) ?? Infinity;
}

export function generateTower(rng: Rng, targets: number[] = [4, 5, 7]): TowerProblem[] {
  const r = rng.fork(`tower-${targets.join('-')}`);
  const states = allStates();
  const used = new Set<string>();
  return targets.map((d) => {
    const pairs: [TowerState, TowerState][] = [];
    for (const a of states)
      for (const b of states) {
        // Prefer full-tower or spread goals that aren't trivial; any exact-distance pair is valid.
        if (distance(a, b) === d && !used.has(stateKey(a) + stateKey(b))) pairs.push([a, b]);
      }
    const [start, goal] = r.pick(pairs);
    used.add(stateKey(start) + stateKey(goal));
    return { start, goal, optimal: d, item: { a: 1.2, b: B_BY_MOVES[d] ?? 0, c: 0 } };
  });
}
