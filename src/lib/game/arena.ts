import { normalCdf } from '@/lib/psychometrics/normal';
import { GAME_IDS, type GameId } from '@/games/types';

/**
 * Arena mastery: one Elo-style rating per game, fed only by focused (ranked) runs.
 *
 * Each run is a "match" against the standard version of the game, rated 1000. The result
 * is the share of people you beat (the T-score percentile, 0–1), so playing at T 50 holds
 * you at 1000, T 60 pulls you toward ~1290 and T 70 toward ~1650.
 */

export const ARENA_START = 1000;
/** Runs before the first tier is shown. */
export const PLACEMENT_RUNS = 3;
/** Rounds in one focused set. */
export const FOCUS_ROUNDS = 3;
/** Long games (a sudoku, a minefield, eight series) are a whole focused set on their own. */
const LONG_GAMES: readonly GameId[] = ['G8', 'G11', 'G14'];
export const focusRounds = (g: GameId): number => (LONG_GAMES.includes(g) ? 1 : FOCUS_ROUNDS);
/** Daily cap of Synapse points from Arena runs (1 per run). */
export const ARENA_DAILY_PS = 5;
/** Synapse points for finishing placement or reaching a new tier. */
export const TIER_UP_PS = 3;

export const ARENA_TIERS = [
  { id: 'bronze', min: 0 },
  { id: 'silver', min: 900 },
  { id: 'gold', min: 1050 },
  { id: 'platinum', min: 1200 },
  { id: 'diamond', min: 1350 },
  { id: 'master', min: 1550 },
] as const;
export type ArenaTierId = (typeof ARENA_TIERS)[number]['id'];

export interface ArenaStat {
  rating: number;
  /** Focused runs played. */
  n: number;
  /** Highest tier index ever reached (promotion rewards are paid once). */
  peak: number;
  bestT: number;
  lastDate: string;
}

export function tierIndex(rating: number): number {
  let i = 0;
  ARENA_TIERS.forEach((tier, k) => {
    if (rating >= tier.min) i = k;
  });
  return i;
}

export const tierId = (rating: number): ArenaTierId =>
  ARENA_TIERS[tierIndex(rating)]?.id ?? 'bronze';

export const placed = (s: ArenaStat | undefined): boolean => !!s && s.n >= PLACEMENT_RUNS;

/** Progress (0–1) from the current tier floor to the next one; 1 at the top tier. */
export function tierProgress(rating: number): { next: number | null; p: number } {
  const i = tierIndex(rating);
  const lo = ARENA_TIERS[i]?.min ?? 0;
  const hi = ARENA_TIERS[i + 1]?.min;
  if (hi === undefined) return { next: null, p: 1 };
  const floor = i === 0 ? 750 : lo;
  return { next: hi, p: Math.max(0, Math.min(1, (rating - floor) / (hi - floor))) };
}

/** Larger steps while placing, then steadier ones. */
const kFactor = (n: number) => (n < PLACEMENT_RUNS ? 80 : n < 15 ? 40 : 28);

export function expected(rating: number, opponent = ARENA_START): number {
  return 1 / (1 + 10 ** ((opponent - rating) / 400));
}

export interface RatedRun {
  before: number;
  after: number;
  delta: number;
  n: number;
  tierBefore: number;
  tierAfter: number;
  /** Placement just finished on this run. */
  placedNow: boolean;
  /** A tier above the previous peak was reached (paid once per tier). */
  promoted: boolean;
}

export function rateRun(
  prev: ArenaStat | undefined,
  tScore: number,
  date: string,
): { stat: ArenaStat; run: RatedRun } {
  const before = prev?.rating ?? ARENA_START;
  const n = prev?.n ?? 0;
  const score = Math.min(0.99, Math.max(0.01, normalCdf((tScore - 50) / 10)));
  const delta = Math.round(kFactor(n) * (score - expected(before))) || 0; // no −0
  const after = Math.max(100, before + delta);
  const tierAfter = tierIndex(after);
  const nowPlaced = n + 1 >= PLACEMENT_RUNS;
  const placedNow = n + 1 === PLACEMENT_RUNS;
  const peakBefore = prev && n >= PLACEMENT_RUNS ? prev.peak : -1;
  const promoted = nowPlaced && !placedNow && tierAfter > peakBefore;
  return {
    stat: {
      rating: after,
      n: n + 1,
      peak: nowPlaced ? Math.max(peakBefore, tierAfter) : -1,
      bestT: Math.max(prev?.bestT ?? 0, tScore),
      lastDate: date,
    },
    run: {
      before,
      after,
      delta,
      n: n + 1,
      tierBefore: tierIndex(before),
      tierAfter,
      placedNow,
      promoted,
    },
  };
}

/**
 * The account's public profile keeps every game's rating as last reported by any device
 * (rankings read it). Where it holds more runs than this device knows (progress made
 * before automatic sync, or on a device whose copy was lost), lift the local stat to it.
 * Returns the same object when nothing changes.
 */
export function liftArena(
  local: Partial<Record<GameId, ArenaStat>>,
  server: Record<string, { r: number; n: number }> | undefined,
): Partial<Record<GameId, ArenaStat>> {
  if (!server) return local;
  let out = local;
  for (const [g, s] of Object.entries(server)) {
    if (!s || typeof s.r !== 'number' || typeof s.n !== 'number') continue;
    const cur = local[g as GameId];
    if (cur && cur.n >= s.n) continue;
    if (out === local) out = { ...local };
    out[g as GameId] = {
      rating: s.r,
      n: s.n,
      peak: s.n >= PLACEMENT_RUNS ? Math.max(cur?.peak ?? -1, tierIndex(s.r)) : -1,
      bestT: cur?.bestT ?? 0,
      lastDate: cur?.lastDate ?? '',
    };
  }
  return out;
}

/**
 * The game focused training suggests: unplaced games first, then the lowest rating,
 * then the one played least recently. Only the quick games (not the long ones).
 */
export function suggestGame(stats: Partial<Record<GameId, ArenaStat>>): GameId {
  return GAME_IDS.filter((g) => !LONG_GAMES.includes(g)).sort((a, b) => {
    const sa = stats[a];
    const sb = stats[b];
    if (!sa || !sb || !placed(sa) || !placed(sb)) {
      const pa = placed(sa);
      if (pa !== placed(sb)) return pa ? 1 : -1;
      return (sb?.n ?? 0) - (sa?.n ?? 0); // finish a started placement first
    }
    if (sa.rating !== sb.rating) return sa.rating - sb.rating;
    return sa.lastDate.localeCompare(sb.lastDate);
  })[0] as GameId;
}
