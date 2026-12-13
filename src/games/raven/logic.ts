import type { Rng } from '@/lib/prng';
import type { Item } from '@/lib/psychometrics/irt';

/**
 * Procedural progressive matrices. Every cell is a vector figure; rules follow
 * the classic Carpenter, Just & Shell (1990) taxonomy used in the GDD:
 *   – progression on the X axis (edges +1, rotation +45° clockwise),
 *   – distribution on the Y axis (stroke weight / fill, latin-square),
 *   – Boolean XOR overlay (last column = XOR of the previous columns).
 */

export interface Figure {
  kind: 'poly' | 'segs';
  sides: number;
  rot: number;
  stroke: number; // 0..2
  fill: number; // 0 none, 1 hatched, 2 tinted
  segs: number; // 8-bit mask for 'segs'
}

export type RuleKey =
  'rotation' | 'sidesRow' | 'sidesProg' | 'strokeLatin' | 'strokeRow' | 'fillLatin' | 'xor';

export interface Matrix {
  size: number;
  level: 1 | 2 | 3;
  cells: Figure[]; // row-major, last one is the answer
  options: Figure[];
  answerIndex: number;
  rules: RuleKey[];
  item: Item;
}

export const RAVEN_ITEMS: Record<1 | 2 | 3, Item> = {
  1: { a: 1.2, b: -1.0, c: 0.125 },
  2: { a: 1.4, b: 0.1, c: 0.125 },
  3: { a: 1.5, b: 1.0, c: 0.125 },
};

export const figKey = (f: Figure): string =>
  f.kind === 'poly'
    ? `p${f.sides}-${((f.rot % 360) + 360) % 360}-${f.stroke}-${f.fill}`
    : `s${f.segs}-${f.stroke}-${f.fill}`;

function latin(rng: Rng, n: number): (i: number, j: number) => number {
  const perm = rng.shuffle(Array.from({ length: n }, (_, k) => k));
  const dir = rng.chance(0.5) ? 1 : n - 1;
  return (i, j) => perm[(i * dir + j) % n] as number;
}

export function generateMatrix(rng: Rng, level: 1 | 2 | 3, size = 3): Matrix {
  const r = rng.fork(`raven-${level}-${size}`);
  const cells: Figure[] = [];
  let rules: RuleKey[];
  const rot0 = r.int(0, 7) * 45;
  if (level === 1) {
    const rowSides = r.shuffle([3, 4, 5, 6]).slice(0, size);
    const fill = r.int(0, 2);
    const stroke = r.int(0, 1);
    for (let i = 0; i < size; i++)
      for (let j = 0; j < size; j++)
        cells.push({
          kind: 'poly',
          sides: rowSides[i] as number,
          rot: rot0 + 45 * j,
          stroke,
          fill,
          segs: 0,
        });
    rules = ['sidesRow', 'rotation'];
  } else if (level === 2) {
    const base = r.shuffle([3, 4]).slice(0, 1)[0] as number;
    const rowOffset = r.shuffle(Array.from({ length: size }, (_, k) => k));
    const st = latin(r, 3);
    const fill = r.int(0, 2);
    for (let i = 0; i < size; i++)
      for (let j = 0; j < size; j++)
        cells.push({
          kind: 'poly',
          sides: base + ((rowOffset[i] as number) % 2) + j,
          rot: rot0 + 45 * j + 90 * i,
          stroke: st(i, j % 3),
          fill,
          segs: 0,
        });
    rules = ['sidesProg', 'rotation', 'strokeLatin'];
  } else {
    const fl = latin(r, 3);
    for (let i = 0; i < size; i++) {
      const stroke = (i + r.int(0, 2)) % 3;
      const row: number[] = [];
      let acc = 0;
      for (let j = 0; j < size - 1; j++) {
        let m: number;
        // Non-trivial masks, distinct within the row.
        do m = r.int(1, 255);
        while (bitCount(m) < 2 || bitCount(m) > 5 || row.includes(m));
        row.push(m);
        acc ^= m;
      }
      if (acc === 0) acc = (row[0] as number) ^ 0b10000001;
      row.push(acc);
      row.forEach((m, j) =>
        cells.push({ kind: 'segs', sides: 0, rot: 0, stroke, fill: fl(i, j % 3), segs: m }),
      );
    }
    rules = ['xor', 'strokeRow', 'fillLatin'];
  }

  const answer = cells[cells.length - 1] as Figure;
  const options = makeDistractors(r, answer, cells, level);
  const order = r.shuffle(options.map((_, k) => k));
  const shuffled = order.map((k) => options[k] as Figure);
  return {
    size,
    level,
    cells,
    options: shuffled,
    answerIndex: order.indexOf(0),
    rules,
    item: RAVEN_ITEMS[level],
  };
}

function bitCount(m: number): number {
  let c = 0;
  for (let x = m; x; x &= x - 1) c++;
  return c;
}

/** 7 plausible distractors, each differing from the answer by one or two attributes. */
function makeDistractors(r: Rng, ans: Figure, cells: Figure[], level: 1 | 2 | 3): Figure[] {
  const seen = new Set([figKey(ans)]);
  const out: Figure[] = [ans];
  const push = (f: Figure) => {
    const k = figKey(f);
    if (!seen.has(k) && out.length < 8) {
      seen.add(k);
      out.push(f);
    }
  };
  const size = Math.round(Math.sqrt(cells.length));
  const prevRow = cells.slice(cells.length - 2 * size, cells.length - size);
  if (ans.kind === 'poly') {
    const muts: (() => Figure)[] = [
      () => ({ ...ans, rot: ans.rot + 45 }),
      () => ({ ...ans, rot: ans.rot - 45 }),
      () => ({ ...ans, rot: ans.rot + 90 }),
      () => ({ ...ans, sides: ans.sides + 1 }),
      () => ({ ...ans, sides: Math.max(3, ans.sides - 1) }),
      () => ({ ...ans, stroke: (ans.stroke + 1) % 3 }),
      () => ({ ...ans, fill: (ans.fill + 1) % 3 }),
      () => ({ ...ans, sides: ans.sides + 1, rot: ans.rot + 45 }),
      () => ({ ...(prevRow[prevRow.length - 1] as Figure) }),
      () => ({ ...(cells[cells.length - 2] as Figure) }),
    ];
    const pool = level === 1 ? muts.filter((_, k) => k !== 5 && k !== 6) : muts;
    for (const m of r.shuffle(pool)) push(m());
  } else {
    const row = cells.slice(cells.length - size, cells.length - 1);
    const or = row.reduce((s, f) => s | f.segs, 0);
    const and = row.reduce((s, f) => s & f.segs, 255);
    push({ ...ans, segs: or });
    push({ ...ans, segs: and || 1 });
    for (const bit of r.shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 3))
      push({ ...ans, segs: ans.segs ^ (1 << bit) });
    push({ ...ans, stroke: (ans.stroke + 1) % 3 });
    push({ ...ans, fill: (ans.fill + 1) % 3 });
    push({ ...ans, segs: or, stroke: (ans.stroke + 2) % 3 });
  }
  // Fallback: random single-attribute mutations until 8 options.
  let guard = 0;
  while (out.length < 8 && guard++ < 200) {
    const k = r.int(0, 2);
    if (k === 0) push({ ...ans, stroke: r.int(0, 2), fill: r.int(0, 2) });
    else if (ans.kind === 'poly')
      push({ ...ans, rot: ans.rot + 45 * r.int(1, 7), sides: ans.sides + r.int(-1, 1) });
    else push({ ...ans, segs: ans.segs ^ (1 << r.int(0, 7)) ^ (1 << r.int(0, 7)) });
  }
  return out;
}

/** Segment geometry for XOR figures in a 100×100 cell. */
export const SEGMENTS: readonly [number, number, number, number][] = [
  [22, 22, 78, 22], // top
  [78, 22, 78, 78], // right
  [22, 78, 78, 78], // bottom
  [22, 22, 22, 78], // left
  [22, 22, 78, 78], // diagonal ↘
  [78, 22, 22, 78], // diagonal ↙
  [50, 22, 50, 78], // vertical
  [22, 50, 78, 50], // horizontal
];

/**
 * Endless matrices, one per call: the rule level climbs (1 → 2 → 3), then the grid grows
 * to 4×4, then each matrix gets a shrinking time limit (60 s → 20 s). Item difficulty is
 * the standard calibration plus +0.4 for the 4×4 grid and up to +0.6 for time pressure.
 */
export function endlessMatrixSpec(level: number): {
  rule: 1 | 2 | 3;
  size: number;
  limitMs: number | null;
} {
  const rule: 1 | 2 | 3 = level < 1 ? 1 : level < 3 ? 2 : level === 5 ? 2 : 3;
  return {
    rule,
    size: level < 5 ? 3 : 4,
    limitMs: level < 7 ? null : Math.max(20_000, 60_000 - 5_000 * (level - 7)),
  };
}

export function endlessMatrix(
  rng: Rng,
  index: number,
  level: number,
): Matrix & { limitMs: number | null } {
  const { rule, size, limitMs } = endlessMatrixSpec(level);
  const m = generateMatrix(rng.fork(`endless-${index}`), rule, size);
  const pressure = limitMs === null ? 0 : (60_000 - limitMs) / 40_000;
  const b = m.item.b + (size === 4 ? 0.4 : 0) + 0.6 * pressure;
  return { ...m, item: { ...m.item, b }, limitMs };
}
