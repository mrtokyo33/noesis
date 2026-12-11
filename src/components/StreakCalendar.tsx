import { useId } from 'react';
import { addDays } from '@/lib/date';
import type { Lang } from '@/lib/i18n';
import { dow, weekdayLabels } from '@/lib/calendar';
import { Icon } from './Icon';

type DayState = 'done' | 'shield' | 'today' | 'future' | 'idle';

interface Days {
  active: Set<string>;
  shielded: Set<string>;
  today: string;
}

function stateOf(d: string, { active, shielded, today }: Days): DayState {
  if (active.has(d)) return 'done';
  if (shielded.has(d)) return 'shield';
  if (d === today) return 'today';
  return d > today ? 'future' : 'idle';
}

const lit = (d: string, days: Days) => days.active.has(d) || days.shielded.has(d);

/** One day cell; neighbours in the streak are joined by a band. */
function Day({ d, days, label, col }: { d: string; days: Days; label?: string; col: number }) {
  const st = stateOf(d, days);
  const on = st === 'done' || st === 'shield';
  const jl = on && col > 0 && lit(addDays(d, -1), days);
  const jr = on && col < 6 && lit(addDays(d, 1), days);
  return (
    <span
      className={`cal-day ${st} ${jl ? 'jl' : ''} ${jr ? 'jr' : ''}`}
      title={d}
      role="gridcell"
      aria-label={`${d} · ${st}`}
    >
      <span className="cal-dot">
        {st === 'done' ? (
          <Icon name="streak" size={14} />
        ) : st === 'shield' ? (
          <Icon name="shield" size={14} />
        ) : (
          label
        )}
      </span>
    </span>
  );
}

/** The last `weeks` weeks (Sunday to Saturday), the current week at the bottom. */
export function StreakWeeks({
  active,
  shielded = [],
  today,
  lang,
  weeks = 4,
}: {
  active: Iterable<string>;
  shielded?: Iterable<string>;
  today: string;
  lang: Lang;
  weeks?: number;
}) {
  const days: Days = { active: new Set(active), shielded: new Set(shielded), today };
  const start = addDays(today, -dow(today) - 7 * (weeks - 1));
  return (
    <div className="cal" role="grid">
      <div className="cal-row cal-head" role="row">
        {weekdayLabels(lang).map((l, i) => (
          <span key={i} role="columnheader">
            {l}
          </span>
        ))}
      </div>
      {Array.from({ length: weeks }, (_, w) => (
        <div key={w} className="cal-row" role="row">
          {Array.from({ length: 7 }, (_, i) => {
            const d = addDays(start, w * 7 + i);
            return <Day key={d} d={d} days={days} col={i} />;
          })}
        </div>
      ))}
    </div>
  );
}

/** A month grid (YYYY-MM) with day numbers. */
export function MonthCalendar({
  month,
  active,
  shielded = [],
  today,
  lang,
}: {
  month: string;
  active: Iterable<string>;
  shielded?: Iterable<string>;
  today: string;
  lang: Lang;
}) {
  const days: Days = { active: new Set(active), shielded: new Set(shielded), today };
  const first = `${month}-01`;
  const [y, m] = month.split('-').map(Number) as [number, number];
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = dow(first);
  const rows = Math.ceil((lead + length) / 7);
  return (
    <div className="cal month" role="grid">
      <div className="cal-row cal-head" role="row">
        {weekdayLabels(lang).map((l, i) => (
          <span key={i} role="columnheader">
            {l}
          </span>
        ))}
      </div>
      {Array.from({ length: rows }, (_, w) => (
        <div key={w} className="cal-row" role="row">
          {Array.from({ length: 7 }, (_, i) => {
            const k = w * 7 + i - lead;
            if (k < 0 || k >= length) return <span key={i} className="cal-day blank" />;
            const d = addDays(first, k);
            return <Day key={d} d={d} days={days} col={i} label={String(k + 1)} />;
          })}
        </div>
      ))}
    </div>
  );
}

/** Big two-tone flame for the streak page; grey when the streak is out. */
export function Flame({ size = 96, on = true }: { size?: number; on?: boolean }) {
  const id = useId();
  return (
    <svg
      className={`flame ${on ? 'on' : 'off'}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#b8644f" />
          <stop offset="0.55" stopColor="#c29553" />
          <stop offset="1" stopColor="#e6c991" />
        </linearGradient>
      </defs>
      <g className="flame-body">
        <path
          d="M12 2.75c.5 2.9 3 4.6 4.5 6.9.9 1.4 1.5 2.9 1.5 4.6a6 6 0 0 1-12 0c0-2.6 1.3-4.6 3-5.9.1 1.8 1 3 2.1 3.4-.7-3.2-.3-6.3.9-9Z"
          fill={on ? `url(#${id}-g)` : 'var(--l3)'}
          stroke={on ? 'none' : 'var(--line-focus)'}
          strokeWidth={0.4}
        />
        <path
          className="flame-core"
          d="M12 20.25a2.6 2.6 0 0 1-2.6-2.6c0-1.6 1.2-2.6 2.6-4.3 1.4 1.7 2.6 2.7 2.6 4.3a2.6 2.6 0 0 1-2.6 2.6Z"
          fill={on ? '#f4e2bd' : 'var(--l2)'}
        />
      </g>
    </svg>
  );
}
