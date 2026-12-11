import { useEffect, useRef } from 'react';

/**
 * Stimulus onset is stamped in the animation-frame callback that follows the
 * React commit (≈ the frame that paints the stimulus), using the same
 * high-resolution timebase as `event.timeStamp`. RT = input.timeStamp − onset.
 * This bypasses Virtual-DOM scheduling jitter for the measurement itself.
 */
export function stampOnset(store: (t: number) => void): void {
  requestAnimationFrame((t) => store(t));
}

/** High-resolution timestamp of an input event (falls back to performance.now()). */
export function eventTime(e: { timeStamp: number } | undefined): number {
  const ts = e?.timeStamp ?? 0;
  // Some engines still report epoch-based timestamps; normalise to performance.now().
  return ts > 0 && ts < 1e12 ? ts : performance.now();
}

export function useKeyDown(handler: (e: KeyboardEvent) => void, active = true): void {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (!active) return;
    const fn = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      ref.current(e);
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [active]);
}

/** setTimeout that is cleared on unmount. */
export function useTimers() {
  const ids = useRef<number[]>([]);
  useEffect(() => () => ids.current.forEach((id) => clearTimeout(id)), []);
  return (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    ids.current.push(id);
    return id;
  };
}

export const fmtMs = (ms: number): string => (Number.isFinite(ms) ? `${Math.round(ms)} ms` : '—');
export const fmtS = (s: number): string => (Number.isFinite(s) ? `${s.toFixed(1)} s` : '—');
export const fmtPct = (x: number): string => `${Math.round(x * 100)}%`;
/** Minutes and seconds, e.g. 754 → "12:34". */
export const fmtClock = (secs: number): string =>
  `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
