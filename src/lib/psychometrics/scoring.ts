import { estimateTheta, type GaussianEvidence } from './irt';
import { normalCdf, clamp, median } from './normal';
import { NORMS, standardize, evidenceSe, type MeasureId } from './norms';
import type { Difficulty, GameOutcome } from '@/games/types';

export interface PsychResult {
  thetaEstimated: number;
  standardError: number;
  /** z of the primary continuous measure (or θ when the game is item-based only). */
  zScore: number;
  tScore: number;
  percentile: number;
  /** Responses faster than biological limits: possible bot / anticipation pattern. */
  flagged?: boolean;
}

/** Anticipations faster than this are biologically implausible for choice RT. */
export const MIN_PLAUSIBLE_RT_MS = 120;

/** Lowest z a time measure can contribute (see measuresToEvidence). */
export const SPEED_Z_FLOOR = 2;

export const isSpeedMeasure = (id: MeasureId): boolean =>
  NORMS[id].log && !NORMS[id].higherIsBetter;

export function measuresToEvidence(
  measures: GameOutcome['measures'],
  level?: Difficulty,
): { id: MeasureId; z: number; ev: GaussianEvidence }[] {
  return (Object.entries(measures) as [MeasureId, number | undefined][])
    .filter((e): e is [MeasureId, number] => typeof e[1] === 'number' && Number.isFinite(e[1]))
    .map(([id, raw]) => {
      // Being very slow mostly reflects caution (the speed–accuracy trade-off), not low
      // ability, so a time measure can pull at most 2 SD down; speed still rewards fully.
      const floor = isSpeedMeasure(id) ? -SPEED_Z_FLOOR : -3.5;
      const z = clamp(standardize(id, raw, level), floor, 3.5);
      return { id, z, ev: { z, se: evidenceSe(id) } };
    });
}

export function tFromTheta(theta: number): number {
  return 50 + 10 * theta;
}

/** Session-level psychometrics for one mini-game (prior N(0,1): today's performance alone). */
export function scoreOutcome(outcome: GameOutcome): PsychResult {
  const evidence = measuresToEvidence(outcome.measures, outcome.level);
  const est = estimateTheta(
    outcome.items,
    evidence.map((e) => e.ev),
  );
  const flagged = isImplausible(outcome.raw.reactionTimesMs);
  let t = clamp(tFromTheta(est.theta) - (outcome.penaltyT ?? 0), 20, 80);
  if (flagged) t = Math.min(t, 50);
  const theta = (t - 50) / 10;
  return {
    thetaEstimated: round(theta, 3),
    standardError: round(est.se, 3),
    zScore: round(evidence[0]?.z ?? theta, 3),
    tScore: Math.round(t),
    percentile: round(100 * normalCdf(theta), 1),
    ...(flagged ? { flagged } : {}),
  };
}

/** Median RT below the biological floor for visual choice responses (GDD §7 integrity rule). */
export function isImplausible(rts: readonly number[]): boolean {
  const valid = rts.filter((x) => Number.isFinite(x) && x > 0);
  return valid.length >= 3 && median(valid) < MIN_PLAUSIBLE_RT_MS;
}

/** Percentile for display: never "0 %" or "100 %" from a provisional norm. */
export const displayPercentile = (p: number): number => Math.min(99, Math.max(1, Math.round(p)));

export function percentileFromT(t: number): number {
  return 100 * normalCdf((t - 50) / 10);
}

export type Tier = 0 | 1 | 2 | 3 | 4;
/** Game-facing tiers on the T scale: <40, 40–49, 50–59, 60–69, ≥70. */
export function tierOf(t: number): Tier {
  if (t >= 70) return 4;
  if (t >= 60) return 3;
  if (t >= 50) return 2;
  if (t >= 40) return 1;
  return 0;
}

const round = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;
