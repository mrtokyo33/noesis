import { daysBetween } from '@/lib/date';
import { normalCdf } from '@/lib/psychometrics/normal';
import { AXES, SUBNODES, type AxisId, type SubnodeId } from '@/games/types';

export interface TraitState {
  theta: number;
  se: number;
  n: number;
  lastDate: string;
  /** Latencies of the last trials in this domain (for the node hover card). */
  recentRts: number[];
  /** Intra-session SD of RT in the last session (stability index). */
  lastSd: number | null;
}

export type NodeStatus = 'locked' | 'training' | 'consolidated' | 'mastery';

/** Attenuated logarithmic decay of the displayed trait after > 3 idle days (disuse curve). */
export function decayedTheta(t: TraitState, today: string): number {
  const idle = Math.max(0, daysBetween(t.lastDate, today) - 3);
  return t.theta - 0.12 * Math.log1p(idle / 7);
}

export function nodeStatus(t: TraitState | undefined, today: string): NodeStatus {
  if (!t || t.n === 0) return 'locked';
  if (t.n < 3) return 'training';
  return normalCdf(decayedTheta(t, today)) > 0.9 ? 'mastery' : 'consolidated';
}

export interface AxisSummary {
  axis: AxisId;
  theta: number | null;
  t: number | null;
  percentile: number | null;
  n: number;
}

export function axisSummary(
  traits: Partial<Record<SubnodeId, TraitState>>,
  axis: AxisId,
  today: string,
): AxisSummary {
  const ts = SUBNODES[axis].map((s) => traits[s]).filter((t): t is TraitState => !!t && t.n > 0);
  if (!ts.length) return { axis, theta: null, t: null, percentile: null, n: 0 };
  // Precision-weighted mean of sub-node θ.
  const w = ts.map((t) => 1 / (t.se * t.se));
  const theta =
    ts.reduce((s, t, i) => s + decayedTheta(t, today) * (w[i] as number), 0) /
    w.reduce((a, b) => a + b, 0);
  return {
    axis,
    theta,
    t: 50 + 10 * theta,
    percentile: 100 * normalCdf(theta),
    n: ts.reduce((s, t) => s + t.n, 0),
  };
}

/** Global Executive Efficiency index Θ̄ — mean over axes with data. */
export function globalIndex(
  traits: Partial<Record<SubnodeId, TraitState>>,
  today: string,
): AxisSummary & { axes: number } {
  const xs = AXES.map((a) => axisSummary(traits, a, today)).filter((a) => a.theta !== null);
  if (!xs.length) return { axis: 'gf', theta: null, t: null, percentile: null, n: 0, axes: 0 };
  const theta = xs.reduce((s, a) => s + (a.theta as number), 0) / xs.length;
  return {
    axis: 'gf',
    theta,
    t: 50 + 10 * theta,
    percentile: 100 * normalCdf(theta),
    n: xs.reduce((s, a) => s + a.n, 0),
    axes: xs.length,
  };
}

/* ── Progression (XP / level) ───────────────────────────────────────── */

export function xpForLevel(level: number): number {
  // Cumulative XP to reach `level`: 150, 350, 600, … (each level +50 harder).
  let total = 0;
  for (let l = 1; l < level; l++) total += 150 + 50 * (l - 1);
  return total;
}

export function levelFromXp(xp: number): { level: number; into: number; span: number } {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const base = xpForLevel(level);
  return { level, into: xp - base, span: xpForLevel(level + 1) - base };
}

export const TITLE_LEVELS = [1, 3, 6, 10, 15, 22, 30] as const;
export function titleIndex(level: number): number {
  let i = 0;
  TITLE_LEVELS.forEach((l, k) => {
    if (level >= l) i = k;
  });
  return i;
}

export interface Rewards {
  xp: number;
  ps: number;
  streak: number;
  index: number;
  levelBefore: number;
  levelAfter: number;
  milestone: boolean;
}

export function computeRewards(
  tScores: number[],
  streak: number,
): Pick<Rewards, 'xp' | 'ps' | 'milestone'> {
  const perf = tScores.reduce((s, t) => s + Math.max(10, 40 + (t - 50) * 2), 0);
  const milestone = streak > 0 && streak % 7 === 0;
  return {
    xp: Math.round(perf + 10 * Math.min(streak, 10)),
    ps: tScores.length + 1 + (milestone ? 2 : 0),
    milestone,
  };
}
