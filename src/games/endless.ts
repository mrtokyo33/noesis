import { useRef, useState } from 'react';
import type { Item, ItemResponse } from '@/lib/psychometrics/irt';
import type { GameOutcome, Highlight } from './types';

/**
 * Endless runs (Arena). The game gets harder after every few hits and ends at the third
 * mistake. Scoring is pure Item Response Theory: every answer is an item whose difficulty
 * b grows with the level it was asked at, and θ is the MAP estimate over the whole run
 * (prior N(0, 1)). A run is a staircase that climbs until it finds where the player
 * starts failing, which is exactly where items are most informative, so a long run gives
 * a precise θ and a short one an honest, wide standard error. See docs/PSYCHOMETRICS.md.
 */

export const LIVES = 3;

export interface EndlessRun {
  hits: number;
  misses: number;
  level: number;
  score: number;
  items: ItemResponse[];
  rts: number[];
  actions: string[];
}

/** Level reached after `hits` correct answers. */
export const levelOf = (hits: number, perLevel: number): number => Math.floor(hits / perLevel);

/** Points of one hit: worth more the further you are, so pushing on pays off. */
export const pointsFor = (level: number): number => 1 + level;

/**
 * An item on the level staircase: difficulty b0 at level 0, rising `step` per level
 * (a, c: the game's discrimination and guessing floor).
 */
export const stairItem = (
  level: number,
  { a, c, b0, step }: { a: number; c: number; b0: number; step: number },
): Item => ({ a, c, b: b0 + step * level });

export function endlessOutcome(run: EndlessRun, extra: Highlight[] = []): GameOutcome {
  const answered = run.hits + run.misses;
  return {
    raw: {
      reactionTimesMs: run.rts,
      accuracyRatio: answered ? run.hits / answered : 0,
      actionSequence: run.actions,
      falseAlarms: run.misses,
    },
    items: run.items,
    measures: {},
    highlights: [
      { label: 'hl.score', value: String(run.score) },
      { label: 'hl.levelReached', value: String(run.level + 1) },
      { label: 'hl.hits', value: String(run.hits) },
      ...extra,
    ],
    meta: { endless: true, score: run.score, level: run.level, hits: run.hits },
  };
}

export interface Endless {
  lives: number;
  level: number;
  score: number;
  hits: number;
  /** Bumps on every lost life / level up (animation keys). */
  lostKey: number;
  upKey: number;
  /** A correct answer to `item`. Returns whether it opened a new level. */
  hit: (item: Item, rt?: number, action?: string) => boolean;
  /** A mistake. Returns true when it was the last life. */
  miss: (item: Item, rt?: number, action?: string) => boolean;
  /** The finished run as a game outcome. */
  outcome: (extra?: Highlight[]) => GameOutcome;
  /** Live level and hits (for event handlers, where the rendered values may lag). */
  now: () => { level: number; hits: number; misses: number };
}

/** Lives, level and score of an endless run; `perLevel` hits open the next level. */
export function useEndless(perLevel: number): Endless {
  const run = useRef<EndlessRun>({
    hits: 0,
    misses: 0,
    level: 0,
    score: 0,
    items: [],
    rts: [],
    actions: [],
  });
  const [view, setView] = useState({ lives: LIVES, level: 0, score: 0, hits: 0, lost: 0, up: 0 });

  const log = (r: EndlessRun, item: Item, ok: boolean, rt?: number, action?: string) => {
    r.items.push({ item, score: ok ? 1 : 0 });
    if (rt !== undefined && Number.isFinite(rt)) r.rts.push(Math.round(rt));
    r.actions.push(action ?? (ok ? '1' : '0'));
  };

  return {
    lives: view.lives,
    level: view.level,
    score: view.score,
    hits: view.hits,
    lostKey: view.lost,
    upKey: view.up,
    hit: (item, rt, action) => {
      const r = run.current;
      log(r, item, true, rt, action);
      r.score += pointsFor(r.level);
      r.hits++;
      const level = levelOf(r.hits, perLevel);
      const up = level > r.level;
      r.level = level;
      setView((v) => ({
        ...v,
        level,
        score: r.score,
        hits: r.hits,
        up: up ? v.up + 1 : v.up,
      }));
      return up;
    },
    miss: (item, rt, action) => {
      const r = run.current;
      log(r, item, false, rt, action);
      r.misses++;
      setView((v) => ({ ...v, lives: LIVES - r.misses, lost: v.lost + 1 }));
      return r.misses >= LIVES;
    },
    outcome: (extra) => endlessOutcome(run.current, extra),
    now: () => ({ level: run.current.level, hits: run.current.hits, misses: run.current.misses }),
  };
}
