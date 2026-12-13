import type { Rng } from '@/lib/prng';
import { median, mean } from '@/lib/psychometrics/normal';
import { MIN_PLAUSIBLE_RT_MS } from '@/lib/psychometrics/scoring';

export type StroopColor = 0 | 1 | 2; // 0 red, 1 green, 2 blue
export type Rule = 'ink' | 'word';

export interface StroopTrial {
  word: StroopColor;
  ink: StroopColor;
  rule: Rule;
  switch: boolean;
  congruent: boolean;
  answer: StroopColor;
}

/** Rule runs of 1–3 stimuli (cued task-switching), 75 % incongruent. */
export function generateStroop(rng: Rng, count = 30): StroopTrial[] {
  const r = rng.fork('stroop');
  const trials: StroopTrial[] = [];
  let rule: Rule = r.chance(0.5) ? 'ink' : 'word';
  let runLeft = r.int(1, 3);
  for (let i = 0; i < count; i++) {
    let switched = false;
    if (i > 0 && runLeft === 0) {
      rule = rule === 'ink' ? 'word' : 'ink';
      runLeft = r.int(1, 3);
      switched = true;
    }
    runLeft--;
    const word = r.int(0, 2) as StroopColor;
    const congruent = r.chance(0.25);
    const ink = congruent ? word : (((word + r.int(1, 2)) % 3) as StroopColor);
    trials.push({
      word,
      ink,
      rule,
      switch: switched,
      congruent,
      answer: rule === 'ink' ? ink : word,
    });
  }
  return trials;
}

export interface StroopResponse {
  choice: StroopColor | null;
  rt: number | null;
}

export interface StroopScore {
  accuracy: number;
  switchCost: number;
  interference: number;
  medianRt: number;
  rts: number[];
  anticipations: number;
  bestCombo: number;
}

export function scoreStroop(trials: StroopTrial[], responses: StroopResponse[]): StroopScore {
  const sw: number[] = [],
    rep: number[] = [],
    con: number[] = [],
    inc: number[] = [],
    all: number[] = [];
  let correct = 0,
    anticipations = 0,
    combo = 0,
    bestCombo = 0;
  trials.forEach((t, i) => {
    const r = responses[i];
    const ok = r?.choice === t.answer && r.rt !== null && r.rt >= MIN_PLAUSIBLE_RT_MS;
    if (r?.rt !== null && r?.rt !== undefined && r.rt < MIN_PLAUSIBLE_RT_MS) anticipations++;
    if (ok) {
      correct++;
      combo++;
      bestCombo = Math.max(bestCombo, combo);
      const rt = r.rt as number;
      all.push(rt);
      // Standard practice: drop the first trial and trials right after an error.
      const prevOk = i > 0 && responses[i - 1]?.choice === trials[i - 1]?.answer;
      if (i > 0 && prevOk) (t.switch ? sw : rep).push(rt);
      (t.congruent ? con : inc).push(rt);
    } else combo = 0;
  });
  const switchCost = sw.length && rep.length ? median(sw) - median(rep) : NaN;
  const interference = con.length && inc.length ? mean(inc) - mean(con) : NaN;
  return {
    accuracy: correct / trials.length,
    switchCost,
    interference,
    medianRt: median(all),
    rts: all,
    anticipations,
    bestCombo,
  };
}

/**
 * Endless: the answer window shrinks 150 ms per level (5 hits), from 3.2 s down to 0.8 s.
 * Calibration: a typical player errs on ~8 % of cards (lapses and interference), so three
 * mistakes come after ~35 cards, around level 6–7 (window ≈ 2.2 s), where b ≈ −1.1 puts
 * θ ≈ 0. At 1.4 s (extra hard, level 12) b ≈ −0.5, matching the ~82 % accuracy there.
 */
export const STROOP_ENDLESS = { perLevel: 5, a: 1, c: 1 / 3, b0: -1.6, step: 0.09 };
export const endlessWindow = (level: number) => Math.max(800, 3200 - 150 * level);
