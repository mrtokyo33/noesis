import type { Rng } from '@/lib/prng';
import type { Item } from '@/lib/psychometrics/irt';

export type V3 = [number, number, number];
export type M3 = [number, number, number, number, number, number, number, number, number];

const DIRS: V3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

export const mul = (m: M3, v: V3): V3 => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];

export function matMul(a: M3, b: M3): M3 {
  const o = new Array<number>(9).fill(0);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 3; k++)
        o[i * 3 + j] =
          (o[i * 3 + j] as number) + (a[i * 3 + k] as number) * (b[k * 3 + j] as number);
  return o as M3;
}

/** Rodrigues rotation about a unit axis. */
export function axisAngle(axis: V3, deg: number): M3 {
  const [x, y, z] = normalize(axis);
  const t = (deg * Math.PI) / 180;
  const c = Math.cos(t),
    s = Math.sin(t),
    C = 1 - c;
  return [
    c + x * x * C,
    x * y * C - z * s,
    x * z * C + y * s,
    y * x * C + z * s,
    c + y * y * C,
    y * z * C - x * s,
    z * x * C - y * s,
    z * y * C + x * s,
    c + z * z * C,
  ];
}

export function normalize(v: V3): V3 {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const key = (v: V3) => v.map((x) => Math.round(x)).join(',');

/** The 24 proper rotations of the cube (integer matrices). */
export const CUBE_ROTATIONS: M3[] = (() => {
  const rx: M3 = [1, 0, 0, 0, 0, -1, 0, 1, 0];
  const ry: M3 = [0, 0, 1, 0, 1, 0, -1, 0, 0];
  const seen = new Map<string, M3>();
  const stack: M3[] = [[1, 0, 0, 0, 1, 0, 0, 0, 1]];
  while (stack.length) {
    const m = stack.pop() as M3;
    const k = m.join(',');
    if (seen.has(k)) continue;
    seen.set(k, m);
    stack.push(matMul(rx, m), matMul(ry, m));
  }
  return [...seen.values()];
})();

export function canonical(cubes: V3[]): string {
  const min = [0, 1, 2].map((a) => Math.min(...cubes.map((c) => c[a] as number)));
  return cubes
    .map((c) =>
      key([c[0] - (min[0] as number), c[1] - (min[1] as number), c[2] - (min[2] as number)]),
    )
    .sort()
    .join('|');
}

export const mirror = (cubes: V3[]): V3[] => cubes.map(([x, y, z]) => [-x, y, z]);

/** A polycube is chiral when its reflection matches none of the 24 rotations. */
export function isChiral(cubes: V3[]): boolean {
  const target = canonical(cubes);
  const m = mirror(cubes);
  return !CUBE_ROTATIONS.some((R) => canonical(m.map((c) => mul(R, c))) === target);
}

/** Shepard–Metzler figure: 4 straight arms, 3 orthogonal bends spanning 3-D. */
export function generatePolycube(r: Rng, count: number): V3[] {
  for (let attempt = 0; attempt < 500; attempt++) {
    const steps = count - 1;
    const lens = [2, 2, 2, 1];
    for (let extra = steps - 7; extra > 0; extra--) {
      const i = r.int(0, 3);
      lens[i] = (lens[i] as number) + 1;
    }
    const d1 = r.pick(DIRS);
    const d2 = r.pick(DIRS.filter((d) => dot(d, d1) === 0));
    const d3 = r.pick(DIRS.filter((d) => dot(d, d1) === 0 && dot(d, d2) === 0));
    const d4 = r.pick(DIRS.filter((d) => dot(d, d3) === 0));
    const cubes: V3[] = [[0, 0, 0]];
    const occ = new Set([key([0, 0, 0])]);
    let cur: V3 = [0, 0, 0];
    let ok = true;
    [d1, d2, d3, d4].forEach((d, i) => {
      for (let s = 0; s < (lens[i] as number) && ok; s++) {
        cur = add(cur, d);
        if (occ.has(key(cur))) ok = false;
        occ.add(key(cur));
        cubes.push(cur);
      }
    });
    if (ok && cubes.length === count && isChiral(cubes)) return cubes;
  }
  throw new Error('polycube generation failed');
}

export interface RotationPair {
  shape: V3[];
  baseView: M3;
  rotation: M3;
  angle: 45 | 90 | 135;
  mirrored: boolean;
  item: Item;
}

const ANGLE_B: Record<45 | 90 | 135, number> = { 45: -0.9, 90: -0.3, 135: 0.4 };

const ANGLE_MIX: (45 | 90 | 135)[] = [45, 45, 45, 90, 90, 90, 135, 135];

/**
 * `angles` replaces the standard mix (3×45°, 3×90°, 2×135°); either list repeats to fill
 * `pairs`. The standard call (8 pairs, no options) draws the same stimuli as always.
 */
export function generateRotation(
  rng: Rng,
  pairs = 8,
  cubeCount?: number,
  angleSet?: (45 | 90 | 135)[],
): RotationPair[] {
  const label = `rotation-${pairs}-${cubeCount ?? 'v'}${angleSet ? `-${angleSet.join('.')}` : ''}`;
  const r = rng.fork(label);
  const pool = angleSet ?? ANGLE_MIX;
  const angles = r.shuffle<45 | 90 | 135>(
    Array.from({ length: pairs }, (_, i) => pool[i % pool.length] as 45 | 90 | 135),
  );
  const mirrors = r.shuffle(Array.from({ length: pairs }, (_, i) => i % 2 === 0));
  return angles.map((angle, i) => {
    const shape = generatePolycube(r, cubeCount ?? r.int(8, 10));
    const baseView = matMul(
      axisAngle([0, 1, 0], r.int(0, 7) * 45 + 20),
      axisAngle([1, 0, 0], r.int(-1, 1) * 30),
    );
    const axis = normalize([r.next() * 2 - 1, r.next() * 2 - 1, r.next() * 2 - 1]);
    const mirrored = mirrors[i] as boolean;
    return {
      shape,
      baseView,
      rotation: axisAngle(axis, angle),
      angle,
      mirrored,
      item: { a: 1.1, b: ANGLE_B[angle] + (mirrored ? 0.15 : 0), c: 0.5 },
    };
  });
}

export interface Face {
  points: [number, number][];
  shade: number;
  depth: number;
}

/** Orthographic render of a polycube with hidden internal faces and painter's ordering. */
export function renderFaces(cubes: V3[], transform: M3, scale: number): Face[] {
  const cx = cubes.reduce((s, c) => s + c[0], 0) / cubes.length;
  const cy = cubes.reduce((s, c) => s + c[1], 0) / cubes.length;
  const cz = cubes.reduce((s, c) => s + c[2], 0) / cubes.length;
  const occ = new Set(cubes.map(key));
  const view = matMul(axisAngle([1, 0, 0], 24), axisAngle([0, 1, 0], -32));
  const M = matMul(view, transform);
  const light = normalize([-0.45, -0.7, 0.85]);
  const faces: Face[] = [];
  for (const c of cubes) {
    // Painter's order by cube centre depth: correct for unit lattice cubes under
    // orthographic projection (faces of one convex cube never overlap each other).
    const cubeDepth = mul(M, [c[0] - cx, c[1] - cy, c[2] - cz])[2];
    for (const n of DIRS) {
      if (occ.has(key(add(c, n)))) continue;
      const tn = mul(M, n);
      if (tn[2] <= 1e-6) continue; // back-face culling (viewer at +z)
      const [u, v] = DIRS.filter((d) => dot(d, n) === 0 && d.some((x) => x > 0)) as [V3, V3];
      const corners: V3[] = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => [
        c[0] - cx + 0.5 * (n[0] + (a as number) * u[0] + (b as number) * v[0]),
        c[1] - cy + 0.5 * (n[1] + (a as number) * u[1] + (b as number) * v[1]),
        c[2] - cz + 0.5 * (n[2] + (a as number) * u[2] + (b as number) * v[2]),
      ]);
      const t = corners.map((p) => mul(M, p));
      faces.push({
        points: t.map((p) => [p[0] * scale, -p[1] * scale]),
        shade: 0.3 + 0.7 * Math.max(0, dot(tn, light)),
        depth: cubeDepth,
      });
    }
  }
  return faces.sort((a, b) => a.depth - b.depth);
}

/**
 * Endless rotation, one pair per call. The angle grows first (45° → 90° → 135°), then the
 * solids (8 → 10 cubes), and from level 4 each pair has a time limit that keeps shrinking
 * (11 s → 3 s). Item difficulty is the standard angle calibration plus the cube count and
 * the time pressure, so θ stays on the same scale as the normal game.
 */
export function endlessRotationSpec(level: number): {
  angle: 45 | 90 | 135;
  cubes: number;
  limitMs: number | null;
} {
  const angle: 45 | 90 | 135 =
    level < 2 ? 45 : level < 4 ? 90 : level < 6 ? (level % 2 ? 135 : 90) : 135;
  return {
    angle,
    cubes: 8 + Math.min(2, Math.floor(level / 3)),
    limitMs: level < 4 ? null : Math.max(3000, 11000 - 700 * (level - 4)),
  };
}

export function endlessRotationPair(rng: Rng, index: number, level: number): RotationPair {
  const { angle, cubes, limitMs } = endlessRotationSpec(level);
  const r = rng.fork(`endless-${index}`);
  // Two pairs are drawn (one mirrored, one not) and one is kept at random.
  const pair = generateRotation(r, 2, cubes, [angle])[r.int(0, 1)] as RotationPair;
  const pressure = limitMs === null ? 0 : (11000 - limitMs) / 8000; // 0 … 1
  return { ...pair, item: { ...pair.item, b: pair.item.b + (cubes - 9) * 0.1 + 0.6 * pressure } };
}
