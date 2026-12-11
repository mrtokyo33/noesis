import { Rng } from '@/lib/prng';
import { dayNumber } from '@/lib/date';
import { GAMES } from '@/games/registry';
import { AXES, DAILY_GAME_IDS, type AxisId, type GameId } from '@/games/types';

export const dailyRng = (dateKey: string): Rng => new Rng(`noesis:${dateKey}`);

/** Play-time budget of the daily battery, in seconds (about 6–7 minutes). */
export const BATTERY_BUDGET = 400;

/** Games grouped by the skill (CHC axis) they mainly measure. */
const BY_AXIS: Record<AxisId, GameId[]> = Object.fromEntries(
  AXES.map((a) => [a, DAILY_GAME_IDS.filter((g) => GAMES[g].axis === a)]),
) as Record<AxisId, GameId[]>;

/**
 * The game that represents `axis` on `dateKey`. Axes with two games alternate day by day,
 * with a phase drawn once per week, so neither game dominates and the long one never
 * repeats for long stretches.
 */
function gameForAxis(dateKey: string, axis: AxisId): GameId {
  const games = BY_AXIS[axis];
  if (games.length === 1) return games[0] as GameId;
  const day = dayNumber(dateKey);
  const week = Math.floor((day - 1) / 7);
  const phase = new Rng(`noesis:week:${week}`).fork(axis).int(0, games.length - 1);
  return games[(day + phase) % games.length] as GameId;
}

/** The day's representative game for each skill, before the time budget is applied. */
export const dayPicks = (dateKey: string): GameId[] => AXES.map((a) => gameForAxis(dateKey, a));

/**
 * Today's battery: one game per skill, so the day covers different (orthogonal) domains
 * instead of a blind draw. All five skills fit when the day's games are short (5 games);
 * when they add up to more than the time budget, one skill rests today (4 games).
 *
 * The base battery depends only on the date, so it is identical for every player.
 * A modulator (bought with Synapse Points) is personal: its skill is never the one left
 * out and it opens the battery.
 */
export function selectBattery(dateKey: string, modulator: AxisId | null = null): GameId[] {
  const r = dailyRng(dateKey).fork('battery:v2');
  let chosen = dayPicks(dateKey);
  const secs = (gs: GameId[]) => gs.reduce((s, g) => s + GAMES[g].seconds, 0);

  if (secs(chosen) > BATTERY_BUDGET) {
    // The skill that rests is drawn from the base seed, so it is the same for everyone…
    const fits = chosen.filter((g) => secs(chosen) - GAMES[g].seconds <= BATTERY_BUDGET);
    const resting = r.pick(fits);
    // …except that a modulated skill never rests: the next one that fits does instead.
    let out = resting;
    if (modulator && GAMES[resting].axis === modulator) {
      const others = fits.filter((g) => GAMES[g].axis !== modulator);
      if (others.length) out = others[fits.indexOf(resting) % others.length] as GameId;
    }
    chosen = chosen.filter((g) => g !== out);
  }

  const order = r.shuffle(chosen);
  if (modulator) {
    const first = order.find((g) => GAMES[g].axis === modulator);
    if (first) return [first, ...order.filter((g) => g !== first)];
  }
  return order;
}

/**
 * Today's stored battery against the one the current rules draw. A battery drawn by an
 * older app version is swapped for the current one, unless the day is already complete
 * or a game played or started today would drop out. Returns the stored list when it stays.
 */
export function reconcileBattery(
  daily: {
    games: GameId[];
    results: Partial<Record<GameId, unknown>>;
    interrupted: GameId[];
    inProgress: GameId | null;
    rewards: unknown;
  },
  fresh: GameId[],
): GameId[] {
  const same = fresh.length === daily.games.length && fresh.every((g) => daily.games.includes(g));
  const touched = [
    ...(Object.keys(daily.results) as GameId[]),
    ...daily.interrupted,
    ...(daily.inProgress ? [daily.inProgress] : []),
  ];
  if (same || daily.rewards || !touched.every((g) => fresh.includes(g))) return daily.games;
  return fresh;
}
