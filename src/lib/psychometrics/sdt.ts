import { normalInv } from './normal';

/**
 * Signal-detection sensitivity d′ with the log-linear correction (Hautus, 1995):
 * add 0.5 to hit and false-alarm counts and 1 to the trial counts, so perfect
 * scores (H = 1 or FA = 0) yield finite, slightly conservative estimates.
 */
export function dPrime(hits: number, signals: number, falseAlarms: number, noise: number): number {
  const h = (hits + 0.5) / (signals + 1);
  const f = (falseAlarms + 0.5) / (noise + 1);
  return normalInv(h) - normalInv(f);
}

/** Response criterion c (negative = liberal, positive = conservative). */
export function criterion(
  hits: number,
  signals: number,
  falseAlarms: number,
  noise: number,
): number {
  const h = (hits + 0.5) / (signals + 1);
  const f = (falseAlarms + 0.5) / (noise + 1);
  return -0.5 * (normalInv(h) + normalInv(f));
}
