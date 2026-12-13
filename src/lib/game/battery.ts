import { Rng } from '@/lib/prng';
import { addDays, dayNumber } from '@/lib/date';
import { batterySeconds, GAMES } from '@/games/registry';
import { DAILY_GAME_IDS, type AxisId, type GameId } from '@/games/types';

export const dailyRng = (dateKey: string): Rng => new Rng(`noesis:${dateKey}`);

/**
 * Play-time window of the daily battery, in seconds. With the countdowns and result
 * screens between games (≈ 10–15 s each) the whole battery takes about 4–7 minutes.
 */
export const BATTERY_MIN = 240;
export const BATTERY_MAX = 360;
/** At most one game per skill, so at most five games. */
const MAX_GAMES = 5;

/** The first day of the schedule (Noesis #1). Earlier dates start a schedule of their own. */
const EPOCH = '2026-01-01';

interface DayPlan {
  /** The day's games, before the per-day shuffle. */
  games: GameId[];
  /** How overdue each game was that morning (days since it last appeared, plus a tie-breaker). */
  due: Record<GameId, number>;
}

/**
 * One day of the schedule. Every game has a "due" score: the days since it last appeared.
 * The most overdue game always opens the day, whatever its length (so a long game is never
 * starved), then the next most overdue ones join while they fit the time budget and come
 * from a skill not yet in the day (orthogonal games, never two of the same skill).
 * A game played yesterday only joins when the day would otherwise be too short.
 */
function planDay(dateKey: string, last: Map<GameId, number>): DayPlan {
  const day = dayNumber(dateKey);
  const r = dailyRng(dateKey).fork('battery:v3');
  const due = {} as Record<GameId, number>;
  // A game not seen yet counts as last played the day before the schedule began.
  for (const g of DAILY_GAME_IDS) due[g] = day - (last.get(g) ?? 0) + r.next() * 0.5;
  const order = [...DAILY_GAME_IDS].sort((a, b) => due[b] - due[a]);

  const games: GameId[] = [];
  const axes = new Set<AxisId>();
  let total = 0;
  const fill = (allowYesterday: boolean) => {
    for (const g of order) {
      if (games.length >= MAX_GAMES) return;
      if (games.includes(g) || axes.has(GAMES[g].axis)) continue;
      if (!allowYesterday && games.length > 0 && due[g] < 2) continue;
      if (total + batterySeconds(g) > BATTERY_MAX) continue;
      games.push(g);
      axes.add(GAMES[g].axis);
      total += batterySeconds(g);
    }
  };
  fill(false);
  if (total < BATTERY_MIN) fill(true);
  return { games, due };
}

/** The schedule, computed day by day from the epoch and kept for the session. */
const plans = new Map<string, DayPlan>();
let cursor: { date: string; last: Map<GameId, number> } | null = null;

function planFor(dateKey: string): DayPlan {
  const hit = plans.get(dateKey);
  if (hit) return hit;
  // Before the epoch there is no history: the day stands alone.
  if (dateKey < EPOCH) return planDay(dateKey, new Map());
  // Every day from the epoch to the cursor is cached, so the cursor only moves forward.
  if (!cursor) cursor = { date: EPOCH, last: new Map() };
  for (;;) {
    const d = cursor.date;
    const plan = plans.get(d) ?? planDay(d, cursor.last);
    plans.set(d, plan);
    for (const g of plan.games) cursor.last.set(g, dayNumber(d));
    cursor.date = addDays(d, 1);
    if (d === dateKey) return plan;
  }
}

/**
 * Today's battery. All games take turns: the one that has waited longest always gets in,
 * so every game (Sudoku included, as a quick grid) shows up regularly, how long it is
 * does not decide how often. The day holds one game per skill (orthogonal domains) and
 * 4–6 minutes of play, so usually 3–4 games.
 *
 * The base battery depends only on the date, so it is identical for every player.
 * A modulator (bought with Synapse Points) is personal: its skill is always in and it
 * opens the battery; the least overdue games make room for it if needed.
 */
export function selectBattery(dateKey: string, modulator: AxisId | null = null): GameId[] {
  const { games, due } = planFor(dateKey);
  let chosen = [...games];

  let lead: GameId | undefined;
  if (modulator) {
    lead = chosen.find((g) => GAMES[g].axis === modulator);
    if (!lead) {
      lead = DAILY_GAME_IDS.filter((g) => GAMES[g].axis === modulator).sort(
        (a, b) => due[b] - due[a],
      )[0];
      if (lead) {
        const add = lead;
        const secs = () => chosen.reduce((s, g) => s + batterySeconds(g), batterySeconds(add));
        // Drop the least overdue games until the modulated one fits.
        const byDue = [...chosen].sort((a, b) => due[a] - due[b]);
        while (chosen.length && (secs() > BATTERY_MAX || chosen.length >= MAX_GAMES)) {
          const out = byDue.shift();
          chosen = chosen.filter((g) => g !== out);
        }
        chosen.push(add);
      }
    }
  }

  const order = dailyRng(dateKey).fork('battery:v3:order').shuffle(chosen);
  return lead ? [lead, ...order.filter((g) => g !== lead)] : order;
}

/** Expected play time of a battery, in seconds. */
export const batteryTime = (games: readonly GameId[]): number =>
  games.reduce((s, g) => s + batterySeconds(g), 0);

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
