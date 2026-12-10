import type { Rng } from '@/lib/prng';
import { dPrime } from '@/lib/psychometrics/sdt';

/** Jaeggi-style consonants: phonologically distinct when spoken. */
export const LETTERS = ['C', 'H', 'K', 'L', 'Q', 'R', 'S', 'T'] as const;
/** 8 positions of the 3×3 grid — the centre is reserved for the fixation point. */
export const POSITIONS = [0, 1, 2, 3, 5, 6, 7, 8] as const;

export const STIMULUS_MS = 500;
export const ISI_MS = 2500;
export const SOA_MS = STIMULUS_MS + ISI_MS;

export interface NBackTrial {
  pos: number;
  letter: number;
  posTarget: boolean;
  letterTarget: boolean;
}

/**
 * Deterministic block: N buffer trials + `scored` trials. Per 20 scored trials,
 * 4 visual-only, 4 auditory-only, 2 dual targets (Jaeggi et al., 2008 ratio).
 */
export function generateNBack(rng: Rng, n: number, scored = 20): NBackTrial[] {
  const r = rng.fork(`nback-n${n}`);
  const k = scored / 20;
  const both = Math.round(2 * k);
  const vis = Math.round(4 * k);
  const aud = Math.round(4 * k);
  const kinds = r.shuffle([
    ...Array<string>(both).fill('both'),
    ...Array<string>(vis).fill('vis'),
    ...Array<string>(aud).fill('aud'),
    ...Array<string>(scored - both - vis - aud).fill('none'),
  ]);
  const trials: NBackTrial[] = [];
  for (let i = 0; i < n + scored; i++) {
    const kind = i < n ? 'none' : (kinds[i - n] as string);
    const posTarget = kind === 'both' || kind === 'vis';
    const letterTarget = kind === 'both' || kind === 'aud';
    const back = trials[i - n];
    const pos = posTarget && back ? back.pos : pickExcept(r, POSITIONS, back?.pos);
    const letter =
      letterTarget && back ? back.letter : pickExcept(r, [0, 1, 2, 3, 4, 5, 6, 7], back?.letter);
    trials.push({ pos, letter, posTarget, letterTarget });
  }
  return trials;
}

function pickExcept(r: Rng, pool: readonly number[], except: number | undefined): number {
  const options = except === undefined ? pool : pool.filter((p) => p !== except);
  return r.pick(options);
}

export interface NBackResponse {
  pos: boolean;
  letter: boolean;
  posRt: number | null;
  letterRt: number | null;
}

export interface NBackScore {
  dPos: number;
  dLetter: number;
  dMean: number;
  accuracy: number;
  falseAlarms: number;
  hits: number;
  targets: number;
  rts: number[];
  nextLevel: number;
}

export function scoreNBack(
  trials: NBackTrial[],
  responses: NBackResponse[],
  n: number,
): NBackScore {
  let ph = 0,
    pt = 0,
    pf = 0,
    pn = 0,
    lh = 0,
    lt = 0,
    lf = 0,
    ln = 0,
    correct = 0,
    total = 0;
  const rts: number[] = [];
  for (let i = n; i < trials.length; i++) {
    const t = trials[i] as NBackTrial;
    const r = responses[i] ?? { pos: false, letter: false, posRt: null, letterRt: null };
    if (t.posTarget) {
      pt++;
      if (r.pos) {
        ph++;
        if (r.posRt) rts.push(r.posRt);
      }
    } else {
      pn++;
      if (r.pos) pf++;
    }
    if (t.letterTarget) {
      lt++;
      if (r.letter) {
        lh++;
        if (r.letterRt) rts.push(r.letterRt);
      }
    } else {
      ln++;
      if (r.letter) lf++;
    }
    correct += Number(r.pos === t.posTarget) + Number(r.letter === t.letterTarget);
    total += 2;
  }
  const dPos = dPrime(ph, pt, pf, pn);
  const dLetter = dPrime(lh, lt, lf, ln);
  const accuracy = total ? correct / total : 0;
  const faRate = (pf + lf) / Math.max(1, pn + ln);
  // Adaptive staircase between days: > 85 % accuracy with low false alarms → N+1.
  let nextLevel = n;
  if (accuracy > 0.85 && faRate < 0.15) nextLevel = Math.min(4, n + 1);
  else if (accuracy < 0.65) nextLevel = Math.max(2, n - 1);
  return {
    dPos,
    dLetter,
    dMean: (dPos + dLetter) / 2,
    accuracy,
    falseAlarms: pf + lf,
    hits: ph + lh,
    targets: pt + lt,
    rts,
    nextLevel,
  };
}
