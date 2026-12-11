import { addDays, daysBetween } from '@/lib/date';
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

/** Where the Synapse points of a battery came from (shown on the results screen). */
export type PsSource = 'games' | 'complete' | 'strong' | 'records' | 'milestone' | 'level';
export interface PsPart {
  k: PsSource;
  n: number;
}

export interface Rewards {
  xp: number;
  ps: number;
  streak: number;
  index: number;
  levelBefore: number;
  levelAfter: number;
  milestone: boolean;
  psParts?: PsPart[];
  /** Streak shields spent to cover missed days. */
  shieldsUsed?: number;
}

/** Synapse points per level gained. */
export const LEVEL_UP_PS = 2;
/** Every this many days in a row pays a streak bonus. */
export const STREAK_BONUS_EVERY = 7;
export const STREAK_BONUS_PS = 5;

export function computeRewards(
  tScores: number[],
  streak: number,
  records = 0,
): Pick<Rewards, 'xp' | 'ps' | 'milestone' | 'psParts'> {
  const perf = tScores.reduce((s, t) => s + Math.max(10, 40 + (t - 50) * 2), 0);
  const milestone = streak > 0 && streak % STREAK_BONUS_EVERY === 0;
  const psParts = (
    [
      { k: 'games', n: tScores.length },
      { k: 'complete', n: 2 },
      { k: 'strong', n: tScores.filter((t) => t >= 60).length },
      { k: 'records', n: 2 * records },
      { k: 'milestone', n: milestone ? STREAK_BONUS_PS : 0 },
    ] satisfies PsPart[]
  ).filter((p) => p.n > 0);
  return {
    xp: Math.round(perf + 10 * Math.min(streak, 10)),
    ps: psParts.reduce((s, p) => s + p.n, 0),
    milestone,
    psParts,
  };
}

/* ── Streak ─────────────────────────────────────────────────────────── */

export interface StreakState {
  current: number;
  best: number;
  lastDate: string | null;
}

export const STREAK_GOALS = [3, 7, 14, 30, 60, 100, 180, 365] as const;

/** The streak as it stands today: missed days stay covered while there are shields. */
export function liveStreak(st: StreakState, shields: number, today: string): number {
  if (!st.lastDate || st.current <= 0) return 0;
  const missed = daysBetween(st.lastDate, today) - 1;
  return missed <= shields ? st.current : 0;
}

/** The streak after completing the battery on `date`, and the missed days shields covered. */
export function nextStreak(
  st: StreakState,
  shields: number,
  date: string,
): { current: number; covered: string[] } {
  if (!st.lastDate || st.current <= 0) return { current: 1, covered: [] };
  const gap = daysBetween(st.lastDate, date);
  if (gap <= 0) return { current: st.current, covered: [] };
  if (gap === 1) return { current: st.current + 1, covered: [] };
  const missed = gap - 1;
  if (missed > shields) return { current: 1, covered: [] };
  const covered = Array.from({ length: missed }, (_, i) => addDays(st.lastDate as string, i + 1));
  return { current: st.current + 1, covered };
}
