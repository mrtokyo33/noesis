/** All daily logic runs on the UTC civil day so every player shares the same battery. */

const EPOCH_UTC = Date.UTC(2026, 0, 1); // Noesis #1
const DAY_MS = 86_400_000;

export function utcDateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function dayNumber(dateKey: string): number {
  const t = Date.parse(`${dateKey}T00:00:00Z`);
  return Math.floor((t - EPOCH_UTC) / DAY_MS) + 1;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

export function addDays(dateKey: string, days: number): string {
  return utcDateKey(new Date(Date.parse(`${dateKey}T00:00:00Z`) + days * DAY_MS));
}

export function msUntilNextUtcDay(now: Date = new Date()): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return next - now.getTime();
}

export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h, m, sec].map((v) => String(v).padStart(2, '0')).join(':');
}
