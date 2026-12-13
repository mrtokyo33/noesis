/**
 * Days follow the clock of the player's own device: the daily battery, the streak and
 * the calendar turn over at local midnight. A date key ("YYYY-MM-DD") names a civil day;
 * everyone with the same date on their clock plays the same battery (it is seeded by the
 * key). Arithmetic on keys (addDays, daysBetween) is pure calendar math.
 */

const EPOCH_UTC = Date.UTC(2026, 0, 1); // Noesis #1
const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, '0');

/** Today's date key on this device's clock (local time zone). */
export function todayKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * The battery dated `key` is still the current one. Besides today, this accepts tomorrow:
 * a battery started under the old UTC clock (or on a device of the account further east)
 * stays playable until the local date catches up, instead of being replaced and lost.
 */
export const isCurrentDay = (key: string | null | undefined, now: Date = new Date()): boolean => {
  if (!key) return false;
  const today = todayKey(now);
  return key === today || key === addDays(today, 1);
};

/** Key of a UTC instant at midnight (calendar math only). */
const keyOfUtc = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

export function dayNumber(dateKey: string): number {
  const t = Date.parse(`${dateKey}T00:00:00Z`);
  return Math.floor((t - EPOCH_UTC) / DAY_MS) + 1;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

export function addDays(dateKey: string, days: number): string {
  return keyOfUtc(Date.parse(`${dateKey}T00:00:00Z`) + days * DAY_MS);
}

/** Time left until local midnight, when the next battery opens. */
export function msUntilNextDay(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}

export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h, m, sec].map((v) => String(v).padStart(2, '0')).join(':');
}
