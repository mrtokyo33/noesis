import type { Lang } from './i18n';

const locale = (lang: Lang) => (lang === 'pt' ? 'pt-BR' : 'en-US');

/** Day of the week of a UTC date key, 0 = Sunday. */
export const dow = (d: string): number => new Date(`${d}T12:00:00Z`).getUTCDay();

/** Narrow weekday names starting on Sunday ("D S T Q Q S S" / "S M T W T F S"). */
export function weekdayLabels(lang: Lang): string[] {
  const f = new Intl.DateTimeFormat(locale(lang), { weekday: 'narrow', timeZone: 'UTC' });
  // 2026-01-04 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(2026, 0, 4 + i))));
}

/** "dezembro de 2026" / "December 2026" for a YYYY-MM key. */
export function monthLabel(month: string, lang: Lang): string {
  return new Date(`${month}-15T12:00:00Z`).toLocaleDateString(locale(lang), {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** The YYYY-MM key `by` months away. */
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}
