/**
 * Item Response Theory engine.
 *
 *   P_i(θ) = c_i + (1 − c_i) / (1 + e^{−D·a_i(θ − b_i)}),  D = 1.702
 *
 * D = 1.702 rescales the logistic curve to approximate the normal ogive.
 * θ is estimated by Maximum A Posteriori (MAP) on a dense grid — robust for the
 * short tests of a daily battery, where Newton–Raphson MLE can diverge (all-correct
 * or all-wrong patterns have no finite MLE). Continuous measures (RT, d′, switch
 * cost …) enter the same posterior as Gaussian evidence on the θ (z) scale.
 */

export const D = 1.702;

export interface Item {
  /** Discrimination. */
  a: number;
  /** Difficulty (θ at which P is halfway between c and 1). */
  b: number;
  /** Pseudo-guessing lower asymptote; 1/k for k-alternative forced choice. */
  c: number;
}

export interface ItemResponse {
  item: Item;
  /** 1 = correct, 0 = wrong; fractional values give partial credit. */
  score: number;
  /** Likelihood weight (default 1). */
  weight?: number;
}

/** Continuous evidence already standardised to the θ scale: z_obs = θ + ε, ε ~ N(0, se²). */
export interface GaussianEvidence {
  z: number;
  se: number;
}

export interface Prior {
  mean: number;
  sd: number;
}

export interface ThetaEstimate {
  theta: number;
  se: number;
}

export function p3pl(theta: number, { a, b, c }: Item): number {
  return c + (1 - c) / (1 + Math.exp(-D * a * (theta - b)));
}

/** Fisher information of a 3PL item: D²a² · (Q/P) · ((P − c)/(1 − c))². */
export function info3pl(theta: number, item: Item): number {
  const p = p3pl(theta, item);
  const q = 1 - p;
  const { a, c } = item;
  return D * D * a * a * (q / p) * ((p - c) / (1 - c)) ** 2;
}

export function testInformation(theta: number, items: readonly Item[]): number {
  return items.reduce((s, it) => s + info3pl(theta, it), 0);
}

const GRID_MIN = -4;
const GRID_MAX = 4;
const GRID_STEP = 0.005;

export function logPosterior(
  theta: number,
  responses: readonly ItemResponse[],
  evidence: readonly GaussianEvidence[],
  prior: Prior,
): number {
  let lp = -0.5 * ((theta - prior.mean) / prior.sd) ** 2;
  for (const r of responses) {
    const p = Math.min(1 - 1e-9, Math.max(1e-9, p3pl(theta, r.item)));
    const w = r.weight ?? 1;
    lp += w * (r.score * Math.log(p) + (1 - r.score) * Math.log(1 - p));
  }
  for (const e of evidence) lp += -0.5 * ((e.z - theta) / e.se) ** 2;
  return lp;
}

/** MAP estimate of θ with standard error 1/√(I(θ̂) + Σ 1/se² + 1/σ²_prior). */
export function estimateTheta(
  responses: readonly ItemResponse[],
  evidence: readonly GaussianEvidence[],
  prior: Prior = { mean: 0, sd: 1 },
): ThetaEstimate {
  let best = GRID_MIN;
  let bestLp = -Infinity;
  for (let t = GRID_MIN; t <= GRID_MAX + 1e-9; t += GRID_STEP) {
    const lp = logPosterior(t, responses, evidence, prior);
    if (lp > bestLp) {
      bestLp = lp;
      best = t;
    }
  }
  const itemInfo = responses.reduce((s, r) => s + (r.weight ?? 1) * info3pl(best, r.item), 0);
  const evInfo = evidence.reduce((s, e) => s + 1 / (e.se * e.se), 0);
  const precision = itemInfo + evInfo + 1 / (prior.sd * prior.sd);
  return { theta: Math.round(best * 1000) / 1000, se: 1 / Math.sqrt(precision) };
}

/**
 * Longitudinal update of a latent trait: the previous posterior becomes the prior,
 * its variance inflated by a random-walk process noise per idle day (true ability
 * drifts), then combined with today's session estimate (normal–normal conjugacy).
 */
export function updateTrait(
  prev: ThetaEstimate | null,
  session: ThetaEstimate,
  idleDays: number,
  processNoisePerDay = 0.004,
  minSe = 0.12,
): ThetaEstimate {
  if (!prev) return { theta: session.theta, se: Math.max(minSe, session.se) };
  const priorVar = prev.se ** 2 + processNoisePerDay * Math.max(1, idleDays);
  const sessVar = session.se ** 2;
  const post = (prev.theta / priorVar + session.theta / sessVar) / (1 / priorVar + 1 / sessVar);
  const se = Math.sqrt(1 / (1 / priorVar + 1 / sessVar));
  return { theta: post, se: Math.max(minSe, se) };
}
