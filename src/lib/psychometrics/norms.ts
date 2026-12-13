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

import type { Difficulty } from '@/games/types';

export type MeasureId =
  | 'nback.dprime.n1'
  | 'nback.dprime.n2'
  | 'nback.dprime.n3'
  | 'nback.dprime.n4'
  | 'stroop.switchCost'
  | 'stroop.accuracy'
  | 'stroop.ies'
  | 'schulte.time.4'
  | 'schulte.time'
  | 'schulte.time.6'
  | 'schulte.time.7'
  | 'rotation.rt'
  | 'raven.time'
  | 'syllogism.time'
  | 'syllogism.contradictions'
  | 'tower.excess'
  | 'sudoku.time'
  | 'sudoku.quick'
  | 'math.rate'
  | 'compare.ies'
  | 'sequence.time'
  | 'trails.a'
  | 'trails.b'
  | 'mines.time';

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
  'nback.dprime.n1': {
    mean: 2.9,
    sd: 0.8,
    log: false,
    higherIsBetter: true,
    reliability: 0.6,
    unit: "d'",
    source:
      'Dual 1-back (Arena "easy"): near-ceiling for most adults; extrapolated upward from the 2-back norm.',
  },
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
  'schulte.time.4': {
    mean: Math.log(22.5),
    sd: 0.33,
    log: true,
    higherIsBetter: false,
    reliability: 0.7,
    unit: 's',
    source: '4×4 scaled from the 5×5 norm by item count (16/25) with a search-cost exponent ≈ 1.4.',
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
  'schulte.time.7': {
    mean: Math.log(108),
    sd: 0.35,
    log: true,
    higherIsBetter: false,
    reliability: 0.75,
    unit: 's',
    source: '7×7 scaled from the 5×5 norm by item count (49/25) with a search-cost exponent ≈ 1.4.',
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
  'sudoku.time': {
    // Medium (≈ 30 givens, singles only); the other levels are in LEVEL_NORMS.
    mean: Math.log(720),
    sd: 0.5,
    log: true,
    higherIsBetter: false,
    reliability: 0.6,
    unit: 's',
    source:
      'Solve time + 30 s per wrong digit. Casual adult players take ≈ 5–8 min on easy, 10–15 on medium, 15–25 on hard and 25–40 on expert grids (app and puzzle-book benchmarks). Provisional.',
  },
  'sudoku.quick': {
    // Daily battery: ≈ 50 givens, singles only.
    mean: Math.log(170),
    sd: 0.45,
    log: true,
    higherIsBetter: false,
    reliability: 0.55,
    unit: 's',
    source:
      'Solve time + 30 s per wrong digit on the daily quick grid (≈ 31 empty cells, naked and hidden singles only). Casual players fill a singles-only cell in ≈ 4–7 s, so ≈ 2–3½ min. Provisional.',
  },
  'math.rate': {
    // Medium: tiers 1–4 (subtraction within 20, crossing the ten, tables, 2-digit sums, ÷).
    mean: Math.log(15),
    sd: 0.35,
    log: true,
    higherIsBetter: true,
    reliability: 0.8,
    unit: '/min',
    source:
      'Correct answers per minute on typed mental arithmetic. Timed arithmetic fluency is among the most reliable short tests (WJ-III Math Fluency r ≈ .90; French Kit Number Facility). Adults solve single-operation problems at ≈ 2–4 s each when typing; centred at 15/min. Provisional.',
  },
  'compare.ies': {
    // Medium: two-digit numbers (far and close), simple fractions and decimals.
    mean: Math.log(1250 / 0.94),
    sd: 0.3,
    log: true,
    higherIsBetter: false,
    reliability: 0.75,
    unit: 'ms',
    source:
      'Inverse efficiency (median correct RT / accuracy) of symbolic comparison. Two-digit comparison ≈ 600–900 ms in the lab with a distance effect (Moyer & Landauer, 1967; Dehaene et al., 1990); fraction comparison is markedly slower and less accurate (Siegler et al., 2011). Touch/web adds ≈ 150–250 ms. Provisional.',
  },
  'sequence.time': {
    mean: Math.log(16),
    sd: 0.45,
    log: true,
    higherIsBetter: false,
    reliability: 0.5,
    unit: 's',
    source:
      'Mean solving time of correctly completed number series. As for matrices, time carries little unique variance beyond accuracy (Goldhammer et al., 2015), so it is weighted lightly; accuracy is scored by IRT per rule type. Provisional.',
  },
  'trails.a': {
    // Medium: 25 circles, as on paper.
    mean: Math.log(27),
    sd: 0.3,
    log: true,
    higherIsBetter: false,
    reliability: 0.75,
    unit: 's',
    source:
      'TMT part A, 25 circles. Adults 18–34: ≈ 23–26 ± 7–9 s on paper (Tombaugh, 2004); tablet versions are similar or slightly slower (Fellows et al., 2017). Provisional, web/touch.',
  },
  'trails.b': {
    mean: Math.log(58),
    sd: 0.32,
    log: true,
    higherIsBetter: false,
    reliability: 0.8,
    unit: 's',
    source:
      'TMT part B, 25 circles (1–13, A–L). Adults 18–34: ≈ 47–51 ± 12–14 s on paper (Tombaugh, 2004); test–retest r ≈ .8 (Wagner et al., 2011). Provisional, web/touch.',
  },
  'mines.time': {
    // Medium: 9×9, 13 mines, no guessing needed.
    mean: Math.log(110),
    sd: 0.5,
    log: true,
    higherIsBetter: false,
    reliability: 0.6,
    unit: 's',
    source:
      'Time to clear a no-guess board + 20 s per mine hit. Casual players clear a 9×9 beginner board (10 mines) in ≈ 1–3 min and experts in < 15 s (community benchmarks); a no-guess board needs every mine deduced, so the typical time is centred at ≈ 110 s. Provisional.',
  },
};

/**
 * Arena difficulty: what a typical player scores on each level. A level missing here
 * uses the standard ("medium") norm above. Measures whose id already names the level
 * (N-back N, Schulte size) need no entry.
 */
export const LEVEL_NORMS: Partial<Record<MeasureId, Partial<Record<Difficulty, Partial<Norm>>>>> = {
  'stroop.accuracy': { easy: { mean: 0.95 }, hard: { mean: 0.88 }, extreme: { mean: 0.82 } },
  'stroop.ies': {
    easy: { mean: Math.log(950 / 0.95) },
    hard: { mean: Math.log(800 / 0.88) },
    extreme: { mean: Math.log(700 / 0.82) },
  },
  'rotation.rt': {
    easy: { mean: Math.log(3100) },
    hard: { mean: Math.log(4700) },
    extreme: { mean: Math.log(5400) },
  },
  'raven.time': {
    easy: { mean: Math.log(22) },
    hard: { mean: Math.log(40) },
    extreme: { mean: Math.log(50) },
  },
  'syllogism.time': {
    easy: { mean: Math.log(90) },
    hard: { mean: Math.log(240) },
    extreme: { mean: Math.log(330) },
  },
  'syllogism.contradictions': { hard: { mean: 0.5, sd: 0.8 }, extreme: { mean: 0.7, sd: 0.9 } },
  'tower.excess': {
    easy: { mean: 1.5, sd: 2 },
    hard: { mean: 4, sd: 3.5 },
    extreme: { mean: 5, sd: 4 },
  },
  'math.rate': {
    easy: { mean: Math.log(22) },
    hard: { mean: Math.log(9) },
    extreme: { mean: Math.log(6) },
  },
  'compare.ies': {
    easy: { mean: Math.log(850 / 0.97) },
    hard: { mean: Math.log(1650 / 0.9) },
    extreme: { mean: Math.log(2200 / 0.85), sd: 0.32 },
  },
  'sequence.time': {
    easy: { mean: Math.log(11) },
    hard: { mean: Math.log(21) },
    extreme: { mean: Math.log(26) },
  },
  'trails.a': {
    easy: { mean: Math.log(17) },
    extreme: { mean: Math.log(35) },
  },
  'trails.b': {
    easy: { mean: Math.log(34) },
    hard: { mean: Math.log(76) },
    extreme: { mean: Math.log(95) },
  },
  'mines.time': {
    easy: { mean: Math.log(65) },
    hard: { mean: Math.log(220) },
    extreme: { mean: Math.log(330) },
  },
  'sudoku.time': {
    easy: { mean: Math.log(400) },
    hard: { mean: Math.log(1200) },
    extreme: { mean: Math.log(1900) },
  },
};

/** The norm of a measure on a given level (the standard one when the level has none). */
export function normFor(id: MeasureId, level?: Difficulty): Norm {
  const over = level ? LEVEL_NORMS[id]?.[level] : undefined;
  return over ? { ...NORMS[id], ...over } : NORMS[id];
}

export function standardize(id: MeasureId, raw: number, level?: Difficulty): number {
  const n = normFor(id, level);
  const x = n.log ? Math.log(Math.max(raw, 1e-6)) : raw;
  const z = (x - n.mean) / n.sd;
  return n.higherIsBetter ? z : -z;
}

export function evidenceSe(id: MeasureId): number {
  const r = NORMS[id].reliability;
  return Math.sqrt((1 - r) / r);
}
