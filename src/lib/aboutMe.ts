/**
 * Optional "about me" profile fields and the cognitive-profile quiz.
 *
 * The quiz uses two published, validated self-report scales plus two single questions:
 *  - Chronotype: reduced Morningness–Eveningness Questionnaire (rMEQ; Adan & Almirall, 1991),
 *    items 1, 7, 10, 18 and 19 of Horne & Östberg (1976). Total 4–25:
 *    ≤ 11 evening type, 12–17 neither, ≥ 18 morning type.
 *  - Need for Cognition, six-item short form (NCS-6; Lins de Holanda Coelho, Hanel & Wolf,
 *    2020, Assessment 27(8)). Five-point scale, items 3 and 4 reversed, score = mean (1–5).
 *  - Typical sleep, banded around the adult recommendation of 7 h or more
 *    (Watson et al., 2015, AASM/SRS consensus).
 *  - Training goal: one of the five CHC skills the games measure.
 *
 * Allowed values are mirrored on the server (server/src/users.ts, ABOUT).
 */
import type { AxisId } from '@/games/types';

export const GENDERS = ['woman', 'man', 'nonbinary', 'other'] as const;
export const AGE_RANGES = ['13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+'] as const;
export const OCCUPATIONS = [
  'student',
  'tech',
  'health',
  'education',
  'science',
  'arts',
  'business',
  'other',
] as const;
export const GOALS = ['gwm', 'gf', 'att', 'gv', 'gs', 'all'] as const;
export const SLEEP_BANDS = ['lt6', '6-7', '7-8', 'gt8'] as const;

export type Gender = (typeof GENDERS)[number];
export type AgeRange = (typeof AGE_RANGES)[number];
export type Occupation = (typeof OCCUPATIONS)[number];
export type Goal = AxisId | 'all';
export type SleepBand = (typeof SLEEP_BANDS)[number];

/** Quiz result. Each part can be skipped, leaving it null. */
export interface Cognitive {
  /** rMEQ total, 4–25 (needs all five items). */
  chrono: number | null;
  /** NCS-6 mean, 1–5 (needs at least four of the six items). */
  nfc: number | null;
  sleep: SleepBand | null;
}

export interface About {
  gender: Gender | null;
  ageRange: AgeRange | null;
  occupation: Occupation | null;
  goal: Goal | null;
  cognitive: Cognitive | null;
}

export const BIO_MAX = 600;

// ── rMEQ ───────────────────────────────────────────────────────────────
/** Points for each answer of the five rMEQ items, in the order the options are shown. */
export const RMEQ_POINTS: readonly (readonly number[])[] = [
  [5, 4, 3, 2, 1], // 1. Free to plan the day, when would you get up?
  [1, 2, 3, 4], //    2. First half hour after waking: how tired?
  [5, 4, 3, 2, 1], // 3. In the evening, when do you feel tired and need sleep?
  [5, 4, 3, 2, 1], // 4. When is your "feeling best" peak?
  [6, 4, 2, 0], //    5. Morning or evening type?
];

export type Chronotype = 'morning' | 'neither' | 'evening';

/** rMEQ total, or null when any item was skipped (the cut-offs assume all five). */
export function rmeqScore(answers: readonly (number | null)[]): number | null {
  let sum = 0;
  for (const [i, pts] of RMEQ_POINTS.entries()) {
    const a = answers[i];
    const p = a === null || a === undefined ? undefined : pts[a];
    if (p === undefined) return null;
    sum += p;
  }
  return sum;
}

export function chronotype(score: number): Chronotype {
  if (score >= 18) return 'morning';
  if (score <= 11) return 'evening';
  return 'neither';
}

// ── NCS-6 ──────────────────────────────────────────────────────────────
/** Items (0-based) scored in reverse: "Thinking is not my idea of fun", "I would rather…little thought". */
export const NCS_REVERSED = new Set([2, 3]);

/** Fewest NCS-6 items that still give a usable mean (two-thirds of the scale, pro-rated). */
export const NCS_MIN_ITEMS = 4;

/** Mean of the answered items on a 1–5 scale, reversing items 3 and 4; null if too few. */
export function ncsScore(answers: readonly (number | null)[]): number | null {
  const vals = answers
    .slice(0, 6)
    .map((a, i) => (a === null || a === undefined ? null : NCS_REVERSED.has(i) ? 6 - a : a))
    .filter((v): v is number => v !== null);
  if (vals.length < NCS_MIN_ITEMS) return null;
  return Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 100) / 100;
}

export type NfcLevel = 'low' | 'mid' | 'high';

/** Bands around the published sample means (≈ 3.6 in the UK and US samples). */
export function nfcLevel(mean: number): NfcLevel {
  if (mean >= 4) return 'high';
  if (mean < 3) return 'low';
  return 'mid';
}

export const emptyAbout = (): About => ({
  gender: null,
  ageRange: null,
  occupation: null,
  goal: null,
  cognitive: null,
});
