import { create } from 'zustand';
import type { PublicUser } from '@/store/useAuth';
import type { ArenaTierId } from '@/lib/game/arena';

/**
 * Moments worth a full-screen beat: a strong game, a rough one, a new level, a longer
 * streak, a new Arena division, a friend overtaken. Screens push them here; the
 * CelebrationLayer plays them one at a time. Never pushed during a measured task: only
 * once a game is scored, on result screens and on Home.
 */
export type CelebrationKind = 'win' | 'lose' | 'levelUp' | 'streak' | 'tierUp' | 'overtake';

export interface Celebration {
  id: number;
  kind: CelebrationKind;
  /** i18n key and variables of the headline. */
  title: string;
  sub?: string;
  vars?: Record<string, string | number>;
  /** Number shown in the emblem (level, streak days, T-score). */
  value?: number;
  /** Small label over the number in the win disc ("T" by default). */
  label?: string;
  /** The number before (level-up and streak count up from it). */
  from?: number;
  tier?: ArenaTierId;
  /** Overtake: the friend passed. */
  friend?: PublicUser;
}

interface CelebrationState {
  queue: Celebration[];
  done: () => void;
}

export const useCelebrations = create<CelebrationState>()((set) => ({
  queue: [],
  done: () => set((s) => ({ queue: s.queue.slice(1) })),
}));

let nextId = 1;

export function celebrate(c: Omit<Celebration, 'id'>): void {
  useCelebrations.setState((s) => ({
    // A flood (e.g. several overtakes at once) never queues more than four moments.
    queue: s.queue.length >= 4 ? s.queue : [...s.queue, { ...c, id: nextId++ }],
  }));
}

/** The beat a scored game deserves, from its T-score (none for an ordinary result). */
export function celebrateScore(tScore: number): boolean {
  if (tScore >= 60) {
    celebrate({ kind: 'win', title: 'cel.win', sub: 'cel.winSub', value: tScore });
    return true;
  }
  if (tScore < 40) {
    celebrate({ kind: 'lose', title: 'cel.lose', sub: 'cel.loseSub', value: tScore });
    return true;
  }
  return false;
}
