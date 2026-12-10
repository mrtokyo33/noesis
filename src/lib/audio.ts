/**
 * Procedural sound: no audio files, everything synthesised with Web Audio so
 * feedback is instant (no decode latency) and respectful (soft sine envelopes).
 */
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const C =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Must be called from a user gesture once, to unlock audio on iOS/Safari. */
export function primeAudio(): void {
  ac();
}

function tone(
  freq: number,
  dur = 0.12,
  gain = 0.06,
  type: OscillatorType = 'sine',
  delay = 0,
  force = false,
): void {
  if (!enabled && !force) return;
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  tap: () => tone(660, 0.05, 0.03, 'triangle'),
  good: () => {
    tone(784, 0.09, 0.045);
    tone(1175, 0.14, 0.035, 'sine', 0.06);
  },
  bad: () => tone(196, 0.16, 0.05, 'triangle'),
  tick: () => tone(880, 0.06, 0.035),
  go: () => tone(1320, 0.12, 0.045),
  complete: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 0.04, 'sine', i * 0.08)),
  levelUp: () =>
    [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, 0.04, 'sine', i * 0.07)),
  combo: (n: number) => tone(523 * Math.pow(2, Math.min(n, 12) / 12), 0.08, 0.03),
};

/* ── Dual N-back auditory channel ─────────────────────────────────────── */

const LETTER_FREQS = [262, 330, 392, 466, 523, 622, 740, 880];

/** Distinct pitched tones — deterministic latency (fallback / "tone" mode). */
export function playLetterTone(index: number): void {
  const f = LETTER_FREQS[index % LETTER_FREQS.length] as number;
  tone(f, 0.42, 0.07, 'triangle', 0, true);
}

export function speakLetter(letter: string, lang: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const u = new SpeechSynthesisUtterance(letter);
  u.lang = lang === 'pt' ? 'pt-BR' : 'en-US';
  u.rate = 1.15;
  u.volume = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return true;
}

export function haptic(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(pattern);
}
