import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { tierOf } from '@/lib/psychometrics/scoring';

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}

export function Stat({ label, value, icon }: { label: string; value: ReactNode; icon?: string }) {
  return (
    <div className="stat stack" style={{ '--gap': '2px' } as React.CSSProperties}>
      <div className="row" style={{ '--gap': '6px' } as React.CSSProperties}>
        {icon && <Icon name={icon} size={16} className="muted" />}
        <span className="label">{label}</span>
      </div>
      <span className="value">{value}</span>
    </div>
  );
}

export function Segments({
  total,
  done,
  current,
}: {
  total: number;
  done: number;
  current?: number;
}) {
  return (
    <div
      className="segments"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
    >
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < done ? 'on' : i === current ? 'cur' : ''} />
      ))}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={() => onChange(!checked)}
    />
  );
}

export function SegControl<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Animated count-up for scores (eases out over ~900 ms). */
export function CountUp({
  to,
  duration = 900,
  decimals = 0,
}: {
  to: number;
  duration?: number;
  decimals?: number;
}) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / duration);
      setV(to * (1 - Math.pow(1 - k, 4)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, duration]);
  return <span className="num">{v.toFixed(decimals)}</span>;
}

export const TIER_COLORS = [
  'var(--coral)',
  'var(--amber)',
  'var(--slate)',
  'var(--sage)',
  'var(--sage)',
] as const;

/** Radial T-score gauge, T ∈ [20, 80]. */
export function TDial({ t, size = 168, label }: { t: number; size?: number; label?: string }) {
  const r = size / 2 - 10;
  const c = 2 * Math.PI * r;
  const arc = 0.75; // 270° gauge
  const k = Math.max(0, Math.min(1, (t - 20) / 60));
  const tier = tierOf(t);
  const ref = useRef<SVGCircleElement>(null);
  const [draw, setDraw] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setDraw(k));
    return () => cancelAnimationFrame(id);
  }, [k]);
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ transform: 'rotate(135deg)' }}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--l2)"
          strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray={`${c * arc} ${c}`}
        />
        <circle
          ref={ref}
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={TIER_COLORS[tier]}
          strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray={`${c * arc * draw} ${c}`}
          style={{
            transition: 'stroke-dasharray 900ms var(--ease)',
            filter: tier >= 3 ? 'drop-shadow(0 0 6px rgba(94,138,117,.55))' : undefined,
          }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'grid',
          placeItems: 'center',
          textAlign: 'center',
        }}
      >
        <div>
          <div
            style={{
              fontSize: size * 0.3,
              fontWeight: 600,
              letterSpacing: '-0.03em',
              lineHeight: 1,
            }}
          >
            <CountUp to={t} />
          </div>
          {label && (
            <div className="eyebrow" style={{ marginTop: 6 }}>
              {label}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Five-pip tier meter (used in results & share card). */
export function TierPips({ t }: { t: number }) {
  const tier = tierOf(t);
  return (
    <div className="row" style={{ '--gap': '3px' } as React.CSSProperties} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <i
          key={i}
          style={{
            width: 14,
            height: 4,
            borderRadius: 4,
            background: i <= tier ? TIER_COLORS[tier] : 'var(--l2)',
          }}
        />
      ))}
    </div>
  );
}

export function useToast(): [ReactNode, (msg: string) => void] {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(null), 2200);
    return () => clearTimeout(id);
  }, [msg]);
  return [
    msg ? (
      <div className="toast" role="status">
        {msg}
      </div>
    ) : null,
    setMsg,
  ];
}
