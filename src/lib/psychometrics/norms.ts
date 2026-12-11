/**
 * Provisional normative table.
 *
 * Phase 3 of the roadmap replaces these with norms aggregated from the global
 * cohort (server/Redis). Until then, each metric is anchored on the best published
 * reference we could find, adapted to the web-game format (pointer/keyboard
 * input, short daily blocks). Values are conservative and documented below; see
 * docs/PSYCHOMETRICS.md for the full rationale and references.
 *
 * `reliability` (r) maps a standardised score into Gaussian evidence on θ:
 *   z_obs = θ + ε,  Var(ε) = (1 − r) / r
 * so a noisy measure (switch costs are notoriously unreliable, r ≈ .5) moves θ
 * less than a stable one (completion time on a Schulte table, r ≈ .75).
 */

export type MeasureId =
  | 'nback.dprime.n2'
  | 'nback.dprime.n3'
  | 'nback.dprime.n4'
  | 'stroop.switchCost'
  | 'stroop.accuracy'
  | 'stroop.ies'
  | 'schulte.time'
  | 'schulte.time.6'
  | 'rotation.rt'
  | 'raven.time'
  | 'syllogism.time'
  | 'syllogism.contradictions'
  | 'tower.excess';

export interface Norm {
  mean: number;
  sd: number;
  /** Apply natural log to the raw value before standardising (RT-like, right-skewed). */
  log: boolean;
  higherIsBetter: boolean;
  reliability: number;
  unit: string;
  source: string;
}

export const NORMS: Record<MeasureId, Norm> = {
  'nback.dprime.n2': {
    mean: 2.0,
    sd: 0.9,
    log: false,
    higherIsBetter: true,
    reliability: 0.7,
    unit: "d'",
    source:
      "Dual 2-back, log-linear corrected d' averaged across modalities; anchored on healthy-adult dual n-back baselines (Lawlor-Savage & Goghari, 2016; Jaeggi et al., 2008).",
  },
  'nback.dprime.n3': {
    mean: 1.3,
    sd: 0.8,
    log: false,
    higherIsBetter: true,
    reliability: 0.7,
    unit: "d'",
    source:
      '3-back performance is reliably lower than 2-back in healthy adults (ALE meta-analysis of n-back, 2018).',
  },
  'nback.dprime.n4': {
    mean: 0.8,
    sd: 0.7,
    log: false,
    higherIsBetter: true,
    reliability: 0.65,
    unit: "d'",
    source: 'Extrapolated from the 2→3-back decrement.',
  },
  'stroop.switchCost': {
    mean: 140,
    sd: 95,
    log: false,
    higherIsBetter: false,
    reliability: 0.5,
    unit: 'ms',
    source:
      'Young adults ≈ 115 ± 92 ms switch cost (Frontiers Aging Neurosci., 2023) + ~25 ms for encoding a simultaneous border cue. Switch costs have modest reliability (r ≈ .5).',
  },
  'stroop.accuracy': {
    mean: 0.92,
    sd: 0.06,
    log: false,
    higherIsBetter: true,
    reliability: 0.45,
    unit: '%',
    source: 'Typical accuracy in mixed task-switching blocks with incongruent Stroop stimuli.',
  },
  'stroop.ies': {
    mean: Math.log(880 / 0.92),
    sd: 0.25,
    log: true,
    higherIsBetter: false,
    reliability: 0.75,
    unit: 'ms',
    source:
      'Inverse efficiency score (median correct RT / accuracy; Townsend & Ashby, 1983) — neutralises speed–accuracy trade-offs. Anchored on ≈ 880 ms median RT at 92 % accuracy in mixed cued-switching blocks.',
  },
  'schulte.time': {
    mean: Math.log(42),
    sd: 0.33,
    log: true,
    higherIsBetter: false,
    reliability: 0.75,
    unit: 's',
    source:
      'Adult 5×5 Schulte bands: 60–90 s beginner, 35–60 s intermediate, 20–35 s advanced (practice benchmarks); log-normal centred at ~42 s.',
  },
  'schulte.time.6': {
    mean: Math.log(70),
    sd: 0.33,
    log: true,
    higherIsBetter: false,
    reliability: 0.75,
    unit: 's',
    source: '6×6 scaled from the 5×5 norm by item count (36/25) with a search-cost exponent ≈ 1.4.',
  },
  'rotation.rt': {
    // Naive adults on a phone or laptop, not trained lab observers: slower and more spread.
    mean: Math.log(4000),
    sd: 0.45,
    log: true,
    higherIsBetter: false,
    reliability: 0.8,
    unit: 'ms',
    source:
      'Shepard & Metzler (1971): RT rises linearly ≈ 16.7–20 ms/° (Metzler & Shepard, 1974); trained observers ≈ 2.5–4 s at 45–135°, naive online samples slower and more variable (Ganis & Kievit, 2015). Provisional.',
  },
  'raven.time': {
    mean: Math.log(32),
    sd: 0.45,
    log: true,
    higherIsBetter: false,
    reliability: 0.55,
    unit: 's',
    source:
      'Response time on matrix items carries limited unique variance beyond accuracy (Goldhammer et al., 2015); weighted lightly.',
  },
  'syllogism.time': {
    mean: Math.log(130),
    sd: 0.45,
    log: true,
    higherIsBetter: false,
    reliability: 0.6,
    unit: 's',
    source:
      '3×3 logic-grid puzzle with 4 premises; provisional anchor from pilot completion times.',
  },
  'syllogism.contradictions': {
    mean: 0.3,
    sd: 0.6,
    log: false,
    higherIsBetter: false,
    reliability: 0.4,
    unit: '',
    source: 'Submits with two ✓ on one line (marking itself is free); provisional.',
  },
  'tower.excess': {
    mean: 2.5,
    sd: 2.5,
    log: false,
    higherIsBetter: false,
    reliability: 0.6,
    unit: 'moves',
    source:
      'Excess moves over the BFS optimum on 4-, 5- and 7-move problems; scaled from Tower of London adult norms (PEBL; Michalec et al., 2017).',
  },
};

export function standardize(id: MeasureId, raw: number): number {
  const n = NORMS[id];
  const x = n.log ? Math.log(Math.max(raw, 1e-6)) : raw;
  const z = (x - n.mean) / n.sd;
  return n.higherIsBetter ? z : -z;
}

export function evidenceSe(id: MeasureId): number {
  const r = NORMS[id].reliability;
  return Math.sqrt((1 - r) / r);
}
